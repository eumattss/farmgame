import { useEffect, useRef, useState } from "react";
import {
  CHICKEN_COOP_LEVELS,
  get_livestock_level_def,
} from "../data/animals/livestock_catalog";
import {
  get_silo_level_def,
  SILO_UPGRADE_LEVELS,
} from "../data/buildings/building_catalog";
import {
  BUILD_SHOP_CATEGORIES,
  BUILD_SHOP_ITEMS,
  type BuildShopCategoryId,
  type BuildShopIconId,
  type BuildShopItemDef,
  type BuildShopSubcategoryId,
} from "../data/buildings/build_shop_catalog";
import { DEFAULT_GAME_CONFIG } from "../data/game_config";
import {
  get_unlock_requirement_label,
} from "../data/progression/unlock_stages";
import {
  IMPLEMENT_CATALOG,
  VEHICLE_CATALOG,
  type ImplementKindId,
  type VehicleKindId,
} from "../data/vehicles/vehicle_catalog";
import type {
  BuildTool,
  PendingBuildConfirm,
} from "../features/world/interaction_controller";
import type { BuildingRotation } from "../features/world/world_grid";
import {
  BuildShopItemIcon,
  CategoryIcon,
  DemolishCornerIcon,
  EditMoveIcon,
  LockBadgeIcon,
  RotateBuildingIcon,
} from "./BuildShopIcons";

interface BuildShopPanelProps {
  readonly active_tool: BuildTool;
  readonly build_rotation: BuildingRotation;
  readonly moving_building_name: string | null;
  readonly pending_build: PendingBuildConfirm | null;
  readonly is_touch_device: boolean;
  readonly drawer_open: boolean;
  readonly money: number;
  readonly unlock_stage: number;
  readonly next_land_deed_cost: number;
  readonly has_garage: boolean;
  readonly house_count: number;
  readonly silo_level: number;
  readonly coop_level: number;
  readonly vehicle_levels: Readonly<Record<VehicleKindId, 0 | 1 | 2>>;
  readonly implement_levels: Readonly<Record<ImplementKindId, 0 | 1 | 2>>;
  readonly used_vehicle_slots: number;
  readonly max_vehicle_slots: number;
  readonly on_select_tool: (tool: BuildTool, close_drawer: boolean) => void;
  readonly on_upgrade_silo: () => void;
  readonly on_upgrade_coop: () => void;
  readonly on_buy_vehicle: (kind: VehicleKindId) => void;
  readonly on_buy_implement: (id: ImplementKindId) => void;
  readonly on_rotate_building: () => void;
  readonly on_confirm_pending_build: () => void;
  readonly on_cancel_pending_build: () => void;
  readonly on_activate_move: () => void;
  readonly on_activate_demolish: () => void;
  readonly on_toggle_drawer: () => void;
  readonly on_close_shop: () => void;
}

type ActiveSubFilter = "all" | BuildShopSubcategoryId;

function is_item_active(
  item: BuildShopItemDef,
  active_tool: BuildTool
): boolean {
  if (
    item.action.kind === "coming_soon" ||
    item.action.kind === "vehicle" ||
    item.action.kind === "implement"
  ) {
    return false;
  }
  if (item.action.kind === "farmland") return active_tool.kind === "farmland";
  if (item.action.kind === "land_deed") return active_tool.kind === "land_deed";
  if (item.action.kind === "field_upgrade") {
    return (
      active_tool.kind === "field_upgrade" &&
      active_tool.upgrade_id === item.action.upgrade_id
    );
  }
  return (
    active_tool.kind === "building" &&
    active_tool.building_id === item.action.building_id
  );
}

