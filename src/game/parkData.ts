import { ParkMapId, ParkMapMeta, ParkSurfaceSample, RailSegment } from './types';

export const PARK_HALF_SIZE = 42;

export const PARK_MAPS: ParkMapMeta[] = [
  {
    id: 'street_plaza',
    name: 'Street Plaza',
    subtitle: 'Rails, escaliers, pyramide et vrai Bowl 3D',
    spawn: { x: 0, y: 0, z: 20, yaw: 0 },
  },
  {
    id: 'mega_ramp',
    name: 'Mega Ramp',
    subtitle: 'Tour de lancement, grand gap et quarter géant',
    spawn: { x: 0, y: 7.4, z: 32, yaw: 0 },
  },
  {
    id: 'vert_park',
    name: 'Vert & Park',
    subtitle: 'Grande Vert Ramp en U, spine et box jumps',
    spawn: { x: -4.2, y: 4.1, z: 0, yaw: -Math.PI / 2 },
  },
];

export function getMapMeta(mapId: ParkMapId): ParkMapMeta {
  return PARK_MAPS.find((m) => m.id === mapId) ?? PARK_MAPS[0];
}

// ===========================================================================
// MAP 1: STREET PLAZA + TRUE 3D RAISED-DECK BOWL
// ===========================================================================
export const BOWL_CONFIG = {
  cx: 18,
  czStart: -5.5,
  czEnd: 3.5,
  flatRadius: 3.6,
  wallWidth: 3.0, // outer lip radius = 6.6
  deckWidth: 2.2, // flat concrete deck around lip up to r = 8.8
  bankWidth: 3.2, // sloped roll-up banks outside deck up to r = 12.0
  floorY: -1.45,
  lipY: 0.95, // raised 0.95m above plaza so the 3D Bowl structure pops visibly!
};

export const SPINE_CONFIG = {
  xMin: -3.0,
  xMax: 6.0,
  cz: -22,
  halfSpanZ: 3.8,
  height: 1.85,
};

export const NORTH_QP_CONFIG = {
  xMin: -10,
  xMax: 12,
  zBase: -28.5,
  zLip: -32.2,
  zDeckEnd: -35.2,
  height: 2.6,
};

export const SOUTH_QP_CONFIG = {
  xMin: -10,
  xMax: 10,
  zBase: 28.5,
  zLip: 32.2,
  zDeckEnd: 35.2,
  height: 2.3,
};

export const FUNBOX_CONFIG = {
  xMin: -4.4,
  xMax: 4.4,
  zMin: -3.8,
  zMax: 6.8,
  topXMin: -2.2,
  topXMax: 2.2,
  topZMin: -0.6,
  topZMax: 3.6,
  height: 1.2,
};

export const STREET_DECK_CONFIG = {
  xMin: -25,
  xMax: -10.5,
  zMin: -16.5,
  zMax: -6,
  height: 1.0,
  bankZMin: -21.2,
  stairZStart: -6,
  stairZEnd: -3.4,
  stairSteps: 4,
};

export const MANUAL_PAD_CONFIG = {
  xMin: -21,
  xMax: -16.5,
  zMin: -0.5,
  zMax: 9.0,
  height: 0.42,
};

// ===========================================================================
// MAP 2: MEGA RAMP CONFIG
// ===========================================================================
export const MEGA_CONFIG = {
  halfW: 6.5,
  // Roll-in platform at z in [29, 36], y = 7.4
  topZStart: 36,
  topZEnd: 29,
  topHeight: 7.4,
  // Drop transition from z=29 to z=12 (down to y = 0.6)
  dropZEnd: 12,
  dropLowY: 0.55,
  // Launch kicker from z=12 to z=4 (curved up to lip y = 3.6)
  kickerZLip: 4,
  kickerLipY: 3.6,
  // Gap from z=4 to z=-7 (ground y = 0)
  // Landing roll-down deck from z=-7 (y=3.1) to z=-23 (y=0.0)
  landZStart: -7,
  landTopY: 3.1,
  landZEnd: -23,
  // Giant Quarter Pipe at z in [-30, -39], height = 6.2m
  qpZBase: -29.5,
  qpZLip: -35.8,
  qpZDeckEnd: -39.5,
  qpHeight: 6.2,
};

