import { useEffect, useState } from "react";
import { BUILDING_CATALOG } from "../data/buildings/building_catalog";
import { CROP_CATALOG } from "../data/crops/crop_catalog";
import { get_unlock_requirement_label } from "../data/progression/unlock_stages";
import {
  WORKER_ROLE_CATALOG,
  type WorkerRoleId,
} from "../data/workers/worker_catalog";
import type { FieldZoneSummary } from "../features/farming/farming_system";
import type { WorkerSnapshot } from "../features/workers/worker_system";
import type { PlacedBuildingInstance } from "../features/world/world_grid";
import { WorkerRoleBadgeIcon } from "./BuildShopIcons";

interface WorkersModalProps {
  readonly workers: readonly WorkerSnapshot[];
  readonly houses: readonly PlacedBuildingInstance[];
  readonly zones: readonly FieldZoneSummary[];
  readonly max_slots: number;
  readonly daily_wages: number;
  readonly money: number;
  readonly unlock_stage: number;
  readonly on_hire: (role: WorkerRoleId, house_id?: string) => void;
  readonly on_fire: (worker_id: string) => void;
  readonly on_assign_zone: (worker_id: string, zone_id: string | null) => void;
  readonly on_toggle_auto_plant: (worker_id: string) => void;
  readonly on_close: () => void;
}

function status_dot_class(label: string): string {
  if (label.startsWith("Aguardando") || label.includes("cheio")) return "is-wait";
  if (label.startsWith("Descansando") || label.startsWith("Voltando")) {
    return "is-rest";
  }
  return "is-work";
}

/**
 * Gestão de Trabalhadores filtrada por Galpão (até 3 casas · 2 trabalhadores por casa)
 * com seleção de campo via dropdown limpo.
 */
export function WorkersModal({
  workers,
  houses,
  zones,
  max_slots,
  daily_wages,
  money,
  unlock_stage,
  on_hire,
  on_fire,
  on_assign_zone,
  on_toggle_auto_plant,
  on_close,
}: WorkersModalProps) {
  const [selected_house_id, set_selected_house_id] = useState<string>(
    () => houses[0]?.instance_id ?? ""
  );

  useEffect(() => {
    if (
      houses.length > 0 &&
      !houses.some((h) => h.instance_id === selected_house_id)
    ) {
      set_selected_house_id(houses[0]!.instance_id);
    }
  }, [houses, selected_house_id]);

  const active_house =
    houses.find((h) => h.instance_id === selected_house_id) ?? houses[0] ?? null;
  const slots_per_house = BUILDING_CATALOG.farm_house.worker_slots;
  const house_workers = active_house
    ? workers.filter((w) => w.home_building_id === active_house.instance_id)
    : [];
  const house_has_slot =
    active_house !== null && house_workers.length < slots_per_house;
  const def = WORKER_ROLE_CATALOG.farmhand;
  const locked = unlock_stage < def.unlock_stage;
  const unaffordable = money < def.hire_cost;

  return (
    <section
      className="ui-panel hud-bottom-panel workers-modal"
      aria-label="Trabalhadores"
    >
      <button
        type="button"
        className="ui-close-x"
        onClick={on_close}
        title="Fechar"
        aria-label="Fechar Trabalhadores"
      >
        ×
      </button>

      <header className="stall-header">
        <strong>Trabalhadores</strong>
        <div className="modal-header-chips">
          <span className="hud-chip">
            {workers.length}/{max_slots} vagas · {houses.length}/3 casas
          </span>
          {daily_wages > 0 && (
            <span className="hud-chip is-muted">$ {daily_wages}/dia</span>
          )}
        </div>
      </header>

      {houses.length === 0 ? (
        <div className="workers-empty-banner">
          Construa um <strong>Galpão de Trabalhadores</strong> na Loja →
          Construções (até 3 casas · {slots_per_house} trabalhadores por galpão)
        </div>
      ) : (
        <>
          {/* Abas de filtro por Galpão construído */}
          <div
            className="workers-house-tabs"
            role="tablist"
            aria-label="Filtrar por Galpão"
          >
            {houses.map((house, idx) => {
              const count = workers.filter(
                (w) => w.home_building_id === house.instance_id
              ).length;
              const is_sel = active_house?.instance_id === house.instance_id;
              return (
                <button
                  key={house.instance_id}
                  type="button"
                  role="tab"
                  aria-selected={is_sel}
                  className={`workers-house-tab ${is_sel ? "is-active" : ""}`}
                  onClick={() => set_selected_house_id(house.instance_id)}
                >
                  <span>Galpão {idx + 1}</span>
                  <small>
                    {count}/{slots_per_house}
                  </small>
                </button>
              );
            })}
          </div>

          {/* Barra de contratação para o Galpão selecionado */}
          <div className="worker-hire-card">
            <span className="worker-hire-icon">
              <WorkerRoleBadgeIcon role="farmhand" size={30} />
            </span>
            <div className="worker-hire-meta">
              <strong>{def.name}</strong>
              <span>
                {def.short_label} · $ {def.daily_wage}/dia
              </span>
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-primary worker-hire-btn"
              disabled={!house_has_slot || locked || unaffordable}
              onClick={() => on_hire("farmhand", active_house?.instance_id)}
              title={locked ? get_unlock_requirement_label(def.unlock_stage) : def.description}
            >
              {locked
                ? "Via Missão"
                : !house_has_slot
                  ? `Lotado (${slots_per_house}/${slots_per_house})`
                  : `Contratar · $ ${def.hire_cost.toLocaleString("pt-BR")}`}
            </button>
          </div>

          {/* Lista de Trabalhadores do Galpão filtrado com dropdown de Campo */}
          {house_workers.length === 0 ? (
            <div className="workers-house-empty">
              Nenhum trabalhador neste galpão · Clique em Contratar acima
            </div>
          ) : (
            <div className="workers-roster">
              {house_workers.map((w) => (
                <div key={w.id} className="worker-row">
                  <div className="worker-row-info">
                    <strong>
                      <span
                        className={`worker-dot ${status_dot_class(w.status_label)}`}
                      />
                      {w.name}
                    </strong>
                    <small className="worker-status-line">{w.status_label}</small>
                  </div>

                  <div className="worker-row-controls">
                    <select
                      className="worker-zone-select"
                      aria-label={`Campo de ${w.name}`}
                      value={w.assigned_zone_id ?? ""}
                      onChange={(e) =>
                        on_assign_zone(
                          w.id,
                          e.target.value === "" ? null : e.target.value
                        )
                      }
                    >
                      <option value="">Todos os Campos</option>
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.label} · {CROP_CATALOG[z.assigned_crop].name}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className={`worker-mini-btn ${w.auto_plant ? "is-active" : ""}`}
                      onClick={() => on_toggle_auto_plant(w.id)}
                      title="Permitir que este trabalhador semeie automaticamente"
                    >
                      {w.auto_plant ? "Semear" : "Manual"}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="ui-btn worker-fire-btn"
                    onClick={() => on_fire(w.id)}
                    title="Dispensar"
                    aria-label={`Dispensar ${w.name}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
