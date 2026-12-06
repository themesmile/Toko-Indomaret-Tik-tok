import * as THREE from 'three';
import type { ProductId } from '../shared/catalog';
import type { StoreTexturePack } from './textures';

export interface ArticulatedCharacter {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  headGroup: THREE.Group;
  heldItemAnchor: THREE.Group;
  overheadAnchor: THREE.Object3D;
  vipCrown?: THREE.Mesh;
}

export interface MinimarketSceneRefs {
  storeGroup: THREE.Group;
  leftDoor: THREE.Mesh;
  rightDoor: THREE.Mesh;
  scannerBeam: THREE.Mesh;
  chillerLight: THREE.PointLight;
  signLight: THREE.PointLight;
  shelfItems: Partial<Record<ProductId, THREE.Group>>;
  disposables: {
    geometries: THREE.BufferGeometry[];
    materials: THREE.Material[];
  };
}

function trackGeo<T extends THREE.BufferGeometry>(
  geo: T,
  store: { geometries: THREE.BufferGeometry[] },
): T {
  store.geometries.push(geo);
  return geo;
}

function trackMat<T extends THREE.Material>(
  mat: T,
  store: { materials: THREE.Material[] },
): T {
  store.materials.push(mat);
  return mat;
}

function makeContactShadow(
  radius: number,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): THREE.Mesh {
  const geo = trackGeo(new THREE.CircleGeometry(radius, 20), disposables);
  geo.rotateX(-Math.PI / 2);
  const mat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
    disposables,
  );
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.015;
  return mesh;
}

export function createProductProp(
  productId: ProductId,
  customColorHex?: string,
): THREE.Group {
  const group = new THREE.Group();

  if (customColorHex) {
    const colorNum = new THREE.Color(customColorHex).getHex();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.24, 0.18),
      new THREE.MeshStandardMaterial({ color: colorNum, roughness: 0.42 }),
    );
    box.position.y = 0.12;
    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.06, 0.19),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
    );
    strap.position.y = 0.18;
    const tag = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.08, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
    );
    tag.position.y = 0.11;
    group.add(box, strap, tag);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = true;
      }
    });
    return group;
  }

  switch (productId) {
    case 'rokok': {
      // Cigarette pack with classic red-white-gold trim
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.24, 0.09),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 }),
      );
      body.position.y = 0.12;
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(0.165, 0.07, 0.095),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }),
      );
      top.position.y = 0.21;
      const band = new THREE.Mesh(
        new THREE.BoxGeometry(0.168, 0.025, 0.098),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.25 }),
      );
      band.position.y = 0.17;
      group.add(body, top, band);
      break;
    }
    case 'kopi': {
      // Iced coffee cup with dome lid & green straw
      const cup = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.075, 0.24, 14),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.35 }),
      );
      cup.position.y = 0.12;
      const milk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.102, 0.095, 0.08, 14),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.3 }),
      );
      milk.position.y = 0.2;
      const straw = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 }),
      );
      straw.position.set(0.02, 0.28, 0);
      straw.rotation.z = -0.18;
      group.add(cup, milk, straw);
      break;
    }
    case 'mie': {
      // Instant noodle pack
      const pack = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.18, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }),
      );
      pack.position.y = 0.09;
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.245, 0.06, 0.105),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }),
      );
      stripe.position.y = 0.12;
      group.add(pack, stripe);
      break;
    }
    case 'minuman': {
      // Cold beverage bottle
      const bottle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.075, 0.24, 14),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.1 }),
      );
      bottle.position.y = 0.12;
      const label = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.078, 0.09, 14),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }),
      );
      label.position.y = 0.12;
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }),
      );
      cap.position.y = 0.26;
      group.add(bottle, label, cap);
      break;
    }
    case 'snack': {
      // Puffy chip bag
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.26, 0.1),
        new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.3 }),
      );
      bag.position.y = 0.13;
      const badge = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.1, 0.11),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
      );
      badge.position.y = 0.14;
      group.add(bag, badge);
      break;
    }
    case 'roti': {
      // Warm bread package
      const loaf = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.15, 0.14),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 }),
      );
      loaf.position.y = 0.075;
      const wrap = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.155, 0.145),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 }),
      );
      wrap.position.y = 0.075;
      group.add(loaf, wrap);
      break;
    }
    case 'es': {
      // Ice cream cone
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.08, 0.2, 12),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
      );
      cone.rotation.x = Math.PI;
      cone.position.y = 0.1;
      const scoop = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0x67e8f9, roughness: 0.35 }),
      );
      scoop.position.y = 0.22;
      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.03, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25 }),
      );
      cherry.position.y = 0.31;
      group.add(cone, scoop, cherry);
      break;
    }
    case 'baterai': {
      // Battery & lighter blister pack
      const card = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, 0.24, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.45 }),
      );
      card.position.y = 0.12;
      const cell1 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.2 }),
      );
      cell1.position.set(-0.04, 0.12, 0.03);
      const cell2 = cell1.clone();
      cell2.position.x = 0.04;
      group.add(card, cell1, cell2);
      break;
    }
  }

  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.castShadow = true;
    }
  });
  return group;
}

