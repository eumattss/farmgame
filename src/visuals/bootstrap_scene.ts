import * as THREE from "three";

/**
 * Cena 3D provisória de bootstrap (M0.2). Será expandida em M1.1 para Stylized PBR completo.
 */
export class BootstrapScene {
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly sun_light: THREE.DirectionalLight;
  private readonly resize_handler: () => void;

  constructor(private readonly container: HTMLElement) {
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    this.scene.background = new THREE.Color(0x9bd7f2);
    this.scene.fog = new THREE.Fog(0x9bd7f2, 34, 72);

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
    this.camera.position.set(0, 18, 16);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.appendChild(this.renderer.domElement);

    // Iluminação base: luz solar quente + céu frio para sombras macias.
    const hemi_light = new THREE.HemisphereLight(0xcfe9ff, 0x6b8c42, 0.75);
    this.scene.add(hemi_light);

    this.sun_light = new THREE.DirectionalLight(0xfff1d6, 1.5);
    this.sun_light.position.set(14, 24, 12);
    this.sun_light.castShadow = true;
    this.sun_light.shadow.mapSize.set(1024, 1024);
    this.sun_light.shadow.camera.near = 1;
    this.sun_light.shadow.camera.far = 70;
    const d = 18;
    this.sun_light.shadow.camera.left = -d;
    this.sun_light.shadow.camera.right = d;
    this.sun_light.shadow.camera.top = d;
    this.sun_light.shadow.camera.bottom = -d;
    this.scene.add(this.sun_light);

    this.build_placeholder_farm();

    this.resize_handler = () => this.on_resize();
    window.addEventListener("resize", this.resize_handler);
  }

  private build_placeholder_farm(): void {
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.MeshStandardMaterial({ color: 0x76b852, roughness: 0.92 })
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.receiveShadow = true;
    this.scene.add(meadow);

    // Lote inicial demarcado (12x12) como referência visual do bootstrap.
    const plot_pad = new THREE.Mesh(
      new THREE.BoxGeometry(12, 0.16, 12),
      new THREE.MeshStandardMaterial({ color: 0x8bc34a, roughness: 0.88 })
    );
    plot_pad.position.set(0, 0.08, 0);
    plot_pad.receiveShadow = true;
    this.scene.add(plot_pad);

    const grid_helper = new THREE.GridHelper(12, 12, 0x4f7a2c, 0x6a9d3a);
    grid_helper.position.set(0, 0.17, 0);
    this.scene.add(grid_helper);
  }

  update_sun_by_day_progress(normalized_day: number): void {
    const angle = normalized_day * Math.PI * 2;
    const radius = 22;
    this.sun_light.position.set(
      Math.cos(angle) * radius,
      Math.max(8, Math.sin(angle) * 20 + 14),
      Math.sin(angle) * radius * 0.6 + 6
    );
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private on_resize(): void {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  }

  dispose(): void {
    window.removeEventListener("resize", this.resize_handler);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
