import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PRODUCT_CATALOG, type ProductId } from '../shared/catalog';
import { soundSynth } from './audio';
import {
  buildMinimarketScene,
  createCustomerMesh,
  createProductProp,
  createShopkeeperMesh,
  type ArticulatedCharacter,
  type MinimarketSceneRefs,
} from './models';
import {
  BROWSE_WAYPOINTS,
  QUEUE_SLOTS,
  WAYPOINTS,
  findNearestWaypointId,
  findWaypointPath,
  type WaypointNode,
} from './navigation';
import { createStoreTextures } from './textures';

export interface OrderRequest {
  id: string;
  username: string;
  nickname: string;
  productId: ProductId;
  itemLabel: string;
  commandText: string;
  price: number;
  accentHex: string;
  isCustom?: boolean;
  isVip: boolean;
  giftName?: string;
  diamondCount?: number;
}

export interface ProjectedLabel {
  id: string;
  xPct: number;
  yPct: number;
  title: string;
  subtitle?: string;
  accentHex: string;
  isVip?: boolean;
  isWorker?: boolean;
}

export interface EngineHudSnapshot {
  revenue: number;
  ordersServed: number;
  queueCount: number;
  visitorCount: number;
  rushMeter: number; // 0..100
  rushActive: boolean;
  rushSecondsLeft: number;
  activeWorkerTask: string;
}

interface CustomerActor {
  id: string;
  username: string;
  nickname: string;
  isVip: boolean;
  seed: number;
  mesh: ArticulatedCharacter;
  role: 'browser' | 'ordering' | 'leaving';
  state: 'walking' | 'browsing' | 'waiting_queue' | 'celebrating' | 'exiting';
  path: WaypointNode[];
  targetFaceDir?: [number, number];
  waitTimer: number;
  browseCount: number;
  order?: OrderRequest;
  orderQueued: boolean;
  isAmbientNpc: boolean;
  queueSlotIndex: number;
  walkPhase: number;
  speechText?: string;
  speechTimer: number;
}

interface FloatingParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  spin: number;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const NEW_VISITOR_GREETING =
  'hai kakak pesan barangmu dengan ketik @namabarang di kolom komentar ya!';
const NPC_NAME_PREFIXES = [
  'andi', 'budi', 'citra', 'dika', 'eka', 'fajar', 'gita', 'hani',
  'indra', 'joko', 'kartika', 'luna', 'maya', 'nanda', 'oki', 'putri',
  'rama', 'sari', 'tari', 'udin', 'vina', 'wahyu', 'yanti', 'zaki',
];
const NPC_NAME_SUFFIXES = [
  'santai', 'mampir', 'jajan', 'ngopi', 'ramah', 'warga', 'kost', 'kuy', 'asik', 'jalan',
];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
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