export function createShopkeeperMesh(
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): ArticulatedCharacter {
  const root = new THREE.Group();
  root.add(makeContactShadow(0.45, disposables));

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.65 }),
    disposables,
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
    disposables,
  );
  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 }),
    disposables,
  );
  const vestRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.5 }),
    disposables,
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 }),
    disposables,
  );
  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6 }),
    disposables,
  );

  // Legs
  const legGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.42, 0.18), disposables);
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.17, 0.1, 0.24), disposables);

  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.12, 0.46, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.21;
  leftLeg.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.41, 0.03);
  leftLegPivot.add(leftLeg, leftShoe);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.12, 0.46, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.21;
  rightLeg.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.41, 0.03);
  rightLegPivot.add(rightLeg, rightShoe);

  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Torso + Indonesian minimarket uniform stripes
  const torso = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.48, 0.56, 0.3), disposables),
    shirtMat,
  );
  torso.position.y = 0.76;
  torso.castShadow = true;

  const collarStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.5, 0.11, 0.31), disposables),
    vestRedMat,
  );
  collarStripe.position.y = 0.94;

  const yellowAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.505, 0.05, 0.315), disposables),
    goldMat,
  );
  yellowAccent.position.y = 0.86;

  const nameTag = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.13, 0.07, 0.02), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 }), disposables),
  );
  nameTag.position.set(0.11, 0.84, 0.16);

  bodyGroup.add(torso, collarStripe, yellowAccent, nameTag);

  // Head + Visor Cap
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.12, 0);
  const head = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.34, 0.34), disposables),
    skinMat,
  );
  head.position.y = 0.17;
  head.castShadow = true;

  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.045, 0.055, 0.03), disposables);
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a }), disposables);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.08, 0.19, 0.17);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.08, 0.19, 0.17);

  const capCrown = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.39, 0.14, 0.38), disposables),
    shirtMat,
  );
  capCrown.position.set(0, 0.36, -0.01);
  capCrown.castShadow = true;

  const capVisor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.04, 0.2), disposables),
    vestRedMat,
  );
  capVisor.position.set(0, 0.31, 0.22);

  headGroup.add(head, leftEye, rightEye, capCrown, capVisor);
  bodyGroup.add(headGroup);

  // Arms
  const armGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.42, 0.14), disposables);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.32, 0.96, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.y = -0.18;
  leftArm.castShadow = true;
  const leftHand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.12), disposables),
    skinMat,
  );
  leftHand.position.y = -0.4;
  leftArmPivot.add(leftArm, leftHand);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.32, 0.96, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.y = -0.18;
  rightArm.castShadow = true;
  const rightHand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.12, 0.1, 0.12), disposables),
    skinMat,
  );
  rightHand.position.y = -0.4;
  rightArmPivot.add(rightArm, rightHand);

  bodyGroup.add(leftArmPivot, rightArmPivot);

  // Held Item Anchor in front of chest/hands
  const heldItemAnchor = new THREE.Group();
  heldItemAnchor.position.set(0, 0.72, 0.38);
  bodyGroup.add(heldItemAnchor);

  const overheadAnchor = new THREE.Object3D();
  overheadAnchor.position.set(0, 1.75, 0);
  root.add(overheadAnchor);

  return {
    root,
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headGroup,
    heldItemAnchor,
    overheadAnchor,
  };
}

