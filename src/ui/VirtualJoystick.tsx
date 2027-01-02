import { useEffect, useRef, useState } from "react";

interface VirtualJoystickProps {
  readonly driving?: boolean;
  /**
   * - "floating_left" (padrão no Modo Jogar): ativa em qualquer ponto livre da metade esquerda da tela,
   *   aparece onde o dedo encostou e some ao soltar (sem bloquear botões do HUD nem toques curtos!).
   * - "corner_left" (Modo Construção): controle compacto fixo no canto inferior esquerdo para navegar
   *   enquanto toca na tela para marcar áreas ou posicionar construções.
   */
  readonly mode?: "floating_left" | "corner_left";
  readonly on_move: (x: number, z: number, sprint: boolean) => void;
  readonly on_active_pointer_change?: (pointer_id: number | null) => void;
}

const MAX_RADIUS = 42;
const DEAD_ZONE = 0.1;
const FLOATING_ACTIVATE_DIST = 10;

interface FloatingState {
  readonly visible: boolean;
  readonly origin_x: number;
  readonly origin_y: number;
  readonly knob_x: number;
  readonly knob_y: number;
}

/**
 * Joystick virtual analógico 360° para dispositivos touch:
 * - Modo Jogar: joystick móvel (floating) em toda a metade direita da tela.
 * - Modo Construção: joystick compacto no canto inferior esquerdo.
 */
