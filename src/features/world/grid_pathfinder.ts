import { WORLD_GRID_CONSTANTS } from "../../data/world_grid_config";
import type { WorldGrid } from "./world_grid";

export interface Waypoint {
  readonly x: number;
  readonly z: number;
}

export interface PathObstacleDisc {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

export interface FindPathOptions {
  readonly clearance?: number;
  readonly avoid_farmland?: boolean;
  readonly smooth_curves?: boolean;
  readonly dynamic_obstacles?: readonly PathObstacleDisc[];
}

const MAX_EXPANSIONS = 2600;
const DIRS_8: readonly [number, number, number][] = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, 1.414],
  [-1, 1, 1.414],
  [1, -1, 1.414],
  [-1, -1, 1.414],
];

function key_of(gx: number, gz: number): number {
  return (gx + 512) * 1024 + (gz + 512);
}

function is_blocked_by_dynamic(
  gx: number,
  gz: number,
  obstacles?: readonly PathObstacleDisc[]
): boolean {
  if (!obstacles || obstacles.length === 0) return false;
  const cx = gx + 0.5;
  const cz = gz + 0.5;
  for (const o of obstacles) {
    if (Math.hypot(cx - o.x, cz - o.z) < o.radius) return true;
  }
  return false;
}

function is_walkable(
  grid: WorldGrid,
  gx: number,
  gz: number,
  sgx: number,
  sgz: number,
  ggx: number,
  ggz: number,
  clearance: number,
  dynamic_obstacles?: readonly PathObstacleDisc[]
): boolean {
  if (
    gx < WORLD_GRID_CONSTANTS.bounds_min_x ||
    gx > WORLD_GRID_CONSTANTS.bounds_max_x ||
    gz < WORLD_GRID_CONSTANTS.bounds_min_z ||
    gz > WORLD_GRID_CONSTANTS.bounds_max_z
  ) {
    return false;
  }
  const near_start = Math.abs(gx - sgx) <= 1 && Math.abs(gz - sgz) <= 1;
  const near_goal = Math.abs(gx - ggx) <= 1 && Math.abs(gz - ggz) <= 1;
  if (gx === sgx && gz === sgz) return true;
  if (gx === ggx && gz === ggz) return true;

  if (!grid.is_tile_unlocked(gx, gz)) {
    const cell = grid.get_cell(gx, gz);
    if (!cell || cell.surface !== "main_road") return false;
  }
  if (grid.is_cell_blocked_for_movement(gx, gz)) return false;

  if (!near_start && !near_goal && is_blocked_by_dynamic(gx, gz, dynamic_obstacles)) {
    return false;
  }

  if (clearance > 0 && !near_start && !near_goal) {
    for (let dx = -clearance; dx <= clearance; dx += 1) {
      for (let dz = -clearance; dz <= clearance; dz += 1) {
        if (dx === 0 && dz === 0) continue;
        if (grid.is_cell_blocked_for_movement(gx + dx, gz + dz)) return false;
      }
    }
  }
  return true;
}

function tile_extra_cost(
  grid: WorldGrid,
  gx: number,
  gz: number,
  avoid_farmland: boolean
): number {
  let extra = 0;
  const cell = grid.get_cell(gx, gz);
  if (
    avoid_farmland &&
    cell &&
    (cell.surface === "farmland" || cell.surface === "farmland_raw")
  ) {
    // Custo suave alto desencoraja cruzar lavouras durante trânsito entre garagem/silo/campos.
    extra += 3.8;
  }
  // Leve preferência por ficar afastado 1 bloco extra de paredes/prédios para curvas mais folgadas.
  if (
    grid.is_cell_blocked_for_movement(gx + 1, gz) ||
    grid.is_cell_blocked_for_movement(gx - 1, gz) ||
    grid.is_cell_blocked_for_movement(gx, gz + 1) ||
    grid.is_cell_blocked_for_movement(gx, gz - 1)
  ) {
    extra += 0.65;
  }
  return extra;
}

function has_clear_line(
  grid: WorldGrid,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  sgx: number,
  sgz: number,
  ggx: number,
  ggz: number,
  clearance: number,
  avoid_farmland: boolean,
  dynamic_obstacles?: readonly PathObstacleDisc[]
): boolean {
  const dist = Math.hypot(x2 - x1, z2 - z1);
  const steps = Math.max(2, Math.ceil(dist * 2.4));
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const gx = Math.floor(x1 + (x2 - x1) * t);
    const gz = Math.floor(z1 + (z2 - z1) * t);
    if (
      !is_walkable(
        grid,
        gx,
        gz,
        sgx,
        sgz,
        ggx,
        ggz,
        clearance,
        dynamic_obstacles
      )
    ) {
      return false;
    }
    if (avoid_farmland) {
      const cell = grid.get_cell(gx, gz);
      if (cell && (cell.surface === "farmland" || cell.surface === "farmland_raw")) {
        return false;
      }
    }
  }
  return true;
}