// ===========================================================================
// MAP 3: VERT & PARK CONFIG
// ===========================================================================
export const VERT_CONFIG = {
  // Huge U-shaped Vert Halfpipe centered at (0, 0), riding along X axis!
  // Flat bottom x in [-4.5, 4.5], curved walls x in [4.5..9.2] and [-9.2..-4.5], height = 4.1m
  zMin: -8.5,
  zMax: 8.5,
  flatHalfX: 4.5,
  wallSpanX: 4.7,
  deckEndX: 11.8,
  height: 4.1,
  // Spine beside the vert ramp (North side)
  spineXMin: -6,
  spineXMax: 6,
  spineCz: -19,
  spineHalfSpanZ: 3.6,
  spineHeight: 1.9,
  // Twin Box Jump line on South side
  box1ZMin: 15,
  box1ZMax: 23,
  box1Height: 1.35,
};

// ===========================================================================
// RAILS PER MAP
// ===========================================================================
const STREET_RAILS: RailSegment[] = [
  {
    id: 'street-flatbar',
    label: 'Flatbar Rouge',
    ax: -12.5,
    ay: 0.46,
    az: 13,
    bx: -12.5,
    by: 0.46,
    bz: 2,
    radius: 0.065,
    colorVariant: 'red',
  },
  {
    id: 'street-downrail',
    label: 'Down-Rail Jaune',
    ax: -14.5,
    ay: 1.0 + 0.38,
    az: -6.0,
    bx: -14.5,
    by: 0.38,
    bz: -3.2,
    radius: 0.06,
    colorVariant: 'yellow',
  },
  {
    id: 'street-hubba',
    label: 'Hubba Orange',
    ax: -19.5,
    ay: 1.0 + 0.25,
    az: -6.0,
    bx: -19.5,
    by: 0.25,
    bz: -3.4,
    radius: 0.09,
    colorVariant: 'orange',
  },
  {
    id: 'manual-pad-ledge-e',
    label: 'Ledge Bleu',
    ax: MANUAL_PAD_CONFIG.xMax - 0.06,
    ay: MANUAL_PAD_CONFIG.height + 0.02,
    az: MANUAL_PAD_CONFIG.zMin,
    bx: MANUAL_PAD_CONFIG.xMax - 0.06,
    by: MANUAL_PAD_CONFIG.height + 0.02,
    bz: MANUAL_PAD_CONFIG.zMax,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'blue',
  },
  {
    id: 'manual-pad-ledge-w',
    label: 'Ledge Vert',
    ax: MANUAL_PAD_CONFIG.xMin + 0.06,
    ay: MANUAL_PAD_CONFIG.height + 0.02,
    az: MANUAL_PAD_CONFIG.zMin,
    bx: MANUAL_PAD_CONFIG.xMin + 0.06,
    by: MANUAL_PAD_CONFIG.height + 0.02,
    bz: MANUAL_PAD_CONFIG.zMax,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'green',
  },
  {
    id: 'funbox-rail-s',
    label: 'Rail Funbox Bleu',
    ax: 3.1,
    ay: 0.22,
    az: 6.7,
    bx: 3.1,
    by: FUNBOX_CONFIG.height + 0.22,
    bz: 3.6,
    radius: 0.06,
    colorVariant: 'blue',
  },
  {
    id: 'funbox-rail-top',
    label: 'Rail Funbox Bleu',
    ax: 3.1,
    ay: FUNBOX_CONFIG.height + 0.22,
    az: 3.6,
    bx: 3.1,
    by: FUNBOX_CONFIG.height + 0.22,
    bz: -0.6,
    radius: 0.06,
    colorVariant: 'blue',
  },
  {
    id: 'funbox-rail-n',
    label: 'Rail Funbox Bleu',
    ax: 3.1,
    ay: FUNBOX_CONFIG.height + 0.22,
    az: -0.6,
    bx: 3.1,
    by: 0.22,
    bz: -3.7,
    radius: 0.06,
    colorVariant: 'blue',
  },
  {
    id: 'spine-coping',
    label: 'Coping Spine',
    ax: SPINE_CONFIG.xMin,
    ay: SPINE_CONFIG.height + 0.02,
    az: SPINE_CONFIG.cz,
    bx: SPINE_CONFIG.xMax,
    by: SPINE_CONFIG.height + 0.02,
    bz: SPINE_CONFIG.cz,
    radius: 0.08,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'north-qp-coping',
    label: 'Coping Quarter Nord',
    ax: NORTH_QP_CONFIG.xMin,
    ay: NORTH_QP_CONFIG.height + 0.02,
    az: NORTH_QP_CONFIG.zLip,
    bx: NORTH_QP_CONFIG.xMax,
    by: NORTH_QP_CONFIG.height + 0.02,
    bz: NORTH_QP_CONFIG.zLip,
    radius: 0.08,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'south-qp-coping',
    label: 'Coping Quarter Sud',
    ax: SOUTH_QP_CONFIG.xMin,
    ay: SOUTH_QP_CONFIG.height + 0.02,
    az: SOUTH_QP_CONFIG.zLip,
    bx: SOUTH_QP_CONFIG.xMax,
    by: SOUTH_QP_CONFIG.height + 0.02,
    bz: SOUTH_QP_CONFIG.zLip,
    radius: 0.08,
    isCoping: true,
    colorVariant: 'chrome',
  },
];