export function VirtualJoystick({
  driving = false,
  mode = "floating_left",
  on_move,
  on_active_pointer_change,
}: VirtualJoystickProps) {
  const on_move_ref = useRef(on_move);
  on_move_ref.current = on_move;
  const on_ptr_ref = useRef(on_active_pointer_change);
  on_ptr_ref.current = on_active_pointer_change;

  // Estado do modo floating (metade direita inteira)
  const [floating, set_floating] = useState<FloatingState>({
    visible: false,
    origin_x: 0,
    origin_y: 0,
    knob_x: 0,
    knob_y: 0,
  });

  // Estado do modo fixo compacto (canto inferior esquerdo no Modo Construção)
  const base_ref = useRef<HTMLDivElement | null>(null);
  const corner_pointer_ref = useRef<number | null>(null);
  const [corner_knob, set_corner_knob] = useState<{
    x: number;
    y: number;
    active: boolean;
  }>({ x: 0, y: 0, active: false });

  useEffect(() => {
    if (mode !== "floating_left") return;

    const active_touches = new Set<number>();
    let tracked_id: number | null = null;
    let origin_x = 0;
    let origin_y = 0;
    let engaged = false;

    const stop_joystick = () => {
      tracked_id = null;
      engaged = false;
      on_ptr_ref.current?.(null);
      set_floating((prev) =>
        prev.visible ? { ...prev, visible: false, knob_x: 0, knob_y: 0 } : prev
      );
      on_move_ref.current(0, 0, false);
    };

    const on_down = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      active_touches.add(e.pointerId);

      // Se o joystick JÁ está engatado e um 2º dedo toca na tela, MANTÉM o personagem andando
      // para o jogador poder andar e clicar/interagir ao mesmo tempo!
      // Só cancela para pinça de zoom se 2 dedos chegarem antes do joystick engatar.
      if (active_touches.size >= 2 && !engaged) {
        stop_joystick();
        return;
      }

      if (tracked_id !== null) return;

      // Só captura toques que começam diretamente no canvas (respeita 100% os botões do HUD).
      const target = e.target;
      const hit_canvas =
        target instanceof HTMLCanvasElement ||
        (target instanceof HTMLElement && target.id === "app-canvas");
      if (!hit_canvas) return;

      // Toda a parte esquerda da tela (x <= 50%).
      if (e.clientX > window.innerWidth * 0.5) return;

      tracked_id = e.pointerId;
      origin_x = e.clientX;
      origin_y = e.clientY;
      engaged = false;
    };

    const on_move_ev = (e: PointerEvent) => {
      if (e.pointerType !== "touch" || e.pointerId !== tracked_id) return;
      if (active_touches.size >= 2 && !engaged) {
        stop_joystick();
        return;
      }

      const raw_dx = e.clientX - origin_x;
      const raw_dy = e.clientY - origin_y;
      const raw_dist = Math.hypot(raw_dx, raw_dy);

      if (!engaged) {
        if (raw_dist < FLOATING_ACTIVATE_DIST) return;
        engaged = true;
        // Reserva este dedo para o joystick, liberando o 2º dedo para clicar/interagir no mapa!
        on_ptr_ref.current?.(tracked_id);
      }

      // Se o dedo puxar muito além do anel, a base acompanha levemente (sensação floating suave).
      if (raw_dist > MAX_RADIUS * 1.45) {
        const pull = raw_dist - MAX_RADIUS * 1.45;
        origin_x += (raw_dx / raw_dist) * pull;
        origin_y += (raw_dy / raw_dist) * pull;
      }

      let dx = e.clientX - origin_x;
      let dy = e.clientY - origin_y;
      const dist = Math.hypot(dx, dy);
      if (dist > MAX_RADIUS) {
        dx = (dx / dist) * MAX_RADIUS;
        dy = (dy / dist) * MAX_RADIUS;
      }

      const mag = Math.min(1, dist / MAX_RADIUS);
      set_floating({
        visible: true,
        origin_x,
        origin_y,
        knob_x: dx,
        knob_y: dy,
      });

      if (mag < DEAD_ZONE) {
        on_move_ref.current(0, 0, false);
        return;
      }
      on_move_ref.current(dx / MAX_RADIUS, dy / MAX_RADIUS, mag >= 0.85);
    };

    const on_up = (e: PointerEvent) => {
      if (e.pointerType !== "touch") return;
      active_touches.delete(e.pointerId);
      if (e.pointerId === tracked_id) {
        stop_joystick();
      }
    };

    window.addEventListener("pointerdown", on_down, { passive: true });
    window.addEventListener("pointermove", on_move_ev, { passive: true });
    window.addEventListener("pointerup", on_up, { passive: true });
    window.addEventListener("pointercancel", on_up, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", on_down);
      window.removeEventListener("pointermove", on_move_ev);
      window.removeEventListener("pointerup", on_up);
      window.removeEventListener("pointercancel", on_up);
      on_ptr_ref.current?.(null);
      on_move_ref.current(0, 0, false);
    };
  }, [mode]);

  if (mode === "floating_left") {
    if (!floating.visible) return null;
    return (
      <div
        className={`virtual-joystick is-floating is-active ${
          driving ? "is-driving" : ""
        }`}
        style={{
          left: `${floating.origin_x.toFixed(1)}px`,
          top: `${floating.origin_y.toFixed(1)}px`,
        }}
        aria-hidden="true"
      >
        <div className="virtual-joystick-ring" />
        <div
          className="virtual-joystick-knob"
          style={{
            transform: `translate(${floating.knob_x.toFixed(1)}px, ${floating.knob_y.toFixed(1)}px)`,
          }}
        />
      </div>
    );
  }

  // Modo compacto no canto esquerdo (usado durante Modo Construção para navegar sem atrapalhar seleção)
  const apply_corner = (client_x: number, client_y: number) => {
    const el = base_ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = client_x - cx;
    let dy = client_y - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    const mag = Math.min(1, dist / MAX_RADIUS);
    set_corner_knob({ x: dx, y: dy, active: true });
    if (mag < DEAD_ZONE) {
      on_move(0, 0, false);
      return;
    }
    on_move(dx / MAX_RADIUS, dy / MAX_RADIUS, mag >= 0.85);
  };

  const reset_corner = () => {
    corner_pointer_ref.current = null;
    set_corner_knob({ x: 0, y: 0, active: false });
    on_move(0, 0, false);
  };

  return (
    <div
      ref={base_ref}
      className={`virtual-joystick ${corner_knob.active ? "is-active" : ""} ${
        driving ? "is-driving" : ""
      }`}
      aria-label="Mover câmera"
      onPointerDown={(e) => {
        e.stopPropagation();
        if (corner_pointer_ref.current !== null) return;
        corner_pointer_ref.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        apply_corner(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== corner_pointer_ref.current) return;
        e.stopPropagation();
        apply_corner(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerId !== corner_pointer_ref.current) return;
        e.stopPropagation();
        reset_corner();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId !== corner_pointer_ref.current) return;
        e.stopPropagation();
        reset_corner();
      }}
    >
      <div className="virtual-joystick-ring" />
      <div
        className="virtual-joystick-knob"
        style={{
          transform: `translate(${corner_knob.x.toFixed(1)}px, ${corner_knob.y.toFixed(1)}px)`,
        }}
      />
    </div>
  );
}