export class MinimarketGameEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.OrthographicCamera;
  private clock = new THREE.Clock();
  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  private textures: ReturnType<typeof createStoreTextures>;
  private storeRefs: MinimarketSceneRefs;
  private shopkeeper: ArticulatedCharacter;
  private shopkeeperState:
    | 'idle'
    | 'walking_to_shelf'
    | 'picking'
    | 'returning_to_counter'
    | 'scanning' = 'idle';
  private shopkeeperPath: WaypointNode[] = [];
  private shopkeeperTimer = 0;
  private shopkeeperWalkPhase = 0;
  private shopkeeperSpeech = 'Siap melayani!';
  private shopkeeperGreetingTimer = 0;
  private currentOrder: OrderRequest | null = null;
  private currentCustomerId: string | null = null;
  private heldProp: THREE.Group | null = null;

  private orderQueue: OrderRequest[] = [];
  private customers: CustomerActor[] = [];
  private particles: FloatingParticle[] = [];
  private particlePool: FloatingParticle[] = [];

  private doorOpenAmount = 0;
  private scannerFlash = 0;
  private cameraShake = 0;
  private cameraZoom = 1.0;
  private targetCameraZoom = 1.0;
  private gameStarted = true;
  private titleOrbitAngle = 0;

  private revenue = 0;
  private ordersServed = 0;
  private rushMeter = 0;
  private rushActive = false;
  private rushTimeLeft = 0;
  private ambientRespawnTimer = 2.8;
  private actorSeq = 0;
  private hudSyncTimer = 0;

  private onHudUpdate: (snapshot: EngineHudSnapshot) => void;
  private onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  private onOrderCompleted?: (order: OrderRequest, earned: number) => void;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    callbacks: {
      onHudUpdate: (snapshot: EngineHudSnapshot) => void;
      onLabelsUpdate: (labels: ProjectedLabel[]) => void;
      onOrderCompleted?: (order: OrderRequest, earned: number) => void;
    },
  ) {
    this.container = container;
    this.onHudUpdate = callbacks.onHudUpdate;
    this.onLabelsUpdate = callbacks.onLabelsUpdate;
    this.onOrderCompleted = callbacks.onOrderCompleted;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0f172a);
    this.scene.fog = new THREE.FogExp2(0x0f172a, 0.018);

    // Studio RoomEnvironment for crisp glass/metal reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    // Portrait 9:16 Orthographic Isometric Camera
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    const frustumHeight = 18.2;
    this.camera = new THREE.OrthographicCamera(
      (-frustumHeight * aspect) / 2,
      (frustumHeight * aspect) / 2,
      frustumHeight / 2,
      -frustumHeight / 2,
      0.1,
      100,
    );
    this.camera.position.set(14.5, 14.2, 16.5);
    this.camera.lookAt(0, 0.8, 0.8);

    // 3-Point Warm/Cool Studio Lighting
    const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x475569, 1.05);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.55);
    keyLight.position.set(11, 18, 12);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 45;
    keyLight.shadow.camera.left = -10;
    keyLight.shadow.camera.right = 10;
    keyLight.shadow.camera.top = 10;
    keyLight.shadow.camera.bottom = -10;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-12, 10, -10);
    this.scene.add(rimLight);

    // Textures & Minimarket 3D World
    this.textures = createStoreTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.storeRefs = buildMinimarketScene(this.textures, this.isSoftwareGl);
    this.scene.add(this.storeRefs.storeGroup);

    // Shopkeeper AI character
    this.shopkeeper = createShopkeeperMesh(this.storeRefs.disposables);
    const homeWp = WAYPOINTS.worker_home;
    this.shopkeeper.root.position.set(homeWp.x, 0, homeWp.z);
    this.shopkeeper.root.rotation.y = Math.PI / 2;
    this.scene.add(this.shopkeeper.root);

    // Pre-build particle pool (Zero GC in loop)
    this.initParticlePool();

    // Start 1 ambient NPC now; the 2nd enters shortly after so they stagger naturally
    this.spawnAmbientNpc();

    this.handleResize();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.clock.start();
    this.tick();
  }

  private initParticlePool(): void {
    const coinGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      metalness: 0.75,
      roughness: 0.2,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
    });
    this.storeRefs.disposables.geometries.push(coinGeo);
    this.storeRefs.disposables.materials.push(coinMat);

    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(coinGeo, coinMat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.particlePool.push({
        mesh,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 1,
        spin: 6,
      });
    }
  }

  private emitParticles(x: number, y: number, z: number, count: number, colorHex?: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.particlePool.pop();
      if (!p) break;
      p.mesh.position.set(
        x + (Math.random() - 0.5) * 0.4,
        y,
        z + (Math.random() - 0.5) * 0.4,
      );
      p.vel.set(
        (Math.random() - 0.5) * 2.2,
        2.6 + Math.random() * 1.8,
        (Math.random() - 0.5) * 2.2,
      );
      p.life = 0;
      p.maxLife = 0.75 + Math.random() * 0.35;
      p.spin = (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 5);
      p.mesh.scale.setScalar(colorHex ? 1.15 : 0.9);
      p.mesh.visible = true;
      this.particles.push(p);
    }
  }

  public setGameStarted(started: boolean): void {
    this.gameStarted = started;
    if (started) {
      soundSynth.unlock();
      this.targetCameraZoom = 1.0;
    }
  }

  public setZoom(zoom: number): void {
    this.targetCameraZoom = THREE.MathUtils.clamp(zoom, 0.8, 1.35);
  }

  private disposePropGroup(group: THREE.Object3D): void {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }

  private pushReadyOrderToQueue(order: OrderRequest): void {
    if (order.isVip) {
      // VIP jumps to front of pending orders waiting at the counter
      this.orderQueue.unshift(order);
    } else {
      this.orderQueue.push(order);
    }
  }

  public enqueueOrder(order: OrderRequest): void {
    // Cap active orders to prevent unbounded memory growth during viral floods
    const pendingIncoming = this.customers.filter(
      (c) => c.role === 'ordering' && !c.orderQueued,
    ).length;
    if (this.orderQueue.length + pendingIncoming >= 20 && !order.isVip) return;

    if (order.isVip) {
      soundSynth.playVipFanfare();
      this.cameraShake = 0.14;
    }

    // Customer must first enter the minimarket and walk to the shopkeeper counter
    // before the shopkeeper prepares and hands over their ordered item.
    const existing = this.customers.find(
      (c) =>
        c.username.toLowerCase() === order.username.toLowerCase() &&
        c.role === 'browser' &&
        !c.isAmbientNpc,
    );

    if (existing) {
      existing.role = 'ordering';
      existing.order = order;
      existing.orderQueued = false;
      if (order.isVip) existing.isVip = true;
      this.assignCustomerToQueue(existing);
    } else {
      const actor = this.spawnCustomerActor(order.username, order.nickname, order.isVip, 'ordering', order);
      this.assignCustomerToQueue(actor);
      soundSynth.playDoorChime();
    }
  }

  public handleViewerJoin(username: string, nickname: string): void {
    const alreadyInStore = this.customers.some(
      (c) =>
        c.username.toLowerCase() === username.toLowerCase() &&
        c.role !== 'leaving' &&
        !c.isAmbientNpc,
    );
    if (alreadyInStore) return;

    this.shopkeeperGreetingTimer = 4.8;
    if (this.customers.length >= 14) return;

    this.spawnVisitor(username, nickname, false, true);
  }

  public handleLikes(count: number): void {
    if (this.rushActive) return;
    this.rushMeter = Math.min(100, this.rushMeter + Math.max(2, count * 2));
    if (this.rushMeter >= 100) {
      this.rushActive = true;
      this.rushTimeLeft = 12;
      this.rushMeter = 100;
      this.shopkeeperSpeech = 'RUSH MODE 2x!';
      soundSynth.playRushBoost();
      this.cameraShake = 0.12;
    }
  }

  private generateRandomNpcUsername(): string {
    const active = new Set(this.customers.map((c) => c.username.toLowerCase()));
    for (let attempt = 0; attempt < 15; attempt++) {
      const prefix = NPC_NAME_PREFIXES[Math.floor(Math.random() * NPC_NAME_PREFIXES.length)];
      const suffix = NPC_NAME_SUFFIXES[Math.floor(Math.random() * NPC_NAME_SUFFIXES.length)];
      const num = Math.floor(10 + Math.random() * 89);
      const candidate = `${prefix}_${suffix}${num}`;
      if (!active.has(candidate)) {
        return candidate;
      }
    }
    return `tamu_${Math.floor(100 + Math.random() * 899)}`;
  }

  private spawnAmbientNpc(): void {
    const ambientCount = this.customers.filter((c) => c.isAmbientNpc).length;
    if (ambientCount >= 2) return;
    const username = this.generateRandomNpcUsername();
    this.spawnCustomerActor(username, username, false, 'browser', undefined, true);
  }

  private spawnVisitor(
    username: string,
    nickname: string,
    isVip: boolean,
    playBell: boolean,
  ): void {
    if (this.customers.length >= 14) return;
    this.spawnCustomerActor(username, nickname, isVip, 'browser');
    if (playBell) soundSynth.playDoorChime();
  }

  private spawnCustomerActor(
    username: string,
    nickname: string,
    isVip: boolean,
    role: 'browser' | 'ordering',
    order?: OrderRequest,
    isAmbientNpc = false,
  ): CustomerActor {
    this.actorSeq += 1;
    let seed = this.actorSeq;
    for (let i = 0; i < username.length; i++) {
      seed += username.charCodeAt(i);
    }
    const mesh = createCustomerMesh(seed, isVip, this.storeRefs.disposables);
    const startNode = Math.random() > 0.5 ? WAYPOINTS.outside_left : WAYPOINTS.outside_right;
    mesh.root.position.set(startNode.x, 0, startNode.z);
    this.scene.add(mesh.root);

    const actor: CustomerActor = {
      id: `cust_${this.actorSeq}`,
      username,
      nickname,
      isVip,
      seed,
      mesh,
      role,
      state: 'walking',
      path: [],
      waitTimer: 0,
      browseCount: 0,
      order,
      orderQueued: false,
      isAmbientNpc,
      queueSlotIndex: -1,
      walkPhase: Math.random() * Math.PI * 2,
      speechText: isVip ? `VIP: ${order?.giftName || 'Gift'}` : undefined,
      speechTimer: isVip ? 4 : 0,
    };

    if (role === 'browser') {
      const targetWpId = BROWSE_WAYPOINTS[Math.floor(Math.random() * BROWSE_WAYPOINTS.length)];
      actor.path = findWaypointPath(startNode.id, targetWpId);
      actor.targetFaceDir = WAYPOINTS[targetWpId]?.faceDir;
    }

    this.customers.push(actor);
    return actor;
  }

  private assignCustomerToQueue(actor: CustomerActor): void {
    const usedSlots = new Set(
      this.customers
        .filter((c) => c.id !== actor.id && c.queueSlotIndex >= 0)
        .map((c) => c.queueSlotIndex),
    );
    let slotIdx = 0;
    for (let i = 0; i < QUEUE_SLOTS.length; i++) {
      if (!usedSlots.has(i)) {
        slotIdx = i;
        break;
      }
      slotIdx = Math.min(i + 1, QUEUE_SLOTS.length - 1);
    }
    actor.queueSlotIndex = slotIdx;
    const slotWpId = QUEUE_SLOTS[slotIdx];
    const startId = findNearestWaypointId(actor.mesh.root.position.x, actor.mesh.root.position.z);
    actor.state = 'walking';
    actor.path = findWaypointPath(startId, slotWpId);
    actor.targetFaceDir = WAYPOINTS[slotWpId]?.faceDir;
  }

  private promoteQueueSlots(): void {
    const waiting = this.customers
      .filter((c) => c.role === 'ordering' && c.state !== 'celebrating' && c.state !== 'exiting')
      .sort((a, b) => a.queueSlotIndex - b.queueSlotIndex);

    waiting.forEach((cust, idx) => {
      const clamped = Math.min(idx, QUEUE_SLOTS.length - 1);
      if (cust.queueSlotIndex !== clamped) {
        cust.queueSlotIndex = clamped;
        const slotWpId = QUEUE_SLOTS[clamped];
        const anchorWpId =
          cust.state === 'walking' && cust.path.length > 0
            ? cust.path[0].id
            : findNearestWaypointId(cust.mesh.root.position.x, cust.mesh.root.position.z);
        const anchorNode = WAYPOINTS[anchorWpId];
        const tailPath =
          anchorWpId === slotWpId ? [] : findWaypointPath(anchorWpId, slotWpId);
        cust.state = 'walking';
        cust.path = anchorNode ? [anchorNode, ...tailPath] : tailPath;
        cust.targetFaceDir = WAYPOINTS[slotWpId]?.faceDir;
      }
    });
  }

  private startNextShopkeeperOrder(): void {
    if (this.orderQueue.length === 0) return;

    const nextOrder = this.orderQueue.shift()!;
    this.currentOrder = nextOrder;

    // Match customer waiting for this order
    const targetCust = this.customers.find((c) => c.order?.id === nextOrder.id);
    this.currentCustomerId = targetCust ? targetCust.id : null;

    const product = PRODUCT_CATALOG[nextOrder.productId];
    this.shopkeeperSpeech = `Ambil ${nextOrder.itemLabel}!`;

    const startId = findNearestWaypointId(
      this.shopkeeper.root.position.x,
      this.shopkeeper.root.position.z,
    );
    this.shopkeeperPath = findWaypointPath(startId, product.shelfWaypointId);
    this.shopkeeperState = 'walking_to_shelf';
  }

  private moveCharacterAlongPath(
    char: ArticulatedCharacter,
    path: WaypointNode[],
    speed: number,
    dt: number,
    walkPhase: number,
    carryingItem: boolean,
  ): { arrived: boolean; walkPhase: number } {
    if (path.length === 0) {
      // Relax limb pose back to idle
      char.leftLegPivot.rotation.x = THREE.MathUtils.damp(char.leftLegPivot.rotation.x, 0, 10, dt);
      char.rightLegPivot.rotation.x = THREE.MathUtils.damp(char.rightLegPivot.rotation.x, 0, 10, dt);
      const armTarget = carryingItem ? -1.15 : 0;
      char.leftArmPivot.rotation.x = THREE.MathUtils.damp(char.leftArmPivot.rotation.x, armTarget, 10, dt);
      char.rightArmPivot.rotation.x = THREE.MathUtils.damp(char.rightArmPivot.rotation.x, armTarget, 10, dt);
      char.bodyGroup.position.y = THREE.MathUtils.damp(char.bodyGroup.position.y, 0, 12, dt);
      return { arrived: true, walkPhase };
    }

    const nextWp = path[0];
    _vec3A.set(nextWp.x, 0, nextWp.z);
    _vec3B.subVectors(_vec3A, char.root.position);
    _vec3B.y = 0;
    const dist = _vec3B.length();

    if (dist < 0.12) {
      char.root.position.x = nextWp.x;
      char.root.position.z = nextWp.z;
      path.shift();
      return { arrived: path.length === 0, walkPhase };
    }

    _vec3B.normalize();
    const step = Math.min(dist, speed * dt);
    char.root.position.x += _vec3B.x * step;
    char.root.position.z += _vec3B.z * step;

    // Smooth yaw turn toward walking direction
    const targetYaw = Math.atan2(_vec3B.x, _vec3B.z);
    let diff = targetYaw - char.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    char.root.rotation.y += diff * Math.min(1, 12 * dt);

    // Limb walk cycle + subtle vertical bob
    const nextPhase = walkPhase + dt * speed * 3.4;
    const swing = Math.sin(nextPhase) * 0.65;
    char.leftLegPivot.rotation.x = swing;
    char.rightLegPivot.rotation.x = -swing;

    if (carryingItem) {
      char.leftArmPivot.rotation.x = -1.15;
      char.rightArmPivot.rotation.x = -1.15;
    } else {
      char.leftArmPivot.rotation.x = -swing * 0.7;
      char.rightArmPivot.rotation.x = swing * 0.7;
    }
    char.bodyGroup.position.y = Math.abs(Math.sin(nextPhase)) * 0.055;

    return { arrived: false, walkPhase: nextPhase };
  }

  private faceDirection(char: ArticulatedCharacter, dir: [number, number], dt: number): void {
    const targetYaw = Math.atan2(dir[0], dir[1]);
    let diff = targetYaw - char.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    char.root.rotation.y += diff * Math.min(1, 10 * dt);
  }

  private updateShopkeeper(dt: number): void {
    const speedMultiplier = this.rushActive ? 2.15 : 1.0;
    const walkSpeed = 3.7 * speedMultiplier;

    if (this.shopkeeperGreetingTimer > 0) {
      this.shopkeeperGreetingTimer = Math.max(0, this.shopkeeperGreetingTimer - dt);
    }

    if (this.shopkeeperState === 'idle') {
      const greetingActive = this.shopkeeperGreetingTimer > 0;
      this.faceDirection(this.shopkeeper, greetingActive ? [0.7, 0.7] : [1, 0], dt);
      this.moveCharacterAlongPath(this.shopkeeper, [], walkSpeed, dt, this.shopkeeperWalkPhase, false);
      if (this.gameStarted && this.orderQueue.length > 0) {
        this.startNextShopkeeperOrder();
      } else if (greetingActive) {
        this.shopkeeper.rightArmPivot.rotation.x =
          -2.35 + Math.sin(this.clock.elapsedTime * 8) * 0.25;
        this.shopkeeperSpeech = this.rushActive ? 'RUSH MODE 2x!' : NEW_VISITOR_GREETING;
      } else if (this.customers.some((c) => c.role === 'ordering' && !c.orderQueued)) {
        this.shopkeeperSpeech = this.rushActive ? 'RUSH MODE 2x!' : 'Silakan masuk!';
      } else {
        this.shopkeeperSpeech = this.rushActive ? 'RUSH MODE 2x!' : 'Siap melayani!';
      }
      return;
    }

    if (this.shopkeeperState === 'walking_to_shelf') {
      const res = this.moveCharacterAlongPath(
        this.shopkeeper,
        this.shopkeeperPath,
        walkSpeed,
        dt,
        this.shopkeeperWalkPhase,
        false,
      );
      this.shopkeeperWalkPhase = res.walkPhase;
      if (res.arrived && this.currentOrder) {
        this.shopkeeperState = 'picking';
        this.shopkeeperTimer = this.rushActive ? 0.25 : 0.45;
        const product = PRODUCT_CATALOG[this.currentOrder.productId];
        const wp = WAYPOINTS[product.shelfWaypointId];
        if (wp?.faceDir) this.faceDirection(this.shopkeeper, wp.faceDir, 0.4);

        // Attach 3D product prop to shopkeeper's hands
        if (this.heldProp) {
          this.shopkeeper.heldItemAnchor.remove(this.heldProp);
          this.disposePropGroup(this.heldProp);
        }
        this.heldProp = createProductProp(
          this.currentOrder.productId,
          this.currentOrder.isCustom ? this.currentOrder.accentHex : undefined,
        );
        this.heldProp.scale.setScalar(1.25);
        this.shopkeeper.heldItemAnchor.add(this.heldProp);
        soundSynth.playPickup();

        // Bounce shelf item highlight
        const shelfMesh = this.storeRefs.shelfItems[this.currentOrder.productId];
        if (shelfMesh) {
          shelfMesh.scale.setScalar(1.45);
        }
      }
      return;
    }

    if (this.shopkeeperState === 'picking') {
      this.shopkeeperTimer -= dt;
      if (this.currentOrder) {
        const wp = WAYPOINTS[PRODUCT_CATALOG[this.currentOrder.productId].shelfWaypointId];
        if (wp?.faceDir) this.faceDirection(this.shopkeeper, wp.faceDir, dt);
      }
      this.shopkeeper.leftArmPivot.rotation.x = THREE.MathUtils.damp(
        this.shopkeeper.leftArmPivot.rotation.x,
        -1.2,
        14,
        dt,
      );
      this.shopkeeper.rightArmPivot.rotation.x = THREE.MathUtils.damp(
        this.shopkeeper.rightArmPivot.rotation.x,
        -1.2,
        14,
        dt,
      );

      if (this.shopkeeperTimer <= 0 && this.currentOrder) {
        const shelfMesh = this.storeRefs.shelfItems[this.currentOrder.productId];
        if (shelfMesh) shelfMesh.scale.setScalar(1.0);

        const startId = findNearestWaypointId(
          this.shopkeeper.root.position.x,
          this.shopkeeper.root.position.z,
        );
        this.shopkeeperPath = findWaypointPath(startId, 'worker_home');
        this.shopkeeperState = 'returning_to_counter';
        this.shopkeeperSpeech = `Antar ${this.currentOrder.itemLabel}`;
      }
      return;
    }

    if (this.shopkeeperState === 'returning_to_counter') {
      const res = this.moveCharacterAlongPath(
        this.shopkeeper,
        this.shopkeeperPath,
        walkSpeed,
        dt,
        this.shopkeeperWalkPhase,
        true,
      );
      this.shopkeeperWalkPhase = res.walkPhase;
      if (res.arrived) {
        this.shopkeeperState = 'scanning';
        this.shopkeeperTimer = this.rushActive ? 0.35 : 0.6;
        this.scannerFlash = 1.0;
        this.shopkeeperSpeech = 'Beep! Terima kasih!';
        soundSynth.playScannerBeep();
      }
      return;
    }

    if (this.shopkeeperState === 'scanning') {
      this.faceDirection(this.shopkeeper, [1, 0], dt);
      this.shopkeeperTimer -= dt;
      if (this.shopkeeperTimer <= 0) {
        const cust = this.customers.find((c) => c.id === this.currentCustomerId);
        // Never hand over item until the customer has arrived inside at the cashier counter
        if (cust && cust.state !== 'waiting_queue') {
          this.shopkeeperTimer = 0;
          this.shopkeeperSpeech = 'Menunggu di kasir...';
          return;
        }

        // Complete transaction & hand item directly to the customer at the counter
        if (this.heldProp) {
          this.shopkeeper.heldItemAnchor.remove(this.heldProp);
          this.disposePropGroup(this.heldProp);
          this.heldProp = null;
        }

        if (this.currentOrder) {
          const vipBonus = this.currentOrder.isVip
            ? (this.currentOrder.diamondCount || 1) * 1000
            : 0;
          const earned = this.currentOrder.price + vipBonus;
          this.revenue += earned;
          this.ordersServed += 1;

          soundSynth.playCashRegister();
          this.emitParticles(-2.9, 1.35, -1.6, this.currentOrder.isVip ? 14 : 7);
          this.onOrderCompleted?.(this.currentOrder, earned);

          if (cust) {
            const giftProp = createProductProp(
              this.currentOrder.productId,
              this.currentOrder.isCustom ? this.currentOrder.accentHex : undefined,
            );
            cust.mesh.heldItemAnchor.add(giftProp);
            cust.state = 'celebrating';
            cust.waitTimer = 0.85;
            cust.speechText = this.currentOrder.isVip ? 'Makasih VIP!' : 'Makasih kak!';
            cust.speechTimer = 2.0;
            cust.queueSlotIndex = -1;
          }
          this.promoteQueueSlots();
        }

        this.currentOrder = null;
        this.currentCustomerId = null;
        this.shopkeeperState = 'idle';
      }
    }
  }

  private updateCustomers(dt: number): void {
    let someoneNearDoor = false;

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const cust = this.customers[i];
      if (cust.speechTimer > 0) {
        cust.speechTimer -= dt;
        if (cust.speechTimer <= 0) cust.speechText = undefined;
      }

      // Check proximity to sliding door (0.72, 5.22)
      const dzDoor = Math.abs(cust.mesh.root.position.z - 5.22);
      const dxDoor = Math.abs(cust.mesh.root.position.x - 0.72);
      if (dzDoor < 1.35 && dxDoor < 1.55) {
        someoneNearDoor = true;
      }

      if (cust.state === 'walking') {
        const res = this.moveCharacterAlongPath(
          cust.mesh,
          cust.path,
          cust.role === 'ordering' ? 2.85 : 2.15,
          dt,
          cust.walkPhase,
          false,
        );
        cust.walkPhase = res.walkPhase;
        if (res.arrived) {
          if (cust.role === 'ordering') {
            cust.state = 'waiting_queue';
            if (cust.order && !cust.orderQueued) {
              cust.orderQueued = true;
              this.pushReadyOrderToQueue(cust.order);
              cust.speechText = cust.isVip
                ? `VIP: ${cust.order.commandText}`
                : `Pesan ${cust.order.commandText}`;
              cust.speechTimer = 2.5;
            }
          } else {
            cust.state = 'browsing';
            cust.waitTimer = 2.2 + Math.random() * 2.5;
          }
        }
      } else if (cust.state === 'browsing') {
        if (cust.targetFaceDir) {
          this.faceDirection(cust.mesh, cust.targetFaceDir, dt);
        }
        this.moveCharacterAlongPath(cust.mesh, [], 2, dt, cust.walkPhase, false);
        cust.waitTimer -= dt;
        if (cust.waitTimer <= 0) {
          cust.browseCount += 1;
          if (cust.browseCount >= 2) {
            // Walk out after browsing
            cust.role = 'leaving';
            cust.state = 'exiting';
            const startId = findNearestWaypointId(
              cust.mesh.root.position.x,
              cust.mesh.root.position.z,
            );
            const exitWp = Math.random() > 0.5 ? 'outside_left' : 'outside_right';
            cust.path = findWaypointPath(startId, exitWp);
          } else {
            const nextWpId =
              BROWSE_WAYPOINTS[Math.floor(Math.random() * BROWSE_WAYPOINTS.length)];
            const startId = findNearestWaypointId(
              cust.mesh.root.position.x,
              cust.mesh.root.position.z,
            );
            cust.path = findWaypointPath(startId, nextWpId);
            cust.targetFaceDir = WAYPOINTS[nextWpId]?.faceDir;
            cust.state = 'walking';
          }
        }
      } else if (cust.state === 'waiting_queue') {
        if (cust.targetFaceDir) {
          this.faceDirection(cust.mesh, cust.targetFaceDir, dt);
        }
        this.moveCharacterAlongPath(cust.mesh, [], 2, dt, cust.walkPhase, false);
      } else if (cust.state === 'celebrating') {
        cust.waitTimer -= dt;
        cust.mesh.bodyGroup.position.y = Math.abs(Math.sin(cust.waitTimer * 12)) * 0.16;
        if (cust.waitTimer <= 0) {
          cust.mesh.bodyGroup.position.y = 0;
          cust.role = 'leaving';
          cust.state = 'exiting';
          const startId = findNearestWaypointId(
            cust.mesh.root.position.x,
            cust.mesh.root.position.z,
          );
          const exitWp = Math.random() > 0.5 ? 'outside_left' : 'outside_right';
          cust.path = findWaypointPath(startId, exitWp);
        }
      } else if (cust.state === 'exiting') {
        const res = this.moveCharacterAlongPath(
          cust.mesh,
          cust.path,
          2.5,
          dt,
          cust.walkPhase,
          cust.mesh.heldItemAnchor.children.length > 0,
        );
        cust.walkPhase = res.walkPhase;
        if (res.arrived) {
          for (const child of cust.mesh.heldItemAnchor.children) {
            this.disposePropGroup(child);
          }
          cust.mesh.heldItemAnchor.clear();
          this.scene.remove(cust.mesh.root);
          this.customers.splice(i, 1);
        }
      }

      if (cust.mesh.vipCrown) {
        cust.mesh.vipCrown.rotation.y += dt * 2.2;
      }
    }

    // Smooth sliding doors animation
    const targetDoor = someoneNearDoor ? 1 : 0;
    this.doorOpenAmount = THREE.MathUtils.damp(this.doorOpenAmount, targetDoor, 8, dt);
    this.storeRefs.leftDoor.position.x = 0.18 - this.doorOpenAmount * 0.85;
    this.storeRefs.rightDoor.position.x = 1.26 + this.doorOpenAmount * 0.85;
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.mesh.visible = false;
        this.particles.splice(i, 1);
        this.particlePool.push(p);
        continue;
      }
      p.vel.y -= 6.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.y += p.spin * dt;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.05, t));
    }
  }

  private projectLabels(): void {
    const labels: ProjectedLabel[] = [];

    // Shopkeeper label
    this.shopkeeper.overheadAnchor.getWorldPosition(_projVec);
    _projVec.project(this.camera);
    if (_projVec.z >= -1 && _projVec.z <= 1) {
      labels.push({
        id: 'worker_main',
        xPct: ((_projVec.x + 1) / 2) * 100,
        yPct: ((-_projVec.y + 1) / 2) * 100,
        title: 'Penjaga Toko',
        subtitle: this.shopkeeperSpeech,
        accentHex: this.rushActive ? '#f59e0b' : '#1d4ed8',
        isWorker: true,
      });
    }

    // Active customers
    for (const cust of this.customers) {
      cust.mesh.overheadAnchor.getWorldPosition(_projVec);
      _projVec.project(this.camera);
      if (_projVec.z < -1 || _projVec.z > 1) continue;

      let subtitle = cust.speechText;
      let accentHex = '#475569';
      if (cust.order && cust.role === 'ordering') {
        subtitle = cust.order.commandText;
        accentHex = cust.isVip ? '#eab308' : cust.order.accentHex;
      } else if (cust.isVip) {
        accentHex = '#eab308';
      }

      labels.push({
        id: cust.id,
        xPct: ((_projVec.x + 1) / 2) * 100,
        yPct: ((-_projVec.y + 1) / 2) * 100,
        title: cust.username.replace(/^@+/, ''),
        subtitle,
        accentHex,
        isVip: cust.isVip,
      });
    }

    this.onLabelsUpdate(labels);
  }

  private handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    const frustumHeight = 18.2 / this.cameraZoom;

    this.camera.left = (-frustumHeight * aspect) / 2;
    this.camera.right = (frustumHeight * aspect) / 2;
    this.camera.top = frustumHeight / 2;
    this.camera.bottom = -frustumHeight / 2;
    this.camera.updateProjectionMatrix();

    this.renderer.setSize(w, h, false);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);

    // Smooth camera zoom & Title orbit
    const prevZoom = this.cameraZoom;
    this.cameraZoom = THREE.MathUtils.damp(this.cameraZoom, this.targetCameraZoom, 6, dt);
    if (Math.abs(this.cameraZoom - prevZoom) > 0.0005) {
      this.handleResize();
    }

    if (!this.gameStarted) {
      this.titleOrbitAngle += dt * 0.28;
      const swayX = Math.sin(this.titleOrbitAngle) * 2.2;
      const swayZ = Math.cos(this.titleOrbitAngle) * 1.4;
      this.camera.position.set(14.5 + swayX, 14.2, 16.5 + swayZ);
      this.camera.lookAt(0, 0.8, 0.8);
    } else {
      const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
      const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake : 0;
      this.cameraShake = Math.max(0, this.cameraShake - dt * 0.6);

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, 14.5, 5, dt) + shakeX;
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, 14.2, 5, dt) + shakeY;
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, 16.5, 5, dt);
      this.camera.lookAt(0, 0.8, 0.8);
    }

    // Rush boost timer
    if (this.rushActive) {
      this.rushTimeLeft -= dt;
      this.storeRefs.signLight.intensity = 1.6 + Math.sin(this.clock.elapsedTime * 14) * 0.5;
      if (this.rushTimeLeft <= 0) {
        this.rushActive = false;
        this.rushMeter = 0;
        this.storeRefs.signLight.intensity = 1.4;
      }
    }

    // Scanner beam flash fade
    if (this.scannerFlash > 0) {
      this.scannerFlash = Math.max(0, this.scannerFlash - dt * 3);
      const mat = this.storeRefs.scannerBeam.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.2 + this.scannerFlash * 2.4;
    }

    // Keep strictly 2 non-buying ambient NPCs cycling in and out of the store
    const ambientCount = this.customers.filter((c) => c.isAmbientNpc).length;
    if (ambientCount < 2) {
      this.ambientRespawnTimer -= dt;
      if (this.ambientRespawnTimer <= 0) {
        this.spawnAmbientNpc();
        this.ambientRespawnTimer = 2.2 + Math.random() * 2.0;
      }
    }

    // Update entities
    this.updateShopkeeper(dt);
    this.updateCustomers(dt);
    this.updateParticles(dt);

    // Project 3D overhead tags & push HUD stats at ~15Hz
    this.projectLabels();
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      const incomingOrdering = this.customers.filter(
        (c) => c.role === 'ordering' && !c.orderQueued,
      ).length;
      this.onHudUpdate({
        revenue: this.revenue,
        ordersServed: this.ordersServed,
        queueCount: this.orderQueue.length + (this.currentOrder ? 1 : 0) + incomingOrdering,
        visitorCount: this.customers.length,
        rushMeter: Math.round(this.rushMeter),
        rushActive: this.rushActive,
        rushSecondsLeft: Math.ceil(this.rushTimeLeft),
        activeWorkerTask: this.shopkeeperSpeech,
      });
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    this.textures.dispose();
    for (const g of this.storeRefs.disposables.geometries) g.dispose();
    for (const m of this.storeRefs.disposables.materials) m.dispose();
    if (this.scene.environment) this.scene.environment.dispose();

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
