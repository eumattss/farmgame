import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

function prep(
  geo: THREE.BufferGeometry,
  pos: [number, number, number],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1]
): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(...scale)
  );
  g.applyMatrix4(m);
  if (g.attributes.uv) g.deleteAttribute("uv");
  geo.dispose();
  return g;
}

function combine(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error("Falha ao combinar geometrias de cultura 3D.");
  }
  merged.computeVertexNormals();
  return merged;
}

/**
 * Estágio 0 (Broto recém-germinado): haste curta + 2 cotilédones abertos.
 */
export function build_sprout_geometry(): THREE.BufferGeometry {
  return combine([
    prep(new THREE.CylinderGeometry(0.02, 0.028, 0.14, 5), [0, 0.07, 0]),
    prep(new THREE.SphereGeometry(0.08, 6, 5), [-0.07, 0.14, 0], [0, 0, 0.45], [1.2, 0.35, 0.7]),
    prep(new THREE.SphereGeometry(0.08, 6, 5), [0.07, 0.14, 0], [0, 0, -0.45], [1.2, 0.35, 0.7]),
  ]);
}

/**
 * CAPIM — Touceira densa de hastes verdes em leque (estágios 1 a 3 escalando).
 */
export function build_hay_body_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blades: readonly [number, number, number, number, number][] = [
    [-0.18, -0.14, 0.24, -0.18, 0.56],
    [0.16, -0.16, 0.22, 0.2, 0.54],
    [-0.16, 0.16, -0.22, -0.2, 0.58],
    [0.18, 0.14, -0.2, 0.24, 0.55],
    [0.0, -0.2, 0.28, 0.04, 0.62],
    [0.0, 0.2, -0.26, -0.04, 0.6],
    [-0.22, 0.0, 0.04, -0.28, 0.58],
    [0.22, 0.0, -0.04, 0.28, 0.58],
    [0.0, 0.0, 0.05, -0.05, 0.68],
  ];
  for (const [bx, bz, rx, rz, h] of blades) {
    parts.push(
      prep(
        new THREE.ConeGeometry(0.068, h, 5),
        [bx, h * 0.46, bz],
        [rx, 0, rz],
        [1.1, 1, 0.65]
      )
    );
  }
  return combine(parts);
}

/** CAPIM — Espiguetas/pontas douradas de feno maduro visíveis no Estágio 3. */
export function build_hay_tips_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tips: readonly [number, number, number][] = [
    [-0.15, 0.54, -0.12],
    [0.15, 0.52, -0.14],
    [-0.14, 0.56, 0.14],
    [0.16, 0.53, 0.12],
    [0.0, 0.64, 0.0],
  ];
  for (const [tx, ty, tz] of tips) {
    parts.push(
      prep(
        new THREE.CylinderGeometry(0.025, 0.045, 0.18, 5),
        [tx, ty, tz],
        [tz * 0.8, 0, -tx * 0.8]
      )
    );
  }
  return combine(parts);
}

/**
 * MILHO — 2 colmos altos por célula com folhas longas arqueadas.
 */
export function build_corn_body_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const stalks: readonly [number, number, number][] = [
    [-0.17, -0.1, 0.2],
    [0.16, 0.12, 2.3],
  ];
  for (const [sx, sz, yaw] of stalks) {
    parts.push(
      prep(new THREE.CylinderGeometry(0.036, 0.052, 1.05, 6), [sx, 0.525, sz])
    );
    // 4 folhas arqueadas ao longo do colmo.
    const leaf_heights = [0.32, 0.52, 0.7, 0.86];
    leaf_heights.forEach((ly, idx) => {
      const a = yaw + idx * 1.65;
      parts.push(
        prep(
          new THREE.BoxGeometry(0.32, 0.025, 0.09),
          [sx + Math.cos(a) * 0.15, ly, sz + Math.sin(a) * 0.15],
          [0, -a, -0.45]
        )
      );
    });
  }
  return combine(parts);
}

