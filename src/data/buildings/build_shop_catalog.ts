import {
  FIELD_UPGRADE_CATALOG,
  type FieldUpgradeToolId,
} from "../crops/field_upgrades_catalog";
import {
  IMPLEMENT_CATALOG,
  VEHICLE_CATALOG,
  type ImplementKindId,
  type VehicleKindId,
} from "../vehicles/vehicle_catalog";
import { FARMLAND_DEF } from "../world_grid_config";
import {
  BUILDING_CATALOG,
  type PlaceableBuildingId,
} from "./building_catalog";

export type BuildShopCategoryId =
  | "agriculture"
  | "buildings"
  | "fleet"
  | "decor";

export type BuildShopSubcategoryId =
  | "fields"
  | "storage"
  | "livestock"
  | "infra"
  | "vehicles"
  | "implements"
  | "decor_all";

export type BuildShopIconId =
  | "farmland"
  | "land_deed"
  | "sprinkler_1"
  | "sprinkler_2"
  | "fertilizer"
  | "seed_hay"
  | "seed_corn"
  | "seed_wheat"
  | "seed_soy"
  | "product_egg"
  | "grain_bin"
  | "silo_small"
  | "silo_medium"
  | "silo_industrial"
  | "chicken_coop"
  | "farm_house"
  | "garage"
  | "flower_bed"
  | "garden_lamp"
  | "wood_bench"
  | "rustic_well"
  | "golf_cart"
  | "tractor"
  | "harvester"
  | "plow_impl"
  | "seeder_impl"
  | "sprayer_impl"
  | "trailer_impl"
  | "clear";

export type BuildShopAction =
  | { readonly kind: "farmland" }
  | { readonly kind: "land_deed" }
  | { readonly kind: "field_upgrade"; readonly upgrade_id: FieldUpgradeToolId }
  | { readonly kind: "building"; readonly building_id: PlaceableBuildingId }
  | { readonly kind: "vehicle"; readonly vehicle_kind: VehicleKindId }
  | { readonly kind: "implement"; readonly implement_id: ImplementKindId }
  | { readonly kind: "coming_soon" };

export interface BuildShopSubcategoryDef {
  readonly id: BuildShopSubcategoryId;
  readonly label: string;
}

export interface BuildShopCategoryDef {
  readonly id: BuildShopCategoryId;
  readonly label: string;
  readonly subcategories: readonly BuildShopSubcategoryDef[];
}

export interface BuildShopItemDef {
  readonly id: string;
  readonly category: BuildShopCategoryId;
  readonly subcategory: BuildShopSubcategoryId;
  readonly title: string;
  readonly description: string;
  readonly size_label: string;
  readonly effect_label: string;
  readonly cost: number | null;
  readonly cost_label: string;
  readonly unlock_stage: number;
  readonly unlock_level: number;
  readonly shortcut_key?: string;
  readonly icon_id: BuildShopIconId;
  readonly action: BuildShopAction;
}

/**
 * 4 abas principais escaláveis com subcategorias internas (suporta dezenas de itens com scroll horizontal).
 */
export const BUILD_SHOP_CATEGORIES: readonly BuildShopCategoryDef[] =
  Object.freeze([
    {
      id: "agriculture",
      label: "Lavoura",
      subcategories: [{ id: "fields", label: "Campos & Solo" }],
    },
    {
      id: "buildings",
      label: "Construções",
      subcategories: [
        { id: "storage", label: "Silos & Estoque" },
        { id: "livestock", label: "Animais" },
        { id: "infra", label: "Estrutura & Terras" },
      ],
    },
    {
      id: "fleet",
      label: "Frota",
      subcategories: [
        { id: "vehicles", label: "Veículos" },
        { id: "implements", label: "Implementos" },
      ],
    },
    {
      id: "decor",
      label: "Decorar",
      subcategories: [{ id: "decor_all", label: "Jardim & Luzes" }],
    },
  ]);