// Add Bowl Pool Coping segments around the raised bowl lip
const BOWL_LIP_R = BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth;
STREET_RAILS.push(
  {
    id: 'bowl-coping-w',
    label: 'Coping Bowl',
    ax: BOWL_CONFIG.cx - BOWL_LIP_R,
    ay: BOWL_CONFIG.lipY + 0.03,
    az: BOWL_CONFIG.czStart,
    bx: BOWL_CONFIG.cx - BOWL_LIP_R,
    by: BOWL_CONFIG.lipY + 0.03,
    bz: BOWL_CONFIG.czEnd,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'bowl-coping-e',
    label: 'Coping Bowl',
    ax: BOWL_CONFIG.cx + BOWL_LIP_R,
    ay: BOWL_CONFIG.lipY + 0.03,
    az: BOWL_CONFIG.czStart,
    bx: BOWL_CONFIG.cx + BOWL_LIP_R,
    by: BOWL_CONFIG.lipY + 0.03,
    bz: BOWL_CONFIG.czEnd,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'chrome',
  },
);
for (let i = 0; i < 10; i++) {
  const a0 = (i / 10) * Math.PI;
  const a1 = ((i + 1) / 10) * Math.PI;
  STREET_RAILS.push({
    id: `bowl-coping-n-${i}`,
    label: 'Coping Bowl',
    ax: BOWL_CONFIG.cx + Math.cos(a0) * BOWL_LIP_R,
    ay: BOWL_CONFIG.lipY + 0.03,
    az: BOWL_CONFIG.czStart - Math.sin(a0) * BOWL_LIP_R,
    bx: BOWL_CONFIG.cx + Math.cos(a1) * BOWL_LIP_R,
    by: BOWL_CONFIG.lipY + 0.03,
    bz: BOWL_CONFIG.czStart - Math.sin(a1) * BOWL_LIP_R,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'chrome',
  });
  STREET_RAILS.push({
    id: `bowl-coping-s-${i}`,
    label: 'Coping Bowl',
    ax: BOWL_CONFIG.cx + Math.cos(a0) * BOWL_LIP_R,
    ay: BOWL_CONFIG.lipY + 0.03,
    az: BOWL_CONFIG.czEnd + Math.sin(a0) * BOWL_LIP_R,
    bx: BOWL_CONFIG.cx + Math.cos(a1) * BOWL_LIP_R,
    by: BOWL_CONFIG.lipY + 0.03,
    bz: BOWL_CONFIG.czEnd + Math.sin(a1) * BOWL_LIP_R,
    radius: 0.085,
    isCoping: true,
    colorVariant: 'chrome',
  });
}

const MEGA_RAILS: RailSegment[] = [
  {
    id: 'mega-qp-coping',
    label: 'Mega Quarter Coping',
    ax: -11,
    ay: MEGA_CONFIG.qpHeight + 0.03,
    az: MEGA_CONFIG.qpZLip,
    bx: 11,
    by: MEGA_CONFIG.qpHeight + 0.03,
    bz: MEGA_CONFIG.qpZLip,
    radius: 0.1,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'mega-side-rail',
    label: 'Mega Rail Rouge',
    ax: 11,
    ay: 0.55,
    az: 18,
    bx: 11,
    by: 0.55,
    bz: -2,
    radius: 0.075,
    colorVariant: 'red',
  },
];