/** MILHO — Espigas douradas laterais + pendão no topo (Estágio 3). */
export function build_corn_cobs_geometry(): THREE.BufferGeometry {
  return combine([
    prep(new THREE.CapsuleGeometry(0.055, 0.16, 4, 6), [-0.07, 0.58, -0.06], [0.25, 0, -0.42]),
    prep(new THREE.CapsuleGeometry(0.055, 0.16, 4, 6), [0.06, 0.62, 0.08], [-0.25, 0, 0.42]),
    // Pendões dourados no topo dos 2 pés.
    prep(new THREE.ConeGeometry(0.07, 0.18, 5), [-0.17, 1.12, -0.1]),
    prep(new THREE.ConeGeometry(0.07, 0.18, 5), [0.16, 1.12, 0.12]),
  ]);
}

/**
 * TRIGO — Feixe denso de 7 hastes finas levemente arqueadas para fora.
 */
export function build_wheat_body_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const offsets: readonly [number, number, number, number][] = [
    [0, 0, 0, 0],
    [-0.22, -0.16, 0.12, -0.14],
    [0.2, -0.18, -0.12, -0.12],
    [-0.2, 0.18, 0.14, 0.12],
    [0.22, 0.16, -0.14, 0.12],
    [0.02, -0.24, 0, -0.16],
    [-0.02, 0.24, 0, 0.16],
  ];
  for (const [ox, oz, rz, rx] of offsets) {
    parts.push(
      prep(
        new THREE.CylinderGeometry(0.018, 0.026, 0.68, 5),
        [ox, 0.34, oz],
        [rx, 0, rz]
      )
    );
  }
  return combine(parts);
}

/** TRIGO — Espigas douradas curvadas nas pontas das hastes (Estágio 3). */
export function build_wheat_heads_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tips: readonly [number, number, number, number][] = [
    [0, 0.72, 0, 0.15],
    [-0.26, 0.68, -0.2, 0.3],
    [0.24, 0.68, -0.22, -0.3],
    [-0.24, 0.68, 0.22, 0.3],
    [0.26, 0.68, 0.2, -0.3],
    [0.02, 0.66, -0.3, 0.2],
    [-0.02, 0.66, 0.3, -0.2],
  ];
  for (const [tx, ty, tz, tilt] of tips) {
    parts.push(
      prep(new THREE.CapsuleGeometry(0.036, 0.14, 3, 5), [tx, ty, tz], [tilt, 0, tilt])
    );
  }
  return combine(parts);
}

/**
 * SOJA — Arbusto compacto trifoliado de folhas arredondadas.
 */
export function build_soy_body_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [
    prep(new THREE.CylinderGeometry(0.03, 0.04, 0.38, 5), [0, 0.19, 0]),
    prep(new THREE.DodecahedronGeometry(0.22, 1), [0, 0.42, 0], [0, 0, 0], [1.15, 0.82, 1.15]),
    prep(new THREE.DodecahedronGeometry(0.16, 0), [-0.2, 0.3, -0.14], [0.2, 0.5, 0]),
    prep(new THREE.DodecahedronGeometry(0.16, 0), [0.2, 0.32, 0.14], [-0.2, 1.1, 0]),
    prep(new THREE.DodecahedronGeometry(0.15, 0), [-0.15, 0.33, 0.18], [0, 0.7, 0.2]),
    prep(new THREE.DodecahedronGeometry(0.15, 0), [0.18, 0.29, -0.16], [0, 0.2, -0.2]),
  ];
  return combine(parts);
}

/** SOJA — Vagens bege-douradas visíveis nas laterais do arbusto (Estágio 3). */
export function build_soy_pods_geometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    parts.push(
      prep(
        new THREE.CapsuleGeometry(0.032, 0.09, 3, 5),
        [Math.cos(a) * 0.27, 0.36 + (i % 2) * 0.09, Math.sin(a) * 0.27],
        [0.4, -a, 0.35]
      )
    );
  }
  return combine(parts);
}
