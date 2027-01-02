import { CROP_CATALOG, type CropId } from "../data/crops/crop_catalog";
import {
  IMPLEMENT_CATALOG,
  type ImplementKindId,
} from "../data/vehicles/vehicle_catalog";
import type { VehicleSnapshot } from "../features/vehicles/vehicle_system";

interface VehicleRadialWheelProps {
  readonly vehicle: VehicleSnapshot;
  readonly implement_levels: Readonly<Record<ImplementKindId, 0 | 1 | 2>>;
  readonly selected_crop: CropId;
  readonly seed_menu_open: boolean;
  readonly on_toggle_implement: (id: ImplementKindId) => void;
  readonly on_toggle_harvester_work: () => void;
  readonly on_disengage: () => void;
  readonly on_toggle_seed_menu: () => void;
  readonly on_exit_vehicle: () => void;
}

const CX = 112;
const CY = 112;
const R_OUT = 104;
const R_IN = 52;

const TRACTOR_SLICES: readonly {
  readonly id: ImplementKindId;
  readonly key: string;
  readonly label: string;
  readonly start_deg: number;
  readonly end_deg: number;
}[] = [
  { id: "plow_impl", key: "1", label: "Arado", start_deg: 180, end_deg: 120 },
  { id: "seeder_impl", key: "2", label: "Semear", start_deg: 120, end_deg: 60 },
  { id: "sprayer_impl", key: "3", label: "Adubar", start_deg: 60, end_deg: 0 },
];

function polar(cx: number, cy: number, r: number, deg: number): { x: number; y: number } {
  const rad = (deg * Math.PI) / 180;
  return { x: cx + Math.cos(rad) * r, y: cy - Math.sin(rad) * r };
}

