import {
  get_silo_level_def,
  SILO_UPGRADE_LEVELS,
} from "../data/buildings/building_catalog";
import type { BuildShopIconId } from "../data/buildings/build_shop_catalog";
import { DEFAULT_GAME_CONFIG } from "../data/game_config";
import { get_unlock_requirement_label } from "../data/progression/unlock_stages";
import {
  get_market_item_name,
  MARKET_ITEM_IDS,
  type MarketItemId,
} from "../features/economy/market_sale_system";
import { BuildShopItemIcon, StorageHudIcon } from "./BuildShopIcons";

interface StorageModalProps {
  readonly total_used: number;
  readonly total_cap: number;
  readonly stock_by_item: Readonly<Record<MarketItemId, number>>;
  readonly silo_level: number;
  readonly unlock_stage: number;
  readonly money: number;
  readonly on_upgrade_silo: () => void;
  readonly on_close: () => void;
}

const ITEM_ICON_MAP: Readonly<Record<MarketItemId, BuildShopIconId>> = {
  hay: "seed_hay",
  corn: "seed_corn",
  wheat: "seed_wheat",
  soy: "seed_soy",
  egg: "product_egg",
};

/**
 * Armazenamento Global Automático (culturas + produtos pecuários) com Upgrade direto do Silo Principal (Nv. 1 -> Nv. 5).
 */
export function StorageModal({
  total_used,
  total_cap,
  stock_by_item,
  silo_level,
  unlock_stage,
  money,
  on_upgrade_silo,
  on_close,
}: StorageModalProps) {
  const pct = Math.min(100, Math.round((total_used / Math.max(1, total_cap)) * 100));
  const state_cls = pct >= 100 ? "is-full" : pct >= 80 ? "is-near-full" : "";
  const cur_silo = silo_level >= 1 ? get_silo_level_def(silo_level) : null;
  const next_silo =
    silo_level >= 1 && silo_level < SILO_UPGRADE_LEVELS.length
      ? SILO_UPGRADE_LEVELS[silo_level]!
      : null;
  const stage_locked =
    next_silo !== null && unlock_stage < next_silo.unlock_stage;
  const can_upgrade =
    next_silo !== null &&
    !stage_locked &&
    money >= next_silo.cost;

  const visible_items = MARKET_ITEM_IDS.filter(
    (id) => id !== "egg" || unlock_stage >= 4 || stock_by_item.egg > 0
  );

  return (
    <section
      className="ui-panel hud-bottom-panel storage-modal"
      aria-label="Armazenamento Geral"
    >
      <button
        type="button"
        className="ui-close-x"
        onClick={on_close}
        title="Fechar"
        aria-label="Fechar Armazenamento"
      >
        ×
      </button>

      <header className="stall-header">
        <span className="storage-modal-title">
          <StorageHudIcon size={19} />
          <strong>Armazenamento Geral</strong>
        </span>
        <span className={`hud-chip ${pct >= 80 ? "" : "is-green"}`}>
          {total_used} / {total_cap} un ({pct}%)
        </span>
      </header>

      <div className={`storage-global-bar ${state_cls}`}>
        <div
          className="storage-global-fill"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Estoque atual por produto (culturas + ovos em unidades) */}
      <div className="storage-crops-grid">
        {visible_items.map((id) => {
          const qty = stock_by_item[id];
          return (
            <div
              key={id}
              className={`storage-crop-tile ${qty > 0 ? "has-stock" : "is-empty"}`}
            >
              <BuildShopItemIcon icon_id={ITEM_ICON_MAP[id]} size={28} />
              <strong>{get_market_item_name(id)}</strong>
              <span>{qty} un</span>
            </div>
          );
        })}
      </div>

      {/* Nível atual do Silo + Upgrade direto */}
      <div className="storage-upgrades-strip">
        <div className="storage-carry-chips">
          <span className="hud-chip">
            Base {DEFAULT_GAME_CONFIG.base_storage_capacity} un
          </span>
          {cur_silo ? (
            <span className="hud-chip is-green">
              {cur_silo.name} · Nv. {cur_silo.level} (+{cur_silo.storage_bonus})
            </span>
          ) : (
            <span className="storage-empty-inline">
              Construa o Silo na Loja → Construções
            </span>
          )}
        </div>

        {next_silo && (
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            disabled={!can_upgrade}
            onClick={on_upgrade_silo}
            title={
              stage_locked
                ? get_unlock_requirement_label(next_silo.unlock_stage)
                : `Evoluir para ${next_silo.name} (${DEFAULT_GAME_CONFIG.base_storage_capacity + next_silo.storage_bonus} un)`
            }
          >
            {stage_locked
              ? `Nv. ${next_silo.level} (Via Missão)`
              : `Melhorar Nv.${next_silo.level} · $ ${next_silo.cost.toLocaleString("pt-BR")}`}
          </button>
        )}
        {cur_silo && !next_silo && (
          <span className="hud-chip is-green">Nível Máximo</span>
        )}
      </div>
    </section>
  );
}