const OUTFIT_COLORS = [
  0x0ea5e9,
  0xf97316,
  0x10b981,
  0x8b5cf6,
  0xec4899,
  0xeab308,
  0x06b6d4,
  0xef4444,
];

const HAIR_COLORS = [0x1e1b18, 0x3b2f2f, 0x5c4033, 0x0f172a];

export function createCustomerMesh(
  seed: number,
  isVip: boolean,
  disposables: { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] },
): ArticulatedCharacter {
  const root = new THREE.Group();
  root.add(makeContactShadow(0.42, disposables));

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const outfitColor = isVip ? 0xf59e0b : OUTFIT_COLORS[Math.abs(seed) % OUTFIT_COLORS.length];
  const hairColor = HAIR_COLORS[Math.abs(seed * 7) % HAIR_COLORS.length];

  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: seed % 2 === 0 ? 0xf1c27d : 0xd9a066, roughness: 0.65 }),
    disposables,
  );
  const shirtMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: outfitColor,
      roughness: isVip ? 0.3 : 0.6,
      metalness: isVip ? 0.35 : 0.05,
    }),
    disposables,
  );
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({ color: seed % 3 === 0 ? 0x334155 : 0x1e293b, roughness: 0.8 }),
    disposables,
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 }),
    disposables,
  );

  // Legs
  const legGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.4, 0.16), disposables);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, 0.42, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.2;
  leftLeg.castShadow = true;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, 0.42, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.2;
  rightLeg.castShadow = true;
  rightLegPivot.add(rightLeg);

  bodyGroup.add(leftLegPivot, rightLegPivot);

  // Torso
  const torso = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.44, 0.52, 0.28), disposables),
    shirtMat,
  );
  torso.position.y = 0.7;
  torso.castShadow = true;
  bodyGroup.add(torso);

  // Small backpack on some customers
  if (seed % 2 === 0 || isVip) {
    const bag = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.14), disposables),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: isVip ? 0x7c3aed : 0x475569,
          roughness: 0.7,
        }),
        disposables,
      ),
    );
    bag.position.set(0, 0.7, -0.2);
    bag.castShadow = true;
    bodyGroup.add(bag);
  }

  // Head + Hair
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.02, 0);
  const head = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.34, 0.32, 0.32), disposables),
    skinMat,
  );
  head.position.y = 0.16;
  head.castShadow = true;

  const hair = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.35), disposables),
    hairMat,
  );
  hair.position.set(0, 0.33, -0.01);

  const eyeGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.05, 0.025), disposables);
  const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a }), disposables);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.075, 0.18, 0.165);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.075, 0.18, 0.165);

  headGroup.add(head, hair, leftEye, rightEye);

  let vipCrown: THREE.Mesh | undefined;
  if (isVip) {
    vipCrown = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.16, 0.22, 6), disposables),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          metalness: 0.85,
          roughness: 0.2,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.35,
        }),
        disposables,
      ),
    );
    vipCrown.position.set(0, 0.5, 0);
    headGroup.add(vipCrown);
  }

  bodyGroup.add(headGroup);

  // Arms
  const armGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.38, 0.13), disposables);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.29, 0.9, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.y = -0.17;
  leftArm.castShadow = true;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.29, 0.9, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.y = -0.17;
  rightArm.castShadow = true;
  rightArmPivot.add(rightArm);

  bodyGroup.add(leftArmPivot, rightArmPivot);

  const heldItemAnchor = new THREE.Group();
  heldItemAnchor.position.set(0, 0.68, 0.35);
  bodyGroup.add(heldItemAnchor);

  const overheadAnchor = new THREE.Object3D();
  overheadAnchor.position.set(0, isVip ? 1.85 : 1.68, 0);
  root.add(overheadAnchor);

  return {
    root,
    bodyGroup,
    leftLegPivot,
    rightLegPivot,
    leftArmPivot,
    rightArmPivot,
    headGroup,
    heldItemAnchor,
    overheadAnchor,
    vipCrown,
  };
}

