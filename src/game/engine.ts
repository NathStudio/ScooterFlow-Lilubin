import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { ProceduralAudio } from './audio';
import { InputManager } from './input';
import { getMapMeta, sampleParkSurface } from './parkData';
import { buildOutdoorBackdrop, buildParkMapGroup } from './parkBuilder';
import {
  createEmptyInput,
  createInitialPhysicsState,
  respawnAtSpawnMarker,
  stepPhysics,
  switchParkMap,
} from './physics';
import { createScooterAndRiderRig } from './scooterModel';
import { createParkTextures } from './textures';
import { CameraMode, GameState, HudSnapshot, MenuNavEvents, ParkMapId } from './types';

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export interface ScooterEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPauseToggle: () => void;
  onMenuNav?: (nav: MenuNavEvents) => void;
  onWebglError?: () => void;
}

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 64;

export class ScooterEngine {
  private container: HTMLElement;
  private callbacks: ScooterEngineCallbacks;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;

  private inputMgr = new InputManager();
  private audio = new ProceduralAudio();
  private physics = createInitialPhysicsState('street_plaza');
  private inputState = createEmptyInput();
  private gameState: GameState = 'title';
  private cameraMode: CameraMode = 'third_person';

  private rig!: ReturnType<typeof createScooterAndRiderRig>;
  private textures!: ReturnType<typeof createParkTextures>;
  private activeMapBuild: ReturnType<typeof buildParkMapGroup> | null = null;
  private collidables: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();

