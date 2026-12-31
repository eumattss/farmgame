import type { FarmStatusSnapshot } from "../features/progression/task_system";
import { StarXpIcon } from "./BuildShopIcons";

interface FarmStatusModalProps {
  readonly status: FarmStatusSnapshot;
  readonly on_close: () => void;
}

export function FarmStatusModal({ status, on_close }: FarmStatusModalProps) {
  return (
    <section
      className="ui-panel hud-bottom-panel status-modal"
      aria-label="Status da Fazenda"
    >
      <button
        type="button"
        className="ui-close-x"
        onClick={on_close}
        title="Fechar"
        aria-label="Fechar Status da Fazenda"
      >
        ×
      </button>

      <header className="status-header">
        <div>
          <span className="status-kicker">
            Nv. {status.level} · Dia {status.day}
          </span>
          <strong>{status.title}</strong>
        </div>
        <div className="status-score-pill">
          <StarXpIcon size={14} />
          <strong>{status.score.toLocaleString("pt-BR")}</strong>
        </div>
      </header>

      <div className="status-networth-bar">
        <div>
          <span className="status-label">Patrimônio</span>
          <strong className="status-big">
            $ {status.net_worth.toLocaleString("pt-BR")}
          </strong>
        </div>
        <div className="status-breakdown-chips">
          <span className="hud-chip">
            Caixa $ {status.cash.toLocaleString("pt-BR")}
          </span>
          <span className="hud-chip">
            Terras $ {status.land_value.toLocaleString("pt-BR")}
          </span>
          {status.buildings_value > 0 && (
            <span className="hud-chip">
              Prédios $ {status.buildings_value.toLocaleString("pt-BR")}
            </span>
          )}
          {status.fleet_value > 0 && (
            <span className="hud-chip">
              Frota $ {status.fleet_value.toLocaleString("pt-BR")}
            </span>
          )}
        </div>
      </div>

      <div className="status-metrics-grid">
        <div className="status-metric">
          <span className="status-label">Lotes</span>
          <strong>
            {status.unlocked_plots}/{status.total_plots}
          </strong>
        </div>
        <div className="status-metric">
          <span className="status-label">Prédios</span>
          <strong>{status.buildings_count}</strong>
        </div>
        <div className="status-metric">
          <span className="status-label">Beleza</span>
          <strong>+{status.beauty_score}</strong>
        </div>
        <div className="status-metric">
          <span className="status-label">Equipe</span>
          <strong>{status.worker_slots} vagas</strong>
        </div>
        <div className="status-metric">
          <span className="status-label">Garagem</span>
          <strong>{status.vehicle_slots} vagas</strong>
        </div>
        <div className="status-metric">
          <span className="status-label">Vendas</span>
          <strong>$ {status.total_sales_revenue.toLocaleString("pt-BR")}</strong>
        </div>
      </div>
    </section>
  );
}
