import type { MoveInput } from "./player_kinematics";

/**
 * Leitor de teclado e scroll desacoplado da simulação, com limpeza em blur.
 */
export class KeyboardInput {
  private readonly pressed = new Set<string>();
  private virtual_move_x = 0;
  private virtual_move_z = 0;
  private virtual_sprint = false;
  private pending_zoom_steps = 0;
  private pending_action = false;
  private pending_toggle_build = false;
  private pending_toggle_workers = false;
  private pending_cycle_implement = false;
  private pending_escape = false;
  private pending_cycle_wheel = false;
  private pending_digit: 1 | 2 | 3 | 4 | null = null;

  private readonly on_key_down: (event: KeyboardEvent) => void;
  private readonly on_key_up: (event: KeyboardEvent) => void;
  private readonly on_wheel: (event: WheelEvent) => void;
  private readonly on_blur: () => void;

  constructor(private readonly target_element: HTMLElement) {
    this.on_key_down = (event) => {
      const code = event.code;
      this.pressed.add(code);
      if (code === "Equal" || code === "NumpadAdd") {
        this.pending_zoom_steps -= 1;
      } else if (code === "Minus" || code === "NumpadSubtract") {
        this.pending_zoom_steps += 1;
      } else if ((code === "KeyE" || code === "Space") && !event.repeat) {
        this.pending_action = true;
      } else if (code === "KeyB" && !event.repeat) {
        this.pending_toggle_build = true;
      } else if (code === "KeyH" && !event.repeat) {
        this.pending_toggle_workers = true;
      } else if (code === "KeyR" && !event.repeat) {
        this.pending_cycle_implement = true;
      } else if (code === "KeyQ" && !event.repeat) {
        this.pending_cycle_wheel = true;
      } else if (code === "Escape" && !event.repeat) {
        this.pending_escape = true;
      } else if (code === "Digit1" && !event.repeat) {
        this.pending_digit = 1;
      } else if (code === "Digit2" && !event.repeat) {
        this.pending_digit = 2;
      } else if (code === "Digit3" && !event.repeat) {
        this.pending_digit = 3;
      } else if (code === "Digit4" && !event.repeat) {
        this.pending_digit = 4;
      }
    };

    this.on_key_up = (event) => {
      this.pressed.delete(event.code);
    };

    this.on_wheel = (event) => {
      if (Math.abs(event.deltaY) < 1) return;
      this.pending_zoom_steps += event.deltaY > 0 ? 1 : -1;
    };

    this.on_blur = () => {
      this.pressed.clear();
      this.virtual_move_x = 0;
      this.virtual_move_z = 0;
      this.virtual_sprint = false;
    };

    window.addEventListener("keydown", this.on_key_down);
    window.addEventListener("keyup", this.on_key_up);
    window.addEventListener("blur", this.on_blur);
    this.target_element.addEventListener("wheel", this.on_wheel, { passive: true });
  }

  set_virtual_move(x: number, z: number, sprint: boolean): void {
    this.virtual_move_x = Math.max(-1, Math.min(1, x));
    this.virtual_move_z = Math.max(-1, Math.min(1, z));
    this.virtual_sprint = sprint;
  }

  add_zoom_steps(delta: number): void {
    this.pending_zoom_steps += delta;
  }

  read_move_input(): MoveInput {
    let x = 0;
    let z = 0;
    if (this.pressed.has("KeyA") || this.pressed.has("ArrowLeft")) x -= 1;
    if (this.pressed.has("KeyD") || this.pressed.has("ArrowRight")) x += 1;
    if (this.pressed.has("KeyW") || this.pressed.has("ArrowUp")) z -= 1;
    if (this.pressed.has("KeyS") || this.pressed.has("ArrowDown")) z += 1;

    if (x === 0 && z === 0 && (this.virtual_move_x !== 0 || this.virtual_move_z !== 0)) {
      return {
        x: this.virtual_move_x,
        z: this.virtual_move_z,
        sprint: this.virtual_sprint,
      };
    }

    const sprint =
      this.pressed.has("ShiftLeft") ||
      this.pressed.has("ShiftRight") ||
      this.virtual_sprint;
    return { x, z, sprint };
  }

  consume_zoom_steps(): number {
    const steps = this.pending_zoom_steps;
    this.pending_zoom_steps = 0;
    return steps;
  }

  consume_action_pressed(): boolean {
    const v = this.pending_action;
    this.pending_action = false;
    return v;
  }

  is_action_held(): boolean {
    return this.pressed.has("KeyE") || this.pressed.has("Space");
  }

  consume_toggle_build(): boolean {
    const v = this.pending_toggle_build;
    this.pending_toggle_build = false;
    return v;
  }

  consume_toggle_workers(): boolean {
    const v = this.pending_toggle_workers;
    this.pending_toggle_workers = false;
    return v;
  }

  consume_cycle_implement(): boolean {
    const v = this.pending_cycle_implement;
    this.pending_cycle_implement = false;
    return v;
  }

  consume_escape(): boolean {
    const v = this.pending_escape;
    this.pending_escape = false;
    return v;
  }

  consume_cycle_wheel(): boolean {
    const v = this.pending_cycle_wheel;
    this.pending_cycle_wheel = false;
    return v;
  }

  consume_digit_shortcut(): 1 | 2 | 3 | 4 | null {
    const v = this.pending_digit;
    this.pending_digit = null;
    return v;
  }

  dispose(): void {
    window.removeEventListener("keydown", this.on_key_down);
    window.removeEventListener("keyup", this.on_key_up);
    window.removeEventListener("blur", this.on_blur);
    this.target_element.removeEventListener("wheel", this.on_wheel);
    this.pressed.clear();
  }
}
