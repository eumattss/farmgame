import * as THREE from "three";

export interface StylizedMaterialOptions {
  readonly color: THREE.ColorRepresentation;
  readonly roughness?: number;
  readonly metalness?: number;
  readonly map?: THREE.Texture;
  readonly rim_color?: THREE.ColorRepresentation;
  readonly rim_strength?: number;
  readonly rim_power?: number;
  readonly emissive?: THREE.ColorRepresentation;
  readonly emissive_intensity?: number;
}

/**
 * Cria MeshStandardMaterial PBR enriquecido com Fresnel Rim Light sutil
 * para leitura nítida em câmera top-down 3D.
 */
export function create_stylized_material(
  options: StylizedMaterialOptions
): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({
    color: options.color,
    roughness: options.roughness ?? 0.78,
    metalness: options.metalness ?? 0.04,
    map: options.map,
    emissive: options.emissive ?? 0x000000,
    emissiveIntensity: options.emissive_intensity ?? 0,
  });

  const rim_strength = options.rim_strength ?? 0;
  if (rim_strength > 0) {
    const rim_color = new THREE.Color(options.rim_color ?? 0xfff5dc);
    const rim_power = options.rim_power ?? 2.8;

    material.customProgramCacheKey = () => "stylized_fresnel_rim_v1";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = { value: rim_color };
      shader.uniforms.uRimStrength = { value: rim_strength };
      shader.uniforms.uRimPower = { value: rim_power };

      shader.fragmentShader =
        `uniform vec3 uRimColor;\nuniform float uRimStrength;\nuniform float uRimPower;\n` +
        shader.fragmentShader;

      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        `
        vec3 rim_view = normalize(vViewPosition);
        float rim_ndotv = clamp(dot(normalize(normal), rim_view), 0.0, 1.0);
        float rim_factor = pow(1.0 - rim_ndotv, uRimPower);
        gl_FragColor.rgb += uRimColor * rim_factor * uRimStrength;
        #include <dithering_fragment>
        `
      );
    };
  }

  return material;
}

function create_speckled_texture(
  base_hex: string,
  palette: readonly string[],
  repeat: number,
  dot_count: number,
  seed_start: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = base_hex;
    ctx.fillRect(0, 0, size, size);

    let seed = seed_start;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    for (let i = 0; i < dot_count; i += 1) {
      const color = palette[Math.floor(rand() * palette.length)] ?? base_hex;
      const x = rand() * size;
      const y = rand() * size;
      const r = 4 + rand() * 14;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.14 + rand() * 0.16;
      // Repete nas bordas (wrap 3x3) para textura 100% sem costura (seamless).
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) {
            continue;
          }
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat, repeat);
  return texture;
}

export function create_meadow_texture(): THREE.CanvasTexture {
  return create_speckled_texture(
    "#6da947",
    ["#7cba52", "#5e983c", "#83c059", "#659e41"],
    14,
    240,
    42
  );
}

export function create_plot_turf_texture(): THREE.CanvasTexture {
  return create_speckled_texture(
    "#82b74b",
    ["#91c557", "#73a83f", "#8bc052"],
    4,
    180,
    99
  );
}

export function create_dirt_path_texture(): THREE.CanvasTexture {
  return create_speckled_texture(
    "#c9a978",
    ["#d7bb8d", "#b89564", "#d1b383", "#a98758"],
    3,
    220,
    177
  );
}

/**
 * Textura 100% sem costura (seamless) de solo arado com sulcos paralelos contínuos
 * para talhões de lavoura em larga escala.
 */
export function create_plowed_farmland_texture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#6e492b";
    ctx.fillRect(0, 0, size, size);

    // 4 sulcos horizontais contínuos por metro (se conectam perfeitamente entre tiles).
    const rows = 4;
    const row_h = size / rows;
    for (let i = 0; i < rows; i += 1) {
      const y = i * row_h;
      const grad = ctx.createLinearGradient(0, y, 0, y + row_h);
      grad.addColorStop(0.0, "#51331c");
      grad.addColorStop(0.28, "#7e5635");
      grad.addColorStop(0.55, "#875d3b");
      grad.addColorStop(0.85, "#603e23");
      grad.addColorStop(1.0, "#51331c");
      ctx.fillStyle = grad;
      ctx.fillRect(0, y, size, row_h);
    }

    // Grãos sutis de terra com wrap horizontal/vertical para textura orgânica sem emenda.
    let seed = 707;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const clods = ["#4a2e19", "#8c623f", "#664327", "#7c5433"];
    for (let i = 0; i < 160; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 2 + rand() * 5;
      ctx.fillStyle = clods[Math.floor(rand() * clods.length)] ?? "#664327";
      ctx.globalAlpha = 0.22;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) {
            continue;
          }
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/**
 * Textura sem costura de solo pós-colheita (restolho/palha compactada),
 * sinalizando visualmente que precisa de "Preparar Terra" antes da próxima safra.
 */
export function create_stubble_farmland_texture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    ctx.fillStyle = "#8a6d48";
    ctx.fillRect(0, 0, size, size);

    let seed = 919;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    const patches = ["#7c603e", "#997a52", "#755939"];
    for (let i = 0; i < 120; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 6 + rand() * 14;
      ctx.fillStyle = patches[Math.floor(rand() * patches.length)] ?? "#7c603e";
      ctx.globalAlpha = 0.24;
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) {
            continue;
          }
          ctx.beginPath();
          ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Fiapos dourados de palha/restolho da colheita anterior.
    ctx.globalAlpha = 0.72;
    ctx.strokeStyle = "#d9bc6c";
    ctx.lineWidth = 2.2;
    for (let i = 0; i < 75; i += 1) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 8 + rand() * 12;
      const ang = (rand() - 0.5) * 0.9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}
