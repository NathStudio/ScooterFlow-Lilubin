import * as THREE from 'three';
import {
  BOWL_CONFIG,
  FUNBOX_CONFIG,
  MANUAL_PAD_CONFIG,
  MEGA_CONFIG,
  NORTH_QP_CONFIG,
  PARK_HALF_SIZE,
  SOUTH_QP_CONFIG,
  SPINE_CONFIG,
  STREET_DECK_CONFIG,
  VERT_CONFIG,
  evalQuarterCurve,
  getParkRails,
  sampleBowlDistance,
  sampleParkSurface,
} from './parkData';
import { ParkTextures } from './textures';
import { ParkMapId, RailColorVariant } from './types';

function createTubeRail(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  radius: number,
  material: THREE.Material,
  stanchionMat: THREE.Material,
  withStanchions: boolean,
  groundYAtEnds: [number, number] = [0, 0],
): THREE.Group {
  const group = new THREE.Group();
  const curve = new THREE.LineCurve3(
    new THREE.Vector3(ax, ay, az),
    new THREE.Vector3(bx, by, bz),
  );
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 8, radius, 10, false),
    material,
  );
  tube.castShadow = true;
  tube.receiveShadow = true;
  group.add(tube);

  const capGeo = new THREE.SphereGeometry(radius, 8, 8);
  const capA = new THREE.Mesh(capGeo, material);
  capA.position.set(ax, ay, az);
  const capB = new THREE.Mesh(capGeo, material);
  capB.position.set(bx, by, bz);
  group.add(capA, capB);

  if (withStanchions) {
    const hA = Math.max(0.05, ay - groundYAtEnds[0]);
    const hB = Math.max(0.05, by - groundYAtEnds[1]);
    const legA = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, hA, 8),
      stanchionMat,
    );
    legA.position.set(ax, groundYAtEnds[0] + hA / 2, az);
    legA.castShadow = true;

    const legB = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.65, radius * 0.65, hB, 8),
      stanchionMat,
    );
    legB.position.set(bx, groundYAtEnds[1] + hB / 2, bz);
    legB.castShadow = true;

    const plateGeo = new THREE.BoxGeometry(0.24, 0.025, 0.24);
    const plateA = new THREE.Mesh(plateGeo, stanchionMat);
    plateA.position.set(ax, groundYAtEnds[0] + 0.012, az);
    const plateB = new THREE.Mesh(plateGeo, stanchionMat);
    plateB.position.set(bx, groundYAtEnds[1] + 0.012, bz);

    group.add(legA, legB, plateA, plateB);
  }
  return group;
}

/**
 * Builds a smooth surface mesh sampled directly from sampleParkSurface
 * with world-space UVs and subtle baked ambient-occlusion + optional Bowl turquoise vertex color.
 */
function buildSurfacePatchMesh(
  xMin: number,
  xMax: number,
  zMin: number,
  zMax: number,
  segX: number,
  segZ: number,
  mapId: ParkMapId,
  material: THREE.Material,
  aoMinY = -1.5,
  aoMaxY = 1.0,
  colorMode: 'neutral' | 'bowl_turquoise' | 'dark_charcoal' = 'neutral',
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(xMax - xMin, zMax - zMin, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const colors = new Float32Array(pos.count * 3);
  const cx = (xMin + xMax) / 2;
  const cz = (zMin + zMax) / 2;
  const bowlLipR = BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth;

  for (let i = 0; i < pos.count; i++) {
    const wx = pos.getX(i) + cx;
    const wz = pos.getZ(i) + cz;
    const sample = sampleParkSurface(wx, wz, mapId);
    pos.setY(i, sample.groundY);
    uv.setXY(
      i,
      (wx + PARK_HALF_SIZE) / (PARK_HALF_SIZE * 2),
      (wz + PARK_HALF_SIZE) / (PARK_HALF_SIZE * 2),
    );

    const hNorm = Math.max(
      0,
      Math.min(1, (sample.groundY - aoMinY) / Math.max(0.2, aoMaxY - aoMinY)),
    );
    const shade = 0.72 + 0.28 * hNorm;

    if (colorMode === 'bowl_turquoise') {
      const bDist = sampleBowlDistance(wx, wz).dist;
      if (bDist <= bowlLipR + 0.04) {
        // Painted turquoise / teal-slate bowl interior
        colors[i * 3] = 0.20 * shade;
        colors[i * 3 + 1] = 0.62 * shade;
        colors[i * 3 + 2] = 0.74 * shade;
      } else {
        // Light concrete outer deck & roll-up banks
        colors[i * 3] = 0.94 * shade;
        colors[i * 3 + 1] = 0.92 * shade;
        colors[i * 3 + 2] = 0.88 * shade;
      }
    } else if (colorMode === 'dark_charcoal') {
      colors[i * 3] = 0.44 * shade;
      colors[i * 3 + 1] = 0.47 * shade;
      colors[i * 3 + 2] = 0.52 * shade;
    } else {
      colors[i * 3] = shade;
      colors[i * 3 + 1] = shade;
      colors[i * 3 + 2] = shade * 1.01;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(cx, 0, cz);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function createBenchProp(woodMat: THREE.Material, steelMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.07, 0.52), woodMat);
  seat.position.set(0, 0.46, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;

  const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.34, 0.06), woodMat);
  backrest.position.set(0, 0.78, -0.22);
  backrest.rotation.x = -0.14;
  backrest.castShadow = true;

  const legGeo = new THREE.BoxGeometry(0.08, 0.46, 0.48);
  const legL = new THREE.Mesh(legGeo, steelMat);
  legL.position.set(-0.84, 0.23, 0);
  legL.castShadow = true;
  const legR = new THREE.Mesh(legGeo, steelMat);
  legR.position.set(0.84, 0.23, 0);
  legR.castShadow = true;

  const postGeo = new THREE.BoxGeometry(0.06, 0.44, 0.06);
  const postL = new THREE.Mesh(postGeo, steelMat);
  postL.position.set(-0.84, 0.68, -0.22);
  const postR = new THREE.Mesh(postGeo, steelMat);
  postR.position.set(0.84, 0.68, -0.22);

  g.add(seat, backrest, legL, legR, postL, postR);
  return g;
}

function createParkSign(signMat: THREE.Material, steelMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const postGeo = new THREE.CylinderGeometry(0.045, 0.05, 2.55, 8);
  const postL = new THREE.Mesh(postGeo, steelMat);
  postL.position.set(-1.1, 1.275, 0);
  postL.castShadow = true;
  const postR = new THREE.Mesh(postGeo, steelMat);
  postR.position.set(1.1, 1.275, 0);
  postR.castShadow = true;

  const board = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.22, 0.08), [
    steelMat,
    steelMat,
    steelMat,
    steelMat,
    signMat,
    signMat,
  ]);
  board.position.set(0, 1.95, 0);
  board.castShadow = true;

  g.add(postL, postR, board);
  return g;
}

