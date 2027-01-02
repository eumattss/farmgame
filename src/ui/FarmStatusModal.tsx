import { MAX_UNLOCK_STAGE } from "../data/progression/unlock_stages";
import type { FarmStatusSnapshot } from "../features/progression/task_system";
import { StarXpIcon } from "./BuildShopIcons";

interface FarmStatusModalProps {
  readonly status: FarmStatusSnapshot;
  readonly on_close: () => void;
}

export function FarmStatusModal({ status, on_close }: FarmStatusModalProps) {
  const wk = status.weekly_status;
  const wk_pct = Math.round(wk.ratio * 100);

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
            Nível Global {status.level} (Permanente) · Dia {status.day} · Estágio{" "}
            {status.unlock_stage}/{MAX_UNLOCK_STAGE}
          </span>
          <strong>{wk.current_tier.title}</strong>
        </div>
        <div className="status-score-pill" title="Pontuação Geral da Fazenda">
          <StarXpIcon size={14} />
          <strong>{status.score.toLocaleString("pt-BR")}</strong>
        </div>
      </header>

      {/* Temporada Semanal da Fazenda (XP semanal que reseta toda semana) */}
      <div className="status-weekly-card">
        <div className="status-weekly-head">
          <span className="status-weekly-badge">
            Temporada · Semana {wk.week_number}
          </span>
          <strong>{wk.current_tier.title}</strong>
          <span className="status-weekly-xp">
            {wk.weekly_xp.toLocaleString("pt-BR")} XP sem.
          </span>
        </div>
        <div className="status-weekly-bar">
          <div className="status-weekly-fill" style={{ width: `${wk_pct}%` }} />
        </div>
        <div className="status-weekly-foot">
          {wk.next_tier ? (
            <>
              <span>
                Próximo título: <strong>{wk.next_tier.title}</strong> (
                {wk.progress_in_tier}/{wk.required_for_next} XP)
              </span>
              <span className="status-weekly-bonus">
                +$ {wk.next_tier.reward_money.toLocaleString("pt-BR")}
              </span>
            </>
          ) : (
            <span>Patente máxima da semana alcançada!</span>
          )}
        </div>
      </div>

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
        {status.prestige_sell_bonus_pct > 0 && (
          <div className="status-metric is-prestige">
            <span className="status-label">Prestígio</span>
            <strong>+{status.prestige_sell_bonus_pct}% venda</strong>
          </div>
        )}
      </div>
    </section>
  );
}
