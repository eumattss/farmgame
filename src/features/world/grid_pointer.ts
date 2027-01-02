import * as THREE from "three";
import { world_to_grid } from "./world_grid";

export interface HoveredGridPoint {
  readonly wx: number;
  readonly wz: number;
  readonly gx: number;
  readonly gz: number;
}

/**
 * Converte posição do ponteiro (mouse e touch) em coordenadas (gx, gz) do grid:
 * - Mouse: clique esquerdo, arraste e botão direito nativo.
 * - Mobile / Touch: toque simples, arraste 1 dedo, pinça de 2 dedos (zoom)
 *   e segurar 1 dedo ~420ms (equivale ao botão direito para abrir Pin 3D).
 */
export class GridPointer {
  private readonly raycaster = new THREE.Raycaster();
  private readonly ground_plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly ndc = new THREE.Vector2();
  private readonly hit_point = new THREE.Vector3();

  private has_pointer = false;
  private mouse_down = false;
  private pending_click = false;
  private pending_release = false;
  private pending_right_click = false;
  private screen_x = 0;
  private screen_y = 0;
  private last_pointer_type: "mouse" | "touch" | "pen" = "mouse";

  // Rastreamento multi-touch (pinça de zoom + long-press como botão direito + ignorar dedo do joystick).
  private readonly active_touches = new Map<number, { x: number; y: number }>();
  private ignored_pointer_id: number | null = null;
  private primary_pointer_id: number | null = null;
  private touch_start_x = 0;
  private touch_start_y = 0;
  private touch_moved_far = false;
  private last_release_was_drag = false;
  private is_pinching = false;
  private last_pinch_dist = 0;
  private long_press_timer: ReturnType<typeof setTimeout> | null = null;

  private readonly on_move: (e: PointerEvent) => void;
  private readonly on_down: (e: PointerEvent) => void;
  private readonly on_up: (e: PointerEvent) => void;
  private readonly on_leave: () => void;
  private readonly on_context_menu: (e: MouseEvent) => void;

  constructor(
    private readonly dom_element: HTMLElement,
    private readonly on_pinch_zoom?: (delta_steps: number) => void
  ) {
    const update_coords = (client_x: number, client_y: number) => {
      const rect = this.dom_element.getBoundingClientRect();
      this.screen_x = client_x;
      this.screen_y = client_y;
      this.ndc.x = ((client_x - rect.left) / rect.width) * 2 - 1;
      this.ndc.y = -((client_y - rect.top) / rect.height) * 2 + 1;
      this.has_pointer = true;
    };

    const clear_long_press = () => {
      if (this.long_press_timer !== null) {
        clearTimeout(this.long_press_timer);
        this.long_press_timer = null;
      }
    };

    this.on_move = (e) => {
      if (e.pointerType === "touch") {
        this.last_pointer_type = "touch";
        if (e.pointerId === this.ignored_pointer_id) return;
        if (this.active_touches.has(e.pointerId)) {
          this.active_touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }

        // Pinça de 2 dedos -> zoom suave da câmera!
        if (this.active_touches.size >= 2) {
          clear_long_press();
          this.mouse_down = false;
          this.is_pinching = true;
          const pts = Array.from(this.active_touches.values());
          const d = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
          if (this.last_pinch_dist > 0 && this.on_pinch_zoom) {
            const delta = (this.last_pinch_dist - d) * 0.016;
            if (Math.abs(delta) > 0.01) {
              this.on_pinch_zoom(delta);
            }
          }
          this.last_pinch_dist = d;
          return;
        }

        if (e.pointerId !== this.primary_pointer_id) return;
        if (
          Math.hypot(e.clientX - this.touch_start_x, e.clientY - this.touch_start_y) >
          12
        ) {
          this.touch_moved_far = true;
          clear_long_press();
        }
      }

      if (e.pointerType === "mouse" || e.pointerType === "pen") {
        this.last_pointer_type = e.pointerType;
      }
      update_coords(e.clientX, e.clientY);
    };

    this.on_down = (e) => {
      if (e.pointerType === "touch") {
        this.last_pointer_type = "touch";
        if (e.pointerId === this.ignored_pointer_id) return;
        this.active_touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (this.active_touches.size >= 2) {
          clear_long_press();
          this.mouse_down = false;
          this.pending_click = false;
          this.is_pinching = true;
          const pts = Array.from(this.active_touches.values());
          this.last_pinch_dist = Math.hypot(
            pts[0]!.x - pts[1]!.x,
            pts[0]!.y - pts[1]!.y
          );
          return;
        }

        this.primary_pointer_id = e.pointerId;
        this.is_pinching = false;
        this.touch_moved_far = false;
        this.touch_start_x = e.clientX;
        this.touch_start_y = e.clientY;
        update_coords(e.clientX, e.clientY);
        this.mouse_down = true;
        // Na metade direita da tela o joystick móvel pode assumir arrastes; adia clique curto p/ pointerup
        // ou dispara normalmente no on_down se na metade esquerda.
        this.pending_click = true;

        // Segurar o dedo ~420ms sem arrastar equivale ao botão direito (Pin 3D do Campo/Silo).
        clear_long_press();
        this.long_press_timer = setTimeout(() => {
          this.long_press_timer = null;
          if (!this.is_pinching && this.mouse_down) {
            this.mouse_down = false;
            this.pending_click = false;
            this.pending_right_click = true;
          }
        }, 420);
        return;
      }

      if (e.pointerType === "mouse" || e.pointerType === "pen") {
        this.last_pointer_type = e.pointerType;
      }
      update_coords(e.clientX, e.clientY);
      if (e.button === 0) {
        this.mouse_down = true;
        this.pending_click = true;
      } else if (e.button === 2) {
        this.pending_right_click = true;
      }
    };

    this.on_up = (e) => {
      if (e.pointerType === "touch") {
        if (e.pointerId === this.ignored_pointer_id) {
          this.active_touches.delete(e.pointerId);
          return;
        }
        this.active_touches.delete(e.pointerId);
        if (this.active_touches.size < 2) {
          this.last_pinch_dist = 0;
        }
        if (e.pointerId === this.primary_pointer_id) {
          clear_long_press();
          this.last_release_was_drag = this.touch_moved_far;
          if (this.mouse_down && !this.is_pinching) {
            this.pending_release = true;
          }
          this.mouse_down = false;
          this.touch_moved_far = false;
          this.primary_pointer_id = null;
        }
        if (this.active_touches.size === 0) {
          this.is_pinching = false;
        }
        return;
      }

      if (e.button === 0 && this.mouse_down) {
        this.pending_release = true;
        this.mouse_down = false;
      }
    };

    this.on_leave = () => {
      clear_long_press();
      this.has_pointer = false;
      this.mouse_down = false;
    };

    this.on_context_menu = (e) => {
      e.preventDefault();
    };

    this.dom_element.addEventListener("pointermove", this.on_move);
    this.dom_element.addEventListener("pointerdown", this.on_down);
    this.dom_element.addEventListener("contextmenu", this.on_context_menu);
    window.addEventListener("pointerup", this.on_up);
    window.addEventListener("pointercancel", this.on_up);
    this.dom_element.addEventListener("pointerleave", this.on_leave);
  }