function createBannerFlag(
  flagMat: THREE.Material,
  poleMat: THREE.Material,
  baseMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.44), baseMat);
  base.position.y = 0.025;
  base.castShadow = true;
  base.receiveShadow = true;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 3.3, 8), poleMat);
  pole.position.y = 1.65;
  pole.castShadow = true;

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.78, 6), poleMat);
  arm.rotation.z = Math.PI / 2;
  arm.position.set(0.39, 3.22, 0);

  const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.85), flagMat);
  banner.position.set(0.40, 2.26, 0);
  banner.castShadow = true;

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), flagMat);
  finial.position.set(0, 3.32, 0);

  g.add(base, pole, arm, banner, finial);
  return g;
}

function createSkateCone(
  coneMat: THREE.Material,
  stripeMat: THREE.Material,
  baseMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.38), baseMat);
  base.position.y = 0.02;
  base.castShadow = true;
  base.receiveShadow = true;

  const body = new THREE.Mesh(new THREE.ConeGeometry(0.145, 0.48, 12), coneMat);
  body.position.y = 0.28;
  body.castShadow = true;

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.072, 0.098, 0.11, 12, 1, true),
    stripeMat,
  );
  collar.position.y = 0.30;

  g.add(base, body, collar);
  return g;
}

export function buildOutdoorBackdrop(
  scene: THREE.Scene,
  textures: ParkTextures,
): void {
  const grassTerrain = new THREE.Mesh(
    new THREE.CircleGeometry(210, 48),
    new THREE.MeshStandardMaterial({
      color: 0x527641,
      roughness: 0.95,
      metalness: 0.0,
    }),
  );
  grassTerrain.rotation.x = -Math.PI / 2;
  grassTerrain.position.y = -0.16;
  grassTerrain.receiveShadow = true;
  scene.add(grassTerrain);

  const asphaltApron = new THREE.Mesh(
    new THREE.PlaneGeometry(110, 110),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.asphaltMap,
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  asphaltApron.rotation.x = -Math.PI / 2;
  asphaltApron.position.y = -0.05;
  asphaltApron.receiveShadow = true;
  scene.add(asphaltApron);

  const darkCurbMat = new THREE.MeshStandardMaterial({
    color: 0x363d47,
    roughness: 0.85,
    metalness: 0.05,
  });
  const fenceSteelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.35,
    metalness: 0.82,
  });
  const fenceMeshMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.fenceMap,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
    roughness: 0.45,
    metalness: 0.65,
  });

  const curbGeo = new THREE.BoxGeometry(0.45, 0.36, PARK_HALF_SIZE * 2);
  const westCurb = new THREE.Mesh(curbGeo, darkCurbMat);
  westCurb.position.set(-PARK_HALF_SIZE - 0.22, 0.18, 0);
  westCurb.castShadow = true;
  westCurb.receiveShadow = true;
  const eastCurb = westCurb.clone();
  eastCurb.position.set(PARK_HALF_SIZE + 0.22, 0.18, 0);
  scene.add(westCurb, eastCurb);

  // Chain-link Perimeter Fences (Grillages) along West, East & North boundaries
  const buildFenceRun = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
  ) => {
    const fg = new THREE.Group();
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const meshPlane = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.2), fenceMeshMat);
    meshPlane.rotation.y = Math.PI / 2;
    meshPlane.position.set(0, 1.15, 0);

    const topRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, len, 8),
      fenceSteelMat,
    );
    topRail.rotation.x = Math.PI / 2;
    topRail.position.set(0, 2.25, 0);

    fg.add(meshPlane, topRail);

    const postCount = Math.max(2, Math.round(len / 7) + 1);
    const postGeo = new THREE.CylinderGeometry(0.04, 0.045, 2.35, 8);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      const post = new THREE.Mesh(postGeo, fenceSteelMat);
      post.position.set(0, 1.175, (t - 0.5) * len);
      post.castShadow = true;
      fg.add(post);
    }

    fg.position.set((x1 + x2) / 2, 0.12, (z1 + z2) / 2);
    fg.rotation.y = angle;
    scene.add(fg);
  };

  buildFenceRun(-PARK_HALF_SIZE - 0.55, -PARK_HALF_SIZE, -PARK_HALF_SIZE - 0.55, PARK_HALF_SIZE);
  buildFenceRun(PARK_HALF_SIZE + 0.55, -PARK_HALF_SIZE, PARK_HALF_SIZE + 0.55, PARK_HALF_SIZE);
  buildFenceRun(-PARK_HALF_SIZE, -PARK_HALF_SIZE - 0.55, PARK_HALF_SIZE, -PARK_HALF_SIZE - 0.55);

  // Skatepark Benches (Bancs) & Signs (Panneaux) along sidelines
  const benchWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.72,
    metalness: 0.04,
  });
  const benchSteelMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.4,
    metalness: 0.78,
  });
  const benchPositions: [number, number, number][] = [
    [-34, 20, Math.PI / 2],
    [-34, 8, Math.PI / 2],
    [35.5, 22, -Math.PI / 2],
    [35.5, -18, -Math.PI / 2],
  ];
  for (const [bx, bz, brot] of benchPositions) {
    const bench = createBenchProp(benchWoodMat, benchSteelMat);
    bench.position.set(bx, 0, bz);
    bench.rotation.y = brot;
    scene.add(bench);
  }

  const signMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.signMap,
    roughness: 0.38,
    metalness: 0.1,
  });
  const signPositions: [number, number, number][] = [
    [-32, 30, Math.PI / 4],
    [33, 30, -Math.PI / 4],
  ];
  for (const [sx, sz, srot] of signPositions) {
    const sign = createParkSign(signMat, benchSteelMat);
    sign.position.set(sx, 0, sz);
    sign.rotation.y = srot;
    scene.add(sign);
  }

  // Instanced Multi-tier Trees around park perimeter
  const treeCount = 34;
  const trunkGeo = new THREE.CylinderGeometry(0.24, 0.38, 3.6, 8);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.92 });
  const tierGeo = new THREE.ConeGeometry(2.2, 3.4, 7);
  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x45733a,
    roughness: 0.88,
    flatShading: true,
  });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crownsLower = new THREE.InstancedMesh(tierGeo, foliageMat, treeCount);
  const crownsUpper = new THREE.InstancedMesh(tierGeo, foliageMat, treeCount);
  trunks.castShadow = true;
  crownsLower.castShadow = true;
  crownsUpper.castShadow = true;

  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const radius = 53 + ((i * 7) % 14);
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;
    const sc = 0.88 + ((i * 13) % 30) * 0.01;

    dummy.position.set(tx, 1.65 * sc - 0.16, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.6 * sc - 0.16, tz);
    dummy.scale.set(sc * 1.15, sc * 1.05, sc * 1.15);
    dummy.rotation.y = i * 0.7;
    dummy.updateMatrix();
    crownsLower.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.4 * sc - 0.16, tz);
    dummy.scale.set(sc * 0.82, sc * 0.95, sc * 0.82);
    dummy.rotation.y = i * 1.7 + 0.5;
    dummy.updateMatrix();
    crownsUpper.setMatrixAt(i, dummy.matrix);

    tint.setHSL(0.28 + ((i % 5) - 2) * 0.015, 0.36, 0.32 + (i % 3) * 0.04);
    crownsLower.setColorAt(i, tint);
    tint.offsetHSL(0, 0, 0.03);
    crownsUpper.setColorAt(i, tint);
  }
  trunks.instanceMatrix.needsUpdate = true;
  crownsLower.instanceMatrix.needsUpdate = true;
  crownsUpper.instanceMatrix.needsUpdate = true;
  if (crownsLower.instanceColor) crownsLower.instanceColor.needsUpdate = true;
  if (crownsUpper.instanceColor) crownsUpper.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crownsLower.computeBoundingSphere();
  crownsUpper.computeBoundingSphere();
  scene.add(trunks, crownsLower, crownsUpper);

  // Detailed Street Lamps framing the skatepark
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x2b313a,
    roughness: 0.35,
    metalness: 0.78,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
  const poleCoords: [number, number][] = [
    [-40, -40],
    [40, -40],
    [-40, 40],
    [40, 40],
    [-40, 0],
    [40, 0],
  ];
  for (const [px, pz] of poleCoords) {
    const poleGroup = new THREE.Group();
    const basePlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.32, 0.55, 10), darkCurbMat);
    basePlinth.position.y = 0.275;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.16, 10.5, 10), poleMat);
    mast.position.y = 5.25;
    mast.castShadow = true;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.14), poleMat);
    arm.position.set(px > 0 ? -0.85 : 0.85, 10.4, 0);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.14, 0.40), poleMat);
    housing.position.set(px > 0 ? -1.5 : 1.5, 10.38, 0);
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.06, 0.30), lampGlowMat);
    fixture.position.set(px > 0 ? -1.5 : 1.5, 10.30, 0);
    poleGroup.add(basePlinth, mast, arm, housing, fixture);
    poleGroup.position.set(px, 0, pz);
    scene.add(poleGroup);
  }
}

