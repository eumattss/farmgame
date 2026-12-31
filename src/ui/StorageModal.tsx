import {
  get_silo_level_def,
  SILO_UPGRADE_LEVELS,
} from "../data/buildings/building_catalog";
import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../data/crops/crop_catalog";
import { DEFAULT_GAME_CONFIG } from "../data/game_config";
import { BuildShopItemIcon, StorageHudIcon } from "./BuildShopIcons";

interface StorageModalProps {
  readonly total_used: number;
  readonly total_cap: number;
  readonly stock_by_crop: Readonly<Record<CropId, number>>;
  readonly silo_level: number;
  readonly player_level: number;
  readonly money: number;
  readonly on_upgrade_silo: () => void;
  readonly on_close: () => void;
}

const CROP_ICON_MAP = {
  lettuce: "seed_lettuce",
  corn: "seed_corn",
  wheat: "seed_wheat",
  soy: "seed_soy",
} as const;

/**
 * Armazenamento Global Automático com Upgrade direto do Silo Principal (Nv. 1 -> Nv. 5).
 */
export function StorageModal({
  total_used,
  total_cap,
  stock_by_crop,
  silo_level,
  player_level,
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
  const can_upgrade =
    next_silo !== null &&
    player_level >= next_silo.unlock_level &&
    money >= next_silo.cost;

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

      {/* Estoque atual por cultura (horizontal e direto em unidades) */}
      <div className="storage-crops-grid">
        {CROP_IDS.map((cid) => {
          const qty = stock_by_crop[cid];
          return (
            <div
              key={cid}
              className={`storage-crop-tile ${qty > 0 ? "has-stock" : "is-empty"}`}
            >
              <BuildShopItemIcon icon_id={CROP_ICON_MAP[cid]} size={28} />
              <strong>{CROP_CATALOG[cid].name}</strong>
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
              player_level < next_silo.unlock_level
                ? `Requer Nível ${next_silo.unlock_level}`
                : `Evoluir para ${next_silo.name} (${DEFAULT_GAME_CONFIG.base_storage_capacity + next_silo.storage_bonus} un)`
            }
          >
            {player_level < next_silo.unlock_level
              ? `Nv. ${next_silo.level} (Req. Nv.${next_silo.unlock_level})`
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
