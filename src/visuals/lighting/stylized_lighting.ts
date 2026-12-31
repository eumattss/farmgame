import * as THREE from "three";

const COLOR_SKY_MORNING = new THREE.Color(0x9bd7f2);
const COLOR_SKY_NOON = new THREE.Color(0x88ccf0);
const COLOR_SKY_SUNSET = new THREE.Color(0xf2b586);
const COLOR_SKY_DUSK = new THREE.Color(0x526b96);

const COLOR_SUN_WARM = new THREE.Color(0xffe7b8);
const COLOR_SUN_NOON = new THREE.Color(0xfff6e5);
const COLOR_SUN_SUNSET = new THREE.Color(0xffb570);
const COLOR_SUN_DUSK = new THREE.Color(0x8fa9db);

/**
 * Iluminação Stylized PBR: sol direcional quente, céu hemisférico frio
 * e preenchimento suave para sombras coloridas sem áreas pretas duras.
 */
export class StylizedLighting {
  private readonly hemi_light: THREE.HemisphereLight;
  private readonly sun_light: THREE.DirectionalLight;
  private readonly fill_light: THREE.DirectionalLight;
  private readonly working_sky = new THREE.Color();
  private readonly working_sun = new THREE.Color();

  constructor(private readonly scene: THREE.Scene, is_mobile_gpu = false) {
    this.scene.background = COLOR_SKY_MORNING.clone();
    this.scene.fog = new THREE.Fog(COLOR_SKY_MORNING.getHex(), 58, 132);

    this.hemi_light = new THREE.HemisphereLight(0xd4eeff, 0x6f8c44, 0.85);
    this.scene.add(this.hemi_light);

    this.sun_light = new THREE.DirectionalLight(0xfff1d6, 1.65);
    this.sun_light.position.set(14, 24, 12);
    this.sun_light.castShadow = true;
    const shadow_res = is_mobile_gpu ? 512 : 1024;
    this.sun_light.shadow.mapSize.set(shadow_res, shadow_res);
    this.sun_light.shadow.bias = -0.0006;
    this.sun_light.shadow.normalBias = 0.04;
    this.sun_light.shadow.camera.near = 2;
    this.sun_light.shadow.camera.far = 84;
    const extent = 26;
    this.sun_light.shadow.camera.left = -extent;
    this.sun_light.shadow.camera.right = extent;
    this.sun_light.shadow.camera.top = extent;
    this.sun_light.shadow.camera.bottom = -extent;
    this.scene.add(this.sun_light);
    this.scene.add(this.sun_light.target);

    this.fill_light = new THREE.DirectionalLight(0xcbe5ff, 0.38);
    this.fill_light.position.set(-14, 12, -12);
    this.scene.add(this.fill_light);
  }

  update_by_day_progress(
    normalized_day: number,
    focus_x: number,
    focus_z: number
  ): void {
    // Dia começa às 06:00 (normalized_day = 0). Pico de sol ~0.25 (12:00), pôr do sol ~0.55.
    const sun_arc = normalized_day * Math.PI * 1.35 + 0.25;
    const sun_x = Math.cos(sun_arc) * 20;
    const sun_y = Math.max(9.5, Math.sin(sun_arc) * 22 + 12);
    const sun_z = 11 + Math.sin(sun_arc) * 5;

    this.sun_light.position.set(focus_x + sun_x, sun_y, focus_z + sun_z);
    this.sun_light.target.position.set(focus_x, 0, focus_z);
    this.sun_light.target.updateMatrixWorld();

    if (normalized_day < 0.25) {
      const t = normalized_day / 0.25;
      this.working_sky.lerpColors(COLOR_SKY_MORNING, COLOR_SKY_NOON, t);
      this.working_sun.lerpColors(COLOR_SUN_WARM, COLOR_SUN_NOON, t);
      this.sun_light.intensity = 1.45 + t * 0.3;
    } else if (normalized_day < 0.55) {
      const t = (normalized_day - 0.25) / 0.3;
      this.working_sky.lerpColors(COLOR_SKY_NOON, COLOR_SKY_SUNSET, t);
      this.working_sun.lerpColors(COLOR_SUN_NOON, COLOR_SUN_SUNSET, t);
      this.sun_light.intensity = 1.75 - t * 0.25;
    } else if (normalized_day < 0.78) {
      const t = (normalized_day - 0.55) / 0.23;
      this.working_sky.lerpColors(COLOR_SKY_SUNSET, COLOR_SKY_DUSK, t);
      this.working_sun.lerpColors(COLOR_SUN_SUNSET, COLOR_SUN_DUSK, t);
      this.sun_light.intensity = 1.5 - t * 0.55;
    } else {
      const t = (normalized_day - 0.78) / 0.22;
      this.working_sky.lerpColors(COLOR_SKY_DUSK, COLOR_SKY_MORNING, t);
      this.working_sun.lerpColors(COLOR_SUN_DUSK, COLOR_SUN_WARM, t);
      this.sun_light.intensity = 0.95 + t * 0.5;
    }

    this.sun_light.color.copy(this.working_sun);
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.working_sky);
    }
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.color.copy(this.working_sky);
    }
  }
}
