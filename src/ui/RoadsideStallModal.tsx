import {
  get_market_item_name,
  get_market_item_sell_xp,
  MARKET_ITEM_IDS,
  type AvailableStockInfo,
  type MarketItemId,
} from "../features/economy/market_sale_system";
import type { BuildShopIconId } from "../data/buildings/build_shop_catalog";
import { BuildShopItemIcon, StarXpIcon } from "./BuildShopIcons";

interface RoadsideStallModalProps {
  readonly stock_by_item: Readonly<Record<MarketItemId, AvailableStockInfo>>;
  readonly featured_item: MarketItemId;
  readonly unlock_stage: number;
  readonly get_effective_price: (item_id: MarketItemId) => number;
  readonly on_sell_item: (item_id: MarketItemId) => void;
  readonly on_sell_all: () => void;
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
 * HUD horizontal simplificado da Cooperativa:
 * todas as quantidades em unidades (culturas + Ovos) e fecha automaticamente após vender.
 */
export function RoadsideStallModal({
  stock_by_item,
  featured_item,
  unlock_stage,
  get_effective_price,
  on_sell_item,
  on_sell_all,
  on_close,
}: RoadsideStallModalProps) {
  const visible_items = MARKET_ITEM_IDS.filter(
    (id) => id !== "egg" || unlock_stage >= 4 || stock_by_item.egg.total > 0
  );

  let total_units = 0;
  let total_revenue = 0;
  let total_xp = 0;

  for (const id of visible_items) {
    const qty = stock_by_item[id].total;
    if (qty > 0) {
      total_units += qty;
      total_revenue += qty * get_effective_price(id);
      total_xp += qty * get_market_item_sell_xp(id);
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
          ★ {get_market_item_name(featured_item)} +15%
        </span>
      </header>

      <div className="stall-cards-row">
        {visible_items.map((id) => {
          const name = get_market_item_name(id);
          const stock = stock_by_item[id];
          const unit_price = get_effective_price(id);
          const is_featured = id === featured_item;
          const rev = stock.total * unit_price;
          const xp = stock.total * get_market_item_sell_xp(id);
          const has_stock = stock.total > 0;

          return (
            <div
              key={id}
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
                <BuildShopItemIcon icon_id={ITEM_ICON_MAP[id]} size={34} />
              </div>

              <strong className="stall-card-name">{name}</strong>
              <span className="stall-card-qty">{stock.total} un</span>

              <button
                type="button"
                className="ui-btn ui-btn-primary stall-card-sell"
                disabled={!has_stock}
                onClick={() => on_sell_item(id)}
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
