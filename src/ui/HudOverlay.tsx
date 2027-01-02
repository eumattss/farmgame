import { useCallback, useEffect, useRef, useState } from "react";
import type { GameContext } from "../core/game_context";
import type { TimeSnapshot } from "../core/time_system";
import {
  SILO_UPGRADE_LEVELS,
} from "../data/buildings/building_catalog";
import {
  CROP_CATALOG,
  CROP_IDS,
} from "../data/crops/crop_catalog";
import { DEFAULT_GAME_CONFIG } from "../data/game_config";
import {
  get_total_xp_for_level,
  type LevelProgressInfo,
} from "../data/progression/progression_config";
import {
  get_unlock_requirement_label,
  MAX_UNLOCK_STAGE,
} from "../data/progression/unlock_stages";
import { VEHICLE_CATALOG } from "../data/vehicles/vehicle_catalog";
import type { LivestockSystem } from "../features/animals/livestock_system";
import type {
  AvailableStockInfo,
  MarketItemId,
  MarketSaleSystem,
} from "../features/economy/market_sale_system";
import type { TaskSystem } from "../features/progression/task_system";
import type { VehicleSystem } from "../features/vehicles/vehicle_system";
import type { WorkerSystem } from "../features/workers/worker_system";
import type {
  InteractionController,
  InteractionUiSnapshot,
} from "../features/world/interaction_controller";
import type { WorldGrid } from "../features/world/world_grid";
import {
  ShopCornerIcon,
  StorageHudIcon,
  WorkersCornerIcon,
} from "./BuildShopIcons";
import { BuildShopPanel } from "./BuildShopPanel";
import { FarmStatusModal } from "./FarmStatusModal";
import { HudFeedbackLayer } from "./HudFeedbackLayer";
import { MicroTasksWidget } from "./MicroTasksWidget";
import { RadialActionWheel } from "./RadialActionWheel";
import { RoadsideStallModal } from "./RoadsideStallModal";
import { StorageModal } from "./StorageModal";
import { VehicleRadialWheel } from "./VehicleRadialWheel";
import { VirtualJoystick } from "./VirtualJoystick";
import { WorkersModal } from "./WorkersModal";
import "./hud.css";
import "./hud_rural_theme.css";

interface HudOverlayProps {
  readonly context: GameContext;
  readonly world_grid: WorldGrid;
  readonly market_sale: MarketSaleSystem;
  readonly task_system: TaskSystem;
  readonly worker_system: WorkerSystem;
  readonly vehicle_system: VehicleSystem;
  readonly livestock_system: LivestockSystem;
  readonly interaction: InteractionController;
  readonly on_dev_mature_all?: () => number;
  readonly on_dev_test_farm?: () => void;
  readonly project_world_to_screen: (
    wx: number,
    wy: number,
    wz: number
  ) => { x: number; y: number; visible: boolean };
  readonly get_player_world_pos?: () => { x: number; z: number };
  readonly on_virtual_move?: (x: number, z: number, sprint: boolean) => void;
}