function describe_active_tool(
  active_tool: BuildTool,
  next_land_deed_cost: number,
  moving_building_name: string | null,
  build_rotation: BuildingRotation
): {
  title: string;
  meta: string;
  icon_id: BuildShopItemDef["icon_id"];
} {
  if (active_tool.kind === "clear") {
    return {
      title: "Demolir / Limpar",
      meta: "Clique no item · Botão direito sai",
      icon_id: "clear",
    };
  }
  if (active_tool.kind === "move") {
    return {
      title: moving_building_name
        ? `Movendo ${moving_building_name}`
        : "Editar Edifícios",
      meta: moving_building_name
        ? `Girar (R) · ${build_rotation * 90}° · Clique para posicionar`
        : "Clique em uma construção para mover ou girar",
      icon_id: "clear",
    };
  }
  if (active_tool.kind === "land_deed") {
    return {
      title: "Título de Terra",
      meta: `$ ${next_land_deed_cost.toLocaleString("pt-BR")} · Clique num lote verde vizinho`,
      icon_id: "land_deed",
    };
  }
  const found = BUILD_SHOP_ITEMS.find((item) => {
    if (active_tool.kind === "farmland") return item.action.kind === "farmland";
    if (active_tool.kind === "field_upgrade") {
      return (
        item.action.kind === "field_upgrade" &&
        item.action.upgrade_id === active_tool.upgrade_id
      );
    }
    return (
      item.action.kind === "building" &&
      item.action.building_id === active_tool.building_id
    );
  });
  if (found) {
    const rot_hint =
      active_tool.kind === "building"
        ? ` · R girar (${build_rotation * 90}°)`
        : "";
    return {
      title: found.title,
      meta: `${found.size_label} · ${found.cost_label}${rot_hint}`,
      icon_id: found.icon_id,
    };
  }
  return {
    title: "Construir",
    meta: "Clique no grid",
    icon_id: "farmland",
  };
}