const silo = BUILDING_CATALOG.silo;
const coop = BUILDING_CATALOG.chicken_coop;
const house = BUILDING_CATALOG.farm_house;
const garage = BUILDING_CATALOG.garage;
const flowers = BUILDING_CATALOG.flower_bed;
const lamp = BUILDING_CATALOG.garden_lamp;
const bench = BUILDING_CATALOG.wood_bench;
const well = BUILDING_CATALOG.rustic_well;
const sp1 = FIELD_UPGRADE_CATALOG.sprinkler_1;

export const BUILD_SHOP_ITEMS: readonly BuildShopItemDef[] = Object.freeze([
  // 1. Lavoura -> Campos & Solo
  {
    id: "farmland",
    category: "agriculture",
    subcategory: "fields",
    title: "Novo Campo",
    description: "Arraste sobre o grid para criar novos talhões cultiváveis.",
    size_label: "Arrastar",
    effect_label: "Área de plantio",
    cost: FARMLAND_DEF.cost_per_tile,
    cost_label: `$ ${FARMLAND_DEF.cost_per_tile} / m²`,
    unlock_stage: 1,
    unlock_level: 1,
    shortcut_key: "1",
    icon_id: "farmland",
    action: { kind: "farmland" },
  },
  {
    id: "sprinkler_1",
    category: "agriculture",
    subcategory: "fields",
    title: sp1.name,
    description: sp1.description,
    size_label: "Arrastar",
    effect_label: sp1.effect_label,
    cost: sp1.cost_per_tile,
    cost_label: `$ ${sp1.cost_per_tile} / m²`,
    unlock_stage: sp1.unlock_stage,
    unlock_level: sp1.unlock_level,
    icon_id: "sprinkler_1",
    action: { kind: "field_upgrade", upgrade_id: "sprinkler_1" },
  },

  // 2a. Construções -> Silo Principal (Nv. 1 -> Nv. 5)
  {
    id: "silo",
    category: "buildings",
    subcategory: "storage",
    title: silo.name,
    description: silo.description,
    size_label: `${silo.width}×${silo.height} m`,
    effect_label: `+${silo.storage_bonus} un`,
    cost: silo.cost,
    cost_label: `$ ${silo.cost.toLocaleString("pt-BR")}`,
    unlock_stage: silo.unlock_stage,
    unlock_level: silo.unlock_level,
    shortcut_key: "2",
    icon_id: "grain_bin",
    action: { kind: "building", building_id: "silo" },
  },

  // 2b. Construções -> Animais (Galinheiro Nv. 1 -> Nv. 5)
  {
    id: "chicken_coop",
    category: "buildings",
    subcategory: "livestock",
    title: coop.name,
    description: coop.description,
    size_label: `${coop.width}×${coop.height} m`,
    effect_label: "Milho → Ovos ($ 75)",
    cost: coop.cost,
    cost_label: `$ ${coop.cost.toLocaleString("pt-BR")}`,
    unlock_stage: coop.unlock_stage,
    unlock_level: coop.unlock_level,
    icon_id: "chicken_coop",
    action: { kind: "building", building_id: "chicken_coop" },
  },

  // 2b. Construções -> Estrutura & Terras
  {
    id: "land_deed",
    category: "buildings",
    subcategory: "infra",
    title: "Título de Terra",
    description: "Adquira escritura de um hectare 16×16 vizinho à fazenda.",
    size_label: "16×16 m",
    effect_label: "Expandir cerca",
    cost: null,
    cost_label: "Progressivo",
    unlock_stage: 3,
    unlock_level: 1,
    icon_id: "land_deed",
    action: { kind: "land_deed" },
  },
  {
    id: "farm_house",
    category: "buildings",
    subcategory: "infra",
    title: house.name,
    description: house.description,
    size_label: `${house.width}×${house.height} m`,
    effect_label: "+2 Trabalhadores",
    cost: house.cost,
    cost_label: `$ ${house.cost.toLocaleString("pt-BR")}`,
    unlock_stage: house.unlock_stage,
    unlock_level: house.unlock_level,
    icon_id: "farm_house",
    action: { kind: "building", building_id: "farm_house" },
  },
  {
    id: "garage",
    category: "buildings",
    subcategory: "infra",
    title: garage.name,
    description: garage.description,
    size_label: `${garage.width}×${garage.height} m`,
    effect_label: "+2 Vagas veículos",
    cost: garage.cost,
    cost_label: `$ ${garage.cost.toLocaleString("pt-BR")}`,
    unlock_stage: garage.unlock_stage,
    unlock_level: garage.unlock_level,
    icon_id: "garage",
    action: { kind: "building", building_id: "garage" },
  },

  // 3a. Frota -> Veículos
  {
    id: "machine_golf_cart",
    category: "fleet",
    subcategory: "vehicles",
    title: VEHICLE_CATALOG.golf_cart.name,
    description: VEHICLE_CATALOG.golf_cart.description,
    size_label: "Livre",
    effect_label: "Mobilidade rápida",
    cost: VEHICLE_CATALOG.golf_cart.cost,
    cost_label: `$ ${VEHICLE_CATALOG.golf_cart.cost.toLocaleString("pt-BR")}`,
    unlock_stage: VEHICLE_CATALOG.golf_cart.unlock_stage,
    unlock_level: VEHICLE_CATALOG.golf_cart.unlock_level,
    icon_id: "golf_cart",
    action: { kind: "vehicle", vehicle_kind: "golf_cart" },
  },
  {
    id: "machine_tractor",
    category: "fleet",
    subcategory: "vehicles",
    title: VEHICLE_CATALOG.tractor.name,
    description: VEHICLE_CATALOG.tractor.description,
    size_label: "Garagem",
    effect_label: "Engate 3×1",
    cost: VEHICLE_CATALOG.tractor.cost,
    cost_label: `$ ${VEHICLE_CATALOG.tractor.cost.toLocaleString("pt-BR")}`,
    unlock_stage: VEHICLE_CATALOG.tractor.unlock_stage,
    unlock_level: VEHICLE_CATALOG.tractor.unlock_level,
    icon_id: "tractor",
    action: { kind: "vehicle", vehicle_kind: "tractor" },
  },
  {
    id: "machine_harvester",
    category: "fleet",
    subcategory: "vehicles",
    title: VEHICLE_CATALOG.harvester.name,
    description: VEHICLE_CATALOG.harvester.description,
    size_label: "Garagem",
    effect_label: "3 → 4 linhas",
    cost: VEHICLE_CATALOG.harvester.cost,
    cost_label: `$ ${VEHICLE_CATALOG.harvester.cost.toLocaleString("pt-BR")}`,
    unlock_stage: VEHICLE_CATALOG.harvester.unlock_stage,
    unlock_level: VEHICLE_CATALOG.harvester.unlock_level,
    icon_id: "harvester",
    action: { kind: "vehicle", vehicle_kind: "harvester" },
  },

  // 3b. Frota -> Implementos
  {
    id: "impl_plow",
    category: "fleet",
    subcategory: "implements",
    title: IMPLEMENT_CATALOG.plow_impl.name,
    description: IMPLEMENT_CATALOG.plow_impl.description,
    size_label: "Engate 3 m",
    effect_label: "Aragem 3×1",
    cost: IMPLEMENT_CATALOG.plow_impl.cost,
    cost_label: `$ ${IMPLEMENT_CATALOG.plow_impl.cost.toLocaleString("pt-BR")}`,
    unlock_stage: IMPLEMENT_CATALOG.plow_impl.unlock_stage,
    unlock_level: IMPLEMENT_CATALOG.plow_impl.unlock_level,
    icon_id: "plow_impl",
    action: { kind: "implement", implement_id: "plow_impl" },
  },
  {
    id: "impl_seeder",
    category: "fleet",
    subcategory: "implements",
    title: IMPLEMENT_CATALOG.seeder_impl.name,
    description: IMPLEMENT_CATALOG.seeder_impl.description,
    size_label: "Engate 3 m",
    effect_label: "Plantio 3×1",
    cost: IMPLEMENT_CATALOG.seeder_impl.cost,
    cost_label: `$ ${IMPLEMENT_CATALOG.seeder_impl.cost.toLocaleString("pt-BR")}`,
    unlock_stage: IMPLEMENT_CATALOG.seeder_impl.unlock_stage,
    unlock_level: IMPLEMENT_CATALOG.seeder_impl.unlock_level,
    icon_id: "seeder_impl",
    action: { kind: "implement", implement_id: "seeder_impl" },
  },
  {
    id: "impl_sprayer",
    category: "fleet",
    subcategory: "implements",
    title: IMPLEMENT_CATALOG.sprayer_impl.name,
    description: IMPLEMENT_CATALOG.sprayer_impl.description,
    size_label: "Engate 5 m",
    effect_label: "Adubo 2× (5×1)",
    cost: IMPLEMENT_CATALOG.sprayer_impl.cost,
    cost_label: `$ ${IMPLEMENT_CATALOG.sprayer_impl.cost.toLocaleString("pt-BR")}`,
    unlock_stage: IMPLEMENT_CATALOG.sprayer_impl.unlock_stage,
    unlock_level: IMPLEMENT_CATALOG.sprayer_impl.unlock_level,
    icon_id: "sprayer_impl",
    action: { kind: "implement", implement_id: "sprayer_impl" },
  },

  // 4. Decorar -> Jardim & Luzes
  {
    id: "flower_bed",
    category: "decor",
    subcategory: "decor_all",
    title: flowers.name,
    description: flowers.description,
    size_label: `${flowers.width}×${flowers.height} m`,
    effect_label: `+${flowers.beauty_score} Status`,
    cost: flowers.cost,
    cost_label: `$ ${flowers.cost}`,
    unlock_stage: flowers.unlock_stage,
    unlock_level: flowers.unlock_level,
    icon_id: "flower_bed",
    action: { kind: "building", building_id: "flower_bed" },
  },
  {
    id: "garden_lamp",
    category: "decor",
    subcategory: "decor_all",
    title: lamp.name,
    description: lamp.description,
    size_label: `${lamp.width}×${lamp.height} m`,
    effect_label: `+${lamp.beauty_score} Status`,
    cost: lamp.cost,
    cost_label: `$ ${lamp.cost}`,
    unlock_stage: lamp.unlock_stage,
    unlock_level: lamp.unlock_level,
    icon_id: "garden_lamp",
    action: { kind: "building", building_id: "garden_lamp" },
  },
  {
    id: "wood_bench",
    category: "decor",
    subcategory: "decor_all",
    title: bench.name,
    description: bench.description,
    size_label: `${bench.width}×${bench.height} m`,
    effect_label: `+${bench.beauty_score} Status`,
    cost: bench.cost,
    cost_label: `$ ${bench.cost}`,
    unlock_stage: bench.unlock_stage,
    unlock_level: bench.unlock_level,
    icon_id: "wood_bench",
    action: { kind: "building", building_id: "wood_bench" },
  },
  {
    id: "rustic_well",
    category: "decor",
    subcategory: "decor_all",
    title: well.name,
    description: well.description,
    size_label: `${well.width}×${well.height} m`,
    effect_label: `+${well.beauty_score} Status`,
    cost: well.cost,
    cost_label: `$ ${well.cost}`,
    unlock_stage: well.unlock_stage,
    unlock_level: well.unlock_level,
    icon_id: "rustic_well",
    action: { kind: "building", building_id: "rustic_well" },
  },
]);