/**
 * Converte quinas secas em arcos quadráticos suaves (fillets) para que veículos
 * desenhem trajetórias orgânicas em curva sem guinadas robóticas de 90°.
 */
function fillet_organic_curves(
  grid: WorldGrid,
  start_x: number,
  start_z: number,
  waypoints: Waypoint[],
  sgx: number,
  sgz: number,
  ggx: number,
  ggz: number,
  clearance: number,
  dynamic_obstacles?: readonly PathObstacleDisc[]
): Waypoint[] {
  if (waypoints.length <= 1) return waypoints;
  const pts: Waypoint[] = [{ x: start_x, z: start_z }, ...waypoints];
  const curved: Waypoint[] = [];

  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1]!;
    const curr = pts[i]!;
    const next = pts[i + 1]!;

    const v1x = prev.x - curr.x;
    const v1z = prev.z - curr.z;
    const v2x = next.x - curr.x;
    const v2z = next.z - curr.z;
    const d1 = Math.hypot(v1x, v1z);
    const d2 = Math.hypot(v2x, v2z);

    if (d1 < 1.0 || d2 < 1.0) {
      curved.push(curr);
      continue;
    }

    const r = Math.min(2.1, d1 * 0.36, d2 * 0.36);
    const p0x = curr.x + (v1x / d1) * r;
    const p0z = curr.z + (v1z / d1) * r;
    const p2x = curr.x + (v2x / d2) * r;
    const p2z = curr.z + (v2z / d2) * r;

    const samples: Waypoint[] = [];
    let arc_safe = true;
    for (const t of [0.2, 0.5, 0.8]) {
      const omt = 1 - t;
      const sx = omt * omt * p0x + 2 * omt * t * curr.x + t * t * p2x;
      const sz = omt * omt * p0z + 2 * omt * t * curr.z + t * t * p2z;
      if (
        !is_walkable(
          grid,
          Math.floor(sx),
          Math.floor(sz),
          sgx,
          sgz,
          ggx,
          ggz,
          clearance,
          dynamic_obstacles
        )
      ) {
        arc_safe = false;
        break;
      }
      samples.push({ x: sx, z: sz });
    }

    if (arc_safe) {
      curved.push(...samples);
    } else {
      curved.push(curr);
    }
  }

  curved.push(pts[pts.length - 1]!);
  return curved;
}