export function BuildShopPanel({
  active_tool,
  build_rotation,
  moving_building_name,
  pending_build,
  is_touch_device,
  drawer_open,
  money,
  unlock_stage,
  next_land_deed_cost,
  has_garage,
  house_count,
  silo_level,
  coop_level,
  vehicle_levels,
  implement_levels,
  used_vehicle_slots,
  max_vehicle_slots,
  on_select_tool,
  on_upgrade_silo,
  on_upgrade_coop,
  on_buy_vehicle,
  on_buy_implement,
  on_rotate_building,
  on_confirm_pending_build,
  on_cancel_pending_build,
  on_activate_move,
  on_activate_demolish,
  on_toggle_drawer,
  on_close_shop,
}: BuildShopPanelProps) {
  const [category, set_category] = useState<BuildShopCategoryId>("agriculture");
  const [sub_filter, set_sub_filter] = useState<ActiveSubFilter>("all");
  const rail_ref = useRef<HTMLDivElement | null>(null);
  const wheel_target_ref = useRef<number | null>(null);
  const wheel_raf_ref = useRef<number>(0);
  const drag_ref = useRef<{
    active: boolean;
    moved: boolean;
    start_x: number;
    start_scroll: number;
  }>({ active: false, moved: false, start_x: 0, start_scroll: 0 });
  const [can_scroll_left, set_can_scroll_left] = useState<boolean>(false);
  const [can_scroll_right, set_can_scroll_right] = useState<boolean>(false);

  const active_cat_def =
    BUILD_SHOP_CATEGORIES.find((c) => c.id === category) ??
    BUILD_SHOP_CATEGORIES[0]!;

  const visible_items = BUILD_SHOP_ITEMS.filter(
    (item) =>
      item.category === category &&
      (sub_filter === "all" || item.subcategory === sub_filter)
  );

  const sync_scroll_arrows = () => {
    const el = rail_ref.current;
    if (!el) return;
    set_can_scroll_left(el.scrollLeft > 4);
    set_can_scroll_right(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  const animate_rail_to = (target_scroll: number) => {
    const el = rail_ref.current;
    if (!el) return;
    const max_scroll = Math.max(0, el.scrollWidth - el.clientWidth);
    wheel_target_ref.current = Math.max(0, Math.min(max_scroll, target_scroll));
    if (wheel_raf_ref.current !== 0) return;

    const step = () => {
      const node = rail_ref.current;
      const goal = wheel_target_ref.current;
      if (!node || goal === null) {
        wheel_raf_ref.current = 0;
        return;
      }
      const diff = goal - node.scrollLeft;
      if (Math.abs(diff) < 0.8) {
        node.scrollLeft = goal;
        wheel_target_ref.current = null;
        wheel_raf_ref.current = 0;
        sync_scroll_arrows();
        return;
      }
      node.scrollLeft += diff * 0.22;
      sync_scroll_arrows();
      wheel_raf_ref.current = requestAnimationFrame(step);
    };
    wheel_raf_ref.current = requestAnimationFrame(step);
  };

  useEffect(() => {
    const el = rail_ref.current;
    if (wheel_raf_ref.current) {
      cancelAnimationFrame(wheel_raf_ref.current);
      wheel_raf_ref.current = 0;
    }
    wheel_target_ref.current = null;
    if (el) el.scrollLeft = 0;
    sync_scroll_arrows();
  }, [category, sub_filter, drawer_open]);

  useEffect(() => {
    if (!drawer_open) return;
    const on_resize = () => sync_scroll_arrows();
    window.addEventListener("resize", on_resize);
    return () => {
      window.removeEventListener("resize", on_resize);
      if (wheel_raf_ref.current) {
        cancelAnimationFrame(wheel_raf_ref.current);
        wheel_raf_ref.current = 0;
      }
    };
  }, [drawer_open]);

  const scroll_rail_by = (delta: number) => {
    const el = rail_ref.current;
    if (!el) return;
    const base = wheel_target_ref.current ?? el.scrollLeft;
    animate_rail_to(base + delta);
  };

  // Barra compacta durante posicionamento, seleção em área mobile, edição/movimentação ou demolição.
  if (!drawer_open) {
    if (pending_build) {
      return (
        <div
          className="ui-panel active-tool-bar hud-bottom-panel is-touch-confirm"
          role="dialog"
          aria-label="Confirmar Construção"
        >
          <div className="active-tool-text">
            <strong>{pending_build.label}</strong>
            <span className={pending_build.valid ? "" : "is-error-hint"}>
              {pending_build.valid
                ? pending_build.detail
                : pending_build.reason ?? pending_build.detail}
            </span>
          </div>
          {pending_build.can_rotate && (
            <button
              type="button"
              className="ui-btn active-tool-rotate-btn"
              onClick={on_rotate_building}
              title="Girar construção 90°"
            >
              <RotateBuildingIcon size={15} />
              <span>Girar</span>
            </button>
          )}
          <button
            type="button"
            className="ui-btn ui-btn-primary"
            disabled={!pending_build.valid}
            onClick={on_confirm_pending_build}
          >
            {pending_build.cost > 0
              ? `Confirmar ($ ${pending_build.cost.toLocaleString("pt-BR")})`
              : "Confirmar"}
          </button>
          <button
            type="button"
            className="ui-btn"
            onClick={on_cancel_pending_build}
          >
            Limpar
          </button>
        </div>
      );
    }

    const active = describe_active_tool(
      active_tool,
      next_land_deed_cost,
      moving_building_name,
      build_rotation
    );
    const touch_hint =
      is_touch_device &&
      (active_tool.kind === "farmland" || active_tool.kind === "field_upgrade")
        ? "Toque 2 cantos ou arraste · depois confirme"
        : is_touch_device && active_tool.kind === "building"
          ? "Toque no terreno p/ prévia · depois confirme"
          : active.meta;
    const can_rotate =
      active_tool.kind === "building" ||
      (active_tool.kind === "move" && moving_building_name !== null);
    return (
      <div
        className={`ui-panel active-tool-bar hud-bottom-panel ${
          active_tool.kind === "clear" ? "is-demolish" : ""
        }`}
        role="toolbar"
        aria-label="Ferramenta Ativa"
      >
        <span className="active-tool-icon">
          {active_tool.kind === "clear" ? (
            <DemolishCornerIcon size={22} />
          ) : active_tool.kind === "move" ? (
            <EditMoveIcon size={20} />
          ) : (
            <BuildShopItemIcon icon_id={active.icon_id} size={28} />
          )}
        </span>
        <div className="active-tool-text">
          <strong>{active.title}</strong>
          <span>{touch_hint}</span>
        </div>
        {can_rotate && (
          <button
            type="button"
            className="ui-btn active-tool-rotate-btn"
            onClick={on_rotate_building}
            title="Girar construção 90° (R)"
          >
            <RotateBuildingIcon size={15} />
            <span>Girar (R)</span>
          </button>
        )}
        <button
          type="button"
          className="ui-btn ui-btn-primary"
          onClick={on_toggle_drawer}
        >
          Construir
        </button>
        <button
          type="button"
          className="ui-btn ui-btn-icon"
          onClick={on_close_shop}
          title="Fechar"
          aria-label="Fechar"
        >
          ×
        </button>
      </div>
    );
  }

  return (
    <div className="shop-shell hud-bottom-panel">
      {/* 4 Abas principais enxutas + Editar e Demolir integrados */}
      <div className="shop-top-strip">
        <nav className="shop-folder-tabs" role="tablist" aria-label="Categorias">
          {BUILD_SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`shop-folder-tab ${category === cat.id ? "is-active" : ""}`}
              onClick={() => {
                set_category(cat.id);
                set_sub_filter("all");
              }}
            >
              <CategoryIcon id={cat.id} />
              <span>{cat.label}</span>
            </button>
          ))}
        </nav>

        <div
          className="shop-edit-actions"
          role="group"
          aria-label="Edição de Edifícios"
        >
          <button
            type="button"
            className={`shop-action-tab ${
              active_tool.kind === "move" ? "is-active" : ""
            }`}
            onClick={on_activate_move}
            title="Mover e girar edifícios já construídos"
          >
            <EditMoveIcon size={15} />
            <span>Editar</span>
          </button>
          <button
            type="button"
            className={`shop-action-tab is-danger ${
              active_tool.kind === "clear" ? "is-active" : ""
            }`}
            onClick={on_activate_demolish}
            title="Demolir edifícios ou limpar terreno"
          >
            <DemolishCornerIcon size={16} />
            <span>Demolir</span>
          </button>
        </div>
      </div>

      {/* Card principal de altura fixa com subcategorias + trilho de scroll horizontal de cards fixos */}
      <section className="ui-panel shop-panel" aria-label="Loja da Fazenda">
        <div className="shop-subbar">
          <div
            className="shop-subtabs"
            role="tablist"
            aria-label="Subcategorias"
          >
            {active_cat_def.subcategories.length > 1 && (
              <button
                type="button"
                role="tab"
                aria-selected={sub_filter === "all"}
                className={`shop-subtab ${sub_filter === "all" ? "is-active" : ""}`}
                onClick={() => set_sub_filter("all")}
              >
                Todos
              </button>
            )}
            {active_cat_def.subcategories.map((sub) => (
              <button
                key={sub.id}
                type="button"
                role="tab"
                aria-selected={
                  sub_filter === sub.id ||
                  (active_cat_def.subcategories.length === 1 &&
                    sub_filter === "all")
                }
                className={`shop-subtab ${
                  sub_filter === sub.id ||
                  (active_cat_def.subcategories.length === 1 &&
                    sub_filter === "all")
                    ? "is-active"
                    : ""
                }`}
                onClick={() => set_sub_filter(sub.id)}
              >
                {sub.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="shop-inline-close"
            onClick={on_close_shop}
            title="Fechar Loja"
            aria-label="Fechar Loja"
          >
            ×
          </button>
        </div>

        <div className="shop-rail-wrap">
          {can_scroll_left && (
            <button
              type="button"
              className="shop-rail-arrow is-left"
              onClick={() => scroll_rail_by(-340)}
              aria-label="Rolar para esquerda"
            >
              ‹
            </button>
          )}

          <div
            ref={rail_ref}
            className="shop-cards-rail"
            onScroll={sync_scroll_arrows}
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              const el = rail_ref.current;
              if (!el) return;
              wheel_target_ref.current = null;
              drag_ref.current = {
                active: true,
                moved: false,
                start_x: e.clientX,
                start_scroll: el.scrollLeft,
              };
            }}
            onPointerMove={(e) => {
              if (!drag_ref.current.active) return;
              const el = rail_ref.current;
              if (!el) return;
              const dx = e.clientX - drag_ref.current.start_x;
              if (Math.abs(dx) > 6) {
                drag_ref.current.moved = true;
              }
              if (drag_ref.current.moved) {
                el.scrollLeft = drag_ref.current.start_scroll - dx;
                sync_scroll_arrows();
              }
            }}
            onPointerUp={() => {
              drag_ref.current.active = false;
            }}
            onPointerLeave={() => {
              drag_ref.current.active = false;
            }}
            onWheel={(e) => {
              const el = rail_ref.current;
              if (!el) return;
              const delta =
                Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
              if (delta !== 0) {
                const base = wheel_target_ref.current ?? el.scrollLeft;
                animate_rail_to(base + delta * 1.15);
              }
              e.stopPropagation();
            }}
          >
            {visible_items.map((item) => {
              const is_soon = item.action.kind === "coming_soon";
              const is_garage_owned =
                item.action.kind === "building" &&
                item.action.building_id === "garage" &&
                has_garage;
              const is_house_maxed =
                item.action.kind === "building" &&
                item.action.building_id === "farm_house" &&
                house_count >= 3;

              // Resolve nível e estado de upgrade para Silo, Veículos e Implementos.
              let item_lvl = 0;
              let is_maxed = is_garage_owned || is_house_maxed;
              let is_upgrade = false;
              let required_stage = item.unlock_stage;
              let effective_cost =
                item.action.kind === "land_deed"
                  ? next_land_deed_cost
                  : item.cost;
              let title_label = item.title;
              let tag_label = item.size_label;
              let effect_label = item.effect_label;
              let icon_id: BuildShopIconId = item.icon_id;
              let display_price =
                item.action.kind === "land_deed"
                  ? `$ ${next_land_deed_cost.toLocaleString("pt-BR")}`
                  : item.cost_label;

              if (
                item.action.kind === "building" &&
                item.action.building_id === "farm_house"
              ) {
                tag_label = `${house_count}/3 casas`;
              } else if (
                item.action.kind === "building" &&
                item.action.building_id === "silo"
              ) {
                item_lvl = silo_level;
                const max_silo_lvl = SILO_UPGRADE_LEVELS.length;
                if (silo_level >= max_silo_lvl) {
                  const cur = get_silo_level_def(max_silo_lvl);
                  is_maxed = true;
                  title_label = cur.name;
                  tag_label = `Nv. ${max_silo_lvl}`;
                  effect_label = `${DEFAULT_GAME_CONFIG.base_storage_capacity + cur.storage_bonus} un`;
                  icon_id = cur.icon_id;
                } else if (silo_level >= 1) {
                  const next = SILO_UPGRADE_LEVELS[silo_level]!;
                  is_upgrade = true;
                  required_stage = next.unlock_stage;
                  effective_cost = next.cost;
                  title_label = next.name;
                  tag_label = `Nv. ${silo_level} → ${next.level}`;
                  effect_label = `${DEFAULT_GAME_CONFIG.base_storage_capacity + next.storage_bonus} un`;
                  icon_id = next.icon_id;
                  display_price = `$ ${next.cost.toLocaleString("pt-BR")}`;
                } else {
                  const lv1 = SILO_UPGRADE_LEVELS[0]!;
                  title_label = lv1.name;
                  effect_label = `${DEFAULT_GAME_CONFIG.base_storage_capacity + lv1.storage_bonus} un`;
                  icon_id = lv1.icon_id;
                }
              } else if (
                item.action.kind === "building" &&
                item.action.building_id === "chicken_coop"
              ) {
                item_lvl = coop_level;
                const max_coop_lvl = CHICKEN_COOP_LEVELS.length;
                if (coop_level >= max_coop_lvl) {
                  const cur = get_livestock_level_def("chicken_coop", max_coop_lvl);
                  is_maxed = true;
                  title_label = cur.name;
                  tag_label = `Nv. ${max_coop_lvl}`;
                  effect_label = `${cur.output_per_cycle} Ovos/ciclo`;
                } else if (coop_level >= 1) {
                  const next = CHICKEN_COOP_LEVELS[coop_level]!;
                  is_upgrade = true;
                  required_stage = next.unlock_stage;
                  effective_cost = next.cost;
                  title_label = next.name;
                  tag_label = `Nv. ${coop_level} → ${next.level}`;
                  effect_label = `${next.output_per_cycle} Ovos/ciclo`;
                  display_price = `$ ${next.cost.toLocaleString("pt-BR")}`;
                } else {
                  const lv1 = CHICKEN_COOP_LEVELS[0]!;
                  title_label = lv1.name;
                  effect_label = `${lv1.feed_per_cycle} Milho → ${lv1.output_per_cycle} Ovos`;
                }
              } else if (item.action.kind === "vehicle") {
                const vdef = VEHICLE_CATALOG[item.action.vehicle_kind];
                item_lvl = vehicle_levels[item.action.vehicle_kind];
                if (item_lvl >= vdef.max_level) {
                  is_maxed = true;
                  tag_label = vdef.max_level > 1 ? `Nv. ${item_lvl}` : "Único";
                  effect_label =
                    vdef.max_level > 1
                      ? `${vdef.work_width_lv2 ?? vdef.work_width} linhas`
                      : vdef.short_label;
                } else if (
                  item_lvl === 1 &&
                  vdef.upgrade_cost !== undefined &&
                  vdef.upgrade_unlock_stage !== undefined
                ) {
                  is_upgrade = true;
                  required_stage = vdef.upgrade_unlock_stage;
                  effective_cost = vdef.upgrade_cost;
                  tag_label = "Nv. 1 → 2";
                  effect_label = `${vdef.work_width_lv2 ?? vdef.work_width} linhas`;
                  display_price = `$ ${vdef.upgrade_cost.toLocaleString("pt-BR")}`;
                } else if (vdef.work_width > 0) {
                  effect_label = `Nv. 1 · ${vdef.work_width} linhas`;
                }
              } else if (item.action.kind === "implement") {
                const idef = IMPLEMENT_CATALOG[item.action.implement_id];
                item_lvl = implement_levels[item.action.implement_id];
                if (item_lvl >= 2) {
                  is_maxed = true;
                  tag_label = "Nv. 2";
                  effect_label = `${idef.work_width_lv2} linhas`;
                } else if (item_lvl === 1) {
                  is_upgrade = true;
                  required_stage = idef.upgrade_unlock_stage;
                  effective_cost = idef.upgrade_cost;
                  tag_label = "Nv. 1 → 2";
                  effect_label = `${idef.work_width_lv2} linhas`;
                  display_price = `$ ${idef.upgrade_cost.toLocaleString("pt-BR")}`;
                } else {
                  tag_label = "Nv. 1";
                  effect_label = `${idef.work_width} linhas`;
                }
              }

              const is_locked = !is_maxed && unlock_stage < required_stage;
              const lock_hint = get_unlock_requirement_label(required_stage);
              const needs_garage =
                !is_maxed &&
                !is_upgrade &&
                item.action.kind === "vehicle" &&
                VEHICLE_CATALOG[item.action.vehicle_kind]
                  .requires_garage_slot &&
                used_vehicle_slots >= max_vehicle_slots;
              const is_disabled = is_soon || is_locked || is_maxed;
              const is_active =
                is_maxed ||
                (!is_disabled && is_item_active(item, active_tool));
              const unaffordable =
                !is_disabled &&
                !needs_garage &&
                effective_cost !== null &&
                money < effective_cost;

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={is_disabled}
                  title={item.description}
                  className={`shop-card ${is_active ? "is-active" : ""} ${
                    is_locked ? "is-locked" : ""
                  } ${is_soon ? "is-soon" : ""}`}
                  onClick={() => {
                    if (drag_ref.current.moved) {
                      drag_ref.current.moved = false;
                      return;
                    }
                    if (is_disabled) return;
                    if (
                      item.action.kind === "building" &&
                      item.action.building_id === "silo" &&
                      silo_level >= 1
                    ) {
                      on_upgrade_silo();
                      return;
                    }
                    if (
                      item.action.kind === "building" &&
                      item.action.building_id === "chicken_coop" &&
                      coop_level >= 1
                    ) {
                      on_upgrade_coop();
                      return;
                    }
                    if (item.action.kind === "vehicle") {
                      on_buy_vehicle(item.action.vehicle_kind);
                      return;
                    }
                    if (item.action.kind === "implement") {
                      on_buy_implement(item.action.implement_id);
                      return;
                    }
                    on_select_tool(item.action, true);
                  }}
                >
                  <div className="shop-card-head">
                    <span
                      className={`shop-tag ${is_upgrade ? "is-upgrade" : ""}`}
                    >
                      {tag_label}
                    </span>
                    {!is_disabled && item.shortcut_key && (
                      <span className="shop-key">{item.shortcut_key}</span>
                    )}
                  </div>

                  <div className="shop-card-visual">
                    <BuildShopItemIcon icon_id={icon_id} size={48} />
                    {is_locked && (
                      <span className="shop-lock-badge" title={lock_hint}>
                        <LockBadgeIcon size={14} />
                        Missão
                      </span>
                    )}
                  </div>

                  <div className="shop-card-info">
                    <strong>{title_label}</strong>
                    <span>{is_locked ? lock_hint : effect_label}</span>
                  </div>

                  <div
                    className={`shop-card-price ${
                      is_soon
                        ? "is-muted"
                        : is_locked || needs_garage
                          ? "is-locked"
                          : is_maxed
                            ? ""
                            : unaffordable
                              ? "is-unaffordable"
                              : ""
                    }`}
                  >
                    {is_soon
                      ? "Em breve"
                      : is_locked
                        ? "Via Missão"
                        : is_maxed
                          ? is_garage_owned
                            ? "Construída"
                            : is_house_maxed
                              ? "Limite (3/3)"
                              : item_lvl >= 2
                                ? `Nv. ${item_lvl} · Máx.`
                                : "Adquirido"
                          : needs_garage
                            ? max_vehicle_slots === 0
                              ? "Requer Garagem"
                              : "Garagem cheia"
                            : display_price}
                  </div>
                </button>
              );
            })}
          </div>

          {can_scroll_right && (
            <button
              type="button"
              className="shop-rail-arrow is-right"
              onClick={() => scroll_rail_by(340)}
              aria-label="Rolar para direita"
            >
              ›
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