function format_clock(hour: number, minute: number): string {
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function BillIcon() {
  return (
    <svg
      className="hud-bill-icon"
      viewBox="0 0 28 18"
      width="24"
      height="16"
      aria-hidden="true"
    >
      <rect x="1" y="1" width="26" height="16" rx="3" fill="#3a9d5d" stroke="#22683b" strokeWidth="1.8" />
      <rect x="4" y="4" width="20" height="10" rx="1.5" fill="none" stroke="#a7f3c0" strokeWidth="1.2" />
      <circle cx="14" cy="9" r="3.2" fill="#d4fce2" />
    </svg>
  );
}

export function HudOverlay({
  context,
  world_grid,
  market_sale,
  task_system,
  worker_system,
  vehicle_system,
  livestock_system,
  interaction,
  on_dev_mature_all,
  on_dev_test_farm,
  project_world_to_screen,
  get_player_world_pos,
  on_virtual_move,
}: HudOverlayProps) {
  const [dev_open, set_dev_open] = useState<boolean>(false);
  const [is_touch_device, set_is_touch_device] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia?.("(pointer: coarse)").matches ||
        "ontouchstart" in window
      : false
  );
  const [is_portrait, set_is_portrait] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.innerHeight > window.innerWidth
      : false
  );
  const [portrait_dismissed, set_portrait_dismissed] = useState<boolean>(false);
  const [is_fullscreen, set_is_fullscreen] = useState<boolean>(false);

  const try_enter_landscape_fullscreen = useCallback(() => {
    const enter = async () => {
      try {
        if (
          !document.fullscreenElement &&
          typeof document.documentElement.requestFullscreen === "function"
        ) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        // Ignora bloqueio de fullscreen em navegadores restritivos (ex.: iOS Safari).
      }
      try {
        const ori = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (typeof ori?.lock === "function") {
          await ori.lock("landscape");
        }
      } catch {
        // Alguns navegadores móveis exigem rotação física do aparelho.
      }
    };
    void enter();
  }, []);
  const [money_pulse, set_money_pulse] = useState<number>(0);
  const [xp_pulse, set_xp_pulse] = useState<number>(0);
  const [money, set_money] = useState<number>(() => context.game_state.get_money());
  const trigger_money_pulse = useCallback(
    () => set_money_pulse((v) => v + 1),
    []
  );
  const trigger_xp_pulse = useCallback(() => set_xp_pulse((v) => v + 1), []);
  const [level_info, set_level_info] = useState<LevelProgressInfo>(() =>
    context.game_state.get_level_progress()
  );
  const [stock_ver, set_stock_ver] = useState<number>(0);
  const [task_ver, set_task_ver] = useState<number>(0);
  const [worker_ver, set_worker_ver] = useState<number>(0);
  const [vehicle_ver, set_vehicle_ver] = useState<number>(0);
  const [livestock_ver, set_livestock_ver] = useState<number>(0);
  const [time, set_time] = useState<TimeSnapshot>(() =>
    context.time_system.get_snapshot()
  );
  const [ui, set_ui] = useState<InteractionUiSnapshot>(() =>
    interaction.get_ui_snapshot()
  );
  const [show_fps, set_show_fps] = useState<boolean>(false);
  const fps_ref = useRef<HTMLSpanElement | null>(null);
  const xp_pill_ref = useRef<HTMLButtonElement | null>(null);
  const zone_pin_ref = useRef<HTMLDivElement | null>(null);
  const building_pin_ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const off_money = context.event_bus.on("money_changed", ({ balance }) => {
      set_money(balance);
    });
    const off_xp = context.event_bus.on("xp_gained", () => {
      set_level_info(context.game_state.get_level_progress());
    });
    const bump_stock = () => set_stock_ver((v) => v + 1);
    const off_stage = context.event_bus.on("stage_unlocked", bump_stock);
    const off_weekly = context.event_bus.on("weekly_rank_up", bump_stock);
    const off_inv = context.event_bus.on("inventory_changed", bump_stock);
    const off_building = context.event_bus.on("building_placed", bump_stock);
    const off_tile = context.event_bus.on("tile_updated", bump_stock);
    const off_tasks = task_system.subscribe(() => set_task_ver((v) => v + 1));
    const off_workers = worker_system.subscribe(() =>
      set_worker_ver((v) => v + 1)
    );
    const off_vehicles = vehicle_system.subscribe(() =>
      set_vehicle_ver((v) => v + 1)
    );
    const off_livestock = livestock_system.subscribe(() =>
      set_livestock_ver((v) => v + 1)
    );
    const off_time = context.event_bus.on("time_updated", (snapshot) => {
      set_time(snapshot);
    });
    const off_ui = interaction.subscribe_ui(set_ui);
    const on_key_down = (event: KeyboardEvent) => {
      if (event.code === "F3") {
        event.preventDefault();
        set_show_fps((prev) => !prev);
      }
    };
    const on_pointer_down = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        set_is_touch_device(true);
      }
    };
    const on_fullscreen_change = () => {
      set_is_fullscreen(Boolean(document.fullscreenElement));
    };
    const sync_orientation = () => {
      const portrait = window.innerHeight > window.innerWidth;
      set_is_portrait(portrait);
      if (!portrait) {
        set_portrait_dismissed(false);
      }
    };
    window.addEventListener("keydown", on_key_down);
    window.addEventListener("pointerdown", on_pointer_down, { passive: true });
    window.addEventListener("resize", sync_orientation);
    window.addEventListener("orientationchange", sync_orientation);
    document.addEventListener("fullscreenchange", on_fullscreen_change);

    // Em PWA mobile instalado (display-mode: fullscreen/standalone), tenta travar paisagem na inicialização.
    if (
      typeof window !== "undefined" &&
      (window.matchMedia?.("(display-mode: fullscreen)").matches ||
        window.matchMedia?.("(display-mode: standalone)").matches)
    ) {
      const ori = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (typeof ori?.lock === "function") {
        void ori.lock("landscape").catch(() => {});
      }
    }
    return () => {
      off_money();
      off_xp();
      off_stage();
      off_weekly();
      off_inv();
      off_building();
      off_tile();
      off_tasks();
      off_workers();
      off_vehicles();
      off_livestock();
      off_time();
      off_ui();
      window.removeEventListener("keydown", on_key_down);
      window.removeEventListener("pointerdown", on_pointer_down);
      window.removeEventListener("resize", sync_orientation);
      window.removeEventListener("orientationchange", sync_orientation);
      document.removeEventListener("fullscreenchange", on_fullscreen_change);
    };
  }, [context, interaction, task_system, worker_system, vehicle_system, livestock_system]);

  // Atualiza posição 3D->2D do Status Rápido do Campo ou Silo via DOM ref (zero re-render).
  const inspected_zone = ui.inspected_zone;
  const inspected_building = ui.inspected_building;
  useEffect(() => {
    const target =
      ui.mode !== "play"
        ? null
        : inspected_zone
          ? {
              ref: zone_pin_ref,
              x: inspected_zone.center_x,
              y: 0.9,
              z: inspected_zone.center_z,
            }
          : inspected_building
            ? {
                ref: building_pin_ref,
                x: inspected_building.center_x,
                y: inspected_building.pin_height,
                z: inspected_building.center_z,
              }
            : null;
    if (!target) return;
    let raf_id = 0;
    const sync_pin = () => {
      const el = target.ref.current;
      if (el) {
        const pt = project_world_to_screen(target.x, target.y, target.z);
        if (pt.visible) {
          const x = Math.min(Math.max(100, pt.x), window.innerWidth - 100);
          const y = Math.min(Math.max(78, pt.y), window.innerHeight - 135);
          el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
          el.style.opacity = "1";
        } else {
          el.style.opacity = "0";
        }
      }
      raf_id = requestAnimationFrame(sync_pin);
    };
    raf_id = requestAnimationFrame(sync_pin);
    return () => cancelAnimationFrame(raf_id);
  }, [inspected_zone, inspected_building, ui.mode, project_world_to_screen]);

  useEffect(() => {
    if (!show_fps) return;
    let frames = 0;
    let last_mark = performance.now();
    let raf_id = 0;
    const sample = (now: number) => {
      frames += 1;
      const elapsed = now - last_mark;
      if (elapsed >= 500) {
        if (fps_ref.current) {
          fps_ref.current.textContent = `${Math.round((frames * 1000) / elapsed)} FPS`;
        }
        frames = 0;
        last_mark = now;
      }
      raf_id = requestAnimationFrame(sample);
    };
    raf_id = requestAnimationFrame(sample);
    return () => cancelAnimationFrame(raf_id);
  }, [show_fps]);

  void stock_ver;
  void task_ver;
  void worker_ver;
  void vehicle_ver;
  void livestock_ver;
  const active_tasks = task_system.get_active_tasks();
  const workers = worker_system.get_workers();
  const max_worker_slots = world_grid.get_total_worker_slots();
  const implement_levels = vehicle_system.get_implement_levels();
  const vehicle_levels = {
    golf_cart: vehicle_system.get_vehicle_level("golf_cart"),
    tractor: vehicle_system.get_vehicle_level("tractor"),
    harvester: vehicle_system.get_vehicle_level("harvester"),
  } as const;
  const worker_houses = world_grid
    .get_placed_buildings()
    .filter((b) => b.building_id === "farm_house");
  const has_garage = world_grid
    .get_placed_buildings()
    .some((b) => b.building_id === "garage");
  const silo_level = world_grid.get_silo_level();
  const coop_snapshot = livestock_system.get_all_snapshots()[0] ?? null;
  const coop_level = coop_snapshot?.level ?? 0;
  const next_silo_def =
    silo_level >= 1 && silo_level < SILO_UPGRADE_LEVELS.length
      ? SILO_UPGRADE_LEVELS[silo_level]!
      : null;
  const used_vehicle_slots = vehicle_system.get_used_garage_slots();
  const max_vehicle_slots = world_grid.get_total_vehicle_slots();
  const active_vehicle = vehicle_system.get_player_vehicle();
  const nearby_vehicle = ui.nearby_vehicle;
  const farm_status = ui.status_modal_open
    ? task_system.get_farm_status()
    : null;
  const selected_plot = ui.selected_plot;
  const can_afford_plot = selected_plot
    ? money >= ui.next_land_deed_cost
    : false;
  const stock_by_item: Record<MarketItemId, AvailableStockInfo> = {
    hay: market_sale.get_available_stock("hay"),
    corn: market_sale.get_available_stock("corn"),
    wheat: market_sale.get_available_stock("wheat"),
    soy: market_sale.get_available_stock("soy"),
    egg: market_sale.get_available_stock("egg"),
  };
  const total_harvest = context.game_state.get_total_stored_items();
  const total_cap = context.game_state.get_storage_capacity();
  const unlock_stage = context.game_state.get_unlock_stage();
  const global_stock_by_item: Record<MarketItemId, number> = {
    hay: context.game_state.get_item_amount("hay"),
    corn: context.game_state.get_item_amount("corn"),
    wheat: context.game_state.get_item_amount("wheat"),
    soy: context.game_state.get_item_amount("soy"),
    egg: context.game_state.get_item_amount("egg"),
  };
  const storage_ratio = total_harvest / Math.max(1, total_cap);
  const storage_state_class =
    storage_ratio >= 1 ? "is-full" : storage_ratio >= 0.8 ? "is-near-full" : "";

  const zone_progress_pct = inspected_zone
    ? Math.round(
        ((inspected_zone.planted_count + inspected_zone.ready_count * 0.5) /
          Math.max(1, inspected_zone.total_tiles)) *
          100
      )
    : 0;

  return (
    <div
      className="hud-overlay"
      onMouseDown={(e) => {
        if (
          e.target instanceof Element &&
          e.target.closest("button, [role='button']")
        ) {
          e.preventDefault();
        }
      }}
    >
      {/* Topo esquerdo: Nível redondo + Barra XP gorda (sem card) + Relógio limpo (só 1× e 2×) */}
      <div className="hud-group hud-group-left">
        <button
          ref={xp_pill_ref}
          key={`xp-${xp_pulse}`}
          type="button"
          className={`hud-level-clean ${
            ui.status_modal_open ? "is-active" : ""
          } ${xp_pulse > 0 ? "is-pulsing" : ""}`}
          onClick={() => interaction.toggle_status_modal()}
          title="Status da Fazenda"
        >
          <span className={`hud-level-circle tier-${level_info.tier}`}>
            {level_info.level}
          </span>
          <div className="hud-xp-bar-fat" aria-label="XP">
            <div
              className="hud-xp-fill-fat"
              style={{ width: `${Math.round(level_info.ratio * 100)}%` }}
            />
            <span className="hud-xp-bar-text">
              {level_info.progress_in_level}/{level_info.required_for_next}
            </span>
          </div>
        </button>

        <div className="hud-clock-clean">
          <span className="hud-day-clean">Dia {time.day}</span>
          <strong className="hud-clock-time">
            {format_clock(time.hour, time.minute)}
          </strong>
          <div className="hud-speed-clean" role="group" aria-label="Velocidade">
            {([1, 2] as const).map((speed) => (
              <button
                key={speed}
                type="button"
                className={`hud-speed-chip ${!time.paused && time.speed === speed ? "is-active" : ""}`}
                onClick={() => {
                  context.time_system.set_paused(false);
                  context.time_system.set_speed(speed);
                }}
              >
                {speed}×
              </button>
            ))}
          </div>
          {is_touch_device && typeof document.documentElement.requestFullscreen === "function" && (
            <button
              type="button"
              className={`hud-fullscreen-btn ${is_fullscreen ? "is-active" : ""}`}
              title={is_fullscreen ? "Sair da tela cheia" : "Tela cheia"}
              aria-label="Alternar tela cheia"
              onClick={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => {});
                } else {
                  try_enter_landscape_fullscreen();
                }
              }}
            >
              {is_fullscreen ? "⤢" : "⛶"}
            </button>
          )}
        </div>
      </div>

      {/* Topo direito: Silo + Dinheiro em acabamento tátil */}
      <div className="hud-group hud-group-right">
        {show_fps && (
          <span ref={fps_ref} className="hud-fps-badge">
            -- FPS
          </span>
        )}

        <button
          type="button"
          className={`hud-storage-clean ${storage_state_class} ${
            ui.storage_modal_open ? "is-active" : ""
          }`}
          onClick={() => interaction.toggle_storage_modal()}
          title={`Armazenamento Geral: ${total_harvest}/${total_cap} un`}
          aria-label="Armazenamento Geral"
        >
          <StorageHudIcon size={26} />
          <div className="hud-storage-bar-fat">
            <div
              className="hud-storage-bar-fill"
              style={{
                width: `${Math.min(100, Math.round((total_harvest / Math.max(1, total_cap)) * 100))}%`,
              }}
            />
          </div>
        </button>

        <div
          key={`money-${money_pulse}`}
          className={`hud-money-clean ${money_pulse > 0 ? "is-pulsing" : ""}`}
        >
          <BillIcon />
          <strong className="hud-money-clean-value">
            $ {money.toLocaleString("pt-BR")}
          </strong>
        </div>
      </div>

      <HudFeedbackLayer
        event_bus={context.event_bus}
        on_money_pulse={trigger_money_pulse}
        on_xp_pulse={trigger_xp_pulse}
        xp_target_ref={xp_pill_ref}
        project_world_to_screen={project_world_to_screen}
        get_player_world_pos={get_player_world_pos}
      />

      {ui.toast && <div className="hud-toast">{ui.toast}</div>}

      {/* Barra DEV discreta no canto inferior esquerdo (somente em ambiente DEV) */}
      {import.meta.env.DEV && !is_touch_device && (
        <div className="hud-dev-dock">
          <div className={`hud-pill hud-dev-pill ${dev_open ? "is-open" : ""}`}>
            <button
              type="button"
              className={`hud-dev-toggle ${dev_open ? "is-active" : ""}`}
              onClick={() => set_dev_open((v) => !v)}
              title="Ferramentas rápidas de teste (somente DEV)"
            >
              DEV
            </button>
            {dev_open && (
              <div className="hud-dev-actions">
                <button
                  type="button"
                  className="hud-dev-btn"
                  onClick={() =>
                    context.game_state.add_money(100_000, "dev_test_money")
                  }
                >
                  +$ 100k
                </button>
                <button
                  type="button"
                  className="hud-dev-btn"
                  onClick={() => {
                    context.game_state.add_xp(
                      Math.max(1, level_info.next_level_xp - level_info.xp),
                      "dev_level_up"
                    );
                  }}
                >
                  +1 Nv.
                </button>
                <button
                  type="button"
                  className="hud-dev-btn"
                  disabled={unlock_stage >= MAX_UNLOCK_STAGE}
                  onClick={() => {
                    context.game_state.unlock_stage_up_to(MAX_UNLOCK_STAGE);
                    const lv7_xp = get_total_xp_for_level(7);
                    if (level_info.xp < lv7_xp) {
                      context.game_state.add_xp(
                        lv7_xp - level_info.xp,
                        "dev_max_level"
                      );
                    }
                  }}
                >
                  Liberar Tudo
                </button>
                {on_dev_mature_all && (
                  <button
                    type="button"
                    className="hud-dev-btn"
                    onClick={() => on_dev_mature_all()}
                    title="Amadurecer todas as plantações do mapa"
                  >
                    Madurar
                  </button>
                )}
                {on_dev_test_farm && (
                  <button
                    type="button"
                    className="hud-dev-btn"
                    onClick={() => on_dev_test_farm()}
                    title="Montar Fazenda Teste"
                  >
                    Fazenda Teste
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Micro-tarefas / Trilha em 4 Atos + Contratos Infinitos */}
      {ui.mode === "play" && (
        <MicroTasksWidget
          tasks={active_tasks}
          on_claim={(task_id) => task_system.claim_task(task_id)}
          on_skip={(task_id) => task_system.skip_contract(task_id)}
        />
      )}

      {/* Joystick virtual analógico no canto inferior esquerdo (mobile: Modo Jogar e Modo Construção c/ loja fechada) */}
      {is_touch_device &&
        on_virtual_move &&
        (ui.mode === "play" || (ui.mode === "build" && !ui.shop_drawer_open)) &&
        !ui.stall_modal_open &&
        !ui.status_modal_open &&
        !ui.workers_modal_open &&
        !ui.storage_modal_open &&
        !selected_plot &&
        !ui.pending_demolish && (
          <VirtualJoystick
            driving={active_vehicle !== null}
            on_move={on_virtual_move}
          />
        )}

      {/* Aviso de orientação horizontal em dispositivos móveis (PWA / navegador) */}
      {is_touch_device && is_portrait && !portrait_dismissed && (
        <div
          className="hud-rotate-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Gire para a horizontal"
        >
          <div className="ui-panel hud-rotate-card">
            <div className="hud-rotate-phone-icon" aria-hidden="true">
              <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
                <rect
                  x="19"
                  y="10"
                  width="26"
                  height="44"
                  rx="5"
                  fill="#fff9ec"
                  stroke="#5a361a"
                  strokeWidth="3"
                />
                <circle cx="32" cy="47" r="2.5" fill="#7c4f2b" />
                <path
                  d="M49 20C54 26 54 36 49 42M49 42L46 36M49 42L55 39"
                  stroke="#4d8f34"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <strong>Gire o celular para a horizontal</strong>
            <p>
              Game Fazenda foi pensado para jogar deitado, com mais visão da
              lavoura e controles confortáveis.
            </p>
            <div className="hud-rotate-actions">
              <button
                type="button"
                className="ui-btn ui-btn-primary"
                onClick={try_enter_landscape_fullscreen}
              >
                Tela Cheia Horizontal
              </button>
              <button
                type="button"
                className="ui-btn"
                onClick={() => set_portrait_dismissed(true)}
              >
                Continuar assim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Painel interativo ancorado em 3D sobre o Campo (Botão Direito) */}
      {inspected_zone && ui.mode === "play" && !selected_plot && (
        <div
          ref={zone_pin_ref}
          className="hud-field-pin is-interactive"
          role="dialog"
          aria-label={inspected_zone.label}
        >
          <div className="hud-field-pin-head">
            <strong>{inspected_zone.label}</strong>
            <span className="hud-pin-phase">{inspected_zone.phase_label}</span>
          </div>
          <div className="hud-field-pin-bar">
            <div
              className="hud-field-pin-fill"
              style={{ width: `${Math.min(100, zone_progress_pct)}%` }}
            />
          </div>
          <div className="hud-field-pin-stats">
            <span>{inspected_zone.total_tiles} m²</span>
            {inspected_zone.raw_count > 0 && (
              <span>Não arado {inspected_zone.raw_count}</span>
            )}
            {inspected_zone.planted_count > 0 && (
              <span>
                Plantado {inspected_zone.planted_count}
              </span>
            )}
            {inspected_zone.sprinkler_count > 0 ? (
              <span>
                Irrigado {inspected_zone.sprinkler_count}/{inspected_zone.total_tiles}
              </span>
            ) : (
              <span className="is-ready">Sem irrigador</span>
            )}
            {inspected_zone.fertilized_count > 0 && (
              <span>Adubado {inspected_zone.fertilized_count}</span>
            )}
            {inspected_zone.ready_count > 0 && (
              <span className="is-ready">
                Maduro {inspected_zone.ready_count}/{inspected_zone.planted_count}
              </span>
            )}
          </div>
          <div className="hud-pin-controls">
            <div className="hud-pin-btn-row" role="group" aria-label="Cultura do campo">
              {CROP_IDS.map((cid) => {
                const cdef = CROP_CATALOG[cid];
                const locked = unlock_stage < cdef.unlock_stage;
                return (
                  <button
                    key={cid}
                    type="button"
                    disabled={locked}
                    className={`worker-mini-btn ${
                      inspected_zone.assigned_crop === cid ? "is-active" : ""
                    }`}
                    onClick={() =>
                      interaction.set_zone_crop(inspected_zone.id, cid)
                    }
                    title={
                      locked
                        ? `${cdef.name}: ${get_unlock_requirement_label(cdef.unlock_stage)}`
                        : `Definir ${cdef.name} para ${inspected_zone.label}`
                    }
                  >
                    {cdef.name}
                  </button>
                );
              })}
            </div>
            <div className="hud-pin-btn-row">
              <button
                type="button"
                className={`worker-mini-btn ${
                  inspected_zone.auto_replant ? "is-active" : ""
                }`}
                onClick={() =>
                  interaction.toggle_zone_auto_replant(inspected_zone.id)
                }
              >
                {inspected_zone.auto_replant ? "Replantio: Auto" : "Replantio: Manual"}
              </button>
              <button
                type="button"
                className={`worker-mini-btn ${
                  inspected_zone.auto_fertilize ? "is-active" : ""
                }`}
                onClick={() =>
                  interaction.toggle_zone_auto_fertilize(inspected_zone.id)
                }
                title="Permite que os Peões Rurais adubem este campo automaticamente"
              >
                {inspected_zone.auto_fertilize ? "Adubo: Auto" : "Adubo: Manual"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Status ancorado em 3D sobre Prédios, Galinheiro e Silo */}
      {inspected_building && ui.mode === "play" && !selected_plot && (
        <div
          ref={building_pin_ref}
          className={`hud-field-pin ${
            (inspected_building.building_id === "silo" && next_silo_def) ||
            inspected_building.livestock !== null
              ? "is-interactive"
              : ""
          }`}
          role="dialog"
          aria-label={inspected_building.name}
        >
          <div className="hud-field-pin-head">
            <strong>{inspected_building.name}</strong>
            <span>
              {inspected_building.width}×{inspected_building.height} m
            </span>
          </div>
          {inspected_building.livestock ? (() => {
            const live =
              livestock_system.get_snapshot(inspected_building.instance_id) ??
              inspected_building.livestock;
            const feed_in_stock = context.game_state.get_item_amount(live.feed_crop);
            const can_feed =
              feed_in_stock > 0 && live.feed_stored < live.feed_capacity;
            const can_collect = live.ready_output > 0;
            const next_lv = live.next_level_def;
            const upgrade_locked =
              next_lv !== null && unlock_stage < next_lv.unlock_stage;
            const can_upgrade =
              next_lv !== null && !upgrade_locked && money >= next_lv.cost;
            const status_text =
              live.state === "ready_full"
                ? "Cesta cheia · Recolha!"
                : live.state === "producing"
                  ? `Produzindo (${Math.round(live.cycle_ratio * 100)}%)`
                  : `Sem ${live.feed_crop_name}`;

            return (
              <>
                <div className="hud-field-pin-bar">
                  <div
                    className="hud-field-pin-fill"
                    style={{
                      width: `${
                        live.state === "ready_full"
                          ? 100
                          : Math.round(live.cycle_ratio * 100)
                      }%`,
                    }}
                  />
                </div>
                <div className="hud-field-pin-stats">
                  <span>{status_text}</span>
                  <span>
                    Cocho: {live.feed_stored}/{live.feed_capacity} {live.feed_crop_name}
                  </span>
                  <span className={can_collect ? "is-ready" : ""}>
                    Cesta: {live.ready_output}/{live.output_capacity}{" "}
                    {live.output_product_name}
                  </span>
                </div>
                <div className="hud-pin-controls">
                  <div className="hud-pin-btn-row">
                    <button
                      type="button"
                      className={`worker-mini-btn ${can_feed ? "is-active" : ""}`}
                      disabled={!can_feed}
                      onClick={() =>
                        interaction.feed_livestock_from_ui(live.instance_id)
                      }
                      title={`Seu estoque: ${feed_in_stock} ${live.feed_crop_name}`}
                    >
                      Alimentar ({feed_in_stock} {live.feed_crop_name})
                    </button>
                    <button
                      type="button"
                      className={`worker-mini-btn ${
                        can_collect ? "is-gold-action" : ""
                      }`}
                      disabled={!can_collect}
                      onClick={() =>
                        interaction.collect_livestock_from_ui(live.instance_id)
                      }
                    >
                      {can_collect
                        ? `Recolher +${live.ready_output} ${live.output_product_name}`
                        : `Sem ${live.output_product_name}`}
                    </button>
                  </div>
                  {next_lv && (
                    <button
                      type="button"
                      className="worker-mini-btn is-active"
                      disabled={!can_upgrade}
                      title={
                        upgrade_locked
                          ? get_unlock_requirement_label(next_lv.unlock_stage)
                          : `Evoluir para ${next_lv.name} (${next_lv.output_per_cycle} ${live.output_product_name}/ciclo)`
                      }
                      onClick={() =>
                        interaction.upgrade_livestock_from_ui(live.instance_id)
                      }
                    >
                      {upgrade_locked
                        ? `Nv.${next_lv.level} (Via Missão)`
                        : `Melhorar Nv.${next_lv.level} (${next_lv.output_per_cycle} ${live.output_product_name}) · $ ${next_lv.cost.toLocaleString("pt-BR")}`}
                    </button>
                  )}
                </div>
              </>
            );
          })() : inspected_building.building_id === "silo" ? (
            <>
              <div className="hud-field-pin-stats">
                <span>
                  Total {total_harvest}/{total_cap} un
                </span>
              </div>
              {next_silo_def && (
                <div className="hud-pin-controls">
                  <button
                    type="button"
                    className="worker-mini-btn is-active"
                    disabled={
                      unlock_stage < next_silo_def.unlock_stage ||
                      money < next_silo_def.cost
                    }
                    title={
                      unlock_stage < next_silo_def.unlock_stage
                        ? get_unlock_requirement_label(next_silo_def.unlock_stage)
                        : undefined
                    }
                    onClick={() => interaction.upgrade_silo_from_ui()}
                  >
                    {unlock_stage < next_silo_def.unlock_stage
                      ? `Nv.${next_silo_def.level} (Via Missão)`
                      : `Melhorar Nv.${next_silo_def.level} (${
                          DEFAULT_GAME_CONFIG.base_storage_capacity +
                          next_silo_def.storage_bonus
                        } un) · $ ${next_silo_def.cost.toLocaleString("pt-BR")}`}
                  </button>
                </div>
              )}
            </>
          ) : inspected_building.worker_slots > 0 ? (
            <div className="hud-field-pin-stats">
              <span>+{inspected_building.worker_slots} vagas equipe</span>
              <span>+{inspected_building.beauty_score} Status</span>
            </div>
          ) : inspected_building.vehicle_slots > 0 ? (
            <div className="hud-field-pin-stats">
              <span>+{inspected_building.vehicle_slots} vagas veículos</span>
              <span>+{inspected_building.beauty_score} Status</span>
            </div>
          ) : (
            <div className="hud-field-pin-stats">
              <span>Decoração · +{inspected_building.beauty_score} Status</span>
            </div>
          )}
        </div>
      )}

      {/* Seletor compacto de semente acima da Roleta (quando clicado no miolo em Semear) */}
      {ui.seed_menu_open && ui.mode === "play" && !selected_plot && (
        <div
          className="hud-dropdown hud-seed-popover"
          role="menu"
          aria-label="Selecionar Semente"
        >
          {CROP_IDS.map((cid) => {
            const def = CROP_CATALOG[cid];
            const is_current = ui.selected_crop === cid;
            const is_locked = unlock_stage < def.unlock_stage;
            return (
              <button
                key={cid}
                type="button"
                role="menuitem"
                disabled={is_locked}
                className={`hud-dropdown-item ${is_current ? "is-selected" : ""} ${
                  is_locked ? "is-locked" : ""
                }`}
                title={is_locked ? get_unlock_requirement_label(def.unlock_stage) : undefined}
                onClick={() => interaction.select_crop(cid)}
              >
                <strong>{def.name}</strong>
                <span>
                  {is_locked
                    ? "Via Missão"
                    : `$ ${def.seed_cost} · ${Math.floor(def.grow_seconds / 60)}m${String(def.grow_seconds % 60).padStart(2, "0")}`}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Prompt compacto [E] ao encostar em um veículo ou no Silo da Cooperativa */}
      {ui.mode === "play" &&
        !active_vehicle &&
        nearby_vehicle &&
        !ui.stall_modal_open &&
        !ui.status_modal_open &&
        !ui.workers_modal_open &&
        !ui.storage_modal_open &&
        !selected_plot && (
          <button
            type="button"
            className="vehicle-enter-prompt"
            onClick={() => interaction.request_toggle_vehicle()}
          >
            <span className="vehicle-key-cap">E</span>
            <span>Dirigir {VEHICLE_CATALOG[nearby_vehicle.kind].name}</span>
          </button>
        )}

      {ui.mode === "play" &&
        ui.near_trade_silo &&
        !(nearby_vehicle && !active_vehicle) &&
        !ui.stall_modal_open &&
        !ui.status_modal_open &&
        !ui.workers_modal_open &&
        !ui.storage_modal_open &&
        !selected_plot && (
          <button
            type="button"
            className="vehicle-enter-prompt"
            onClick={() => interaction.toggle_sell_modal()}
          >
            {!active_vehicle && <span className="vehicle-key-cap">E</span>}
            <span>
              Vender no Silo
              {total_harvest > 0 ? ` (${total_harvest} un)` : ""}
            </span>
          </button>
        )}

      {/* Área inferior central: NO MÁXIMO 1 bloco ativo */}
      {ui.pending_demolish ? (
        <div
          className="ui-panel hud-bottom-panel hud-dialog-row"
          role="dialog"
          aria-label="Confirmar Demolição"
        >
          <div className="hud-dialog-text">
            <span className="hud-dialog-kicker">Demolir</span>
            <strong>{ui.pending_demolish.name}</strong>
            <small>Reembolso $ {ui.pending_demolish.refund.toLocaleString("pt-BR")}</small>
          </div>
          <div className="hud-dialog-actions">
            <button
              type="button"
              className="ui-btn ui-btn-danger"
              onClick={() => interaction.confirm_pending_demolish()}
            >
              Demolir (+$ {ui.pending_demolish.refund})
            </button>
            <button
              type="button"
              className="ui-btn"
              onClick={() => interaction.cancel_pending_demolish()}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : farm_status ? (
        <FarmStatusModal
          status={farm_status}
          on_close={() => interaction.close_panels()}
        />
      ) : ui.storage_modal_open ? (
        <StorageModal
          total_used={total_harvest}
          total_cap={total_cap}
          stock_by_item={global_stock_by_item}
          silo_level={silo_level}
          unlock_stage={unlock_stage}
          money={money}
          on_upgrade_silo={() => interaction.upgrade_silo_from_ui()}
          on_close={() => interaction.close_panels()}
        />
      ) : ui.workers_modal_open ? (
        <WorkersModal
          workers={workers}
          houses={worker_houses}
          zones={interaction.get_all_zone_summaries()}
          max_slots={max_worker_slots}
          daily_wages={worker_system.get_total_daily_wages()}
          money={money}
          unlock_stage={unlock_stage}
          on_hire={(role, house_id) => interaction.hire_worker(role, house_id)}
          on_fire={(id) => interaction.fire_worker(id)}
          on_assign_zone={(id, zid) =>
            interaction.set_worker_assigned_zone(id, zid)
          }
          on_toggle_auto_plant={(id) => interaction.toggle_worker_auto_plant(id)}
          on_close={() => interaction.close_panels()}
        />
      ) : ui.stall_modal_open ? (
        <RoadsideStallModal
          stock_by_item={stock_by_item}
          featured_item={market_sale.get_featured_item()}
          unlock_stage={unlock_stage}
          get_effective_price={(id) =>
            market_sale.get_effective_item_sell_price(id)
          }
          on_sell_item={(id) => interaction.sell_item_at_stall(id)}
          on_sell_all={() => interaction.sell_all_at_stall()}
          on_close={() => interaction.close_panels()}
        />
      ) : selected_plot ? (
        <div className="ui-panel hud-bottom-panel hud-dialog-row">
          <div className="hud-dialog-text">
            <span className="hud-dialog-kicker">Título de Terra</span>
            <strong>{selected_plot.name}</strong>
            <small>
              {selected_plot.width}×{selected_plot.height} m
            </small>
          </div>
          <div className="hud-dialog-actions">
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              disabled={!can_afford_plot}
              onClick={() => interaction.purchase_selected_plot()}
            >
              Adquirir ($ {ui.next_land_deed_cost.toLocaleString("pt-BR")})
            </button>
            <button
              type="button"
              className="ui-btn"
              onClick={() => interaction.close_panels()}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : ui.mode === "build" ? (
        <BuildShopPanel
          active_tool={ui.build_tool}
          build_rotation={ui.build_rotation}
          moving_building_name={ui.moving_building_name}
          pending_build={ui.pending_build}
          is_touch_device={is_touch_device}
          drawer_open={ui.shop_drawer_open}
          money={money}
          unlock_stage={unlock_stage}
          next_land_deed_cost={ui.next_land_deed_cost}
          has_garage={has_garage}
          house_count={worker_houses.length}
          silo_level={silo_level}
          coop_level={coop_level}
          vehicle_levels={vehicle_levels}
          implement_levels={implement_levels}
          used_vehicle_slots={used_vehicle_slots}
          max_vehicle_slots={max_vehicle_slots}
          on_select_tool={(tool, close_drawer) =>
            interaction.set_build_tool(tool, close_drawer)
          }
          on_upgrade_silo={() => interaction.upgrade_silo_from_ui()}
          on_upgrade_coop={() => interaction.upgrade_livestock_from_ui()}
          on_buy_vehicle={(kind) => interaction.purchase_vehicle_from_shop(kind)}
          on_buy_implement={(id) => interaction.purchase_implement_from_shop(id)}
          on_rotate_building={() => interaction.rotate_build_tool()}
          on_confirm_pending_build={() => interaction.confirm_pending_build()}
          on_cancel_pending_build={() => interaction.cancel_pending_build()}
          on_activate_move={() => interaction.activate_move_mode()}
          on_activate_demolish={() => interaction.activate_demolish_mode()}
          on_toggle_drawer={() => interaction.toggle_shop_drawer()}
          on_close_shop={() => interaction.set_mode("play")}
        />
      ) : active_vehicle &&
        (active_vehicle.kind === "tractor" ||
          active_vehicle.kind === "harvester") ? (
        <VehicleRadialWheel
          vehicle={active_vehicle}
          implement_levels={implement_levels}
          selected_crop={ui.selected_crop}
          seed_menu_open={ui.seed_menu_open}
          on_toggle_implement={(id) => interaction.toggle_tractor_implement(id)}
          on_toggle_harvester_work={() => interaction.toggle_harvester_work()}
          on_disengage={() => interaction.disengage_vehicle_work()}
          on_toggle_seed_menu={() => interaction.toggle_seed_menu()}
          on_exit_vehicle={() => interaction.request_toggle_vehicle()}
        />
      ) : active_vehicle ? (
        <div
          className="ui-panel hud-bottom-panel vehicle-drive-bar"
          role="toolbar"
          aria-label="Controles do Veículo"
        >
          <div className="vehicle-drive-info">
            <strong>{VEHICLE_CATALOG[active_vehicle.kind].name}</strong>
            <span>
              {active_vehicle.tank_capacity > 0
                ? `${
                    active_vehicle.tank_item
                      ? CROP_CATALOG[active_vehicle.tank_item].name
                      : "Tanque vazio"
                  } · ${active_vehicle.tank_amount}/${active_vehicle.tank_capacity}`
                : "W/S acelerar·ré · A/D virar"}
            </span>
          </div>
          <button
            type="button"
            className="ui-btn"
            onClick={() => interaction.request_toggle_vehicle()}
          >
            Sair (E)
          </button>
        </div>
      ) : (
        <RadialActionWheel
          active_tool={ui.farm_tool}
          selected_crop={ui.selected_crop}
          seed_menu_open={ui.seed_menu_open}
          on_toggle_tool={(tool) => interaction.toggle_farm_tool(tool)}
          on_toggle_seed_menu={() => interaction.toggle_seed_menu()}
          on_disengage={() => interaction.set_farm_tool(null)}
        />
      )}

      {/* Canto inferior direito: botões quadrados apenas com ícones (44×44px) */}
      {!(ui.mode === "build" && ui.shop_drawer_open) && (
        <div className="hud-corner-actions">
          <button
            type="button"
            className={`hud-corner-btn hud-corner-icon-only ${
              ui.workers_modal_open ? "is-sell-active" : ""
            }`}
            onClick={() => interaction.toggle_workers_modal()}
            title="Equipe da Fazenda (H)"
            aria-label="Equipe"
          >
            <WorkersCornerIcon size={22} />
            {workers.length > 0 && (
              <span className="hud-corner-badge">{workers.length}</span>
            )}
          </button>

          <button
            type="button"
            className="hud-corner-btn hud-corner-icon-only"
            onClick={() => interaction.toggle_shop_drawer()}
            title="Construir e Editar Fazenda (B)"
            aria-label="Construir"
          >
            <ShopCornerIcon size={24} />
          </button>
        </div>
      )}
    </div>
  );
}
