import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../data/crops/crop_catalog";
import { FIELD_UPGRADE_CATALOG } from "../data/crops/field_upgrades_catalog";
import { get_unlock_requirement_label } from "../data/progression/unlock_stages";
import type { FarmActionKind } from "../features/farming/farming_system";
import { BuildShopItemIcon } from "./BuildShopIcons";

interface RadialActionWheelProps {
  readonly active_tool: FarmActionKind | null;
  readonly selected_crop: CropId;
  readonly unlock_stage: number;
  readonly seed_menu_open: boolean;
  readonly on_toggle_tool: (tool: FarmActionKind) => void;
  readonly on_toggle_seed_menu: () => void;
  readonly on_select_crop: (crop_id: CropId) => void;
  readonly on_disengage: () => void;
}

const CROP_ICON_MAP = {
  hay: "seed_hay",
  corn: "seed_corn",
  wheat: "seed_wheat",
  soy: "seed_soy",
} as const;

function ToolGlyph({ id, active }: { readonly id: FarmActionKind; readonly active: boolean }) {
  const stroke = active ? "#ffffff" : "#4a3017";
  if (id === "prepare") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <line x1="6" y1="18" x2="16" y2="8" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M13 6L20 11L17 14" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "plant") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 19V11" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M12 12C6 11 5 6 10 5C12 8 12 11 12 12Z" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M12 14C18 13 19 7 14 6C12 9 12 12 12 14Z" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === "fertilize") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M7 8H17L18 18C18 19.2 17 20 15.8 20H8.2C7 20 6 19.2 6 18L7 8Z"
          stroke={stroke}
          strokeWidth="2.1"
          fill={active ? "rgba(255,255,255,0.22)" : "rgba(132,204,22,0.24)"}
          strokeLinejoin="round"
        />
        <path d="M9 8L8 5H16L15 8" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 17V12" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <line x1="6" y1="18" x2="11" y2="13" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
      <path d="M11 13C17 10 19 6 14 4C10 3 6 6 7 10" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Barra horizontal reta de ações agrícolas (Preparar · Semear c/ dropup · Adubar · Colher),
 * substituindo a meia-lua para máxima clareza em desktop e mobile horizontal.
 */
export function RadialActionWheel({
  active_tool,
  selected_crop,
  unlock_stage,
  seed_menu_open,
  on_toggle_tool,
  on_toggle_seed_menu,
  on_select_crop,
  on_disengage,
}: RadialActionWheelProps) {
  const crop_def = CROP_CATALOG[selected_crop];
  const fert_cost = FIELD_UPGRADE_CATALOG.fertilizer.cost_per_tile;

  return (
    <div className="action-dock-bar" role="toolbar" aria-label="Ações da Lavoura">
      {/* 1. Preparar */}
      <button
        type="button"
        className={`action-dock-btn is-prepare ${active_tool === "prepare" ? "is-active" : ""}`}
        aria-pressed={active_tool === "prepare"}
        onClick={() => on_toggle_tool("prepare")}
        title="Preparar solo (1)"
      >
        <span className="action-dock-key">1</span>
        <ToolGlyph id="prepare" active={active_tool === "prepare"} />
        <span className="action-dock-label">Preparar</span>
      </button>

      {/* 2. Semear + Dropup ancorado com a lista de plantios */}
      <div className="action-dock-plant-wrap">
        {seed_menu_open && (
          <div
            className="action-seed-dropup"
            role="menu"
            aria-label="Lista de Plantio"
          >
            {CROP_IDS.map((cid) => {
              const def = CROP_CATALOG[cid];
              const is_current = selected_crop === cid;
              const is_locked = unlock_stage < def.unlock_stage;
              const mins = Math.floor(def.grow_seconds / 60);
              const secs = String(def.grow_seconds % 60).padStart(2, "0");
              return (
                <button
                  key={cid}
                  type="button"
                  role="menuitem"
                  disabled={is_locked}
                  className={`action-seed-option ${is_current ? "is-selected" : ""} ${
                    is_locked ? "is-locked" : ""
                  }`}
                  title={
                    is_locked
                      ? get_unlock_requirement_label(def.unlock_stage)
                      : `Plantar ${def.name}`
                  }
                  onClick={() => {
                    on_select_crop(cid);
                    if (active_tool !== "plant") {
                      on_toggle_tool("plant");
                    }
                  }}
                >
                  <BuildShopItemIcon icon_id={CROP_ICON_MAP[cid]} size={24} />
                  <div className="action-seed-option-text">
                    <strong>{def.name}</strong>
                    <small>
                      {is_locked ? "Via Missão" : `$ ${def.seed_cost} · ${mins}m${secs}`}
                    </small>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className={`action-dock-split ${active_tool === "plant" ? "is-active" : ""}`}>
          <button
            type="button"
            className={`action-dock-btn is-plant ${active_tool === "plant" ? "is-active" : ""}`}
            aria-pressed={active_tool === "plant"}
            onClick={() => on_toggle_tool("plant")}
            title={`Semear ${crop_def.name} (2)`}
          >
            <span className="action-dock-key">2</span>
            <ToolGlyph id="plant" active={active_tool === "plant"} />
            <span className="action-dock-label">Semear</span>
          </button>

          <button
            type="button"
            className={`action-seed-trigger ${seed_menu_open ? "is-open" : ""} ${
              active_tool === "plant" ? "is-active" : ""
            }`}
            aria-expanded={seed_menu_open}
            aria-haspopup="menu"
            title="Escolher cultura para plantar"
            onClick={on_toggle_seed_menu}
          >
            <span className="action-seed-trigger-name">{crop_def.name}</span>
            <span className="action-seed-trigger-caret" aria-hidden="true">
              {seed_menu_open ? "▾" : "▴"}
            </span>
          </button>
        </div>
      </div>

      {/* 3. Adubar */}
      <button
        type="button"
        className={`action-dock-btn is-fertilize ${active_tool === "fertilize" ? "is-active" : ""}`}
        aria-pressed={active_tool === "fertilize"}
        onClick={() => on_toggle_tool("fertilize")}
        title={`Adubar 2× ($ ${fert_cost}/m²) (3)`}
      >
        <span className="action-dock-key">3</span>
        <ToolGlyph id="fertilize" active={active_tool === "fertilize"} />
        <span className="action-dock-label">Adubar</span>
      </button>

      {/* 4. Colher */}
      <button
        type="button"
        className={`action-dock-btn is-harvest ${active_tool === "harvest" ? "is-active" : ""}`}
        aria-pressed={active_tool === "harvest"}
        onClick={() => on_toggle_tool("harvest")}
        title="Colher (4)"
      >
        <span className="action-dock-key">4</span>
        <ToolGlyph id="harvest" active={active_tool === "harvest"} />
        <span className="action-dock-label">Colher</span>
      </button>

      {/* Guardar ferramenta (Mãos Livres) */}
      {active_tool !== null && (
        <button
          type="button"
          className="action-dock-free-btn"
          onClick={on_disengage}
          title="Guardar ferramenta (Mãos Livres)"
          aria-label="Mãos Livres"
        >
          ×
        </button>
      )}
    </div>
  );
}
