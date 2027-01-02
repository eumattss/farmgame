import { CROP_CATALOG, type CropId } from "../data/crops/crop_catalog";
import { FIELD_UPGRADE_CATALOG } from "../data/crops/field_upgrades_catalog";
import type { FarmActionKind } from "../features/farming/farming_system";

interface RadialActionWheelProps {
  readonly active_tool: FarmActionKind | null;
  readonly selected_crop: CropId;
  readonly seed_menu_open: boolean;
  readonly on_toggle_tool: (tool: FarmActionKind) => void;
  readonly on_toggle_seed_menu: () => void;
  readonly on_disengage: () => void;
}

interface WheelSlice {
  readonly id: FarmActionKind;
  readonly key: string;
  readonly label: string;
  readonly start_deg: number;
  readonly end_deg: number;
}

// Geometria 100% concêntrica e compacta (224x114 — ~45% menos espaço na tela).
const CX = 112;
const CY = 112;
const R_OUT = 104;
const R_IN = 52;

const SLICES: readonly WheelSlice[] = [
  { id: "prepare", key: "1", label: "Preparar", start_deg: 180, end_deg: 135 },
  { id: "plant", key: "2", label: "Semear", start_deg: 135, end_deg: 90 },
  { id: "fertilize", key: "3", label: "Adubar", start_deg: 90, end_deg: 45 },
  { id: "harvest", key: "4", label: "Colher", start_deg: 45, end_deg: 0 },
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
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${R_OUT} ${R_OUT} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${R_IN} ${R_IN} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function SliceIcon({ id, active }: { id: FarmActionKind; active: boolean }) {
  const stroke = active ? "#ffffff" : "#4a3520";
  if (id === "prepare") {
    return (
      <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <line x1="-6" y1="6" x2="4" y2="-4" />
        <path d="M 1 -6 L 8 -1 L 5 2" />
      </g>
    );
  }
  if (id === "plant") {
    return (
      <g stroke={stroke} strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M 0 6 L 0 -1" />
        <path d="M 0 0 C -6 -1 -7 -6 -2 -7 C 0 -4 0 -1 0 0 Z" />
        <path d="M 0 2 C 6 1 7 -5 2 -6 C 0 -3 0 0 0 2 Z" />
      </g>
    );
  }
  if (id === "fertilize") {
    return (
      <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M -5 -4 L 5 -4 L 6 6 C 6 7 5 8 4 8 L -4 8 C -5 8 -6 7 -6 6 Z"
          fill={active ? "rgba(255,255,255,0.2)" : "rgba(132,204,22,0.22)"}
        />
        <path d="M -3 -4 L -4 -7 L 4 -7 L 3 -4" />
        <path d="M 0 5 L 0 0" />
        <path d="M 0 2 C -3 1 -3 -1 0 -2 C 3 -1 3 1 0 2 Z" />
      </g>
    );
  }
  return (
    <g stroke={stroke} strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <line x1="-6" y1="6" x2="-1" y2="1" />
      <path d="M -1 1 C 5 -2 7 -6 2 -8 C -2 -9 -6 -6 -5 -2" />
    </g>
  );
}

/**
 * Roleta semicircular compacta e 100% concêntrica com seleção rápida de semente no miolo.
 */
export function RadialActionWheel({
  active_tool,
  selected_crop,
  seed_menu_open,
  on_toggle_tool,
  on_toggle_seed_menu,
  on_disengage,
}: RadialActionWheelProps) {
  const active_slice = active_tool
    ? SLICES.find((s) => s.id === active_tool) ?? null
    : null;
  const crop_def = CROP_CATALOG[selected_crop];

  return (
    <div className="radial-wheel-wrap" role="toolbar" aria-label="Roleta de Ações">
      <svg
        className="radial-wheel-svg"
        viewBox="0 0 232 116"
        width="232"
        height="116"
      >
        {/* Aro externo físico de madeira esculpida */}
        <path
          d={`M ${CX + 4 - (R_OUT + 6)} ${CY + 4} A ${R_OUT + 6} ${R_OUT + 6} 0 0 1 ${CX + 4 + (R_OUT + 6)} ${CY + 4} Z`}
          className="radial-wood-rim"
        />
        <g transform="translate(4, 4)">
        {SLICES.map((slice) => {
          const is_active = slice.id === active_tool;
          const mid_deg = (slice.start_deg + slice.end_deg) * 0.5;
          const icon_pos = polar(CX, CY, (R_OUT + R_IN) * 0.5 + 3, mid_deg);
          const key_pos = polar(CX, CY, R_IN + 12, mid_deg);

          return (
            <g
              key={slice.id}
              className={`radial-slice slice-${slice.id} ${is_active ? "is-active" : ""}`}
              role="button"
              tabIndex={-1}
              aria-label={`${slice.key} ${slice.label}`}
              aria-pressed={is_active}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => on_toggle_tool(slice.id)}
            >
              <path
                d={build_sector_path(slice.start_deg, slice.end_deg)}
                className="radial-slice-bg"
              />
              <g transform={`translate(${icon_pos.x.toFixed(1)}, ${(icon_pos.y - 2).toFixed(1)})`}>
                <SliceIcon id={slice.id} active={is_active} />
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
        })}

        {/* Miolo concêntrico exato (R_IN = 52) encaixado sem folgas */}
        <path
          d={`M ${CX - R_IN} ${CY} A ${R_IN} ${R_IN} 0 0 1 ${CX + R_IN} ${CY} Z`}
          className="radial-hub-svg-bg"
        />
        </g>
      </svg>

      {/* Conteúdo interativo do miolo central */}
      <div className="radial-hub-content">
        {active_tool === "plant" ? (
          <button
            type="button"
            className={`radial-hub-seed-btn ${seed_menu_open ? "is-open" : ""}`}
            title="Escolher semente"
            onClick={on_toggle_seed_menu}
          >
            <strong>{crop_def.name} ▾</strong>
            <small>$ {crop_def.seed_cost}</small>
          </button>
        ) : (
          <button
            type="button"
            className="radial-hub-status-btn"
            title={active_tool ? "Clique para guardar (Mãos Livres)" : "Escolha 1–4"}
            onClick={on_disengage}
          >
            <strong>{active_slice ? active_slice.label : "Livre"}</strong>
            <small>
              {active_tool === "fertilize"
                ? `$ ${FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile} · 2×`
                : active_slice
                  ? "Guardar"
                  : "1–4"}
            </small>
          </button>
        )}
      </div>
    </div>
  );
}