function run_astar(
  grid: WorldGrid,
  start_x: number,
  start_z: number,
  goal_x: number,
  goal_z: number,
  clearance: number,
  avoid_farmland: boolean,
  smooth_curves: boolean,
  dynamic_obstacles?: readonly PathObstacleDisc[]
): Waypoint[] | null {
  const sgx = Math.floor(start_x);
  const sgz = Math.floor(start_z);
  const ggx = Math.floor(goal_x);
  const ggz = Math.floor(goal_z);

  if (sgx === ggx && sgz === ggz) {
    return [{ x: goal_x, z: goal_z }];
  }

  if (
    has_clear_line(
      grid,
      start_x,
      start_z,
      goal_x,
      goal_z,
      sgx,
      sgz,
      ggx,
      ggz,
      clearance,
      avoid_farmland,
      dynamic_obstacles
    )
  ) {
    return [{ x: goal_x, z: goal_z }];
  }

  const start_key = key_of(sgx, sgz);
  const goal_key = key_of(ggx, ggz);

  const g_score = new Map<number, number>();
  const came_from = new Map<number, number>();
  const closed = new Set<number>();

  const open_keys: number[] = [start_key];
  const open_f: number[] = [Math.hypot(ggx - sgx, ggz - sgz)];
  const open_x: number[] = [sgx];
  const open_z: number[] = [sgz];
  const in_open = new Set<number>([start_key]);
  g_score.set(start_key, 0);

  let expansions = 0;
  let found = false;

  while (open_keys.length > 0 && expansions < MAX_EXPANSIONS) {
    let best_i = 0;
    let best_f = open_f[0]!;
    for (let i = 1; i < open_f.length; i += 1) {
      if (open_f[i]! < best_f) {
        best_f = open_f[i]!;
        best_i = i;
      }
    }

    const cur_key = open_keys[best_i]!;
    const cx = open_x[best_i]!;
    const cz = open_z[best_i]!;

    const last = open_keys.length - 1;
    open_keys[best_i] = open_keys[last]!;
    open_f[best_i] = open_f[last]!;
    open_x[best_i] = open_x[last]!;
    open_z[best_i] = open_z[last]!;
    open_keys.pop();
    open_f.pop();
    open_x.pop();
    open_z.pop();
    in_open.delete(cur_key);

    if (cur_key === goal_key) {
      found = true;
      break;
    }

    closed.add(cur_key);
    expansions += 1;
    const cur_g = g_score.get(cur_key) ?? 0;

    for (const [dx, dz, cost] of DIRS_8) {
      const nx = cx + dx;
      const nz = cz + dz;
      const nk = key_of(nx, nz);
      if (closed.has(nk)) continue;
      if (
        !is_walkable(
          grid,
          nx,
          nz,
          sgx,
          sgz,
          ggx,
          ggz,
          clearance,
          dynamic_obstacles
        )
      ) {
        continue;
      }

      if (dx !== 0 && dz !== 0) {
        if (
          !is_walkable(
            grid,
            cx + dx,
            cz,
            sgx,
            sgz,
            ggx,
            ggz,
            clearance,
            dynamic_obstacles
          ) ||
          !is_walkable(
            grid,
            cx,
            cz + dz,
            sgx,
            sgz,
            ggx,
            ggz,
            clearance,
            dynamic_obstacles
          )
        ) {
          continue;
        }
      }

      const tentative_g =
        cur_g + cost + tile_extra_cost(grid, nx, nz, avoid_farmland);
      const prev_g = g_score.get(nk);
      if (prev_g === undefined || tentative_g < prev_g) {
        came_from.set(nk, cur_key);
        g_score.set(nk, tentative_g);
        const f = tentative_g + Math.hypot(ggx - nx, ggz - nz);
        if (!in_open.has(nk)) {
          open_keys.push(nk);
          open_f.push(f);
          open_x.push(nx);
          open_z.push(nz);
          in_open.add(nk);
        } else {
          const idx = open_keys.indexOf(nk);
          if (idx !== -1) open_f[idx] = f;
        }
      }
    }
  }

  if (!found) return null;

  const raw: Waypoint[] = [];
  let k: number | undefined = goal_key;
  while (k !== undefined && k !== start_key) {
    const gx = Math.floor(k / 1024) - 512;
    const gz = (k % 1024) - 512;
    raw.push({ x: gx + 0.5, z: gz + 0.5 });
    k = came_from.get(k);
  }
  raw.reverse();
  if (raw.length > 0) {
    raw[raw.length - 1] = { x: goal_x, z: goal_z };
  } else {
    raw.push({ x: goal_x, z: goal_z });
  }

  // String-pull preservando o desvio de lavouras e obstáculos.
  const smooth: Waypoint[] = [];
  let anchor_x = start_x;
  let anchor_z = start_z;
  let idx = 0;
  while (idx < raw.length) {
    let farthest = idx;
    for (let j = raw.length - 1; j > idx; j -= 1) {
      const pt = raw[j]!;
      if (
        has_clear_line(
          grid,
          anchor_x,
          anchor_z,
          pt.x,
          pt.z,
          sgx,
          sgz,
          ggx,
          ggz,
          clearance,
          avoid_farmland,
          dynamic_obstacles
        )
      ) {
        farthest = j;
        break;
      }
    }
    const chosen = raw[farthest]!;
    smooth.push(chosen);
    anchor_x = chosen.x;
    anchor_z = chosen.z;
    idx = farthest + 1;
  }

  if (smooth_curves) {
    return fillet_organic_curves(
      grid,
      start_x,
      start_z,
      smooth,
      sgx,
      sgz,
      ggx,
      ggz,
      clearance,
      dynamic_obstacles
    );
  }
  return smooth;
}

/**
 * Calcula rota livre de colisões com prédios e obstáculos para NPCs e veículos,
 * com suporte a curvas orgânicas suavizadas e desvio de lavouras em trânsito.
 */
export function find_world_path(
  grid: WorldGrid,
  start_x: number,
  start_z: number,
  goal_x: number,
  goal_z: number,
  clearance_or_options: number | FindPathOptions = 0
): Waypoint[] {
  const opts: FindPathOptions =
    typeof clearance_or_options === "number"
      ? { clearance: clearance_or_options }
      : clearance_or_options;
  const clearance = opts.clearance ?? 0;
  const avoid_farmland = opts.avoid_farmland ?? false;
  const smooth_curves = opts.smooth_curves ?? false;
  const dyn = opts.dynamic_obstacles;

  if (clearance > 0) {
    const safe = run_astar(
      grid,
      start_x,
      start_z,
      goal_x,
      goal_z,
      clearance,
      avoid_farmland,
      smooth_curves,
      dyn
    );
    if (safe) return safe;
  }
  if (dyn && dyn.length > 0) {
    const without_dyn = run_astar(
      grid,
      start_x,
      start_z,
      goal_x,
      goal_z,
      clearance,
      avoid_farmland,
      smooth_curves
    );
    if (without_dyn) return without_dyn;
  }
  const tight = run_astar(
    grid,
    start_x,
    start_z,
    goal_x,
    goal_z,
    0,
    avoid_farmland,
    smooth_curves
  );
  if (tight) return tight;
  const fallback = run_astar(
    grid,
    start_x,
    start_z,
    goal_x,
    goal_z,
    0,
    false,
    smooth_curves
  );
  return fallback ?? [{ x: goal_x, z: goal_z }];
}
