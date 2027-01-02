import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../data/crops/crop_catalog";
import { get_unlock_requirement_label } from "../data/progression/unlock_stages";
import {
  IMPLEMENT_CATALOG,
  type ImplementKindId,
} from "../data/vehicles/vehicle_catalog";
import type { VehicleSnapshot } from "../features/vehicles/vehicle_system";
import { BuildShopItemIcon } from "./BuildShopIcons";

interface VehicleRadialWheelProps {
  readonly vehicle: VehicleSnapshot;
  readonly implement_levels: Readonly<Record<ImplementKindId, 0 | 1 | 2>>;
  readonly selected_crop: CropId;
  readonly unlock_stage: number;
  readonly seed_menu_open: boolean;
  readonly on_toggle_implement: (id: ImplementKindId) => void;
  readonly on_toggle_harvester_work: () => void;
  readonly on_disengage: () => void;
  readonly on_toggle_seed_menu: () => void;
  readonly on_select_crop: (crop_id: CropId) => void;
  readonly on_exit_vehicle: () => void;
}

const CROP_ICON_MAP = {
  hay: "seed_hay",
  corn: "seed_corn",
  wheat: "seed_wheat",
  soy: "seed_soy",
} as const;

function VehicleGlyph({
  kind,
  active,
}: {
  readonly kind: ImplementKindId | "harvest";
  readonly active: boolean;
}) {
  const stroke = active ? "#ffffff" : "#4a3017";
  if (kind === "plow_impl") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <line x1="6" y1="18" x2="16" y2="8" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" />
        <path d="M13 6L20 11L17 14" stroke={stroke} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "seeder_impl") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 19V11" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M12 12C6 11 5 6 10 5C12 8 12 11 12 12Z" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
        <path d="M12 14C18 13 19 7 14 6C12 9 12 12 12 14Z" stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" />
      </svg>
    );
  }
  if (kind === "sprayer_impl") {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 10H20" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M7 10V16M12 10V17M17 10V16" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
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
 * Barra horizontal reta de ações para veículos (Trator e Colheitadeira),
 * no mesmo padrão limpo da barra a pé com dropup de semente na Semeadeira.
 */
export function VehicleRadialWheel({
  vehicle,
  implement_levels,
  selected_crop,
  unlock_stage,
  seed_menu_open,
  on_toggle_implement,
  on_toggle_harvester_work,
  on_disengage,
  on_toggle_seed_menu,
  on_select_crop,
  on_exit_vehicle,
}: VehicleRadialWheelProps) {
  const is_tractor = vehicle.kind === "tractor";
  const crop_def = CROP_CATALOG[selected_crop];
  const plow_owned = implement_levels.plow_impl > 0;
  const seeder_owned = implement_levels.seeder_impl > 0;
  const sprayer_owned = implement_levels.sprayer_impl > 0;

  const plow_active =
    is_tractor && vehicle.work_engaged && vehicle.attached_implement === "plow_impl";
  const seeder_active =
    is_tractor && vehicle.work_engaged && vehicle.attached_implement === "seeder_impl";
  const sprayer_active =
    is_tractor && vehicle.work_engaged && vehicle.attached_implement === "sprayer_impl";

  return (
    <div className="action-dock-bar is-vehicle" role="toolbar" aria-label="Ações do Veículo">
      {is_tractor ? (
        <>
          <button
            type="button"
            className={`action-dock-btn is-prepare ${plow_active ? "is-active" : ""} ${
              plow_owned ? "" : "is-disabled"
            }`}
            aria-pressed={plow_active}
            onClick={() => on_toggle_implement("plow_impl")}
            title={
              plow_owned
                ? `${IMPLEMENT_CATALOG.plow_impl.name} Nv.${implement_levels.plow_impl} (1)`
                : "Compre Arado na Loja → Frota"
            }
          >
            <span className="action-dock-key">1</span>
            <VehicleGlyph kind="plow_impl" active={plow_active} />
            <span className="action-dock-label">Arado</span>
          </button>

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
                          : `Semear ${def.name}`
                      }
                      onClick={() => {
                        on_select_crop(cid);
                        if (seeder_owned && !seeder_active) {
                          on_toggle_implement("seeder_impl");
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

            <div className={`action-dock-split ${seeder_active ? "is-active" : ""}`}>
              <button
                type="button"
                className={`action-dock-btn is-plant ${seeder_active ? "is-active" : ""} ${
                  seeder_owned ? "" : "is-disabled"
                }`}
                aria-pressed={seeder_active}
                onClick={() => on_toggle_implement("seeder_impl")}
                title={
                  seeder_owned
                    ? `${IMPLEMENT_CATALOG.seeder_impl.name} Nv.${implement_levels.seeder_impl} (2)`
                    : "Compre Semeadeira na Loja → Frota"
                }
              >
                <span className="action-dock-key">2</span>
                <VehicleGlyph kind="seeder_impl" active={seeder_active} />
                <span className="action-dock-label">Semear</span>
              </button>

              <button
                type="button"
                className={`action-seed-trigger ${seed_menu_open ? "is-open" : ""} ${
                  seeder_active ? "is-active" : ""
                }`}
                aria-expanded={seed_menu_open}
                aria-haspopup="menu"
                onClick={on_toggle_seed_menu}
                title="Escolher cultura"
              >
                <span className="action-seed-trigger-name">{crop_def.name}</span>
                <span className="action-seed-trigger-caret" aria-hidden="true">
                  {seed_menu_open ? "▾" : "▴"}
                </span>
              </button>
            </div>
          </div>

          <button
            type="button"
            className={`action-dock-btn is-fertilize ${sprayer_active ? "is-active" : ""} ${
              sprayer_owned ? "" : "is-disabled"
            }`}
            aria-pressed={sprayer_active}
            onClick={() => on_toggle_implement("sprayer_impl")}
            title={
              sprayer_owned
                ? `${IMPLEMENT_CATALOG.sprayer_impl.name} Nv.${implement_levels.sprayer_impl} (3)`
                : "Compre Pulverizador na Loja → Frota"
            }
          >
            <span className="action-dock-key">3</span>
            <VehicleGlyph kind="sprayer_impl" active={sprayer_active} />
            <span className="action-dock-label">Adubar</span>
          </button>
        </>
      ) : (
        <button
          type="button"
          className={`action-dock-btn is-harvest is-wide ${
            vehicle.work_engaged ? "is-active" : ""
          }`}
          aria-pressed={vehicle.work_engaged}
          onClick={on_toggle_harvester_work}
          title="Ligar/Desligar corte (1)"
        >
          <span className="action-dock-key">1</span>
          <VehicleGlyph kind="harvest" active={vehicle.work_engaged} />
          <span className="action-dock-label">
            {vehicle.work_engaged ? "Colhendo" : "Ligar Corte"}
          </span>
        </button>
      )}

      {vehicle.work_engaged && (
        <button
          type="button"
          className="action-dock-free-btn"
          onClick={on_disengage}
          title="Desligar implemento"
          aria-label="Desligar implemento"
        >
          ×
        </button>
      )}

      <button
        type="button"
        className="action-dock-exit-btn"
        onClick={on_exit_vehicle}
        title="Sair do veículo (E)"
      >
        Sair (E)
      </button>
    </div>
  );
}