const VERT_RAILS: RailSegment[] = [
  {
    id: 'vert-coping-w',
    label: 'Vert Coping Ouest',
    ax: -(VERT_CONFIG.flatHalfX + VERT_CONFIG.wallSpanX),
    ay: VERT_CONFIG.height + 0.03,
    az: VERT_CONFIG.zMin,
    bx: -(VERT_CONFIG.flatHalfX + VERT_CONFIG.wallSpanX),
    by: VERT_CONFIG.height + 0.03,
    bz: VERT_CONFIG.zMax,
    radius: 0.09,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'vert-coping-e',
    label: 'Vert Coping Est',
    ax: VERT_CONFIG.flatHalfX + VERT_CONFIG.wallSpanX,
    ay: VERT_CONFIG.height + 0.03,
    az: VERT_CONFIG.zMin,
    bx: VERT_CONFIG.flatHalfX + VERT_CONFIG.wallSpanX,
    by: VERT_CONFIG.height + 0.03,
    bz: VERT_CONFIG.zMax,
    radius: 0.09,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'vert-spine-coping',
    label: 'Coping Spine',
    ax: VERT_CONFIG.spineXMin,
    ay: VERT_CONFIG.spineHeight + 0.03,
    az: VERT_CONFIG.spineCz,
    bx: VERT_CONFIG.spineXMax,
    by: VERT_CONFIG.spineHeight + 0.03,
    bz: VERT_CONFIG.spineCz,
    radius: 0.08,
    isCoping: true,
    colorVariant: 'chrome',
  },
  {
    id: 'vert-flow-rail',
    label: 'Flow Rail Jaune',
    ax: -15,
    ay: 0.52,
    az: 10,
    bx: -15,
    by: 0.52,
    bz: -10,
    radius: 0.07,
    colorVariant: 'yellow',
  },
];

export function getParkRails(mapId: ParkMapId): RailSegment[] {
  if (mapId === 'mega_ramp') return MEGA_RAILS;
  if (mapId === 'vert_park') return VERT_RAILS;
  return STREET_RAILS;
}

/**
 * Smooth quarter-pipe transition curve helper.
 * t in [0, 1] from flat base (t=0) to lip (t=1).
 */
export function evalQuarterCurve(tRaw: number): {
  hNorm: number;
  slope: number;
  curvature: number;
} {
  const t = Math.max(0, Math.min(1, tRaw));
  const k = 0.94;
  const u = t * k;
  const root = Math.sqrt(Math.max(0.001, 1 - u * u));
  const hNormMax = 1 - Math.sqrt(1 - k * k);
  const hNorm = (1 - root) / hNormMax;
  const slope = (k * u) / (root * hNormMax);
  return { hNorm, slope, curvature: 1.0 };
}

export function sampleBowlDistance(x: number, z: number): {
  dist: number;
  dirX: number;
  dirZ: number;
} {
  const clampedZ = Math.max(BOWL_CONFIG.czStart, Math.min(BOWL_CONFIG.czEnd, z));
  const dx = x - BOWL_CONFIG.cx;
  const dz = z - clampedZ;
  const dist = Math.hypot(dx, dz);
  if (dist < 1e-6) {
    return { dist: 0, dirX: 1, dirZ: 0 };
  }
  return { dist, dirX: dx / dist, dirZ: dz / dist };
}