export function buildParkMapGroup(
  mapId: ParkMapId,
  textures: ParkTextures,
): { group: THREE.Group; collidables: THREE.Mesh[]; dispose: () => void } {
  const group = new THREE.Group();
  const collidables: THREE.Mesh[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  // Light concrete for plaza & ledges
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.018,
    roughness: 0.84,
    metalness: 0.04,
  });
  const lightLedgeMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece3,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.015,
    roughness: 0.80,
    metalness: 0.03,
  });
  // Warm light skatepark wood for quarters, spine, vert & box jumps
  const woodRampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.72,
    metalness: 0.04,
  });
  // Dark charcoal concrete for pyramid/funbox & mega launch
  const darkConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x626975,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.018,
    roughness: 0.78,
    metalness: 0.06,
  });
  // Vertex-colored shaded concrete (for turquoise Bowl interior & dark charcoal surfaces)
  const shadedConcreteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.concreteMap,
    bumpMap: textures.concreteBump,
    bumpScale: 0.018,
    roughness: 0.72,
    metalness: 0.05,
    vertexColors: true,
  });
  const shadedWoodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.woodMap,
    roughness: 0.70,
    metalness: 0.04,
    vertexColors: true,
  });
  const darkCurbMat = new THREE.MeshStandardMaterial({
    color: 0x363d47,
    roughness: 0.85,
    metalness: 0.05,
  });
  const bowlTileMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.25,
    metalness: 0.12,
  });

  // Brushed Steel & Painted Accent Materials for Realistic Module Differentiation
  const brushedSteelMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.28,
    metalness: 0.88,
  });
  const guardrailYellowMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.36,
    metalness: 0.35,
  });
  const accentBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.55,
    metalness: 0.15,
  });
  const accentTealMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.55,
    metalness: 0.12,
  });
  const accentRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.52,
    metalness: 0.15,
  });
  const stripeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.72,
    metalness: 0.02,
  });

  // Colored Shiny Metallic Rails & Ledge Copings
  const railMaterials: Record<RailColorVariant, THREE.MeshStandardMaterial> = {
    chrome: new THREE.MeshStandardMaterial({
      color: 0xeaf0f6,
      roughness: 0.13,
      metalness: 0.94,
    }),
    red: new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.18,
      metalness: 0.82,
    }),
    yellow: new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.18,
      metalness: 0.82,
    }),
    blue: new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      roughness: 0.18,
      metalness: 0.82,
    }),
    orange: new THREE.MeshStandardMaterial({
      color: 0xea580c,
      roughness: 0.20,
      metalness: 0.80,
    }),
    green: new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      roughness: 0.20,
      metalness: 0.80,
    }),
  };

  const flagTealMat = new THREE.MeshStandardMaterial({
    color: 0x0d9488,
    roughness: 0.58,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const flagOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.56,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const flagBlueMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    roughness: 0.56,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const flagRedMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.56,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });
  const coneOrangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.42,
    metalness: 0.06,
  });

  materials.push(
    concreteMat,
    lightLedgeMat,
    woodRampMat,
    darkConcreteMat,
    shadedConcreteMat,
    shadedWoodMat,
    darkCurbMat,
    bowlTileMat,
    brushedSteelMat,
    guardrailYellowMat,
    accentBlueMat,
    accentTealMat,
    accentRedMat,
    stripeWhiteMat,
    flagTealMat,
    flagOrangeMat,
    flagBlueMat,
    flagRedMat,
    coneOrangeMat,
    ...Object.values(railMaterials),
  );

  // Reusable safety guardrail helper for elevated platforms (Quarter Pipes, Mega Tower, Vert Decks)
  const addPlatformGuardrail = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    baseY: number,
    railMat: THREE.Material = brushedSteelMat,
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const angle = Math.atan2(dx, dz);
    const rg = new THREE.Group();

    const barGeo = new THREE.CylinderGeometry(0.032, 0.032, len, 8);
    barGeo.rotateX(Math.PI / 2);
    geometries.push(barGeo);

    const topBar = new THREE.Mesh(barGeo, railMat);
    topBar.position.y = 0.98;
    topBar.castShadow = true;
    const midBar = new THREE.Mesh(barGeo, railMat);
    midBar.position.y = 0.52;
    rg.add(topBar, midBar);

    const posts = Math.max(2, Math.round(len / 2.6) + 1);
    const postGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.02, 8);
    geometries.push(postGeo);
    for (let i = 0; i < posts; i++) {
      const t = i / (posts - 1);
      const post = new THREE.Mesh(postGeo, brushedSteelMat);
      post.position.set(0, 0.51, (t - 0.5) * len);
      post.castShadow = true;
      rg.add(post);
    }

    rg.position.set((x1 + x2) / 2, baseY, (z1 + z2) / 2);
    rg.rotation.y = angle;
    group.add(rg);
  };

  // =========================================================================
  // MAP 1: STREET PLAZA + TURQUOISE 3D BOWL + COLORED MODULES
  // =========================================================================
  if (mapId === 'street_plaza') {
    const lipR = BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth;
    const deckR = lipR + BOWL_CONFIG.deckWidth;
    const outerR = deckR + BOWL_CONFIG.bankWidth;

    // Plaza slab with cutout around the entire Bowl footprint
    const plazaShape = new THREE.Shape();
    plazaShape.moveTo(-PARK_HALF_SIZE, -PARK_HALF_SIZE);
    plazaShape.lineTo(PARK_HALF_SIZE, -PARK_HALF_SIZE);
    plazaShape.lineTo(PARK_HALF_SIZE, PARK_HALF_SIZE);
    plazaShape.lineTo(-PARK_HALF_SIZE, PARK_HALF_SIZE);
    plazaShape.closePath();

    const bowlHole = new THREE.Path();
    const segs = 22;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI;
      const hx = BOWL_CONFIG.cx + Math.cos(a) * (outerR - 0.1);
      const hz = BOWL_CONFIG.czStart - Math.sin(a) * (outerR - 0.1);
      if (i === 0) bowlHole.moveTo(hx, -hz);
      else bowlHole.lineTo(hx, -hz);
    }
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI + (i / segs) * Math.PI;
      const hx = BOWL_CONFIG.cx + Math.cos(a) * (outerR - 0.1);
      const hz = BOWL_CONFIG.czEnd - Math.sin(a) * (outerR - 0.1);
      bowlHole.lineTo(hx, -hz);
    }
    bowlHole.closePath();
    plazaShape.holes.push(bowlHole);

    const plazaGeo = new THREE.ShapeGeometry(plazaShape, 24);
    plazaGeo.rotateX(-Math.PI / 2);
    const pPos = plazaGeo.attributes.position;
    const pUv = plazaGeo.attributes.uv;
    for (let i = 0; i < pPos.count; i++) {
      pUv.setXY(
        i,
        (pPos.getX(i) + PARK_HALF_SIZE) / (PARK_HALF_SIZE * 2),
        (pPos.getZ(i) + PARK_HALF_SIZE) / (PARK_HALF_SIZE * 2),
      );
    }
    geometries.push(plazaGeo);
    const plazaMesh = new THREE.Mesh(plazaGeo, concreteMat);
    plazaMesh.receiveShadow = true;
    group.add(plazaMesh);
    collidables.push(plazaMesh);

    // True 3D Raised-Deck Bowl with Turquoise Interior & Light Concrete Banks
    const bowlMesh = buildSurfacePatchMesh(
      BOWL_CONFIG.cx - outerR - 0.2,
      BOWL_CONFIG.cx + outerR + 0.2,
      BOWL_CONFIG.czStart - outerR - 0.2,
      BOWL_CONFIG.czEnd + outerR + 0.2,
      64,
      80,
      'street_plaza',
      shadedConcreteMat,
      BOWL_CONFIG.floorY,
      BOWL_CONFIG.lipY,
      'bowl_turquoise',
    );
    const bPos = bowlMesh.geometry.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      const wx = bPos.getX(i) + BOWL_CONFIG.cx;
      const wz = bPos.getZ(i) + (BOWL_CONFIG.czStart + BOWL_CONFIG.czEnd) / 2;
      const d = sampleBowlDistance(wx, wz).dist;
      if (d > outerR + 0.08) {
        bPos.setY(i, -0.04);
      }
    }
    bowlMesh.geometry.computeVertexNormals();
    geometries.push(bowlMesh.geometry);
    group.add(bowlMesh);
    collidables.push(bowlMesh);

    // Crisp White Pool Coping Tile Line just below the Bowl rim
    const tilePts: THREE.Vector3[] = [];
    for (let i = 0; i <= 20; i++) {
      const a = (i / 20) * Math.PI;
      tilePts.push(
        new THREE.Vector3(
          BOWL_CONFIG.cx + Math.cos(a) * (lipR - 0.1),
          BOWL_CONFIG.lipY - 0.15,
          BOWL_CONFIG.czStart - Math.sin(a) * (lipR - 0.1),
        ),
      );
    }
    for (let i = 0; i <= 20; i++) {
      const a = Math.PI + (i / 20) * Math.PI;
      tilePts.push(
        new THREE.Vector3(
          BOWL_CONFIG.cx + Math.cos(a) * (lipR - 0.1),
          BOWL_CONFIG.lipY - 0.15,
          BOWL_CONFIG.czEnd - Math.sin(a) * (lipR - 0.1),
        ),
      );
    }
    const tileCurve = new THREE.CatmullRomCurve3(tilePts, true);
    const tileGeo = new THREE.TubeGeometry(tileCurve, 72, 0.10, 6, true);
    geometries.push(tileGeo);
    group.add(new THREE.Mesh(tileGeo, bowlTileMat));

    // North & South Quarter Pipes (Warm Light Birch Wood + Back Safety Guardrails)
    const buildQP = (
      xMin: number,
      xMax: number,
      zBase: number,
      zLip: number,
      zDeckEnd: number,
      height: number,
      mat: THREE.Material,
    ) => {
      const width = xMax - xMin;
      const shape = new THREE.Shape();
      const span = Math.abs(zLip - zBase);
      const steps = 16;
      const dir = zLip < zBase ? -1 : 1;
      shape.moveTo(0, 0);
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const { hNorm } = evalQuarterCurve(t);
        shape.lineTo(dir * span * t, height * hNorm);
      }
      shape.lineTo(dir * (span + Math.abs(zDeckEnd - zLip)), height);
      shape.lineTo(dir * (span + Math.abs(zDeckEnd - zLip)), 0);
      shape.closePath();

      const geo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false });
      geo.rotateY(-Math.PI / 2);
      geometries.push(geo);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(xMax, 0, zBase);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      collidables.push(mesh);

      addPlatformGuardrail(xMin + 0.15, zDeckEnd, xMax - 0.15, zDeckEnd, height, brushedSteelMat);
    };

    buildQP(
      NORTH_QP_CONFIG.xMin,
      NORTH_QP_CONFIG.xMax,
      NORTH_QP_CONFIG.zBase,
      NORTH_QP_CONFIG.zLip,
      NORTH_QP_CONFIG.zDeckEnd,
      NORTH_QP_CONFIG.height,
      woodRampMat,
    );
    buildQP(
      SOUTH_QP_CONFIG.xMin,
      SOUTH_QP_CONFIG.xMax,
      SOUTH_QP_CONFIG.zBase,
      SOUTH_QP_CONFIG.zLip,
      SOUTH_QP_CONFIG.zDeckEnd,
      SOUTH_QP_CONFIG.height,
      woodRampMat,
    );

    // Spine Transfer (Warm Light Wood + Teal Steel Side Caps)
    const spineShape = new THREE.Shape();
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const { hNorm } = evalQuarterCurve(t);
      if (i === 0) spineShape.moveTo(-SPINE_CONFIG.halfSpanZ, 0);
      spineShape.lineTo(-SPINE_CONFIG.halfSpanZ * (1 - t), SPINE_CONFIG.height * hNorm);
    }
    for (let i = 1; i <= 14; i++) {
      const t = 1 - i / 14;
      const { hNorm } = evalQuarterCurve(t);
      spineShape.lineTo(SPINE_CONFIG.halfSpanZ * (1 - t), SPINE_CONFIG.height * hNorm);
    }
    spineShape.closePath();
    const spineGeo = new THREE.ExtrudeGeometry(spineShape, {
      depth: SPINE_CONFIG.xMax - SPINE_CONFIG.xMin,
      bevelEnabled: false,
    });
    spineGeo.rotateY(-Math.PI / 2);
    geometries.push(spineGeo);
    const spineMesh = new THREE.Mesh(spineGeo, woodRampMat);
    spineMesh.position.set(SPINE_CONFIG.xMax, 0, SPINE_CONFIG.cz);
    spineMesh.castShadow = true;
    spineMesh.receiveShadow = true;
    group.add(spineMesh);
    collidables.push(spineMesh);

    // Central Funbox / Pyramid (Dark Charcoal Concrete + Crisp Orange Side Trim Strips)
    const funboxMesh = buildSurfacePatchMesh(
      FUNBOX_CONFIG.xMin,
      FUNBOX_CONFIG.xMax,
      FUNBOX_CONFIG.zMin,
      FUNBOX_CONFIG.zMax,
      18,
      22,
      'street_plaza',
      shadedConcreteMat,
      0,
      FUNBOX_CONFIG.height,
      'dark_charcoal',
    );
    geometries.push(funboxMesh.geometry);
    group.add(funboxMesh);
    collidables.push(funboxMesh);

    const funboxTrimGeo = new THREE.BoxGeometry(
      FUNBOX_CONFIG.topXMax - FUNBOX_CONFIG.topXMin + 0.08,
      0.04,
      0.14,
    );
    geometries.push(funboxTrimGeo);
    for (const tz of [FUNBOX_CONFIG.topZMin, FUNBOX_CONFIG.topZMax]) {
      const trim = new THREE.Mesh(funboxTrimGeo, railMaterials.orange);
      trim.position.set(0, FUNBOX_CONFIG.height + 0.015, tz);
      group.add(trim);
    }

    // Street Raised Deck + Dark Concrete Bank + 4-Stair Set + Hubba + Light Concrete Manual Pad
    const deckW = STREET_DECK_CONFIG.xMax - STREET_DECK_CONFIG.xMin;
    const deckD = STREET_DECK_CONFIG.zMax - STREET_DECK_CONFIG.zMin;
    const deckGeo = new THREE.BoxGeometry(deckW, STREET_DECK_CONFIG.height, deckD);
    geometries.push(deckGeo);
    const deckMesh = new THREE.Mesh(deckGeo, lightLedgeMat);
    deckMesh.position.set(
      (STREET_DECK_CONFIG.xMin + STREET_DECK_CONFIG.xMax) / 2,
      STREET_DECK_CONFIG.height / 2,
      (STREET_DECK_CONFIG.zMin + STREET_DECK_CONFIG.zMax) / 2,
    );
    deckMesh.castShadow = true;
    deckMesh.receiveShadow = true;
    group.add(deckMesh);
    collidables.push(deckMesh);

    const bankShape = new THREE.Shape();
    const bankSpan = STREET_DECK_CONFIG.zMin - STREET_DECK_CONFIG.bankZMin;
    bankShape.moveTo(0, 0);
    bankShape.lineTo(bankSpan, STREET_DECK_CONFIG.height);
    bankShape.lineTo(bankSpan, 0);
    bankShape.closePath();
    const bankGeo = new THREE.ExtrudeGeometry(bankShape, { depth: deckW, bevelEnabled: false });
    bankGeo.rotateY(-Math.PI / 2);
    geometries.push(bankGeo);
    const bankMesh = new THREE.Mesh(bankGeo, darkConcreteMat);
    bankMesh.position.set(STREET_DECK_CONFIG.xMax, 0, STREET_DECK_CONFIG.bankZMin);
    bankMesh.castShadow = true;
    bankMesh.receiveShadow = true;
    group.add(bankMesh);
    collidables.push(bankMesh);

    const stairSpan = STREET_DECK_CONFIG.stairZEnd - STREET_DECK_CONFIG.stairZStart;
    const stepDepth = stairSpan / STREET_DECK_CONFIG.stairSteps;
    for (let s = 0; s < STREET_DECK_CONFIG.stairSteps; s++) {
      const h = STREET_DECK_CONFIG.height * (1 - (s + 1) / STREET_DECK_CONFIG.stairSteps);
      if (h <= 0.01) continue;
      const stepGeo = new THREE.BoxGeometry(deckW, h, stepDepth + 0.02);
      geometries.push(stepGeo);
      const stepMesh = new THREE.Mesh(stepGeo, lightLedgeMat);
      stepMesh.position.set(
        (STREET_DECK_CONFIG.xMin + STREET_DECK_CONFIG.xMax) / 2,
        h / 2,
        STREET_DECK_CONFIG.stairZStart + stepDepth * (s + 0.5),
      );
      stepMesh.castShadow = true;
      stepMesh.receiveShadow = true;
      group.add(stepMesh);
      collidables.push(stepMesh);

      // Steel stair nosing edge on each step
      const nosingGeo = new THREE.BoxGeometry(deckW, 0.028, 0.05);
      geometries.push(nosingGeo);
      const nosing = new THREE.Mesh(nosingGeo, brushedSteelMat);
      nosing.position.set(
        (STREET_DECK_CONFIG.xMin + STREET_DECK_CONFIG.xMax) / 2,
        h,
        STREET_DECK_CONFIG.stairZStart + stepDepth * (s + 1),
      );
      group.add(nosing);
    }

    // Light concrete Hubba Ledge (with Orange metallic edge rail from STREET_RAILS)
    const hubbaGeo = new THREE.BoxGeometry(0.55, 0.94, 2.8);
    geometries.push(hubbaGeo);
    const hubbaWall = new THREE.Mesh(hubbaGeo, lightLedgeMat);
    hubbaWall.position.set(-19.5, 0.45, -4.7);
    hubbaWall.rotation.x = Math.atan2(0.75, 2.6);
    hubbaWall.castShadow = true;
    hubbaWall.receiveShadow = true;
    group.add(hubbaWall);
    collidables.push(hubbaWall);

    // Light concrete Manual Pad (with Blue & Green metallic copings)
    const padGeo = new THREE.BoxGeometry(
      MANUAL_PAD_CONFIG.xMax - MANUAL_PAD_CONFIG.xMin,
      MANUAL_PAD_CONFIG.height,
      MANUAL_PAD_CONFIG.zMax - MANUAL_PAD_CONFIG.zMin,
    );
    geometries.push(padGeo);
    const padMesh = new THREE.Mesh(padGeo, lightLedgeMat);
    padMesh.position.set(
      (MANUAL_PAD_CONFIG.xMin + MANUAL_PAD_CONFIG.xMax) / 2,
      MANUAL_PAD_CONFIG.height / 2,
      (MANUAL_PAD_CONFIG.zMin + MANUAL_PAD_CONFIG.zMax) / 2,
    );
    padMesh.castShadow = true;
    padMesh.receiveShadow = true;
    group.add(padMesh);
    collidables.push(padMesh);
  }

  // =========================================================================
  // MAP 2: MEGA RAMP (Steel Scaffold Structure + Wood Ramps + Safety Rails + Markings)
  // =========================================================================
  if (mapId === 'mega_ramp') {
    const floorGeo = new THREE.PlaneGeometry(PARK_HALF_SIZE * 2, PARK_HALF_SIZE * 2);
    floorGeo.rotateX(-Math.PI / 2);
    geometries.push(floorGeo);
    const floorMesh = new THREE.Mesh(floorGeo, concreteMat);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
    collidables.push(floorMesh);

    // Launch tower & drop-in in warm birch wood + cobalt blue steel trim
    const launchMesh = buildSurfacePatchMesh(
      -MEGA_CONFIG.halfW,
      MEGA_CONFIG.halfW,
      MEGA_CONFIG.kickerZLip,
      MEGA_CONFIG.topZStart,
      20,
      56,
      'mega_ramp',
      shadedWoodMat,
      0,
      MEGA_CONFIG.topHeight,
    );
    geometries.push(launchMesh.geometry);
    group.add(launchMesh);
    collidables.push(launchMesh);

    // Steel tower framing, support pillars & yellow safety guardrails on launch platform
    const towerSideGeo = new THREE.BoxGeometry(0.42, MEGA_CONFIG.topHeight, 7.2);
    geometries.push(towerSideGeo);
    for (const sx of [-MEGA_CONFIG.halfW - 0.2, MEGA_CONFIG.halfW + 0.2]) {
      const wall = new THREE.Mesh(towerSideGeo, accentBlueMat);
      wall.position.set(sx, MEGA_CONFIG.topHeight / 2, 32.5);
      wall.castShadow = true;
      group.add(wall);
    }
    const pillarGeo = new THREE.BoxGeometry(0.32, 1, 0.32);
    geometries.push(pillarGeo);
    for (const pz of [28, 22, 16, 8, 4.5]) {
      const py = sampleParkSurface(0, pz, 'mega_ramp').groundY;
      if (py < 0.5) continue;
      for (const px of [-MEGA_CONFIG.halfW + 0.2, MEGA_CONFIG.halfW - 0.2]) {
        const pillar = new THREE.Mesh(pillarGeo, brushedSteelMat);
        pillar.scale.y = py;
        pillar.position.set(px, py / 2, pz);
        pillar.castShadow = true;
        group.add(pillar);
      }
    }
    // Kicker lip steel under-wall
    const kickerFrontGeo = new THREE.BoxGeometry(MEGA_CONFIG.halfW * 2, MEGA_CONFIG.kickerLipY, 0.45);
    geometries.push(kickerFrontGeo);
    const kickerFront = new THREE.Mesh(kickerFrontGeo, accentBlueMat);
    kickerFront.position.set(0, MEGA_CONFIG.kickerLipY / 2, MEGA_CONFIG.kickerZLip + 0.22);
    kickerFront.castShadow = true;
    group.add(kickerFront);

    addPlatformGuardrail(-MEGA_CONFIG.halfW, MEGA_CONFIG.topZStart, MEGA_CONFIG.halfW, MEGA_CONFIG.topZStart, MEGA_CONFIG.topHeight, guardrailYellowMat);
    addPlatformGuardrail(-MEGA_CONFIG.halfW, MEGA_CONFIG.topZEnd, -MEGA_CONFIG.halfW, MEGA_CONFIG.topZStart, MEGA_CONFIG.topHeight, guardrailYellowMat);
    addPlatformGuardrail(MEGA_CONFIG.halfW, MEGA_CONFIG.topZEnd, MEGA_CONFIG.halfW, MEGA_CONFIG.topZStart, MEGA_CONFIG.topHeight, guardrailYellowMat);

    // Landing Slope (Dark Charcoal Surface + Amber Side Beams)
    const landMesh = buildSurfacePatchMesh(
      -MEGA_CONFIG.halfW,
      MEGA_CONFIG.halfW,
      MEGA_CONFIG.landZEnd,
      MEGA_CONFIG.landZStart,
      20,
      36,
      'mega_ramp',
      shadedConcreteMat,
      0,
      MEGA_CONFIG.landTopY,
      'dark_charcoal',
    );
    geometries.push(landMesh.geometry);
    group.add(landMesh);
    collidables.push(landMesh);

    const landBackGeo = new THREE.BoxGeometry(MEGA_CONFIG.halfW * 2, MEGA_CONFIG.landTopY, 0.55);
    geometries.push(landBackGeo);
    const landBack = new THREE.Mesh(landBackGeo, railMaterials.orange);
    landBack.position.set(0, MEGA_CONFIG.landTopY / 2, MEGA_CONFIG.landZStart + 0.25);
    landBack.castShadow = true;
    group.add(landBack);

    const sideFasciaGeo = new THREE.BoxGeometry(0.28, MEGA_CONFIG.landTopY * 0.65, 6);
    geometries.push(sideFasciaGeo);
    for (const sx of [-MEGA_CONFIG.halfW - 0.14, MEGA_CONFIG.halfW + 0.14]) {
      const f = new THREE.Mesh(sideFasciaGeo, railMaterials.orange);
      f.position.set(sx, MEGA_CONFIG.landTopY * 0.35, MEGA_CONFIG.landZStart - 2.9);
      f.castShadow = true;
      group.add(f);
    }

    // Giant Quarter Pipe at North End (Natural Birch Wood + Crimson Back Wall + Safety Guardrail)
    const giantQpMesh = buildSurfacePatchMesh(
      -11,
      11,
      MEGA_CONFIG.qpZDeckEnd,
      MEGA_CONFIG.qpZBase,
      28,
      28,
      'mega_ramp',
      shadedWoodMat,
      0,
      MEGA_CONFIG.qpHeight,
    );
    geometries.push(giantQpMesh.geometry);
    group.add(giantQpMesh);
    collidables.push(giantQpMesh);

    const qpBackGeo = new THREE.BoxGeometry(22.4, MEGA_CONFIG.qpHeight, 0.5);
    geometries.push(qpBackGeo);
    const qpBack = new THREE.Mesh(qpBackGeo, accentRedMat);
    qpBack.position.set(0, MEGA_CONFIG.qpHeight / 2, MEGA_CONFIG.qpZDeckEnd - 0.25);
    qpBack.castShadow = true;
    group.add(qpBack);
    addPlatformGuardrail(-10.8, MEGA_CONFIG.qpZDeckEnd, 10.8, MEGA_CONFIG.qpZDeckEnd, MEGA_CONFIG.qpHeight, guardrailYellowMat);

    // Runway Center Guide Stripes & Gap Safety Markers on Floor
    const stripeGeo = new THREE.PlaneGeometry(0.32, 1.4);
    stripeGeo.rotateX(-Math.PI / 2);
    geometries.push(stripeGeo);
    for (const sz of [33, 30.5, 25, 20, 15, 10, 6.5, -9, -13, -17, -21, -26]) {
      const sy = sampleParkSurface(0, sz, 'mega_ramp').groundY + 0.03;
      const stripe = new THREE.Mesh(stripeGeo, stripeWhiteMat);
      stripe.position.set(0, sy, sz);
      group.add(stripe);
    }

    // Gap Warning Striping (Yellow/Orange edge barriers along the 11m gap)
    const gapRailGeo = new THREE.BoxGeometry(0.28, 0.55, 11.0);
    geometries.push(gapRailGeo);
    for (const gx of [-MEGA_CONFIG.halfW, MEGA_CONFIG.halfW]) {
      const marker = new THREE.Mesh(gapRailGeo, guardrailYellowMat);
      marker.position.set(gx, 0.28, -1.5);
      marker.castShadow = true;
      group.add(marker);
    }

    // Sideline Competition Flags & Safety Cones along Mega Ramp corridor
    const megaFlags: [number, number, number, THREE.Material][] = [
      [-10.2, 26, Math.PI / 2, flagBlueMat],
      [10.2, 26, -Math.PI / 2, flagOrangeMat],
      [-10.2, 10, Math.PI / 2, flagOrangeMat],
      [10.2, 10, -Math.PI / 2, flagBlueMat],
      [-10.2, -16, Math.PI / 2, flagRedMat],
      [10.2, -16, -Math.PI / 2, flagTealMat],
      [-13.5, -31, Math.PI * 0.35, flagRedMat],
      [13.5, -31, -Math.PI * 0.35, flagRedMat],
    ];
    for (const [fx, fz, frot, fmat] of megaFlags) {
      const fy = sampleParkSurface(fx, fz, 'mega_ramp').groundY;
      const flag = createBannerFlag(fmat, brushedSteelMat, darkCurbMat);
      flag.position.set(fx, fy, fz);
      flag.rotation.y = frot;
      group.add(flag);
    }

    const megaCones: [number, number][] = [
      [-7.8, 3.5],
      [7.8, 3.5],
      [-7.8, -1.5],
      [7.8, -1.5],
      [-7.8, -6.5],
      [7.8, -6.5],
      [13.5, 19.5],
      [13.5, -3.5],
    ];
    for (const [cx, cz] of megaCones) {
      const cy = sampleParkSurface(cx, cz, 'mega_ramp').groundY;
      const cone = createSkateCone(coneOrangeMat, stripeWhiteMat, darkCurbMat);
      cone.position.set(cx, cy, cz);
      group.add(cone);
    }
  }

  // =========================================================================
  // MAP 3: VERT & PARK (Birch Wood Vert U-Ramp + Safety Rails + Teal Spine + Red Box Jump)
  // =========================================================================
  if (mapId === 'vert_park') {
    const floorGeo = new THREE.PlaneGeometry(PARK_HALF_SIZE * 2, PARK_HALF_SIZE * 2);
    floorGeo.rotateX(-Math.PI / 2);
    geometries.push(floorGeo);
    const floorMesh = new THREE.Mesh(floorGeo, concreteMat);
    floorMesh.receiveShadow = true;
    group.add(floorMesh);
    collidables.push(floorMesh);

    // Massive U-shaped Vert Halfpipe (Birch Wood + Royal Blue Side Walls + Platform Guardrails)
    const vertMesh = buildSurfacePatchMesh(
      -VERT_CONFIG.deckEndX,
      VERT_CONFIG.deckEndX,
      VERT_CONFIG.zMin,
      VERT_CONFIG.zMax,
      56,
      28,
      'vert_park',
      shadedWoodMat,
      0,
      VERT_CONFIG.height,
    );
    geometries.push(vertMesh.geometry);
    group.add(vertMesh);
    collidables.push(vertMesh);

    const vertWallGeo = new THREE.BoxGeometry(VERT_CONFIG.deckEndX * 2, VERT_CONFIG.height, 0.45);
    geometries.push(vertWallGeo);
    for (const vz of [VERT_CONFIG.zMin - 0.22, VERT_CONFIG.zMax + 0.22]) {
      const w = new THREE.Mesh(vertWallGeo, accentBlueMat);
      w.position.set(0, VERT_CONFIG.height / 2, vz);
      w.castShadow = true;
      group.add(w);
    }
    const vertEndWallGeo = new THREE.BoxGeometry(0.45, VERT_CONFIG.height, VERT_CONFIG.zMax - VERT_CONFIG.zMin);
    geometries.push(vertEndWallGeo);
    for (const vx of [-VERT_CONFIG.deckEndX - 0.22, VERT_CONFIG.deckEndX + 0.22]) {
      const ew = new THREE.Mesh(vertEndWallGeo, brushedSteelMat);
      ew.position.set(vx, VERT_CONFIG.height / 2, 0);
      ew.castShadow = true;
      group.add(ew);
    }
    addPlatformGuardrail(-VERT_CONFIG.deckEndX, VERT_CONFIG.zMin, -VERT_CONFIG.deckEndX, VERT_CONFIG.zMax, VERT_CONFIG.height, guardrailYellowMat);
    addPlatformGuardrail(VERT_CONFIG.deckEndX, VERT_CONFIG.zMin, VERT_CONFIG.deckEndX, VERT_CONFIG.zMax, VERT_CONFIG.height, guardrailYellowMat);

    // Vert center lane guide line on flat bottom
    const vStripeGeo = new THREE.PlaneGeometry(0.24, VERT_CONFIG.zMax - VERT_CONFIG.zMin - 1.0);
    vStripeGeo.rotateX(-Math.PI / 2);
    geometries.push(vStripeGeo);
    const vStripe = new THREE.Mesh(vStripeGeo, stripeWhiteMat);
    vStripe.position.set(0, 0.02, 0);
    group.add(vStripe);

    // North Spine (Dark Charcoal Ramp + Teal Steel End Plates)
    const spineMesh = buildSurfacePatchMesh(
      VERT_CONFIG.spineXMin,
      VERT_CONFIG.spineXMax,
      VERT_CONFIG.spineCz - VERT_CONFIG.spineHalfSpanZ,
      VERT_CONFIG.spineCz + VERT_CONFIG.spineHalfSpanZ,
      20,
      24,
      'vert_park',
      shadedConcreteMat,
      0,
      VERT_CONFIG.spineHeight,
      'dark_charcoal',
    );
    geometries.push(spineMesh.geometry);
    group.add(spineMesh);
    collidables.push(spineMesh);

    const spineCapGeo = new THREE.BoxGeometry(0.22, VERT_CONFIG.spineHeight * 0.72, VERT_CONFIG.spineHalfSpanZ * 1.4);
    geometries.push(spineCapGeo);
    for (const sx of [VERT_CONFIG.spineXMin - 0.11, VERT_CONFIG.spineXMax + 0.11]) {
      const cap = new THREE.Mesh(spineCapGeo, accentTealMat);
      cap.position.set(sx, VERT_CONFIG.spineHeight * 0.36, VERT_CONFIG.spineCz);
      cap.castShadow = true;
      group.add(cap);
    }

    // South Box Jump (Natural Wood Faces + Crimson Steel Side Trims)
    const boxMesh = buildSurfacePatchMesh(
      -5.5,
      5.5,
      VERT_CONFIG.box1ZMin,
      VERT_CONFIG.box1ZMax,
      18,
      24,
      'vert_park',
      shadedWoodMat,
      0,
      VERT_CONFIG.box1Height,
    );
    geometries.push(boxMesh.geometry);
    group.add(boxMesh);
    collidables.push(boxMesh);

    const boxTrimGeo = new THREE.BoxGeometry(0.24, VERT_CONFIG.box1Height, 3.2);
    geometries.push(boxTrimGeo);
    const boxCenterZ = (VERT_CONFIG.box1ZMin + VERT_CONFIG.box1ZMax) / 2;
    for (const bx of [-5.62, 5.62]) {
      const bTrim = new THREE.Mesh(boxTrimGeo, accentRedMat);
      bTrim.position.set(bx, VERT_CONFIG.box1Height / 2, boxCenterZ);
      bTrim.castShadow = true;
      group.add(bTrim);
    }

    // Competition Flags & Safety Cones flanking Vert Halfpipe, Spine & Box Jump
    const vertFlags: [number, number, number, THREE.Material][] = [
      [-15.2, -10.5, Math.PI * 0.25, flagBlueMat],
      [15.2, -10.5, -Math.PI * 0.25, flagBlueMat],
      [-15.2, 10.5, Math.PI * 0.75, flagOrangeMat],
      [15.2, 10.5, -Math.PI * 0.75, flagOrangeMat],
      [-8.2, VERT_CONFIG.spineCz, Math.PI / 2, flagTealMat],
      [8.2, VERT_CONFIG.spineCz, -Math.PI / 2, flagTealMat],
      [-8.2, boxCenterZ, Math.PI / 2, flagRedMat],
      [8.2, boxCenterZ, -Math.PI / 2, flagRedMat],
    ];
    for (const [fx, fz, frot, fmat] of vertFlags) {
      const fy = sampleParkSurface(fx, fz, 'vert_park').groundY;
      const flag = createBannerFlag(fmat, brushedSteelMat, darkCurbMat);
      flag.position.set(fx, fy, fz);
      flag.rotation.y = frot;
      group.add(flag);
    }

    const vertCones: [number, number][] = [
      [-16.8, 11.5],
      [-16.8, -11.5],
      [14.5, 10.0],
      [14.5, -10.0],
      [-7.2, VERT_CONFIG.box1ZMin],
      [7.2, VERT_CONFIG.box1ZMin],
      [-7.2, VERT_CONFIG.box1ZMax],
      [7.2, VERT_CONFIG.box1ZMax],
    ];
    for (const [cx, cz] of vertCones) {
      const cy = sampleParkSurface(cx, cz, 'vert_park').groundY;
      const cone = createSkateCone(coneOrangeMat, stripeWhiteMat, darkCurbMat);
      cone.position.set(cx, cy, cz);
      group.add(cone);
    }
  }

  // =========================================================================
  // SHINY COLORED RAILS & CHROME COPINGS FOR SELECTED MAP
  // =========================================================================
  const rails = getParkRails(mapId);
  for (const rail of rails) {
    const isFreeRail = !rail.isCoping;
    const mat = railMaterials[rail.colorVariant ?? 'chrome'];
    const groundA = sampleParkSurface(rail.ax, rail.az, mapId).groundY;
    const groundB = sampleParkSurface(rail.bx, rail.bz, mapId).groundY;
    const railGroup = createTubeRail(
      rail.ax,
      rail.ay,
      rail.az,
      rail.bx,
      rail.by,
      rail.bz,
      rail.radius,
      mat,
      railMaterials.chrome,
      isFreeRail && !rail.id.startsWith('funbox') && !rail.id.includes('hubba'),
      [groundA, groundB],
    );
    group.add(railGroup);
  }

  return {
    group,
    collidables,
    dispose: () => {
      const geoSet = new Set<THREE.BufferGeometry>(geometries);
      const matSet = new Set<THREE.Material>(materials);
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.geometry) geoSet.add(obj.geometry);
          if (Array.isArray(obj.material)) {
            for (const m of obj.material) {
              if (m) matSet.add(m);
            }
          } else if (obj.material) {
            matSet.add(obj.material);
          }
        }
      });
      for (const g of geoSet) g.dispose();
      for (const m of matSet) m.dispose();
    },
  };
}
