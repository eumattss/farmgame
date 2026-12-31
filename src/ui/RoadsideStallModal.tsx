import {
  CROP_CATALOG,
  CROP_IDS,
  type CropId,
} from "../data/crops/crop_catalog";
import { CROP_SELL_XP_REWARDS } from "../data/progression/progression_config";
import type { AvailableStockInfo } from "../features/economy/market_sale_system";
import { BuildShopItemIcon, StarXpIcon } from "./BuildShopIcons";

interface RoadsideStallModalProps {
  readonly stock_by_crop: Readonly<Record<CropId, AvailableStockInfo>>;
  readonly featured_crop: CropId;
  readonly get_effective_price: (crop_id: CropId) => number;
  readonly on_sell_crop: (crop_id: CropId) => void;
  readonly on_sell_all: () => void;
  readonly on_close: () => void;
}

const CROP_ICON_MAP = {
  lettuce: "seed_lettuce",
  corn: "seed_corn",
  wheat: "seed_wheat",
  soy: "seed_soy",
} as const;

/**
 * HUD horizontal simplificado da Cooperativa:
 * todas as quantidades em unidades (sem cx/sc) e fecha automaticamente após vender.
 */
export function RoadsideStallModal({
  stock_by_crop,
  featured_crop,
  get_effective_price,
  on_sell_crop,
  on_sell_all,
  on_close,
}: RoadsideStallModalProps) {
  let total_units = 0;
  let total_revenue = 0;
  let total_xp = 0;

  for (const cid of CROP_IDS) {
    const qty = stock_by_crop[cid].total;
    if (qty > 0) {
      total_units += qty;
      total_revenue += qty * get_effective_price(cid);
      total_xp += qty * CROP_SELL_XP_REWARDS[cid];
    }
  }

  return (
    <section
      className="ui-panel hud-bottom-panel stall-modal"
      aria-label="Vender na Cooperativa"
    >
      <button
        type="button"
        className="ui-close-x"
        onClick={on_close}
        title="Fechar"
        aria-label="Fechar Venda"
      >
        ×
      </button>

      <header className="stall-header">
        <strong>Silo da Cooperativa</strong>
        <span className="hud-chip is-green">
          ★ {CROP_CATALOG[featured_crop].name} +15%
        </span>
      </header>

      <div className="stall-cards-row">
        {CROP_IDS.map((cid) => {
          const def = CROP_CATALOG[cid];
          const stock = stock_by_crop[cid];
          const unit_price = get_effective_price(cid);
          const is_featured = cid === featured_crop;
          const rev = stock.total * unit_price;
          const xp = stock.total * CROP_SELL_XP_REWARDS[cid];
          const has_stock = stock.total > 0;

          return (
            <div
              key={cid}
              className={`stall-card ${has_stock ? "has-stock" : "is-empty"} ${
                is_featured ? "is-featured" : ""
              }`}
            >
              <div className="stall-card-top">
                <span className="stall-card-price">$ {unit_price}</span>
                {is_featured && (
                  <span className="stall-bonus-tag">+15%</span>
                )}
              </div>

              <div className="stall-card-icon">
                <BuildShopItemIcon icon_id={CROP_ICON_MAP[cid]} size={34} />
              </div>

              <strong className="stall-card-name">{def.name}</strong>
              <span className="stall-card-qty">
                {stock.total} {stock.total === 1 ? "un" : "un"}
              </span>

              <button
                type="button"
                className="ui-btn ui-btn-primary stall-card-sell"
                disabled={!has_stock}
                onClick={() => on_sell_crop(cid)}
              >
                {has_stock ? `$ ${rev.toLocaleString("pt-BR")}` : "—"}
              </button>

              <span className={`stall-card-xp ${has_stock ? "" : "is-hidden"}`}>
                <StarXpIcon size={11} />+{xp} XP
              </span>
            </div>
          );
        })}
      </div>

      <footer className="stall-footer">
        {total_units > 0 ? (
          <>
            <div className="stall-summary">
              <strong>$ {total_revenue.toLocaleString("pt-BR")}</strong>
              <span>
                {total_units} un · +{total_xp} XP
              </span>
            </div>
            <button
              type="button"
              className="ui-btn ui-btn-primary"
              onClick={on_sell_all}
            >
              Vender Tudo
            </button>
          </>
        ) : (
          <p className="stall-empty-hint">Sem produção em estoque para vender</p>
        )}
      </footer>
    </section>
  );
}