function sampleStreetPlaza(x: number, z: number): ParkSurfaceSample {
  // 1. True 3D Raised-Deck Bowl (interior floor at -1.45m, curved walls up to lip +0.95m, deck, outer roll-up banks)
  const bowl = sampleBowlDistance(x, z);
  const lipR = BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth;
  const deckR = lipR + BOWL_CONFIG.deckWidth;
  const outerR = deckR + BOWL_CONFIG.bankWidth;
  const bowlTotalHeight = BOWL_CONFIG.lipY - BOWL_CONFIG.floorY;

  if (bowl.dist < outerR) {
    if (bowl.dist <= BOWL_CONFIG.flatRadius) {
      return {
        groundY: BOWL_CONFIG.floorY,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'bowl',
      };
    }
    if (bowl.dist <= lipR) {
      const t = (bowl.dist - BOWL_CONFIG.flatRadius) / BOWL_CONFIG.wallWidth;
      const { hNorm, slope, curvature } = evalQuarterCurve(t);
      const groundY = BOWL_CONFIG.floorY + bowlTotalHeight * hNorm;
      const dYdR = (bowlTotalHeight / BOWL_CONFIG.wallWidth) * slope;
      const nx = -bowl.dirX * dYdR;
      const nz = -bowl.dirZ * dYdR;
      const ny = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      return {
        groundY,
        normalX: nx * inv,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature,
        zone: 'bowl',
      };
    }
    if (bowl.dist <= deckR) {
      return {
        groundY: BOWL_CONFIG.lipY,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'bowl',
      };
    }
    // Outer sloped roll-up bank from plaza (y=0) up to bowl deck (y=0.95)
    const tb = (outerR - bowl.dist) / BOWL_CONFIG.bankWidth;
    const slope = BOWL_CONFIG.lipY / BOWL_CONFIG.bankWidth;
    const nx = bowl.dirX * slope;
    const nz = bowl.dirZ * slope;
    const ny = 1;
    const inv = 1 / Math.hypot(nx, ny, nz);
    return {
      groundY: BOWL_CONFIG.lipY * tb,
      normalX: nx * inv,
      normalY: ny * inv,
      normalZ: nz * inv,
      curvature: tb < 0.25 ? 0.45 : 0,
      zone: 'bowl',
    };
  }

  // 2. North Quarter Pipe
  if (x >= NORTH_QP_CONFIG.xMin && x <= NORTH_QP_CONFIG.xMax) {
    if (z <= NORTH_QP_CONFIG.zBase && z >= NORTH_QP_CONFIG.zLip) {
      const span = NORTH_QP_CONFIG.zBase - NORTH_QP_CONFIG.zLip;
      const t = (NORTH_QP_CONFIG.zBase - z) / span;
      const { hNorm, slope, curvature } = evalQuarterCurve(t);
      const dYdZ = -(NORTH_QP_CONFIG.height / span) * slope;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: NORTH_QP_CONFIG.height * hNorm,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature,
        zone: 'quarter',
      };
    }
    if (z < NORTH_QP_CONFIG.zLip && z >= NORTH_QP_CONFIG.zDeckEnd) {
      return {
        groundY: NORTH_QP_CONFIG.height,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'quarter',
      };
    }
  }

  // 3. South Quarter Pipe
  if (x >= SOUTH_QP_CONFIG.xMin && x <= SOUTH_QP_CONFIG.xMax) {
    if (z >= SOUTH_QP_CONFIG.zBase && z <= SOUTH_QP_CONFIG.zLip) {
      const span = SOUTH_QP_CONFIG.zLip - SOUTH_QP_CONFIG.zBase;
      const t = (z - SOUTH_QP_CONFIG.zBase) / span;
      const { hNorm, slope, curvature } = evalQuarterCurve(t);
      const dYdZ = (SOUTH_QP_CONFIG.height / span) * slope;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: SOUTH_QP_CONFIG.height * hNorm,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature,
        zone: 'quarter',
      };
    }
    if (z > SOUTH_QP_CONFIG.zLip && z <= SOUTH_QP_CONFIG.zDeckEnd) {
      return {
        groundY: SOUTH_QP_CONFIG.height,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'quarter',
      };
    }
  }

  // 4. Spine Transfer
  if (
    x >= SPINE_CONFIG.xMin &&
    x <= SPINE_CONFIG.xMax &&
    Math.abs(z - SPINE_CONFIG.cz) <= SPINE_CONFIG.halfSpanZ
  ) {
    const dz = z - SPINE_CONFIG.cz;
    const t = 1 - Math.abs(dz) / SPINE_CONFIG.halfSpanZ;
    const { hNorm, slope, curvature } = evalQuarterCurve(t);
    const signZ = dz >= 0 ? 1 : -1;
    const dYdAbsZ = (SPINE_CONFIG.height / SPINE_CONFIG.halfSpanZ) * slope;
    const nz = signZ * dYdAbsZ;
    const ny = 1;
    const inv = 1 / Math.hypot(ny, nz);
    return {
      groundY: SPINE_CONFIG.height * hNorm,
      normalX: 0,
      normalY: ny * inv,
      normalZ: nz * inv,
      curvature,
      zone: 'spine',
    };
  }

  // 5. Central Funbox / Pyramid
  if (
    x >= FUNBOX_CONFIG.xMin &&
    x <= FUNBOX_CONFIG.xMax &&
    z >= FUNBOX_CONFIG.zMin &&
    z <= FUNBOX_CONFIG.zMax
  ) {
    const txL =
      x < FUNBOX_CONFIG.topXMin
        ? (x - FUNBOX_CONFIG.xMin) / (FUNBOX_CONFIG.topXMin - FUNBOX_CONFIG.xMin)
        : 1;
    const txR =
      x > FUNBOX_CONFIG.topXMax
        ? (FUNBOX_CONFIG.xMax - x) / (FUNBOX_CONFIG.xMax - FUNBOX_CONFIG.topXMax)
        : 1;
    const tzN =
      z < FUNBOX_CONFIG.topZMin
        ? (z - FUNBOX_CONFIG.zMin) / (FUNBOX_CONFIG.topZMin - FUNBOX_CONFIG.zMin)
        : 1;
    const tzS =
      z > FUNBOX_CONFIG.topZMax
        ? (FUNBOX_CONFIG.zMax - z) / (FUNBOX_CONFIG.zMax - FUNBOX_CONFIG.topZMax)
        : 1;

    const minT = Math.min(txL, txR, tzN, tzS);
    const groundY = FUNBOX_CONFIG.height * Math.max(0, Math.min(1, minT));
    let nx = 0;
    let ny = 1;
    let nz = 0;
    if (minT < 1) {
      if (minT === txL) nx = -FUNBOX_CONFIG.height / (FUNBOX_CONFIG.topXMin - FUNBOX_CONFIG.xMin);
      else if (minT === txR) nx = FUNBOX_CONFIG.height / (FUNBOX_CONFIG.xMax - FUNBOX_CONFIG.topXMax);
      else if (minT === tzN) nz = -FUNBOX_CONFIG.height / (FUNBOX_CONFIG.topZMin - FUNBOX_CONFIG.zMin);
      else nz = FUNBOX_CONFIG.height / (FUNBOX_CONFIG.zMax - FUNBOX_CONFIG.topZMax);
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
    }
    return {
      groundY,
      normalX: nx,
      normalY: ny,
      normalZ: nz,
      curvature: minT < 0.15 ? 0.35 : 0,
      zone: 'funbox',
    };
  }

  // 6. Street Raised Deck + North Bank + 4-Stairs
  if (x >= STREET_DECK_CONFIG.xMin && x <= STREET_DECK_CONFIG.xMax) {
    if (z >= STREET_DECK_CONFIG.bankZMin && z < STREET_DECK_CONFIG.zMin) {
      const span = STREET_DECK_CONFIG.zMin - STREET_DECK_CONFIG.bankZMin;
      const t = (z - STREET_DECK_CONFIG.bankZMin) / span;
      const slope = STREET_DECK_CONFIG.height / span;
      const nz = -slope;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: STREET_DECK_CONFIG.height * t,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature: t < 0.2 ? 0.35 : 0,
        zone: 'street',
      };
    }
    if (z >= STREET_DECK_CONFIG.zMin && z <= STREET_DECK_CONFIG.zMax) {
      return {
        groundY: STREET_DECK_CONFIG.height,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'street',
      };
    }
    if (z > STREET_DECK_CONFIG.stairZStart && z <= STREET_DECK_CONFIG.stairZEnd) {
      const span = STREET_DECK_CONFIG.stairZEnd - STREET_DECK_CONFIG.stairZStart;
      const t = (z - STREET_DECK_CONFIG.stairZStart) / span;
      const stepIdx = Math.min(
        STREET_DECK_CONFIG.stairSteps - 1,
        Math.floor(t * STREET_DECK_CONFIG.stairSteps),
      );
      const stepHeight =
        STREET_DECK_CONFIG.height * (1 - (stepIdx + 1) / STREET_DECK_CONFIG.stairSteps);
      const slope = STREET_DECK_CONFIG.height / span;
      const nz = slope * 0.55;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: stepHeight,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature: 0,
        zone: 'street',
      };
    }
  }

  // 7. Manual Pad
  if (
    x >= MANUAL_PAD_CONFIG.xMin &&
    x <= MANUAL_PAD_CONFIG.xMax &&
    z >= MANUAL_PAD_CONFIG.zMin &&
    z <= MANUAL_PAD_CONFIG.zMax
  ) {
    return {
      groundY: MANUAL_PAD_CONFIG.height,
      normalX: 0,
      normalY: 1,
      normalZ: 0,
      curvature: 0,
      zone: 'street',
    };
  }

  return {
    groundY: 0,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    curvature: 0,
    zone: 'plaza',
  };
}

