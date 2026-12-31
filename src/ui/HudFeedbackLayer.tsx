import { useEffect, useRef, useState, type RefObject } from "react";
import type { EventBus } from "../core/event_bus";
import { StarXpIcon } from "./BuildShopIcons";

interface FloatingChip {
  readonly id: number;
  readonly kind: "money_gain" | "money_spend" | "xp";
  readonly text: string;
  readonly offset_x: number;
}

interface SparkBurst {
  readonly id: number;
  readonly anchor: "money" | "level";
  readonly color: "gold" | "green";
}

interface FlyingXpOrb {
  readonly id: number;
  readonly start_x: number;
  readonly start_y: number;
  readonly burst_x: number;
  readonly burst_y: number;
  readonly ctrl_x: number;
  readonly ctrl_y: number;
  readonly target_x: number;
  readonly target_y: number;
  readonly spawn_ms: number;
  readonly duration_ms: number;
  readonly spin_dir: number;
}

const SPARK_VECTORS: readonly { dx: number; dy: number; delay: number }[] = [
  { dx: -30, dy: -22, delay: 0 },
  { dx: -14, dy: -34, delay: 30 },
  { dx: 8, dy: -36, delay: 15 },
  { dx: 26, dy: -24, delay: 45 },
  { dx: 34, dy: -6, delay: 20 },
  { dx: -26, dy: 12, delay: 50 },
];

interface HudFeedbackLayerProps {
  readonly event_bus: EventBus;
  readonly on_money_pulse: () => void;
  readonly on_xp_pulse: () => void;
  readonly xp_target_ref: RefObject<HTMLElement | null>;
  readonly project_world_to_screen: (
    wx: number,
    wy: number,
    wz: number
  ) => { x: number; y: number; visible: boolean };
  readonly get_player_world_pos?: () => { x: number; z: number };
}

/**
 * Camada leve de feedback de interação:
 * - Ícones de XP (estrela) que saltam do ponto da ação e voam em arco suave até a barra de XP no HUD.
 * - Popups flutuantes de dinheiro/XP e banner de Nível.
 */
