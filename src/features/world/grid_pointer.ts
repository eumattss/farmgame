import * as THREE from "three";
import { world_to_grid } from "./world_grid";

export interface HoveredGridPoint {
  readonly wx: number;
  readonly wz: number;
  readonly gx: number;
  readonly gz: number;
}

/**
 * Converte posição do ponteiro do mouse em coordenadas (gx, gz) do grid,
 * suportando clique esquerdo, arraste e botão direito nativo.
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

  private readonly on_move: (e: PointerEvent) => void;
  private readonly on_down: (e: PointerEvent) => void;
  private readonly on_up: (e: PointerEvent) => void;
  private readonly on_leave: () => void;
  private readonly on_context_menu: (e: MouseEvent) => void;

  constructor(private readonly dom_element: HTMLElement) {
    this.on_move = (e) => {
      const rect = this.dom_element.getBoundingClientRect();
      this.screen_x = e.clientX;
      this.screen_y = e.clientY;
      this.ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.has_pointer = true;
    };

    this.on_down = (e) => {
      this.on_move(e);
      if (e.button === 0) {
        this.mouse_down = true;
        this.pending_click = true;
      } else if (e.button === 2) {
        this.pending_right_click = true;
      }
    };

    this.on_up = (e) => {
      if (e.button === 0 && this.mouse_down) {
        this.pending_release = true;
        this.mouse_down = false;
      }
    };

    this.on_leave = () => {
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

  get_screen_position(): { x: number; y: number } {
    return { x: this.screen_x, y: this.screen_y };
  }

  dispose(): void {
    this.dom_element.removeEventListener("pointermove", this.on_move);
    this.dom_element.removeEventListener("pointerdown", this.on_down);
    this.dom_element.removeEventListener("contextmenu", this.on_context_menu);
    window.removeEventListener("pointerup", this.on_up);
    this.dom_element.removeEventListener("pointerleave", this.on_leave);
  }
}