function sampleMegaRamp(x: number, z: number): ParkSurfaceSample {
  // Giant Mega Ramp line along X in [-6.5, 6.5]
  if (Math.abs(x) <= MEGA_CONFIG.halfW) {
    // Top Roll-in Platform
    if (z <= MEGA_CONFIG.topZStart && z >= MEGA_CONFIG.topZEnd) {
      return {
        groundY: MEGA_CONFIG.topHeight,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'mega',
      };
    }
    // Smooth cosine S-curve Drop-in + Compression Valley (z=29 down to z=12)
    if (z < MEGA_CONFIG.topZEnd && z >= MEGA_CONFIG.dropZEnd) {
      const span = MEGA_CONFIG.topZEnd - MEGA_CONFIG.dropZEnd;
      const t = (MEGA_CONFIG.topZEnd - z) / span; // 0..1
      const hDiff = MEGA_CONFIG.topHeight - MEGA_CONFIG.dropLowY;
      // Smooth cosine drop
      const y = MEGA_CONFIG.dropLowY + hDiff * 0.5 * (1 + Math.cos(Math.PI * t));
      const dYdT = -hDiff * 0.5 * Math.PI * Math.sin(Math.PI * t);
      const dYdZ = -dYdT / span;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: y,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature: t > 0.55 ? 0.9 : 0.25,
        zone: 'mega',
      };
    }
    // Launch Kicker (z=12 to z=4)
    if (z < MEGA_CONFIG.dropZEnd && z >= MEGA_CONFIG.kickerZLip) {
      const span = MEGA_CONFIG.dropZEnd - MEGA_CONFIG.kickerZLip;
      const t = (MEGA_CONFIG.dropZEnd - z) / span;
      const hDiff = MEGA_CONFIG.kickerLipY - MEGA_CONFIG.dropLowY;
      const y = MEGA_CONFIG.dropLowY + hDiff * (t * t);
      const dYdZ = -(hDiff * 2 * t) / span;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: y,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature: 1.0,
        zone: 'mega',
      };
    }
    // Landing Slope (z=-7 down to z=-23)
    if (z <= MEGA_CONFIG.landZStart && z >= MEGA_CONFIG.landZEnd) {
      const span = MEGA_CONFIG.landZStart - MEGA_CONFIG.landZEnd;
      const t = (z - MEGA_CONFIG.landZEnd) / span; // 1 at top (-7), 0 at bottom (-23)
      const y = MEGA_CONFIG.landTopY * (t * t * (3 - 2 * t));
      const dYdT = MEGA_CONFIG.landTopY * (6 * t * (1 - t));
      const dYdZ = dYdT / span;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: y,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature: t < 0.35 ? 0.85 : 0.15,
        zone: 'mega',
      };
    }
  }

  // Immense Quarter Pipe at North end (wider: x in [-11, 11])
  if (Math.abs(x) <= 11) {
    if (z <= MEGA_CONFIG.qpZBase && z >= MEGA_CONFIG.qpZLip) {
      const span = MEGA_CONFIG.qpZBase - MEGA_CONFIG.qpZLip;
      const t = (MEGA_CONFIG.qpZBase - z) / span;
      const { hNorm, slope, curvature } = evalQuarterCurve(t);
      const dYdZ = -(MEGA_CONFIG.qpHeight / span) * slope;
      const nz = -dYdZ;
      const ny = 1;
      const inv = 1 / Math.hypot(ny, nz);
      return {
        groundY: MEGA_CONFIG.qpHeight * hNorm,
        normalX: 0,
        normalY: ny * inv,
        normalZ: nz * inv,
        curvature,
        zone: 'quarter',
      };
    }
    if (z < MEGA_CONFIG.qpZLip && z >= MEGA_CONFIG.qpZDeckEnd) {
      return {
        groundY: MEGA_CONFIG.qpHeight,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'quarter',
      };
    }
  }

  return {
    groundY: 0,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    curvature: 0,
    zone: 'plaza',
  };
}

