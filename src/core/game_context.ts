import { DEFAULT_GAME_CONFIG, type GameConfig } from "../data/game_config";
import { EventBus } from "./event_bus";
import { GameState } from "./game_state";
import { TimeSystem } from "./time_system";

export interface GameContext {
  readonly config: GameConfig;
  readonly event_bus: EventBus;
  readonly game_state: GameState;
  readonly time_system: TimeSystem;
  dispose: () => void;
}

/**
 * Monta os serviços centrais da simulação sem depender de DOM ou Three.js.
 */
export function create_game_context(
  config: GameConfig = DEFAULT_GAME_CONFIG
): GameContext {
  const event_bus = new EventBus();
  const game_state = new GameState(event_bus, config);
  const time_system = new TimeSystem(event_bus, config);

  const unsubscribe_day = event_bus.on("day_passed", ({ day }) => {
    game_state.set_day(day);
  });

  return {
    config,
    event_bus,
    game_state,
    time_system,
    dispose: () => {
      unsubscribe_day();
      event_bus.clear();
    },
  };
}