export function HudFeedbackLayer({
  event_bus,
  on_money_pulse,
  on_xp_pulse,
  xp_target_ref,
  project_world_to_screen,
  get_player_world_pos,
}: HudFeedbackLayerProps) {
  const [chips, set_chips] = useState<FloatingChip[]>([]);
  const [bursts, set_bursts] = useState<SparkBurst[]>([]);
  const [xp_orbs, set_xp_orbs] = useState<FlyingXpOrb[]>([]);
  const [level_banner, set_level_banner] = useState<number | null>(null);

  const orb_nodes_ref = useRef<Map<number, HTMLSpanElement>>(new Map());
  const orbs_live_ref = useRef<FlyingXpOrb[]>([]);
  const last_xp_pulse_ms = useRef<number>(0);

  // Anima todos os ícones de XP voando em 60-144 FPS via DOM refs (zero re-render por frame).
  useEffect(() => {
    if (xp_orbs.length === 0) return;
    orbs_live_ref.current = xp_orbs;
    let raf_id = 0;

    const animate = (now: number) => {
      const finished_ids: number[] = [];

      for (const orb of orbs_live_ref.current) {
        const el = orb_nodes_ref.current.get(orb.id);
        const elapsed = now - orb.spawn_ms;
        if (elapsed < 0) {
          if (el) el.style.opacity = "0";
          continue;
        }
        const t = elapsed / orb.duration_ms;
        if (t >= 1) {
          finished_ids.push(orb.id);
          continue;
        }
        if (!el) continue;

        let x = orb.start_x;
        let y = orb.start_y;
        let scale = 1;
        let opacity = 1;
        const rot = t * 180 * orb.spin_dir;

        if (t < 0.24) {
          // Fase 1: salto radial inicial (pop-out).
          const u = t / 0.24;
          const ease_out = 1 - Math.pow(1 - u, 3);
          x = orb.start_x + (orb.burst_x - orb.start_x) * ease_out;
          y = orb.start_y + (orb.burst_y - orb.start_y) * ease_out;
          scale = 0.45 + 0.72 * ease_out;
          opacity = Math.min(1, u * 3);
        } else {
          // Fase 2: voo curvo (Bézier quadrática) magnetizado até a pílula de XP no topo esquerdo!
          const u = (t - 0.24) / 0.76;
          const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
          const omt = 1 - ease;
          x =
            omt * omt * orb.burst_x +
            2 * omt * ease * orb.ctrl_x +
            ease * ease * orb.target_x;
          y =
            omt * omt * orb.burst_y +
            2 * omt * ease * orb.ctrl_y +
            ease * ease * orb.target_y;
          scale = 1.17 - 0.58 * ease;
          opacity = u > 0.88 ? Math.max(0, (1 - u) / 0.12) : 1;
        }

        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)}) rotate(${rot.toFixed(1)}deg)`;
      }

      if (finished_ids.length > 0) {
        if (now - last_xp_pulse_ms.current > 140) {
          last_xp_pulse_ms.current = now;
          on_xp_pulse();
        }
        const done_set = new Set(finished_ids);
        set_xp_orbs((prev) => prev.filter((o) => !done_set.has(o.id)));
      }

      raf_id = requestAnimationFrame(animate);
    };

    raf_id = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf_id);
  }, [xp_orbs, on_xp_pulse]);

  useEffect(() => {
    let seq = 1;
    const timers: number[] = [];

    const push_chip = (
      kind: FloatingChip["kind"],
      text: string,
      anchor_burst?: { anchor: SparkBurst["anchor"]; color: SparkBurst["color"] }
    ) => {
      const id = seq++;
      const offset_x = ((id % 5) - 2) * 8;
      set_chips((prev) => [...prev.slice(-8), { id, kind, text, offset_x }]);
      timers.push(
        window.setTimeout(() => {
          set_chips((prev) => prev.filter((c) => c.id !== id));
        }, 1050)
      );

      if (anchor_burst) {
        const bid = seq++;
        set_bursts((prev) => [
          ...prev.slice(-5),
          { id: bid, anchor: anchor_burst.anchor, color: anchor_burst.color },
        ]);
        timers.push(
          window.setTimeout(() => {
            set_bursts((prev) => prev.filter((b) => b.id !== bid));
          }, 720)
        );
      }
    };

    const spawn_flying_xp_icons = (
      amount: number,
      source: string,
      world_x?: number,
      world_z?: number
    ) => {
      let sx = window.innerWidth * 0.5;
      let sy = window.innerHeight * 0.5;

      if (world_x !== undefined && world_z !== undefined) {
        const pt = project_world_to_screen(world_x, 0.9, world_z);
        if (pt.visible) {
          sx = pt.x;
          sy = pt.y;
        }
      } else if (source.startsWith("task_")) {
        sx = 120;
        sy = 165;
      } else if (source.startsWith("sell_")) {
        sx = window.innerWidth * 0.5;
        sy = window.innerHeight * 0.62;
      } else if (get_player_world_pos) {
        const p = get_player_world_pos();
        const pt = project_world_to_screen(p.x, 1.2, p.z);
        if (pt.visible) {
          sx = pt.x;
          sy = pt.y;
        }
      }

      const rect = xp_target_ref.current?.getBoundingClientRect();
      const tx = rect ? rect.left + 44 : 74;
      const ty = rect ? rect.top + rect.height * 0.5 : 35;

      const count = Math.min(8, Math.max(3, Math.ceil(amount / 18)));
      const now = performance.now();
      const batch: FlyingXpOrb[] = [];

      for (let i = 0; i < count; i += 1) {
        const id = seq++;
        const spread_angle = (Math.PI * 2 * i) / count + ((id % 7) - 3) * 0.14;
        const spread_r = 26 + (i % 3) * 14;
        const bx = sx + Math.cos(spread_angle) * spread_r;
        const by = sy + Math.sin(spread_angle) * spread_r - 12;

        // Ponto de controle lateral para desenhar um arco orgânico até o canto superior esquerdo.
        const mid_x = (bx + tx) * 0.5;
        const mid_y = (by + ty) * 0.5;
        const arc_bend = (i % 2 === 0 ? 1 : -1) * (35 + (i % 3) * 18);

        batch.push({
          id,
          start_x: sx,
          start_y: sy,
          burst_x: bx,
          burst_y: by,
          ctrl_x: mid_x + arc_bend,
          ctrl_y: Math.min(by, mid_y) - 42,
          target_x: tx,
          target_y: ty,
          spawn_ms: now + i * 52,
          duration_ms: 680 + (i % 3) * 70,
          spin_dir: i % 2 === 0 ? 1 : -1,
        });
      }

      set_xp_orbs((prev) => [...prev.slice(-24), ...batch]);
    };

    const off_money = event_bus.on("money_changed", ({ delta }) => {
      if (delta === 0) return;
      if (delta > 0) {
        on_money_pulse();
        push_chip("money_gain", `+$ ${delta.toLocaleString("pt-BR")}`, {
          anchor: "money",
          color: "green",
        });
      } else {
        push_chip("money_spend", `-$ ${Math.abs(delta).toLocaleString("pt-BR")}`);
      }
    });

    const off_xp = event_bus.on(
      "xp_gained",
      ({ amount, source, world_x, world_z }) => {
        if (amount <= 0) return;
        push_chip("xp", `+${amount} XP`);
        spawn_flying_xp_icons(amount, source, world_x, world_z);
      }
    );

    const off_level = event_bus.on("level_up", ({ level }) => {
      set_level_banner(level);
      const bid = seq++;
      set_bursts((prev) => [
        ...prev.slice(-5),
        { id: bid, anchor: "level", color: "gold" },
      ]);
      timers.push(
        window.setTimeout(() => {
          set_bursts((prev) => prev.filter((b) => b.id !== bid));
        }, 900),
        window.setTimeout(() => {
          set_level_banner((cur) => (cur === level ? null : cur));
        }, 2100)
      );
    });

    return () => {
      off_money();
      off_xp();
      off_level();
      for (const t of timers) window.clearTimeout(t);
    };
  }, [
    event_bus,
    on_money_pulse,
    on_xp_pulse,
    xp_target_ref,
    project_world_to_screen,
    get_player_world_pos,
  ]);

  return (
    <div className="hud-fx-layer" aria-hidden="true">
      {xp_orbs.map((orb) => (
        <span
          key={orb.id}
          ref={(el) => {
            if (el) orb_nodes_ref.current.set(orb.id, el);
            else orb_nodes_ref.current.delete(orb.id);
          }}
          className="hud-flying-xp-orb"
          style={{
            opacity: 0,
            transform: `translate3d(${orb.start_x}px, ${orb.start_y}px, 0) translate(-50%, -50%)`,
          }}
        >
          <StarXpIcon size={15} />
        </span>
      ))}

      {chips.map((c) => (
        <span
          key={c.id}
          className={`hud-float-chip is-${c.kind}`}
          style={{ marginLeft: `${c.offset_x}px` }}
        >
          {c.kind === "xp" && <StarXpIcon size={12} />}
          {c.text}
        </span>
      ))}

      {bursts.map((b) => (
        <div key={b.id} className={`hud-spark-burst anchor-${b.anchor}`}>
          {SPARK_VECTORS.map((v, i) => (
            <span
              key={i}
              className={`hud-spark-dot is-${b.color}`}
              style={
                {
                  "--dx": `${v.dx}px`,
                  "--dy": `${v.dy}px`,
                  animationDelay: `${v.delay}ms`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      ))}

      {level_banner !== null && (
        <div className="hud-levelup-banner">
          <StarXpIcon size={18} />
          <strong>Nível {level_banner}</strong>
        </div>
      )}
    </div>
  );
}
