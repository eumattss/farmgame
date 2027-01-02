/**
 * Contrato global de eventos do jogo (ver docs/ARCHITECTURE.md).
 */
export interface GameEventMap {
  money_changed: { balance: number; delta: number; reason: string };
  inventory_changed: { item_id: string; amount: number; delta: number };
  crop_planted: { grid_x: number; grid_z: number; crop_id: string };
  crop_harvested: {
    grid_x: number;
    grid_z: number;
    crop_id: string;
    yield_amount: number;
  };
  farmland_created: { count: number };
  sprinkler_installed: { count: number };
  soil_prepared: { gx: number; gz: number };
  crop_fertilized: { gx: number; gz: number; crop_id: string };
  silo_upgraded: { level: number };
  livestock_fed: {
    instance_id: string;
    building_id: string;
    crop_id: string;
    amount: number;
  };
  livestock_produced: {
    instance_id: string;
    building_id: string;
    product_id: string;
    amount: number;
  };
  livestock_collected: {
    instance_id: string;
    building_id: string;
    product_id: string;
    amount: number;
  };
  livestock_upgraded: {
    instance_id: string;
    building_id: string;
    level: number;
  };
  building_placed: { grid_x: number; grid_z: number; building_id: string };
  land_plot_unlocked: { plot_id: string };
  sale_completed: {
    market_id: string;
    item_id: string;
    quantity: number;
    revenue: number;
  };
  xp_gained: {
    amount: number;
    total_xp: number;
    level: number;
    source: string;
    world_x?: number;
    world_z?: number;
  };
  level_up: {
    level: number;
    total_xp: number;
    reward_money?: number;
  };
  stage_unlocked: {
    stage: number;
    name: string;
    unlocks_summary: string;
  };
  weekly_rank_up: {
    title: string;
    reward_money: number;
    week_number: number;
  };
  task_completed: {
    task_id: string;
    reward_money: number;
    reward_xp: number;
  };
  worker_hired: {
    worker_id: string;
    role: string;
  };
  worker_fired: {
    worker_id: string;
    role: string;
  };
  worker_action: {
    worker_id: string;
    action: "prepare" | "plant" | "fertilize" | "harvest" | "deliver" | "feed";
    gx: number;
    gz: number;
    crop_id?: string;
  };
  vehicle_purchased: {
    vehicle_id: string;
    kind: string;
  };
  implement_purchased: {
    implement_id: string;
  };
  day_passed: { day: number };
  time_updated: {
    day: number;
    hour: number;
    minute: number;
    normalized_day: number;
    speed: number;
    paused: boolean;
  };
  tile_updated: { gx: number; gz: number };
  obstacle_hit: {
    gx: number;
    gz: number;
    obstacle_id: string;
    remaining_hp: number;
    max_hp: number;
  };
  obstacle_cleared: {
    gx: number;
    gz: number;
    obstacle_id: string;
    reward_item: string;
    reward_amount: number;
  };
}

export type GameEventKey = keyof GameEventMap;
export type GameEventListener<K extends GameEventKey> = (
  payload: GameEventMap[K]
) => void;

/**
 * Barramento tipado para comunicação desacoplada entre módulos.
 */
export class EventBus {
  private readonly listeners = new Map<
    GameEventKey,
    Set<GameEventListener<GameEventKey>>
  >();

  on<K extends GameEventKey>(
    event: K,
    listener: GameEventListener<K>
  ): () => void {
    let event_listeners = this.listeners.get(event);
    if (!event_listeners) {
      event_listeners = new Set();
      this.listeners.set(event, event_listeners);
    }
    const typed_listener = listener as GameEventListener<GameEventKey>;
    event_listeners.add(typed_listener);
    return () => this.off(event, listener);
  }

  once<K extends GameEventKey>(
    event: K,
    listener: GameEventListener<K>
  ): () => void {
    const unsubscribe = this.on(event, (payload) => {
      unsubscribe();
      listener(payload);
    });
    return unsubscribe;
  }

  off<K extends GameEventKey>(event: K, listener: GameEventListener<K>): void {
    const event_listeners = this.listeners.get(event);
    if (!event_listeners) {
      return;
    }
    event_listeners.delete(listener as GameEventListener<GameEventKey>);
    if (event_listeners.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit<K extends GameEventKey>(event: K, payload: GameEventMap[K]): void {
    const event_listeners = this.listeners.get(event);
    if (!event_listeners || event_listeners.size === 0) {
      return;
    }
    // Copia a lista antes de iterar para evitar problemas se um listener se desinscrever.
    for (const listener of Array.from(event_listeners)) {
      listener(payload);
    }
  }

  clear(): void {
    this.listeners.clear();
  }
}