function build_sector_path(start_deg: number, end_deg: number): string {
  const p1 = polar(CX, CY, R_OUT, start_deg);
  const p2 = polar(CX, CY, R_OUT, end_deg);
  const p3 = polar(CX, CY, R_IN, end_deg);
  const p4 = polar(CX, CY, R_IN, start_deg);
  const large_arc = Math.abs(start_deg - end_deg) > 180 ? 1 : 0;
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${R_OUT} ${R_OUT} 0 ${large_arc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${R_IN} ${R_IN} 0 ${large_arc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function VehicleActionIcon({
  kind,
  active,
}: {
  readonly kind: ImplementKindId | "harvest";
  readonly active: boolean;
}) {
  const stroke = active ? "#ffffff" : "#4a3520";
  if (kind === "plow_impl") {
    return (
      <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1="-6" y1="6" x2="4" y2="-4" />
        <path d="M 1 -6 L 8 -1 L 5 2" />
      </g>
    );
  }
  if (kind === "seeder_impl") {
    return (
      <g stroke={stroke} strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 0 6 L 0 -1" />
        <path d="M 0 0 C -6 -1 -7 -6 -2 -7 C 0 -4 0 -1 0 0 Z" />
        <path d="M 0 2 C 6 1 7 -5 2 -6 C 0 -3 0 0 0 2 Z" />
      </g>
    );
  }
  if (kind === "sprayer_impl") {
    return (
      <g stroke={stroke} strokeWidth="1.9" fill="none" strokeLinecap="round">
        <path d="M -8 -2 H 8" />
        <path d="M -5 -2 V 4 M 0 -2 V 5 M 5 -2 V 4" />
      </g>
    );
  }
  return (
    <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1="-7" y1="5" x2="-1" y2="0" />
      <path d="M -1 0 C 5 -2 7 -6 2 -8 C -2 -9 -6 -6 -5 -2" />
    </g>
  );
}

/**
 * Roleta Semicircular (Meia-Lua) para veículos com ação (Trator e Colheitadeira):
 * ativa e desativa o implemento/corte ao passar sobre a lavoura, no mesmo padrão da Roleta a pé.
 */
export function VehicleRadialWheel({
  vehicle,
  implement_levels,
  selected_crop,
  seed_menu_open,
  on_toggle_implement,
  on_toggle_harvester_work,
  on_disengage,
  on_toggle_seed_menu,
  on_exit_vehicle,
}: VehicleRadialWheelProps) {
  const is_tractor = vehicle.kind === "tractor";
  const crop_def = CROP_CATALOG[selected_crop];
  const seeder_active =
    is_tractor &&
    vehicle.work_engaged &&
    vehicle.attached_implement === "seeder_impl";

  return (
    <div
      className="radial-wheel-wrap vehicle-wheel-wrap"
      role="toolbar"
      aria-label="Roleta do Veículo"
    >
      <svg
        className="radial-wheel-svg"
        viewBox="0 0 232 116"
        width="232"
        height="116"
      >
        <path
          d={`M ${CX + 4 - (R_OUT + 6)} ${CY + 4} A ${R_OUT + 6} ${R_OUT + 6} 0 0 1 ${CX + 4 + (R_OUT + 6)} ${CY + 4} Z`}
          className="radial-wood-rim"
        />
        <g transform="translate(4, 4)">
        {is_tractor ? (
          TRACTOR_SLICES.map((slice) => {
            const owned = implement_levels[slice.id] > 0;
            const is_active =
              owned &&
              vehicle.work_engaged &&
              vehicle.attached_implement === slice.id;
            const mid_deg = (slice.start_deg + slice.end_deg) * 0.5;
            const icon_pos = polar(CX, CY, (R_OUT + R_IN) * 0.5 + 3, mid_deg);
            const key_pos = polar(CX, CY, R_IN + 12, mid_deg);
            const theme_cls =
              slice.id === "plow_impl"
                ? "slice-prepare"
                : slice.id === "seeder_impl"
                  ? "slice-plant"
                  : "slice-fertilize";

            return (
              <g
                key={slice.id}
                className={`radial-slice ${theme_cls} ${is_active ? "is-active" : ""} ${
                  owned ? "" : "is-disabled"
                }`}
                role="button"
                tabIndex={-1}
                aria-label={`${slice.key} ${slice.label}`}
                aria-pressed={is_active}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => on_toggle_implement(slice.id)}
              >
                <path
                  d={build_sector_path(slice.start_deg, slice.end_deg)}
                  className="radial-slice-bg"
                />
                <g
                  transform={`translate(${icon_pos.x.toFixed(1)}, ${(icon_pos.y - 2).toFixed(1)})`}
                >
                  <VehicleActionIcon kind={slice.id} active={is_active} />
                </g>
                <text
                  x={key_pos.x}
                  y={key_pos.y + 3}
                  textAnchor="middle"
                  className="radial-slice-key"
                >
                  {slice.key}
                </text>
              </g>
            );
          })
        ) : (
          <g
            className={`radial-slice slice-harvest ${vehicle.work_engaged ? "is-active" : ""}`}
            role="button"
            tabIndex={-1}
            aria-label="1 Colher"
            aria-pressed={vehicle.work_engaged}
            onMouseDown={(e) => e.preventDefault()}
            onClick={on_toggle_harvester_work}
          >
            <path
              d={build_sector_path(180, 0)}
              className="radial-slice-bg"
            />
            <g transform="translate(112, 32)">
              <VehicleActionIcon kind="harvest" active={vehicle.work_engaged} />
            </g>
            <text
              x="112"
              y="52"
              textAnchor="middle"
              className="radial-slice-key"
            >
              {vehicle.work_engaged ? "1 · Colhendo" : "1 · Ligar Corte"}
            </text>
          </g>
        )}

        <path
          d={`M ${CX - R_IN} ${CY} A ${R_IN} ${R_IN} 0 0 1 ${CX + R_IN} ${CY} Z`}
          className="radial-hub-svg-bg"
        />
        </g>
      </svg>

      <div className="radial-hub-content">
        {seeder_active ? (
          <button
            type="button"
            className={`radial-hub-seed-btn ${seed_menu_open ? "is-open" : ""}`}
            title="Escolher semente"
            onClick={on_toggle_seed_menu}
          >
            <strong>{crop_def.name} ▾</strong>
            <small>$ {crop_def.seed_cost}</small>
          </button>
        ) : is_tractor ? (
          <button
            type="button"
            className="radial-hub-status-btn"
            onClick={on_disengage}
            title={vehicle.work_engaged ? "Desligar implemento" : "Escolha 1–3"}
          >
            <strong>
              {vehicle.work_engaged
                ? TRACTOR_SLICES.find((s) => s.id === vehicle.attached_implement)
                    ?.label ?? "Ativo"
                : "Trânsito"}
            </strong>
            <small>
              {vehicle.work_engaged && vehicle.attached_implement
                ? `Nv.${implement_levels[vehicle.attached_implement]} · ${
                    implement_levels[vehicle.attached_implement] >= 2
                      ? IMPLEMENT_CATALOG[vehicle.attached_implement].work_width_lv2
                      : IMPLEMENT_CATALOG[vehicle.attached_implement].work_width
                  }m`
                : "1–3"}
            </small>
          </button>
        ) : (
          <button
            type="button"
            className="radial-hub-status-btn"
            onClick={on_toggle_harvester_work}
            title="Ligar ou desligar plataforma de corte"
          >
            <strong>{vehicle.work_engaged ? "Cortando" : "Trânsito"}</strong>
            <small>
              Nv.{vehicle.level} · {vehicle.work_width} linhas
            </small>
          </button>
        )}
      </div>

      <button
        type="button"
        className="vehicle-exit-pill"
        onClick={on_exit_vehicle}
        title="Sair do veículo (E)"
      >
        Sair (E)
      </button>
    </div>
  );
}