  private particleMesh!: THREE.InstancedMesh;
  private particles: SparkParticle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
    maxLife: 0.4,
  }));
  private particleCursor = 0;

  private camPos = new THREE.Vector3(0, 4, 26);
  private camLook = new THREE.Vector3(0, 1, 14);
  private camYaw = 0;
  private camOrbitPitch = 0.24;
  private camOrbitIdleTimer = 0;
  private dronePos = new THREE.Vector3(10, 8, 22);
  private droneYaw = 0.35;
  private dronePitch = -0.25;
  private cameraTrauma = 0;
  private menuOpen = false;
  private lastGrindRumbleMs = 0;

  private startTimeMs = performance.now();
  private lastTickMs = performance.now();
  private frameId = 0;
  private disposed = false;
  private hudTimer = 0;
  private lastBannerId = -1;
  private lastTrickKey = '';
  private lastPadConnected = false;

  constructor(container: HTMLElement, callbacks: ScooterEngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.init();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private init(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      this.callbacks.onWebglError?.();
      return;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'scooterflow-canvas');
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const horizonColor = 0xc6dff0;
    this.scene.background = new THREE.Color(horizonColor);
    this.scene.fog = new THREE.FogExp2(horizonColor, 0.0075);

    this.camera = new THREE.PerspectiveCamera(64, width / height, 0.12, 280);

    // Procedural Studio Environment Reflections (RoomEnvironment)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Realistic Gradient Sky + Visible Sun Disc
    const sky = new Sky();
    sky.scale.setScalar(420);
    this.scene.add(sky);
    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 3.2;
    skyUniforms['rayleigh'].value = 1.65;
    skyUniforms['mieCoefficient'].value = 0.004;
    skyUniforms['mieDirectionalG'].value = 0.86;
    const sunVec = new THREE.Vector3();
    sunVec.setFromSphericalCoords(1, THREE.MathUtils.degToRad(56), THREE.MathUtils.degToRad(142));
    skyUniforms['sunPosition'].value.copy(sunVec);

    // Warm/Cool Outdoor 3-Point Lighting Rig
    const hemi = new THREE.HemisphereLight(0xbbe0ff, 0x70675a, 0.65);
    this.scene.add(hemi);

    const sunLight = new THREE.DirectionalLight(0xfff0d2, 1.95);
    sunLight.position.set(32, 46, 28);
    if (!this.isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(2048, 2048);
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 135;
      const d = 46;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.02;
    }
    this.scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0x9bd2ff, 0.45);
    rimLight.position.set(-28, 20, -32);
    this.scene.add(rimLight);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createParkTextures(maxAniso);
    buildOutdoorBackdrop(this.scene, this.textures);
    this.loadMapGeometry('street_plaza');

    this.rig = createScooterAndRiderRig(
      this.textures.gripMap,
      this.textures.contactShadowMap,
    );
    this.scene.add(
      this.rig.root,
      this.rig.contactShadow,
      this.rig.spawnMarker,
      this.rig.parkedScooterGroup,
    );

    const sparkGeo = new THREE.BoxGeometry(0.055, 0.055, 0.055);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfdba74 });
    this.particleMesh = new THREE.InstancedMesh(sparkGeo, sparkMat, MAX_PARTICLES);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      _dummy.scale.set(0, 0, 0);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    this.emitHud(true);
    this.startTimeMs = performance.now();
    this.lastTickMs = this.startTimeMs;
    this.scheduleNextTick();
  }

  private loadMapGeometry(mapId: ParkMapId): void {
    if (this.activeMapBuild) {
      this.scene.remove(this.activeMapBuild.group);
      this.activeMapBuild.dispose();
      this.activeMapBuild = null;
    }
    const built = buildParkMapGroup(mapId, this.textures);
    this.activeMapBuild = built;
    this.collidables = built.collidables;
    this.scene.add(built.group);
  }

  public setMenuOpen(open: boolean): void {
    this.menuOpen = open;
  }

  public setParkMap(mapId: ParkMapId): void {
    this.loadMapGeometry(mapId);
    switchParkMap(this.physics, mapId);
    const meta = getMapMeta(mapId);
    this.camYaw = meta.spawn.yaw;
    const fx = -Math.sin(meta.spawn.yaw);
    const fz = -Math.cos(meta.spawn.yaw);
    this.camPos.set(
      meta.spawn.x - fx * 4.5,
      meta.spawn.y + 2.1,
      meta.spawn.z - fz * 4.5,
    );
    this.camLook.set(meta.spawn.x + fx * 2, meta.spawn.y + 1.0, meta.spawn.z + fz * 2);
    this.emitHud(true);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.callbacks.onWebglError?.();
  };

  private handleVisibilityChange = () => {
    if (!document.hidden) {
      this.lastTickMs = performance.now();
    }
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    upwardSpeed: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.25;
      p.y = y + 0.06;
      p.z = z + (Math.random() - 0.5) * 0.25;
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 2.8;
      p.vx = Math.cos(a) * sp;
      p.vy = upwardSpeed * (0.5 + Math.random() * 0.8);
      p.vz = Math.sin(a) * sp;
      p.life = 0.28 + Math.random() * 0.22;
      p.maxLife = p.life;
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _dummy.scale.set(0, 0, 0);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const s = p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.scale.set(s, s, s);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
    }
    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public setGameState(next: GameState): void {
    const prev = this.gameState;
    this.gameState = next;
    this.lastTickMs = performance.now();
    if (next === 'playing') {
      this.audio.unlock();
      if (prev === 'title') {
        this.camYaw = this.physics.yaw;
        const fx = -Math.sin(this.physics.yaw);
        const fz = -Math.cos(this.physics.yaw);
        this.camPos.set(
          this.physics.x - fx * 4.5,
          this.physics.y + 2.1,
          this.physics.z - fz * 4.5,
        );
        this.camLook.set(this.physics.x, this.physics.y + 1.0, this.physics.z);
      }
    } else {
      this.audio.silenceContinuous();
      this.inputMgr.clearAll();
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHud(true);
  }

  public cycleCameraMode(): CameraMode {
    const order: CameraMode[] = ['third_person', 'first_person', 'free_drone'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    if (this.cameraMode === 'free_drone') {
      this.dronePos.copy(this.camera.position);
      this.droneYaw = this.physics.yaw;
      this.dronePitch = -0.2;
    }
    this.emitHud(true);
    return this.cameraMode;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (mode === 'free_drone') {
      this.dronePos.copy(this.camera.position);
      this.droneYaw = this.physics.yaw;
      this.dronePitch = -0.2;
    }
    this.emitHud(true);
  }

  public resetToSpawn(): void {
    respawnAtSpawnMarker(this.physics);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    return next;
  }

  private updateCamera(dt: number, elapsed: number): void {
    const showUpperBody = this.gameState !== 'playing' || this.cameraMode !== 'first_person';
    this.rig.headGroup.visible = showUpperBody;
    this.rig.torsoGroup.visible = showUpperBody;

    if (this.gameState === 'title') {
      const angle = elapsed * 0.16;
      const rx = 24 * Math.sin(angle);
      const rz = 24 * Math.cos(angle) + 2;
      this.camera.position.set(rx, 8.2 + Math.sin(elapsed * 0.35) * 1.1, rz);
      this.camera.lookAt(2, 1.4, 0);
      this.camera.fov = 60;
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.cameraMode === 'free_drone') {
      // Right Stick controls camera orientation only
      this.droneYaw -= this.inputState.cameraOrbitX * 2.4 * dt;
      this.dronePitch = Math.max(
        -1.35,
        Math.min(1.2, this.dronePitch + this.inputState.cameraOrbitY * 1.8 * dt),
      );
      const fwdX = -Math.sin(this.droneYaw) * Math.cos(this.dronePitch);
      const fwdY = Math.sin(this.dronePitch);
      const fwdZ = -Math.cos(this.droneYaw) * Math.cos(this.dronePitch);
      const rightX = Math.cos(this.droneYaw);
      const rightZ = -Math.sin(this.droneYaw);
      const droneSpeed = 18.0;

      // Left Stick moves drone forward/back (throttle) AND strafes left/right (steer)
      this.dronePos.x +=
        (fwdX * this.inputState.throttle + rightX * this.inputState.steer) * droneSpeed * dt;
      this.dronePos.y +=
        (fwdY * this.inputState.throttle + this.inputState.droneUp) * droneSpeed * dt;
      this.dronePos.z +=
        (fwdZ * this.inputState.throttle + rightZ * this.inputState.steer) * droneSpeed * dt;
      this.dronePos.x = Math.max(-85, Math.min(85, this.dronePos.x));
      this.dronePos.y = Math.max(0.5, Math.min(45, this.dronePos.y));
      this.dronePos.z = Math.max(-85, Math.min(85, this.dronePos.z));

      this.camera.position.copy(this.dronePos);
      _vecA.set(
        this.dronePos.x + fwdX,
        this.dronePos.y + fwdY,
        this.dronePos.z + fwdZ,
      );
      this.camera.lookAt(_vecA);
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
      return;
    }

    if (this.cameraMode === 'first_person') {
      const lookYaw = this.physics.yaw - this.inputState.cameraOrbitX * 0.85;
      const fx = -Math.sin(lookYaw);
      const fz = -Math.cos(lookYaw);
      const headY =
        this.physics.y +
        (this.physics.stance === 'on_foot' ? 1.55 : 1.50 - this.physics.pumpCompression * 0.14);
      _vecA.set(this.physics.x + fx * 0.16, headY, this.physics.z + fz * 0.16);
      this.camera.position.lerp(_vecA, 1 - Math.exp(-22 * dt));

      const lookPitch =
        this.physics.pitch * 0.45 - 0.22 + this.inputState.cameraOrbitY * 0.55;
      _vecB.set(
        this.camera.position.x + fx * 6,
        this.camera.position.y + lookPitch * 4,
        this.camera.position.z + fz * 6,
      );
      this.camera.lookAt(_vecB);
      const targetFov = 76 + Math.min(14, this.physics.speed * 0.55);
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-8 * dt));
      this.camera.updateProjectionMatrix();
      return;
    }

    // 3rd-Person Orbital Camera (Right Stick 360° orbit + vertical pitch clamped above ground)
    const manualOrbit =
      Math.abs(this.inputState.cameraOrbitX) > 0.01 ||
      Math.abs(this.inputState.cameraOrbitY) > 0.01;
    if (manualOrbit) {
      this.camYaw -= this.inputState.cameraOrbitX * 2.75 * dt;
      this.camOrbitPitch = Math.max(
        -0.06,
        Math.min(1.05, this.camOrbitPitch - this.inputState.cameraOrbitY * 1.85 * dt),
      );
      this.camOrbitIdleTimer = 0;
    } else {
      this.camOrbitIdleTimer += dt;
      const isAirSpinning = !this.physics.grounded && Math.abs(this.inputState.spin) > 0.1;
      if (this.camOrbitIdleTimer > 2.2 || (this.physics.speed > 1.8 && this.camOrbitIdleTimer > 1.2 && !isAirSpinning)) {
        let yawDiff = this.physics.yaw - this.camYaw;
        while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
        while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
        const yawFollowRate = isAirSpinning ? 1.4 : 4.2;
        this.camYaw += yawDiff * (1 - Math.exp(-yawFollowRate * dt));
        this.camOrbitPitch += (0.24 - this.camOrbitPitch) * (1 - Math.exp(-2.2 * dt));
      }
    }

    const fx = -Math.sin(this.camYaw);
    const fz = -Math.cos(this.camYaw);

    _vecA.set(this.physics.x, this.physics.y + 1.2, this.physics.z);
    const followDist = 4.65 + Math.min(1.25, this.physics.speed * 0.05);
    const horizDist = followDist * Math.cos(this.camOrbitPitch);
    const vertOffset =
      1.15 +
      followDist * Math.sin(this.camOrbitPitch) +
      Math.min(0.4, Math.max(0, -this.physics.vy * 0.035));
    _vecB.set(
      this.physics.x - fx * horizDist,
      this.physics.y + vertOffset,
      this.physics.z - fz * horizDist,
    );

    const camGround = sampleParkSurface(_vecB.x, _vecB.z, this.physics.mapId).groundY;
    if (_vecB.y < camGround + 0.55) {
      _vecB.y = camGround + 0.55;
    }

    _vecC.subVectors(_vecB, _vecA);
    const dist = _vecC.length();
    if (dist > 0.2 && this.collidables.length > 0) {
      _vecC.divideScalar(dist);
      this.raycaster.set(_vecA, _vecC);
      this.raycaster.near = 0.2;
      this.raycaster.far = dist;
      const hits = this.raycaster.intersectObjects(this.collidables, false);
      if (hits.length > 0 && hits[0].distance < dist - 0.25) {
        _vecB.copy(_vecA).addScaledVector(_vecC, Math.max(0.9, hits[0].distance - 0.25));
      }
    }

    const posAlpha = 1 - Math.exp(-12 * dt);
    const lookAlpha = 1 - Math.exp(-16 * dt);
    this.camPos.lerp(_vecB, posAlpha);
    _vecB.set(this.physics.x + fx * 1.35, this.physics.y + 1.05, this.physics.z + fz * 1.35);
    this.camLook.lerp(_vecB, lookAlpha);

    if (this.cameraTrauma > 0) {
      this.cameraTrauma = Math.max(0, this.cameraTrauma - 2.6 * dt);
      const shake = this.cameraTrauma * this.cameraTrauma * 0.18;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * shake,
        this.camPos.y + (Math.random() - 0.5) * shake,
        this.camPos.z + (Math.random() - 0.5) * shake,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);

    const targetFov = 62 + Math.min(15, this.physics.speed * 0.62);
    this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-6 * dt));
    this.camera.updateProjectionMatrix();
  }

  private emitHud(force = false): void {
    const activeTrickPreview =
      this.physics.stance === 'grinding' && this.physics.tricks.grindType
        ? this.physics.tricks.grindType
        : !this.physics.grounded && this.physics.currentAirTricks.length > 0
          ? this.physics.currentAirTricks.join(' + ')
          : '';

    const bannerId = this.physics.lastBanner?.id ?? -1;
    const chargeBucket = Math.round(this.physics.jumpChargeRatio * 10);
    const padChanged = this.inputState.gamepadConnected !== this.lastPadConnected;
    const trickKey = `${this.physics.mapId}|${activeTrickPreview}|${this.physics.tricks.manualType}|${this.physics.stance}|${chargeBucket}`;
    if (!force && !padChanged && bannerId === this.lastBannerId && trickKey === this.lastTrickKey && this.hudTimer < 0.1) {
      return;
    }
    this.hudTimer = 0;
    this.lastBannerId = bannerId;
    this.lastTrickKey = trickKey;
    this.lastPadConnected = this.inputState.gamepadConnected;

    this.callbacks.onHudUpdate({
      mapId: this.physics.mapId,
      speedKmh: Math.round(this.physics.speed * 3.6),
      score: Math.round(this.physics.score),
      comboCount: this.physics.comboCount,
      stance: this.physics.stance,
      cameraMode: this.cameraMode,
      gamepadConnected: this.inputState.gamepadConnected,
      gamepadName: this.inputState.gamepadName,
      jumpChargeRatio: this.physics.jumpChargeRatio,
      lastBanner: this.physics.lastBanner,
      activeTrickPreview,
      manualActive: this.physics.tricks.manualType,
      manualBalance: this.physics.tricks.manualBalance,
    });
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTickMs) * 0.001;
    this.lastTickMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    const elapsed = (now - this.startTimeMs) * 0.001;

    const menuActive = this.gameState !== 'playing' || this.menuOpen;
    const { input, menuNav } = this.inputMgr.poll(
      dt,
      this.inputState,
      menuActive,
      this.physics.grounded,
    );

    if (menuNav.pauseToggle && (this.gameState === 'playing' || this.gameState === 'paused')) {
      this.callbacks.onPauseToggle();
    }

    if (
      menuNav.pauseToggle ||
      menuNav.confirmB ||
      menuNav.backA ||
      menuNav.dpadUp ||
      menuNav.dpadDown ||
      menuNav.dpadLeft ||
      menuNav.dpadRight
    ) {
      this.callbacks.onMenuNav?.(menuNav);
    }

    if (this.gameState !== 'playing' || this.menuOpen) {
      this.hudTimer += dt;
      this.emitHud(false);
    }

    if (this.gameState === 'playing' && !this.menuOpen) {
      if (input.cameraJustPressed) {
        this.cycleCameraMode();
      }

      if (this.cameraMode === 'free_drone') {
        this.audio.silenceContinuous();
      } else {
        stepPhysics(this.physics, input, dt);
        this.audio.updateFromPhysics(this.physics, true);

        if (this.physics.events.jumped) {
          this.spawnParticles(this.physics.x, this.physics.y, this.physics.z, 5, 2.5);
        }
        if (this.physics.events.landedIntensity > 0.18) {
          this.cameraTrauma = Math.min(1, this.physics.events.landedIntensity * 0.55);
          this.spawnParticles(this.physics.x, this.physics.y, this.physics.z, 8, 3.2);
          const mag = Math.min(0.8, 0.2 + this.physics.events.landedIntensity * 0.6);
          this.inputMgr.triggerVibration(65 + mag * 50, mag * 0.6, mag);
        }
        if (this.physics.events.grindStarted) {
          this.inputMgr.triggerVibration(65, 0.42, 0.25);
          this.lastGrindRumbleMs = now;
        }
        if (this.physics.events.bailed) {
          this.cameraTrauma = 0.85;
          this.spawnParticles(this.physics.x, this.physics.y, this.physics.z, 16, 4.5);
          this.inputMgr.triggerVibration(240, 0.85, 0.78);
        }
        if (this.physics.events.grindTick) {
          if (Math.random() < 0.45) {
            this.spawnParticles(this.physics.x, this.physics.y, this.physics.z, 2, 2.8);
          }
          if (now - this.lastGrindRumbleMs > 140) {
            this.lastGrindRumbleMs = now;
            this.inputMgr.triggerVibration(45, 0.14, 0.08);
          }
        }
      }

      this.hudTimer += dt;
      this.emitHud(false);
    }

    const groundYBelow = sampleParkSurface(
      this.physics.x,
      this.physics.z,
      this.physics.mapId,
    ).groundY;
    this.rig.updateFromPhysics(this.physics, dt, elapsed, groundYBelow);
    this.updateParticles(dt);
    this.updateCamera(dt, elapsed);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer?.domElement?.removeEventListener('webglcontextlost', this.handleContextLost);
    this.inputMgr.dispose();
    this.audio.dispose();
    this.activeMapBuild?.dispose();
    this.textures?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
