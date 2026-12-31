import { useRef, useState } from "react";

interface VirtualJoystickProps {
  readonly driving?: boolean;
  readonly on_move: (x: number, z: number, sprint: boolean) => void;
}

const MAX_RADIUS = 38;
const DEAD_ZONE = 0.12;

/**
 * Joystick virtual analógico 360° para dispositivos touch:
 * - A pé: direção 360° suave + sprint automático ao empurrar até a borda (>85%).
 * - Dirigindo: cima/baixo acelera/ré, esquerda/direita esterça suavemente.
 */
export function VirtualJoystick({ driving = false, on_move }: VirtualJoystickProps) {
  const base_ref = useRef<HTMLDivElement | null>(null);
  const pointer_id_ref = useRef<number | null>(null);
  const [knob, set_knob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const apply_from_client = (client_x: number, client_y: number) => {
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
    set_knob({ x: dx, y: dy, active: true });

    if (mag < DEAD_ZONE) {
      on_move(0, 0, false);
      return;
    }
    const nx = dx / MAX_RADIUS;
    const nz = dy / MAX_RADIUS;
    on_move(nx, nz, mag >= 0.85);
  };

  const reset = () => {
    pointer_id_ref.current = null;
    set_knob({ x: 0, y: 0, active: false });
    on_move(0, 0, false);
  };

  return (
    <div
      ref={base_ref}
      className={`virtual-joystick ${knob.active ? "is-active" : ""} ${
        driving ? "is-driving" : ""
      }`}
      aria-label={driving ? "Direção do veículo" : "Controle de movimento"}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (pointer_id_ref.current !== null) return;
        pointer_id_ref.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        apply_from_client(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (e.pointerId !== pointer_id_ref.current) return;
        e.stopPropagation();
        apply_from_client(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (e.pointerId !== pointer_id_ref.current) return;
        e.stopPropagation();
        reset();
      }}
      onPointerCancel={(e) => {
        if (e.pointerId !== pointer_id_ref.current) return;
        e.stopPropagation();
        reset();
      }}
    >
      <div className="virtual-joystick-ring" />
      <div
        className="virtual-joystick-knob"
        style={{
          transform: `translate(${knob.x.toFixed(1)}px, ${knob.y.toFixed(1)}px)`,
        }}
      />
    </div>
  );
}