  sample(camera: THREE.Camera): HoveredGridPoint | null {
    if (!this.has_pointer) return null;
    this.raycaster.setFromCamera(this.ndc, camera);
    const hit = this.raycaster.ray.intersectPlane(
      this.ground_plane,
      this.hit_point
    );
    if (!hit) return null;
    const { gx, gz } = world_to_grid(hit.x, hit.z);
    return { wx: hit.x, wz: hit.z, gx, gz };
  }

  consume_click(): boolean {
    const clicked = this.pending_click;
    this.pending_click = false;
    return clicked;
  }

  consume_right_click(): boolean {
    const clicked = this.pending_right_click;
    this.pending_right_click = false;
    return clicked;
  }

  consume_release(): boolean {
    const released = this.pending_release;
    this.pending_release = false;
    return released;
  }

  is_dragging(): boolean {
    return this.mouse_down;
  }

  is_touch_input(): boolean {
    return this.last_pointer_type === "touch";
  }

  was_touch_drag(): boolean {
    return this.last_release_was_drag;
  }

  /**
   * Informa qual pointerId está sendo usado pelo joystick virtual móvel
   * para que o 2º dedo possa tocar e interagir com o mapa simultaneamente!
   */
  set_ignored_pointer_id(pointer_id: number | null): void {
    this.ignored_pointer_id = pointer_id;
    if (pointer_id !== null) {
      this.active_touches.delete(pointer_id);
      if (this.primary_pointer_id === pointer_id) {
        if (this.long_press_timer !== null) {
          clearTimeout(this.long_press_timer);
          this.long_press_timer = null;
        }
        this.mouse_down = false;
        this.pending_click = false;
        this.pending_release = false;
        this.touch_moved_far = false;
        this.primary_pointer_id = null;
      }
      if (this.active_touches.size < 2) {
        this.is_pinching = false;
        this.last_pinch_dist = 0;
      }
    }
  }

  get_screen_position(): { x: number; y: number } {
    return { x: this.screen_x, y: this.screen_y };
  }

  dispose(): void {
    if (this.long_press_timer !== null) {
      clearTimeout(this.long_press_timer);
      this.long_press_timer = null;
    }
    this.dom_element.removeEventListener("pointermove", this.on_move);
    this.dom_element.removeEventListener("pointerdown", this.on_down);
    this.dom_element.removeEventListener("contextmenu", this.on_context_menu);
    window.removeEventListener("pointerup", this.on_up);
    window.removeEventListener("pointercancel", this.on_up);
    this.dom_element.removeEventListener("pointerleave", this.on_leave);
  }
}