export function buildMinimarketScene(
  textures: StoreTexturePack,
  isSoftwareGl: boolean,
): MinimarketSceneRefs {
  const storeGroup = new THREE.Group();
  const disposables = {
    geometries: [] as THREE.BufferGeometry[],
    materials: [] as THREE.Material[],
  };
  const shelfItems: Partial<Record<ProductId, THREE.Group>> = {};

  const whiteMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.25 }),
    disposables,
  );
  const darkRackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.45 }),
    disposables,
  );
  const slateTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.55 }),
    disposables,
  );
  const blueBrandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }),
    disposables,
  );
  const navyWallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.72 }),
    disposables,
  );
  const redBrandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.4 }),
    disposables,
  );
  const yellowBrandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }),
    disposables,
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b5978, roughness: 0.82 }),
    disposables,
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: isSoftwareGl ? 0.32 : 0.28,
      depthWrite: false,
      clearcoat: 1,
    }),
    disposables,
  );

  // 1. Extended Ground & Sidewalk (prevents indoor box floating in void)
  const asphalt = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(36, 0.2, 36), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92 }), disposables),
  );
  asphalt.position.set(0, -0.14, 2);
  asphalt.receiveShadow = true;
  storeGroup.add(asphalt);

  const exteriorPaving = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(15, 0.08, 4.4), disposables),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.sidewalk, roughness: 0.85 }), disposables),
  );
  exteriorPaving.position.set(0, -0.02, 7.2);
  exteriorPaving.receiveShadow = true;
  storeGroup.add(exteriorPaving);

  // Parking yellow/white wheel stops
  for (const px of [-3.2, 3.2]) {
    const stop = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.5, 0.12, 0.2), disposables),
      yellowBrandMat,
    );
    stop.position.set(px, 0.06, 8.6);
    stop.castShadow = true;
    storeGroup.add(stop);
  }

  // Cute Indonesian parked scooter outside front-left
  const scooter = new THREE.Group();
  scooter.position.set(-3.4, 0, 7.2);
  scooter.rotation.y = 0.55;
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 14), disposables);
  wheelGeo.rotateZ(Math.PI / 2);
  const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.8 }), disposables);
  const wFront = new THREE.Mesh(wheelGeo, tireMat);
  wFront.position.set(0, 0.22, 0.45);
  const wBack = new THREE.Mesh(wheelGeo, tireMat);
  wBack.position.set(0, 0.22, -0.45);
  const scBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.42, 0.36, 0.95), disposables),
    redBrandMat,
  );
  scBody.position.set(0, 0.42, -0.08);
  scBody.castShadow = true;
  const scFront = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.68, 0.22), disposables),
    whiteMetalMat,
  );
  scFront.position.set(0, 0.62, 0.38);
  scFront.rotation.x = -0.2;
  const scSeat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.36, 0.1, 0.5), disposables),
    tireMat,
  );
  scSeat.position.set(0, 0.64, -0.18);
  scooter.add(wFront, wBack, scBody, scFront, scSeat);
  storeGroup.add(scooter);

  // Potted entrance plants
  for (const plantX of [-1.2, 2.6]) {
    const potGroup = new THREE.Group();
    potGroup.position.set(plantX, 0, 5.85);
    const pot = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.26, 0.2, 0.42, 12), disposables),
      trackMat(new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.8 }), disposables),
    );
    pot.position.y = 0.21;
    pot.castShadow = true;
    const bush = new THREE.Mesh(
      trackGeo(new THREE.DodecahedronGeometry(0.34, 1), disposables),
      trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.7 }), disposables),
    );
    bush.position.y = 0.62;
    bush.castShadow = true;
    potGroup.add(pot, bush);
    storeGroup.add(potGroup);
  }

  // 2. Interior Ceramic Floor
  const interiorFloor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.4, 0.08, 10.8), disposables),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.floorTile, roughness: 0.35 }), disposables),
  );
  interiorFloor.position.set(0, -0.02, -0.1);
  interiorFloor.receiveShadow = true;
  storeGroup.add(interiorFloor);

  // Welcome mat at entrance (offset >= 0.02 on Y to avoid Z-fighting)
  const welcomeMat = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.8, 0.02, 0.9), disposables),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.welcomeMat, roughness: 0.9 }), disposables),
  );
  welcomeMat.position.set(0.6, 0.03, 4.65);
  welcomeMat.receiveShadow = true;
  storeGroup.add(welcomeMat);

  // 3. Isometric Cutaway Walls (Back-Left and Back-Right full walls; Front-Right glass storefront)
  const backWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.4, 3.8, 0.25), disposables),
    wallMat,
  );
  backWall.position.set(0, 1.9, -5.4);
  backWall.receiveShadow = true;
  backWall.castShadow = true;

  const leftWall = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.25, 3.8, 10.8), disposables),
    wallMat,
  );
  leftWall.position.set(-5.6, 1.9, -0.1);
  leftWall.receiveShadow = true;
  leftWall.castShadow = true;

  // Lower midnight-navy wainscoting + golden trim along interior walls
  const backWainscot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.2, 1.15, 0.05), disposables),
    navyWallMat,
  );
  backWainscot.position.set(0, 0.575, -5.26);
  const backTrimGold = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.2, 0.08, 0.07), disposables),
    yellowBrandMat,
  );
  backTrimGold.position.set(0, 1.17, -5.25);

  const leftWainscot = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.05, 1.15, 10.6), disposables),
    navyWallMat,
  );
  leftWainscot.position.set(-5.46, 0.575, -0.1);
  const leftTrimGold = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.07, 0.08, 10.6), disposables),
    yellowBrandMat,
  );
  leftTrimGold.position.set(-5.45, 1.17, -0.1);

  // Brand tri-stripe running along upper interior walls
  const backStripeRed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.2, 0.22, 0.04), disposables),
    redBrandMat,
  );
  backStripeRed.position.set(0, 3.55, -5.26);
  const backStripeBlue = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.2, 0.16, 0.04), disposables),
    blueBrandMat,
  );
  backStripeBlue.position.set(0, 3.35, -5.26);

  const leftStripeRed = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.22, 10.6), disposables),
    redBrandMat,
  );
  leftStripeRed.position.set(-5.46, 3.55, -0.1);
  const leftStripeBlue = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.04, 0.16, 10.6), disposables),
    blueBrandMat,
  );
  leftStripeBlue.position.set(-5.46, 3.35, -0.1);

  // Promo poster on back wall
  const promoMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.3, 1.15), disposables),
    trackMat(new THREE.MeshStandardMaterial({ map: textures.promoBanner, roughness: 0.4 }), disposables),
  );
  promoMesh.position.set(0.2, 2.35, -5.25);

  storeGroup.add(
    backWall,
    leftWall,
    backWainscot,
    backTrimGold,
    leftWainscot,
    leftTrimGold,
    backStripeRed,
    backStripeBlue,
    leftStripeRed,
    leftStripeBlue,
    promoMesh,
  );

  // 4. Front Storefront Glass & Sliding Automatic Doors + Fascia Signboard
  const frontFascia = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(11.5, 0.95, 0.35), disposables),
    navyWallMat,
  );
  frontFascia.position.set(0, 3.45, 5.25);
  frontFascia.castShadow = true;

  const signFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(7.8, 0.88), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.signboard,
        roughness: 0.25,
        emissive: 0xffffff,
        emissiveMap: textures.signboard,
        emissiveIntensity: 0.22,
      }),
      disposables,
    ),
  );
  signFace.position.set(0, 3.45, 5.44);

  const signLight = new THREE.PointLight(0xfffbeb, 1.4, 8, 1.5);
  signLight.position.set(0, 3.2, 6.2);
  storeGroup.add(frontFascia, signFace, signLight);

  // Front glass windows left & right of entrance
  const leftWindow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.1, 2.8, 0.08), disposables),
    glassMat,
  );
  leftWindow.position.set(-2.95, 1.55, 5.25);
  leftWindow.renderOrder = 3;

  const rightWindow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.8, 2.8, 0.08), disposables),
    glassMat,
  );
  rightWindow.position.set(3.75, 1.55, 5.25);
  rightWindow.renderOrder = 3;

  // Mullion pillars
  for (const mx of [-5.5, -0.4, 1.85, 5.65]) {
    const pillar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.16, 3.0, 0.2), disposables),
      slateTrimMat,
    );
    pillar.position.set(mx, 1.5, 5.25);
    pillar.castShadow = true;
    storeGroup.add(pillar);
  }

  // Sliding automatic glass doors (around x = 0.72)
  const leftDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 2.7, 0.07), disposables),
    glassMat,
  );
  leftDoor.position.set(0.18, 1.4, 5.22);
  leftDoor.renderOrder = 4;

  const rightDoor = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.06, 2.7, 0.07), disposables),
    glassMat,
  );
  rightDoor.position.set(1.26, 1.4, 5.22);
  rightDoor.renderOrder = 4;

  storeGroup.add(leftWindow, rightWindow, leftDoor, rightDoor);

  // 5. ZONE 1: CASHIER COUNTER & BACK-WALL CIGARETTE RACK (@rokok)
  const cashierGroup = new THREE.Group();
  cashierGroup.position.set(-3.3, 0, -1.6);

  // Main counter desk (vivid cobalt blue body + crimson accent stripe)
  const counterBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.85, 0.95, 3.2), disposables),
    blueBrandMat,
  );
  counterBase.position.y = 0.475;
  counterBase.castShadow = true;
  counterBase.receiveShadow = true;

  const counterStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.88, 0.18, 3.22), disposables),
    redBrandMat,
  );
  counterStripe.position.y = 0.76;

  const counterTop = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.96, 0.07, 3.3), disposables),
    slateTrimMat,
  );
  counterTop.position.y = 0.98;
  counterTop.castShadow = true;

  // POS Monitor & Keyboard
  const posStand = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.06, 0.09, 0.22, 10), disposables),
    slateTrimMat,
  );
  posStand.position.set(0, 1.12, -0.5);
  const posScreen = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.34, 0.48), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      }),
      disposables,
    ),
  );
  posScreen.position.set(0.05, 1.32, -0.5);

  // Barcode scanner beam (flashes bright green when scanning)
  const scannerBeam = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.32), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        emissive: 0x22c55e,
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 0.85,
      }),
      disposables,
    ),
  );
  scannerBeam.position.set(0.22, 1.03, 0.2);

  cashierGroup.add(counterBase, counterStripe, counterTop, posStand, posScreen, scannerBeam);
  storeGroup.add(cashierGroup);

  // Cigarette display cabinet behind cashier (@rokok)
  const cigCabinet = new THREE.Group();
  cigCabinet.position.set(-5.05, 0, -1.6);
  const cigBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.55, 2.55, 2.6), disposables),
    slateTrimMat,
  );
  cigBody.position.y = 1.275;
  cigBody.castShadow = true;
  const cigFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.45, 2.15), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        map: textures.cigaretteWall,
        emissive: 0xffffff,
        emissiveMap: textures.cigaretteWall,
        emissiveIntensity: 0.16,
        roughness: 0.4,
      }),
      disposables,
    ),
  );
  cigFace.rotation.y = Math.PI / 2;
  cigFace.position.set(0.29, 1.35, 0);
  cigCabinet.add(cigBody, cigFace);

  // Pickup indicator pack on cigarette shelf
  const rokokHighlight = createProductProp('rokok');
  rokokHighlight.position.set(0.36, 1.35, 0);
  rokokHighlight.scale.setScalar(1.3);
  cigCabinet.add(rokokHighlight);
  shelfItems.rokok = rokokHighlight;
  storeGroup.add(cigCabinet);

  // 6. ZONE 2: DAILY ESSENTIALS STAND (@baterai) beside cashier
  const batteryStand = new THREE.Group();
  batteryStand.position.set(-3.2, 0, 0.65);
  const standBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.7, 1.35, 0.7), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.45 }), disposables),
  );
  standBody.position.y = 0.675;
  standBody.castShadow = true;
  const standHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.74, 0.18, 0.74), disposables),
    yellowBrandMat,
  );
  standHeader.position.y = 1.42;
  batteryStand.add(standBody, standHeader);
  for (let i = 0; i < 4; i++) {
    const p = createProductProp('baterai');
    p.position.set((i % 2 === 0 ? -0.15 : 0.15), 1.52, i < 2 ? -0.12 : 0.12);
    batteryStand.add(p);
    if (i === 0) shelfItems.baterai = p;
  }
  storeGroup.add(batteryStand);

  // 7. ZONE 3: GLASS BEVERAGE CHILLER (@minuman) along back wall
  const chillerGroup = new THREE.Group();
  chillerGroup.position.set(-2.2, 0, -4.7);
  const chillerFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.5, 2.6, 0.9), disposables),
    navyWallMat,
  );
  chillerFrame.position.y = 1.3;
  chillerFrame.castShadow = true;

  const chillerInterior = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.26, 2.05, 0.72), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe0f2fe,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.3,
        roughness: 0.3,
      }),
      disposables,
    ),
  );
  chillerInterior.position.set(0, 1.35, 0.1);

  const chillerHeader = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.54, 0.32, 0.94), disposables),
    blueBrandMat,
  );
  chillerHeader.position.y = 2.66;

  const chillerGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.3, 2.05, 0.05), disposables),
    glassMat,
  );
  chillerGlass.position.set(0, 1.35, 0.46);
  chillerGlass.renderOrder = 2;

  const chillerLight = new THREE.PointLight(0x7dd3fc, 1.2, 4.5, 1.5);
  chillerLight.position.set(0, 1.9, 0.7);

  chillerGroup.add(chillerFrame, chillerInterior, chillerHeader, chillerGlass, chillerLight);

  // Rows of colorful bottles inside chiller
  const bottleColors = [0x0ea5e9, 0x22c55e, 0xe11d48, 0xf59e0b, 0x3b82f6];
  for (let shelfY of [0.65, 1.15, 1.65]) {
    for (let bx = -0.85; bx <= 0.85; bx += 0.34) {
      const bottle = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.08, 0.08, 0.28, 10), disposables),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: bottleColors[Math.abs(Math.round((bx + shelfY) * 10)) % bottleColors.length],
            roughness: 0.25,
          }),
          disposables,
        ),
      );
      bottle.position.set(bx, shelfY + 0.14, 0.28);
      chillerGroup.add(bottle);
    }
  }
  const minumanProp = createProductProp('minuman');
  minumanProp.position.set(0, 1.15, 0.55);
  chillerGroup.add(minumanProp);
  shelfItems.minuman = minumanProp;
  storeGroup.add(chillerGroup);

  // 8. ZONE 4: COFFEE & BAKERY CORNER (@kopi & @roti)
  const coffeeBakery = new THREE.Group();
  coffeeBakery.position.set(2.8, 0, -4.65);

  const counterDesk = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(3.2, 1.0, 1.0), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.65 }), disposables),
  );
  counterDesk.position.y = 0.5;
  counterDesk.castShadow = true;

  // Coffee machine (@kopi)
  const coffeeMachine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.85, 0.85, 0.65), disposables),
    slateTrimMat,
  );
  coffeeMachine.position.set(-0.85, 1.425, 0);
  coffeeMachine.castShadow = true;
  const coffeeGlow = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.65, 0.18, 0.05), disposables),
    trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.7,
      }),
      disposables,
    ),
  );
  coffeeGlow.position.set(-0.85, 1.68, 0.33);
  const kopiProp = createProductProp('kopi');
  kopiProp.position.set(-0.85, 1.02, 0.36);
  shelfItems.kopi = kopiProp;

  // Warm bakery display case (@roti)
  const bakeryCase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.2, 0.8, 0.72), disposables),
    glassMat,
  );
  bakeryCase.position.set(0.75, 1.4, 0.04);
  bakeryCase.renderOrder = 2;
  const bakeryTray = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.1, 0.06, 0.62), disposables),
    yellowBrandMat,
  );
  bakeryTray.position.set(0.75, 1.03, 0.04);
  for (let rx = 0.4; rx <= 1.1; rx += 0.35) {
    const bread = createProductProp('roti');
    bread.position.set(rx, 1.06, 0.06);
    coffeeBakery.add(bread);
    if (rx < 0.5) shelfItems.roti = bread;
  }

  coffeeBakery.add(counterDesk, coffeeMachine, coffeeGlow, kopiProp, bakeryCase, bakeryTray);
  storeGroup.add(coffeeBakery);

  // 9. ZONE 5: CENTER GONDOLA AISLES (@mie & @snack)
  const buildGondola = (
    x: number,
    z: number,
    rotY: number,
    productId: ProductId,
    headerColor: THREE.Material,
  ) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;

    const spine = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.3, 1.55, 0.12), disposables),
      trackMat(new THREE.MeshStandardMaterial({ map: textures.gondolaBack, roughness: 0.55 }), disposables),
    );
    spine.position.y = 0.775;
    spine.castShadow = true;

    const topSign = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.35, 0.22, 0.28), disposables),
      headerColor,
    );
    topSign.position.y = 1.66;

    for (const sy of [0.22, 0.65, 1.08]) {
      const shelf = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(2.26, 0.06, 0.84), disposables),
        darkRackMat,
      );
      shelf.position.y = sy;
      shelf.castShadow = true;
      shelf.receiveShadow = true;
      g.add(shelf);

      // Colored front & back price rails on each shelf for high-contrast retail look
      for (const railZ of [-0.425, 0.425]) {
        const rail = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.26, 0.04, 0.02), disposables),
          headerColor,
        );
        rail.position.set(0, sy, railZ);
        g.add(rail);
      }

      for (const sideZ of [-0.24, 0.24]) {
        for (let px = -0.85; px <= 0.85; px += 0.42) {
          const item = createProductProp(productId);
          item.position.set(px, sy + 0.03, sideZ);
          g.add(item);
          if (!shelfItems[productId] && sy === 1.08 && sideZ > 0 && px > -0.2 && px < 0.2) {
            shelfItems[productId] = item;
          }
        }
      }
    }

    g.add(spine, topSign);
    storeGroup.add(g);
  };

  buildGondola(0.2, -1.2, 0, 'mie', yellowBrandMat);
  buildGondola(2.9, -0.4, Math.PI / 2, 'snack', redBrandMat);

  // 10. ZONE 6: ICE CREAM FREEZER (@es)
  const freezerGroup = new THREE.Group();
  freezerGroup.position.set(3.9, 0, 2.6);
  const freezerBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.75, 0.88, 0.95), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.38 }), disposables),
  );
  freezerBody.position.y = 0.44;
  freezerBody.castShadow = true;
  const freezerBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.78, 0.16, 0.98), disposables),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.35 }), disposables),
  );
  freezerBand.position.y = 0.78;
  const freezerLid = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.62, 0.05, 0.82), disposables),
    glassMat,
  );
  freezerLid.position.y = 0.91;
  freezerLid.renderOrder = 2;

  const esProp = createProductProp('es');
  esProp.position.set(0, 0.93, 0);
  shelfItems.es = esProp;
  freezerGroup.add(freezerBody, freezerBand, freezerLid, esProp);
  storeGroup.add(freezerGroup);

  return {
    storeGroup,
    leftDoor,
    rightDoor,
    scannerBeam,
    chillerLight,
    signLight,
    shelfItems,
    disposables,
  };
}