function sampleVertPark(x: number, z: number): ParkSurfaceSample {
  // 1. Huge U-shaped Vert Ramp (z in [-8.5, 8.5], riding along X)
  if (z >= VERT_CONFIG.zMin && z <= VERT_CONFIG.zMax) {
    const absX = Math.abs(x);
    if (absX <= VERT_CONFIG.flatHalfX) {
      return {
        groundY: 0,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'vert',
      };
    }
    const lipX = VERT_CONFIG.flatHalfX + VERT_CONFIG.wallSpanX;
    if (absX <= lipX) {
      const t = (absX - VERT_CONFIG.flatHalfX) / VERT_CONFIG.wallSpanX;
      const { hNorm, slope, curvature } = evalQuarterCurve(t);
      const signX = x >= 0 ? 1 : -1;
      const dYdAbsX = (VERT_CONFIG.height / VERT_CONFIG.wallSpanX) * slope;
      const nx = -signX * dYdAbsX;
      const ny = 1;
      const inv = 1 / Math.hypot(nx, ny);
      return {
        groundY: VERT_CONFIG.height * hNorm,
        normalX: nx * inv,
        normalY: ny * inv,
        normalZ: 0,
        curvature,
        zone: 'vert',
      };
    }
    if (absX <= VERT_CONFIG.deckEndX) {
      return {
        groundY: VERT_CONFIG.height,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'vert',
      };
    }
  }

  // 2. North Spine
  if (
    x >= VERT_CONFIG.spineXMin &&
    x <= VERT_CONFIG.spineXMax &&
    Math.abs(z - VERT_CONFIG.spineCz) <= VERT_CONFIG.spineHalfSpanZ
  ) {
    const dz = z - VERT_CONFIG.spineCz;
    const t = 1 - Math.abs(dz) / VERT_CONFIG.spineHalfSpanZ;
    const { hNorm, slope, curvature } = evalQuarterCurve(t);
    const signZ = dz >= 0 ? 1 : -1;
    const dYdAbsZ = (VERT_CONFIG.spineHeight / VERT_CONFIG.spineHalfSpanZ) * slope;
    const nz = signZ * dYdAbsZ;
    const ny = 1;
    const inv = 1 / Math.hypot(ny, nz);
    return {
      groundY: VERT_CONFIG.spineHeight * hNorm,
      normalX: 0,
      normalY: ny * inv,
      normalZ: nz * inv,
      curvature,
      zone: 'spine',
    };
  }

  // 3. South Box Jump
  if (Math.abs(x) <= 5.5 && z >= VERT_CONFIG.box1ZMin && z <= VERT_CONFIG.box1ZMax) {
    const midZ = (VERT_CONFIG.box1ZMin + VERT_CONFIG.box1ZMax) / 2;
    const dz = Math.abs(z - midZ);
    const halfL = (VERT_CONFIG.box1ZMax - VERT_CONFIG.box1ZMin) / 2;
    if (dz <= 1.6) {
      return {
        groundY: VERT_CONFIG.box1Height,
        normalX: 0,
        normalY: 1,
        normalZ: 0,
        curvature: 0,
        zone: 'funbox',
      };
    }
    const rampSpan = halfL - 1.6;
    const t = (halfL - dz) / rampSpan;
    const slope = VERT_CONFIG.box1Height / rampSpan;
    const nz = (z >= midZ ? 1 : -1) * slope;
    const ny = 1;
    const inv = 1 / Math.hypot(ny, nz);
    return {
      groundY: VERT_CONFIG.box1Height * t,
      normalX: 0,
      normalY: ny * inv,
      normalZ: nz * inv,
      curvature: t < 0.25 ? 0.35 : 0,
      zone: 'funbox',
    };
  }

  return {
    groundY: 0,
    normalX: 0,
    normalY: 1,
    normalZ: 0,
    curvature: 0,
    zone: 'plaza',
  };
}

/**
 * Analytical surface sampler across all 3 skatepark environments.
 */
export function sampleParkSurface(
  x: number,
  z: number,
  mapId: ParkMapId = 'street_plaza',
): ParkSurfaceSample {
  if (mapId === 'mega_ramp') return sampleMegaRamp(x, z);
  if (mapId === 'vert_park') return sampleVertPark(x, z);
  return sampleStreetPlaza(x, z);
}
