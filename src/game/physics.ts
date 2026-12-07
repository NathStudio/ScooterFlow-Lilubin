import {
  PARK_HALF_SIZE,
  SPINE_CONFIG,
  getMapMeta,
  getParkRails,
  sampleParkSurface,
} from './parkData';
import {
  GrindType,
  InputState,
  ParkMapId,
  PhysicsState,
  RailSegment,
} from './types';

const GRAVITY = 19.2;
const MAX_SPEED = 26.5;
const PUSH_CRUISE_SPEED = 16.5;
const WALK_SPEED = 7.6;
const WALK_JUMP_VELOCITY = 7.2;
const TWO_PI = Math.PI * 2;

export function createEmptyInput(): InputState {
  return {
    steer: 0,
    throttle: 0,
    manualInput: 0,
    accelerateValue: 0,
    accelerateJustPressed: false,
    brakeValue: 0,
    spin: 0,
    jumpHeld: false,
    jumpCharge: 0,
    jumpReleasePower: 0,
    tailwhipJustPressed: false,
    barspinJustPressed: false,
    briflipJustPressed: false,
    kicklessJustPressed: false,
    noHanderJustPressed: false,
    supermanJustPressed: false,
    dismountJustPressed: false,
    respawnJustPressed: false,
    setSpawnJustPressed: false,
    cameraJustPressed: false,
    cameraOrbitX: 0,
    cameraOrbitY: 0,
    droneUp: 0,
    gamepadConnected: false,
    gamepadName: '',
  };
}

export function createInitialPhysicsState(mapId: ParkMapId = 'street_plaza'): PhysicsState {
  const meta = getMapMeta(mapId);
  return {
    mapId,
    x: meta.spawn.x,
    y: meta.spawn.y,
    z: meta.spawn.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: meta.spawn.yaw,
    pitch: 0,
    roll: 0,
    steerAngle: 0,
    grounded: true,
    coyoteTimer: 0.12,
    jumpBufferTimer: 0,
    jumpBufferPower: 0,
    airTime: 0,
    lastIgnoredRailId: null,
    lastIgnoredRailTimer: 0,
    pushAnimTimer: 0,
    pumpCompression: 0,
    jumpCrouchTimer: 0,
    jumpChargeRatio: 0,
    footjamActive: false,
    squashScale: 1,
    stance: 'riding',
    parkedScooterX: meta.spawn.x,
    parkedScooterY: meta.spawn.y,
    parkedScooterZ: meta.spawn.z,
    parkedScooterYaw: meta.spawn.yaw,
    spawnX: meta.spawn.x,
    spawnY: meta.spawn.y,
    spawnZ: meta.spawn.z,
    spawnYaw: meta.spawn.yaw,
    bailTimer: 0,
    bailSpinX: 0,
    bailSpinZ: 0,
    speed: 0,
    groundNormalX: 0,
    groundNormalY: 1,
    groundNormalZ: 0,
    tricks: {
      deckSpinAngle: 0,
      deckSpinVel: 0,
      deckSpinDir: 0,
      deckSpinsCompleted: 0,
      tailwhipTimer: 0,
      kicklessTimer: 0,
      barSpinAngle: 0,
      barSpinVel: 0,
      barSpinsCompleted: 0,
      barspinTimer: 0,
      briFlipAngle: 0,
      briFlipVel: 0,
      briFlipsCompleted: 0,
      briflipTimer: 0,
      noHanderTimer: 0,
      supermanTimer: 0,
      airYawAccum: 0,
      airPitchAccum: 0,
      manualPitch: 0,
      manualType: 'none',
      manualBalance: 0,
      manualHoldTime: 0,
      grindRailId: null,
      grindProgress: 0,
      grindDir: 1,
      grindType: null,
      grindBalance: 0,
    },
    currentAirTricks: [],
    score: 0,
    comboCount: 0,
    lastBanner: null,
    bannerCounter: 0,
    events: {
      jumped: false,
      landedIntensity: 0,
      pushed: false,
      trickTriggered: false,
      trickLanded: false,
      bailed: false,
      grindTick: false,
      grindStarted: false,
    },
  };
}

function wrapAngle(a: number): number {
  let res = a % TWO_PI;
  if (res > Math.PI) res -= TWO_PI;
  if (res < -Math.PI) res += TWO_PI;
  return res;
}

function angleRemainderToZero(angle: number): number {
  return Math.abs(wrapAngle(angle));
}

function resetTricks(state: PhysicsState): void {
  state.tricks.deckSpinAngle = 0;
  state.tricks.deckSpinVel = 0;
  state.tricks.deckSpinDir = 0;
  state.tricks.deckSpinsCompleted = 0;
  state.tricks.tailwhipTimer = 0;
  state.tricks.kicklessTimer = 0;
  state.tricks.barSpinAngle = 0;
  state.tricks.barSpinVel = 0;
  state.tricks.barSpinsCompleted = 0;
  state.tricks.barspinTimer = 0;
  state.tricks.briFlipAngle = 0;
  state.tricks.briFlipVel = 0;
  state.tricks.briFlipsCompleted = 0;
  state.tricks.briflipTimer = 0;
  state.tricks.noHanderTimer = 0;
  state.tricks.supermanTimer = 0;
  state.tricks.airYawAccum = 0;
  state.tricks.airPitchAccum = 0;
  state.tricks.manualPitch = 0;
  state.tricks.manualType = 'none';
  state.tricks.manualBalance = 0;
  state.tricks.manualHoldTime = 0;
  state.tricks.grindRailId = null;
  state.tricks.grindType = null;
  state.currentAirTricks = [];
}

/**
 * Detects whether moving horizontally from (prevX, prevY, prevZ) to (nextX, nextZ)
 * hits a sheer vertical wall (e.g. tower/quarter-pipe side/back wall or deck edge)
 * rather than a continuous rideable ramp/bowl transition.
 */
function hitsVerticalWall(
  prevX: number,
  prevY: number,
  prevZ: number,
  nextX: number,
  nextZ: number,
  mapId: ParkMapId,
): boolean {
  const nextSurf = sampleParkSurface(nextX, nextZ, mapId);
  if (nextSurf.groundY <= prevY + 0.32) return false;

  const prevSurf = sampleParkSurface(prevX, prevZ, mapId);
  if (nextSurf.groundY - prevSurf.groundY <= 0.34) return false;

  // Probe along segment with fine steps: continuous ramps rise smoothly, walls jump discontinuously
  const dist = Math.hypot(nextX - prevX, nextZ - prevZ);
  const probes = Math.max(4, Math.ceil(dist / 0.08));
  let lastY = prevSurf.groundY;
  for (let i = 1; i <= probes; i++) {
    const t = i / probes;
    const px = prevX + (nextX - prevX) * t;
    const pz = prevZ + (nextZ - prevZ) * t;
    const sy = sampleParkSurface(px, pz, mapId).groundY;
    const stepLen = dist / probes;
    const maxContinuousStep = Math.max(0.32, stepLen * 4.2);
    if (sy - lastY > maxContinuousStep && sy > prevY + 0.32) {
      return true;
    }
    lastY = sy;
  }
  return false;
}

function resolveHorizontalStepWithWalls(
  state: PhysicsState,
  prevX: number,
  prevY: number,
  prevZ: number,
  targetX: number,
  targetZ: number,
): void {
  const clampedX = Math.max(-PARK_HALF_SIZE, Math.min(PARK_HALF_SIZE, targetX));
  const clampedZ = Math.max(-PARK_HALF_SIZE, Math.min(PARK_HALF_SIZE, targetZ));

  if (!hitsVerticalWall(prevX, prevY, prevZ, clampedX, clampedZ, state.mapId)) {
    state.x = clampedX;
    state.z = clampedZ;
    return;
  }

  // Slide along X or Z independently if one axis is clear
  const xClear = !hitsVerticalWall(prevX, prevY, prevZ, clampedX, prevZ, state.mapId);
  const zClear = !hitsVerticalWall(prevX, prevY, prevZ, prevX, clampedZ, state.mapId);

  if (xClear && !zClear) {
    state.x = clampedX;
    state.z = prevZ;
    state.vz = 0;
  } else if (zClear && !xClear) {
    state.x = prevX;
    state.z = clampedZ;
    state.vx = 0;
  } else {
    state.x = prevX;
    state.z = prevZ;
    state.vx = 0;
    state.vz = 0;
  }
}

export function switchParkMap(state: PhysicsState, mapId: ParkMapId): void {
  const meta = getMapMeta(mapId);
  state.mapId = mapId;
  state.spawnX = meta.spawn.x;
  state.spawnY = meta.spawn.y;
  state.spawnZ = meta.spawn.z;
  state.spawnYaw = meta.spawn.yaw;
  state.comboCount = 0;
  respawnAtSpawnMarker(state);
  pushBanner(state, meta.name, 0, meta.subtitle);
}

export function respawnAtSpawnMarker(state: PhysicsState): void {
  state.x = state.spawnX;
  state.y = state.spawnY;
  state.z = state.spawnZ;
  state.yaw = state.spawnYaw;
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.pitch = 0;
  state.roll = 0;
  state.steerAngle = 0;
  state.grounded = true;
  state.coyoteTimer = 0.12;
  state.jumpBufferTimer = 0;
  state.jumpBufferPower = 0;
  state.airTime = 0;
  state.lastIgnoredRailId = null;
  state.lastIgnoredRailTimer = 0;
  state.bailTimer = 0;
  state.jumpChargeRatio = 0;
  state.footjamActive = false;
  state.stance = 'riding';
  state.squashScale = 1;
  state.comboCount = 0;
  resetTricks(state);
}

function pushBanner(
  state: PhysicsState,
  label: string,
  points: number,
  subLabel?: string,
  isBail?: boolean,
): void {
  state.bannerCounter += 1;
  state.lastBanner = {
    id: state.bannerCounter,
    label,
    subLabel,
    points,
    isBail,
    timestamp: Date.now(),
  };
}

function findClosestRail(
  x: number,
  y: number,
  z: number,
  mapId: ParkMapId,
  ignoreRailId: string | null,
): {
  rail: RailSegment;
  t: number;
  closestX: number;
  closestY: number;
  closestZ: number;
  distHoriz: number;
  distVert: number;
} | null {
  const rails = getParkRails(mapId);
  let best: {
    rail: RailSegment;
    t: number;
    closestX: number;
    closestY: number;
    closestZ: number;
    distHoriz: number;
    distVert: number;
  } | null = null;
  let bestScore = Infinity;

  for (const rail of rails) {
    if (rail.id === ignoreRailId) continue;
    const dx = rail.bx - rail.ax;
    const dy = rail.by - rail.ay;
    const dz = rail.bz - rail.az;
    const lenSq = dx * dx + dy * dy + dz * dz;
    if (lenSq < 1e-6) continue;

    const t = Math.max(
      0,
      Math.min(1, ((x - rail.ax) * dx + (z - rail.az) * dz) / (dx * dx + dz * dz + 1e-6)),
    );
    const cx = rail.ax + dx * t;
    const cy = rail.ay + dy * t;
    const cz = rail.az + dz * t;

    const distHoriz = Math.hypot(x - cx, z - cz);
    const distVert = y - cy;
    // Soft magnetic rail & coping snap box
    if (distHoriz < 1.0 && distVert > -0.45 && distVert < 0.75) {
      const score = distHoriz + Math.abs(distVert) * 1.1;
      if (score < bestScore) {
        bestScore = score;
        best = {
          rail,
          t,
          closestX: cx,
          closestY: cy,
          closestZ: cz,
          distHoriz,
          distVert,
        };
      }
    }
  }
  return best;
}

function classifyGrind(
  yaw: number,
  rail: RailSegment,
  vx: number,
  vz: number,
): { grindType: GrindType; dir: 1 | -1 } {
  const rx = rail.bx - rail.ax;
  const rz = rail.bz - rail.az;
  const rLen = Math.hypot(rx, rz) || 1;
  const rtx = rx / rLen;
  const rtz = rz / rLen;

  const vDot = vx * rtx + vz * rtz;
  const dir: 1 | -1 = vDot >= 0 ? 1 : -1;

  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const absAlign = Math.abs(fx * rtx + fz * rtz);

  let grindType: GrindType = '50-50';
  if (absAlign < 0.45) {
    grindType = 'Boardslide';
  } else if (absAlign < 0.8) {
    grindType = 'Feeble';
  }
  return { grindType, dir };
}

export function stepPhysics(
  state: PhysicsState,
  input: InputState,
  rawDt: number,
): void {
  const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);

  state.events.jumped = false;
  state.events.landedIntensity = 0;
  state.events.pushed = false;
  state.events.trickTriggered = false;
  state.events.trickLanded = false;
  state.events.bailed = false;
  state.events.grindTick = false;
  state.events.grindStarted = false;

  if (state.lastIgnoredRailTimer > 0) {
    state.lastIgnoredRailTimer = Math.max(0, state.lastIgnoredRailTimer - dt);
    if (state.lastIgnoredRailTimer <= 0) {
      state.lastIgnoredRailId = null;
    }
  }
  if (state.jumpBufferTimer > 0) {
    state.jumpBufferTimer = Math.max(0, state.jumpBufferTimer - dt);
    if (state.jumpBufferTimer <= 0) {
      state.jumpBufferPower = 0;
    }
  }

  // Smooth squash & stretch recovery
  state.squashScale += (1 - state.squashScale) * (1 - Math.exp(-12 * dt));
  if (state.pushAnimTimer > 0) {
    state.pushAnimTimer = Math.max(0, state.pushAnimTimer - dt);
  }
  if (state.jumpCrouchTimer > 0) {
    state.jumpCrouchTimer = Math.max(0, state.jumpCrouchTimer - dt);
  }

  // Smooth analog handlebar steer angle
  const targetSteerAngle = -input.steer * 0.46;
  state.steerAngle += (targetSteerAngle - state.steerAngle) * (1 - Math.exp(-16 * dt));

  // Y button long hold -> Place new Spawn Marker at current spot
  if (input.setSpawnJustPressed && state.stance !== 'bailed') {
    state.spawnX = state.x;
    state.spawnY = state.y;
    state.spawnZ = state.z;
    state.spawnYaw = state.yaw;
    state.events.trickLanded = true;
    pushBanner(state, 'Spawn Marker posé', 0, 'Appuyez sur Y pour revenir ici');
    return;
  }

  // Y button short press -> Teleport to Spawn Marker
  if (input.respawnJustPressed) {
    respawnAtSpawnMarker(state);
    return;
  }

  // Safety net: if player ever falls out of bounds (y < -10) or gets NaN state, respawn immediately
  if (
    !Number.isFinite(state.x) ||
    !Number.isFinite(state.y) ||
    !Number.isFinite(state.z) ||
    state.y < -10
  ) {
    respawnAtSpawnMarker(state);
    pushBanner(state, 'Retour au Spawn', 0);
    return;
  }

  // Handle Bail tumble countdown -> auto respawn
  if (state.stance === 'bailed') {
    state.bailTimer -= dt;
    state.vy -= GRAVITY * dt;
    const bailPrevX = state.x;
    const bailPrevY = state.y;
    const bailPrevZ = state.z;
    resolveHorizontalStepWithWalls(
      state,
      bailPrevX,
      bailPrevY,
      bailPrevZ,
      bailPrevX + state.vx * dt,
      bailPrevZ + state.vz * dt,
    );
    state.y += state.vy * dt;
    state.vx *= Math.exp(-2.2 * dt);
    state.vz *= Math.exp(-2.2 * dt);
    state.bailSpinX += 9 * dt;
    state.bailSpinZ += 6 * dt;

    const surf = sampleParkSurface(state.x, state.z, state.mapId);
    if (state.y < surf.groundY) {
      state.y = surf.groundY;
      if (state.vy < -2) {
        state.vy = -state.vy * 0.35;
      } else {
        state.vy = 0;
      }
    }

    if (state.y < -10 || state.bailTimer <= 0) {
      respawnAtSpawnMarker(state);
    }
    state.speed = Math.hypot(state.vx, state.vz);
    return;
  }

  // X button -> Toggle On-Foot / Riding mode
  if (input.dismountJustPressed) {
    if (state.stance === 'on_foot') {
      state.stance = 'riding';
      state.vx = 0;
      state.vz = 0;
      state.speed = 0;
      state.parkedScooterX = state.x;
      state.parkedScooterY = state.y;
      state.parkedScooterZ = state.z;
      state.parkedScooterYaw = state.yaw;
      resetTricks(state);
      pushBanner(state, 'En trottinette', 0);
      return;
    } else if (state.stance === 'riding') {
      state.stance = 'on_foot';
      state.parkedScooterX = state.x;
      state.parkedScooterY = state.y;
      state.parkedScooterZ = state.z;
      state.parkedScooterYaw = state.yaw;
      state.pitch = 0;
      state.roll = 0;
      state.jumpChargeRatio = 0;
      state.footjamActive = false;
      resetTricks(state);
      pushBanner(state, 'À pied', 0, 'X pour remonter · Y maintenu pour Spawn');
      return;
    }
  }

  // =========================================================================
  // ON-FOOT MODE (Stick Left walks/turns, B jumps)
  // =========================================================================
  if (state.stance === 'on_foot') {
    state.yaw += -input.steer * 3.1 * dt;
    const fx = -Math.sin(state.yaw);
    const fz = -Math.cos(state.yaw);

    const walkDrive =
      Math.abs(input.throttle) > 0.08
        ? input.throttle
        : input.accelerateValue > 0.1
          ? input.accelerateValue
          : input.brakeValue > 0.1
            ? -input.brakeValue * 0.7
            : 0;
    const targetVx = fx * walkDrive * WALK_SPEED;
    const targetVz = fz * walkDrive * WALK_SPEED;
    const accelBlend = 1 - Math.exp(-13 * dt);
    state.vx += (targetVx - state.vx) * accelBlend;
    state.vz += (targetVz - state.vz) * accelBlend;

    if (state.grounded && input.jumpReleasePower > 0) {
      state.vy = WALK_JUMP_VELOCITY;
      state.grounded = false;
      state.events.jumped = true;
    }

    if (!state.grounded) {
      state.vy -= GRAVITY * dt;
    }

    const walkPrevX = state.x;
    const walkPrevY = state.y;
    const walkPrevZ = state.z;
    resolveHorizontalStepWithWalls(
      state,
      walkPrevX,
      walkPrevY,
      walkPrevZ,
      walkPrevX + state.vx * dt,
      walkPrevZ + state.vz * dt,
    );
    state.y += state.vy * dt;

    const surf = sampleParkSurface(state.x, state.z, state.mapId);
    if (state.y <= surf.groundY + 0.04 && state.vy <= 0.5) {
      state.y = surf.groundY;
      state.vy = 0;
      state.grounded = true;
    } else if (state.y < surf.groundY) {
      state.y = surf.groundY;
      state.vy = Math.max(0, state.vy);
      state.grounded = true;
    } else if (state.y > surf.groundY + 0.08) {
      state.grounded = false;
    }

    if (state.y < -10) {
      respawnAtSpawnMarker(state);
      return;
    }

    state.speed = Math.hypot(state.vx, state.vz);
    return;
  }

  // =========================================================================
  // GRINDING MODE (B or Left Stick controlled exit)
  // =========================================================================
  if (state.stance === 'grinding' && state.tricks.grindRailId) {
    const rails = getParkRails(state.mapId);
    const rail = rails.find((r) => r.id === state.tricks.grindRailId);
    if (!rail) {
      state.stance = 'riding';
      state.tricks.grindRailId = null;
    } else {
      const rx = rail.bx - rail.ax;
      const ry = rail.by - rail.ay;
      const rz = rail.bz - rail.az;
      const rLen = Math.hypot(rx, ry, rz) || 1;
      const ux = rx / rLen;
      const uy = ry / rLen;
      const uz = rz / rLen;

      let alongSpeed = Math.max(6.2, Math.hypot(state.vx, state.vy, state.vz));
      const gravSlope = -uy * state.tricks.grindDir * GRAVITY * 0.85;
      alongSpeed = Math.min(MAX_SPEED, Math.max(5.0, alongSpeed + gravSlope * dt));

      state.tricks.grindProgress += (alongSpeed * state.tricks.grindDir * dt) / rLen;
      state.x = rail.ax + rx * state.tricks.grindProgress;
      state.y = rail.ay + ry * state.tricks.grindProgress;
      state.z = rail.az + rz * state.tricks.grindProgress;

      state.vx = ux * alongSpeed * state.tricks.grindDir;
      state.vy = uy * alongSpeed * state.tricks.grindDir;
      state.vz = uz * alongSpeed * state.tricks.grindDir;
      state.speed = alongSpeed;
      state.grounded = false;
      state.events.grindTick = true;

      state.yaw += -input.steer * 1.4 * dt;
      state.roll = input.steer * 0.22;

      const jumpedOff = input.jumpReleasePower > 0;
      // Controlled lateral exit via Stick Left push
      const steerExit = Math.abs(input.steer) > 0.65 && state.tricks.grindProgress > 0.08 && state.tricks.grindProgress < 0.92;
      const leftEnd = state.tricks.grindProgress < 0 || state.tricks.grindProgress > 1;

      if (jumpedOff || steerExit || leftEnd) {
        state.lastIgnoredRailId = rail.id;
        state.lastIgnoredRailTimer = 0.28;
        state.stance = 'riding';
        state.tricks.grindRailId = null;
        if (jumpedOff) {
          const power = input.jumpReleasePower;
          state.vy = Math.max(state.vy, 0) + (6.6 + power * 3.8);
          state.events.jumped = true;
          state.squashScale = 1.22;
        } else if (steerExit) {
          // Lateral push off rail in direction of Left Stick
          const sideX = Math.cos(state.yaw) * input.steer;
          const sideZ = -Math.sin(state.yaw) * input.steer;
          state.vx += sideX * 3.2;
          state.vz += sideZ * 3.2;
          state.vy = Math.max(state.vy, 3.0);
          state.events.jumped = true;
        } else {
          state.y += 0.08;
        }
      }
      return;
    }
  }

  // =========================================================================
  // RIDING MODE (GROUNDED & AIRBORNE)
  // =========================================================================
  const prevSurf = sampleParkSurface(state.x, state.z, state.mapId);
  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);

  if (state.grounded) {
    state.coyoteTimer = 0.12;
    state.airTime = 0;

    // Fluid analog progressive steering + natural speed-dependent carve lean
    const speedFactor = Math.min(1, state.speed / 4.0);
    const turnResponsiveness = (3.25 - 0.95 * Math.min(1, state.speed / MAX_SPEED)) * (0.35 + 0.65 * speedFactor);
    const analogCurve = Math.sign(input.steer) * Math.pow(Math.abs(input.steer), 1.15);
    state.yaw += -analogCurve * turnResponsiveness * dt;

    const targetRoll = input.steer * (0.14 + 0.24 * speedFactor);
    state.roll += (targetRoll - state.roll) * (1 - Math.exp(-10 * dt));

    const nFx = -Math.sin(state.yaw);
    const nFz = -Math.cos(state.yaw);

    const nx = prevSurf.normalX;
    const ny = prevSurf.normalY;
    const nz = prevSurf.normalZ;

    const fDotN = nFx * nx + nFz * nz;
    let tfx = nFx - fDotN * nx;
    let tfy = -fDotN * ny;
    let tfz = nFz - fDotN * nz;
    const tfLen = Math.hypot(tfx, tfy, tfz) || 1;
    tfx /= tfLen;
    tfy /= tfLen;
    tfz /= tfLen;

    let forwardSpeed = state.vx * tfx + state.vy * tfy + state.vz * tfz;

    // Slope gravity conservation
    const slopeGravity = -GRAVITY * tfy;
    forwardSpeed += slopeGravity * dt;

    // ZL trigger -> Progressive brake / Footjam, or reverse when stopped
    const braking = input.brakeValue > 0.1;
    state.footjamActive = input.brakeValue > 0.35 && forwardSpeed > 0.5;

    // ZR trigger -> Push impulse + smooth continuous acceleration (unless braking)
    if (!braking && input.accelerateJustPressed) {
      if (forwardSpeed < PUSH_CRUISE_SPEED) {
        forwardSpeed = Math.min(PUSH_CRUISE_SPEED, Math.max(0, forwardSpeed) + 4.4);
      } else {
        forwardSpeed = Math.min(MAX_SPEED, forwardSpeed + 1.2);
      }
      state.pushAnimTimer = 0.38;
      state.events.pushed = true;
    }
    if (!braking && input.accelerateValue > 0.1 && forwardSpeed < PUSH_CRUISE_SPEED + 1.0) {
      forwardSpeed += 13.5 * input.accelerateValue * dt;
      if (forwardSpeed > PUSH_CRUISE_SPEED + 1.0 && !input.accelerateJustPressed) {
        forwardSpeed = PUSH_CRUISE_SPEED + 1.0;
      }
    }

    if (braking) {
      if (forwardSpeed > 0.35) {
        forwardSpeed = Math.max(0, forwardSpeed - 22.0 * input.brakeValue * dt);
      } else {
        forwardSpeed = Math.max(-5.5, forwardSpeed - 8.5 * input.brakeValue * dt);
      }
    }

    // Left Stick Up -> Pump strongly in curved transitions, gentle push assist on flat ground
    const isTransition = prevSurf.curvature > 0.1;
    if (isTransition && input.throttle > 0.12) {
      const pumpPower = 19.5 * prevSurf.curvature * input.throttle;
      forwardSpeed += pumpPower * dt;
      state.pumpCompression += (1 - state.pumpCompression) * (1 - Math.exp(-14 * dt));
    } else if (input.jumpHeld) {
      // Holding B on ground compresses knees visibly proportional to jumpCharge!
      state.jumpChargeRatio = input.jumpCharge;
      state.pumpCompression += (0.28 + input.jumpCharge * 0.72 - state.pumpCompression) * (1 - Math.exp(-16 * dt));
    } else {
      if (!isTransition && input.throttle > 0.18 && forwardSpeed < 9.5 && !braking) {
        forwardSpeed += 4.6 * input.throttle * dt;
      }
      state.jumpChargeRatio = 0;
      state.pumpCompression += (0 - state.pumpCompression) * (1 - Math.exp(-10 * dt));
    }

    // Low rolling resistance for crisp glide
    forwardSpeed *= Math.exp(-0.14 * dt);
    forwardSpeed = Math.max(-5.5, Math.min(MAX_SPEED, forwardSpeed));

    state.vx = tfx * forwardSpeed;
    state.vy = tfy * forwardSpeed;
    state.vz = tfz * forwardSpeed;

    // Ground Manual with slightly down Left Stick on flat ground
    if (!isTransition && !input.jumpHeld && !braking && Math.abs(forwardSpeed) > 1.4) {
      if (input.manualInput < -0.16) {
        const wasNone = state.tricks.manualType === 'none';
        state.tricks.manualType = 'manual';
        state.tricks.manualPitch += (0.31 - state.tricks.manualPitch) * (1 - Math.exp(-16 * dt));
        state.tricks.manualBalance = Math.sin(Date.now() * 0.004) * 0.24 + input.steer * 0.3;
        state.tricks.manualHoldTime += dt;
        if (wasNone) {
          state.score += 50;
          state.events.trickLanded = true;
          pushBanner(state, 'Manual', 50);
        } else if (state.tricks.manualHoldTime >= 0.75) {
          state.tricks.manualHoldTime = 0;
          state.score += 50;
          pushBanner(state, 'Manual', 50);
        }
      } else {
        state.tricks.manualType = 'none';
        state.tricks.manualHoldTime = 0;
        state.tricks.manualPitch += (0 - state.tricks.manualPitch) * (1 - Math.exp(-14 * dt));
      }
    } else {
      state.tricks.manualType = 'none';
      state.tricks.manualHoldTime = 0;
      state.tricks.manualPitch += (0 - state.tricks.manualPitch) * (1 - Math.exp(-14 * dt));
    }

    const targetPitch =
      Math.asin(Math.max(-0.95, Math.min(0.95, tfy))) + state.tricks.manualPitch;
    state.pitch += (targetPitch - state.pitch) * (1 - Math.exp(-18 * dt));

    // Ensure all air trick rotations stay strictly zeroed while riding on ground
    state.tricks.deckSpinAngle = 0;
    state.tricks.deckSpinVel = 0;
    state.tricks.deckSpinDir = 0;
    state.tricks.tailwhipTimer = 0;
    state.tricks.kicklessTimer = 0;
    state.tricks.barSpinAngle = 0;
    state.tricks.barSpinVel = 0;
    state.tricks.barspinTimer = 0;
    state.tricks.briFlipAngle = 0;
    state.tricks.briFlipVel = 0;
    state.tricks.briflipTimer = 0;

    // Integrate ground step with vertical wall collision protection
    const prevX = state.x;
    const prevY = state.y;
    const prevZ = state.z;
    const rawTargetX = prevX + state.vx * dt;
    const rawTargetZ = prevZ + state.vz * dt;

    // Slide smoothly along park outer borders by zeroing only the outward velocity component
    // and gently aligning glancing angles parallel to the fence (no abrupt 180° flip)
    if (rawTargetX > PARK_HALF_SIZE && state.vx > 0) {
      state.vx = 0;
      if (Math.abs(nFz) > 0.15) {
        const parallelYaw = nFz < 0 ? 0 : Math.PI;
        state.yaw += wrapAngle(parallelYaw - state.yaw) * (1 - Math.exp(-14 * dt));
      }
    } else if (rawTargetX < -PARK_HALF_SIZE && state.vx < 0) {
      state.vx = 0;
      if (Math.abs(nFz) > 0.15) {
        const parallelYaw = nFz < 0 ? 0 : Math.PI;
        state.yaw += wrapAngle(parallelYaw - state.yaw) * (1 - Math.exp(-14 * dt));
      }
    }
    if (rawTargetZ > PARK_HALF_SIZE && state.vz > 0) {
      state.vz = 0;
      if (Math.abs(nFx) > 0.15) {
        const parallelYaw = nFx < 0 ? Math.PI / 2 : -Math.PI / 2;
        state.yaw += wrapAngle(parallelYaw - state.yaw) * (1 - Math.exp(-14 * dt));
      }
    } else if (rawTargetZ < -PARK_HALF_SIZE && state.vz < 0) {
      state.vz = 0;
      if (Math.abs(nFx) > 0.15) {
        const parallelYaw = nFx < 0 ? Math.PI / 2 : -Math.PI / 2;
        state.yaw += wrapAngle(parallelYaw - state.yaw) * (1 - Math.exp(-14 * dt));
      }
    }

    resolveHorizontalStepWithWalls(state, prevX, prevY, prevZ, rawTargetX, rawTargetZ);
    state.y += state.vy * dt;

    const nextSurf = sampleParkSurface(state.x, state.z, state.mapId);
    state.groundNormalX = nextSurf.normalX;
    state.groundNormalY = nextSurf.normalY;
    state.groundNormalZ = nextSurf.normalZ;

    const speedMag = Math.hypot(state.vx, state.vy, state.vz);
    const heightDiff = state.y - nextSurf.groundY;

    const dropInAssist =
      (nextSurf.zone === 'bowl' || nextSurf.zone === 'vert') &&
      prevSurf.zone === 'plaza' &&
      speedMag < 10.0;

    // Airing Assist: climbing a fast curved transition and reaching the lip/coping pops cleanly into air
    const airingAssist =
      prevSurf.curvature > 0.2 &&
      state.vy > 3.5 &&
      (nextSurf.curvature < 0.15 || nextSurf.normalY > 0.92 || heightDiff > 0.06);

    if (airingAssist) {
      state.grounded = false;
      state.coyoteTimer = 0.1;
      state.y = Math.max(state.y, nextSurf.groundY + 0.04);
      state.vy += Math.min(2.4, 1.1 + state.vy * 0.18);
    } else if (heightDiff > 0.20 && !dropInAssist && (state.vy > 1.0 || speedMag > 6.5)) {
      state.grounded = false;
      state.coyoteTimer = 0.1;
    } else if (heightDiff > 0.32 && speedMag <= 6.5 && !dropInAssist) {
      state.grounded = false;
    } else {
      state.y = nextSurf.groundY;
    }

    // Release B (or buffered B jump) -> Snappy variable-height Bunnyhop!
    const jumpPower =
      input.jumpReleasePower > 0
        ? input.jumpReleasePower
        : state.jumpBufferTimer > 0
          ? Math.max(0.54, state.jumpBufferPower)
          : 0;
    if (jumpPower > 0) {
      const jumpVel = 7.4 + jumpPower * 3.8;
      state.grounded = false;
      state.coyoteTimer = 0;
      state.jumpBufferTimer = 0;
      state.jumpBufferPower = 0;
      state.jumpChargeRatio = 0;
      state.footjamActive = false;
      state.vy = Math.max(state.vy, 0) + jumpVel;
      if (nextSurf.curvature > 0.25) {
        state.vx += nextSurf.normalX * 1.6;
        state.vz += nextSurf.normalZ * 1.6;
      }
      state.squashScale = 1.18 + jumpPower * 0.14;
      state.events.jumped = true;
      state.tricks.manualType = 'none';
      state.tricks.manualPitch = 0;
      if (state.currentAirTricks.length === 0) {
        state.currentAirTricks.push('Bunnyhop');
      }
    }

    if (state.y < -10) {
      respawnAtSpawnMarker(state);
      return;
    }

    state.speed = Math.hypot(state.vx, state.vz);
  } else {
    // =======================================================================
    // AIRBORNE PHYSICS & SWITCH TWIN-STICK TRICKS
    // =======================================================================
    state.airTime += dt;
    state.jumpChargeRatio = 0;
    state.footjamActive = false;

    let coyoteJumped = false;
    if (state.coyoteTimer > 0) {
      state.coyoteTimer = Math.max(0, state.coyoteTimer - dt);
      if (input.jumpReleasePower > 0) {
        const jumpVel = 7.4 + input.jumpReleasePower * 3.8;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.jumpBufferPower = 0;
        state.vy = Math.max(state.vy, 0) + jumpVel;
        state.squashScale = 1.22;
        state.events.jumped = true;
        coyoteJumped = true;
        if (state.currentAirTricks.length === 0) {
          state.currentAirTricks.push('Bunnyhop');
        }
      }
    }

    // Jump Buffer (0.14s): releasing B right before touching down fires Bunnyhop on landing
    if (!coyoteJumped && input.jumpReleasePower > 0) {
      state.jumpBufferTimer = 0.14;
      state.jumpBufferPower = input.jumpReleasePower;
    }

    state.pumpCompression += (0 - state.pumpCompression) * (1 - Math.exp(-10 * dt));

    state.vy -= GRAVITY * dt;
    state.vx *= Math.exp(-0.05 * dt);
    state.vz *= Math.exp(-0.05 * dt);

    // D-Pad Scooter Tricks (~15% snappier):
    // Left = Tailwhip, Right = Barspin, Up = Briflip, Down = Kickless
    if (input.tailwhipJustPressed && Math.abs(state.tricks.deckSpinVel) < 1 && state.tricks.kicklessTimer <= 0) {
      state.tricks.deckSpinDir = 1;
      state.tricks.deckSpinVel = 16.4;
      state.tricks.tailwhipTimer = 0.40;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('Tailwhip')) {
        state.currentAirTricks.push('Tailwhip');
      }
    }
    if (input.barspinJustPressed && Math.abs(state.tricks.barSpinVel) < 1) {
      state.tricks.barSpinVel = 18.0;
      state.tricks.barspinTimer = 0.36;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('Barspin')) {
        state.currentAirTricks.push('Barspin');
      }
    }
    if (input.briflipJustPressed && Math.abs(state.tricks.briFlipVel) < 1) {
      state.tricks.briFlipVel = 14.5;
      state.tricks.briflipTimer = 0.45;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('Briflip')) {
        state.currentAirTricks.push('Briflip');
      }
    }
    if (input.kicklessJustPressed && state.tricks.kicklessTimer <= 0 && Math.abs(state.tricks.deckSpinVel) < 1) {
      state.tricks.kicklessTimer = 0.38;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('Kickless')) {
        state.currentAirTricks.push('Kickless');
      }
    }

    // A (No Hander) / Y (Superman) Face Button Air Tricks
    if (input.noHanderJustPressed) {
      state.tricks.noHanderTimer = 0.72;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('No Hander')) {
        state.currentAirTricks.push('No Hander');
      }
    }
    if (input.supermanJustPressed) {
      state.tricks.supermanTimer = 0.78;
      state.events.trickTriggered = true;
      if (!state.currentAirTricks.includes('Superman')) {
        state.currentAirTricks.push('Superman');
      }
    }

    if (state.tricks.noHanderTimer > 0) {
      state.tricks.noHanderTimer = Math.max(0, state.tricks.noHanderTimer - dt);
    }
    if (state.tricks.supermanTimer > 0) {
      state.tricks.supermanTimer = Math.max(0, state.tricks.supermanTimer - dt);
    }
    if (state.tricks.tailwhipTimer > 0) {
      state.tricks.tailwhipTimer = Math.max(0, state.tricks.tailwhipTimer - dt);
    }
    if (state.tricks.barspinTimer > 0) {
      state.tricks.barspinTimer = Math.max(0, state.tricks.barspinTimer - dt);
    }
    if (state.tricks.briflipTimer > 0) {
      state.tricks.briflipTimer = Math.max(0, state.tricks.briflipTimer - dt);
    }
    if (state.tricks.kicklessTimer > 0) {
      state.tricks.kicklessTimer = Math.max(0, state.tricks.kicklessTimer - dt);
    }

    // Digital ZL (-1) / ZR (+1) Air Spins (180°, 360°, 540°) + gentle Left Stick yaw
    if (Math.abs(input.spin) > 0.08) {
      const dYaw = -input.spin * 7.6 * dt;
      state.yaw += dYaw;
      state.tricks.airYawAccum += dYaw;
    } else if (Math.abs(input.steer) > 0.1) {
      const dYaw = -input.steer * 2.4 * dt;
      state.yaw += dYaw;
      state.tricks.airYawAccum += dYaw;
    }

    // Left Stick Up / Down in air -> Frontflip / Backflip
    const surfBelow = sampleParkSurface(state.x, state.z, state.mapId);
    const heightAboveGround = state.y - surfBelow.groundY;

    if (Math.abs(input.throttle) > 0.35 && state.airTime > 0.06) {
      const dPitch = -input.throttle * 7.8 * dt; // +throttle (Up) -> -pitch (Frontflip), -throttle (Down) -> +pitch (Backflip)
      state.pitch += dPitch;
      state.tricks.airPitchAccum += dPitch;
    } else if (state.vy < 0 && heightAboveGround < 2.2) {
      // Gentle landing auto-level assist toward slope normal
      const transferAssist =
        surfBelow.zone === 'spine' || surfBelow.zone === 'bowl' || surfBelow.zone === 'vert'
          ? 5.0
          : 3.5;
      const targetSlopePitch = Math.atan2(
        -(fx * surfBelow.normalX + fz * surfBelow.normalZ),
        surfBelow.normalY,
      );
      const turns = Math.round(state.pitch / TWO_PI);
      const target = turns * TWO_PI + targetSlopePitch;
      state.pitch += (target - state.pitch) * (1 - Math.exp(-transferAssist * dt));
    }

    // Advance deck / bar / briflip rotations with tolerant pre-landing auto-catch & clean 0-radian reset
    const nearGroundDescending = state.vy < 0 && heightAboveGround < 0.72;

    if (state.tricks.deckSpinVel !== 0) {
      const prevTurns = Math.floor(Math.abs(state.tricks.deckSpinAngle) / TWO_PI);
      state.tricks.deckSpinAngle += state.tricks.deckSpinVel * dt;
      const absAngle = Math.abs(state.tricks.deckSpinAngle);
      const newTurns = Math.floor(absAngle / TWO_PI);
      const almostCaught = nearGroundDescending && (absAngle % TWO_PI) >= Math.PI * 1.38;
      if (newTurns > prevTurns || state.tricks.tailwhipTimer <= 0 || almostCaught) {
        state.tricks.deckSpinsCompleted += 1;
        state.tricks.deckSpinAngle = 0;
        state.tricks.deckSpinVel = 0;
        state.tricks.deckSpinDir = 0;
        state.tricks.tailwhipTimer = 0;
      }
    } else if (state.tricks.tailwhipTimer <= 0 && state.tricks.kicklessTimer <= 0) {
      state.tricks.deckSpinAngle = 0;
    }

    if (state.tricks.barSpinVel !== 0) {
      const prevTurns = Math.floor(Math.abs(state.tricks.barSpinAngle) / TWO_PI);
      state.tricks.barSpinAngle += state.tricks.barSpinVel * dt;
      const absAngle = Math.abs(state.tricks.barSpinAngle);
      const newTurns = Math.floor(absAngle / TWO_PI);
      const almostCaught = nearGroundDescending && (absAngle % TWO_PI) >= Math.PI * 1.38;
      if (newTurns > prevTurns || state.tricks.barspinTimer <= 0 || almostCaught) {
        state.tricks.barSpinsCompleted += 1;
        state.tricks.barSpinAngle = 0;
        state.tricks.barSpinVel = 0;
        state.tricks.barspinTimer = 0;
      }
    } else if (state.tricks.barspinTimer <= 0) {
      state.tricks.barSpinAngle = 0;
    }

    if (state.tricks.briFlipVel !== 0) {
      const prevTurns = Math.floor(Math.abs(state.tricks.briFlipAngle) / TWO_PI);
      state.tricks.briFlipAngle += state.tricks.briFlipVel * dt;
      const absAngle = Math.abs(state.tricks.briFlipAngle);
      const newTurns = Math.floor(absAngle / TWO_PI);
      const almostCaught = nearGroundDescending && (absAngle % TWO_PI) >= Math.PI * 1.42;
      if (newTurns > prevTurns || state.tricks.briflipTimer <= 0 || almostCaught) {
        state.tricks.briFlipsCompleted += 1;
        state.tricks.briFlipAngle = 0;
        state.tricks.briFlipVel = 0;
        state.tricks.briflipTimer = 0;
      }
    } else if (state.tricks.briflipTimer <= 0) {
      state.tricks.briFlipAngle = 0;
    }

    // Sub-stepped airborne integration to prevent tunneling through thin lips, bowl walls, or ramps
    const stepTravel = Math.max(Math.hypot(state.vx, state.vz), Math.abs(state.vy)) * dt;
    const subSteps = Math.max(1, Math.min(6, Math.ceil(stepTravel / 0.22)));
    const subDt = dt / subSteps;

    let landedOnStep = false;
    let landSurf = sampleParkSurface(state.x, state.z, state.mapId);

    for (let s = 0; s < subSteps; s++) {
      const prevAirX = state.x;
      const prevAirY = state.y;
      const prevAirZ = state.z;

      const nextAirX = prevAirX + state.vx * subDt;
      const nextAirZ = prevAirZ + state.vz * subDt;

      if (nextAirX > PARK_HALF_SIZE && state.vx > 0) {
        state.vx = 0;
      } else if (nextAirX < -PARK_HALF_SIZE && state.vx < 0) {
        state.vx = 0;
      }
      if (nextAirZ > PARK_HALF_SIZE && state.vz > 0) {
        state.vz = 0;
      } else if (nextAirZ < -PARK_HALF_SIZE && state.vz < 0) {
        state.vz = 0;
      }

      resolveHorizontalStepWithWalls(state, prevAirX, prevAirY, prevAirZ, nextAirX, nextAirZ);
      state.y += state.vy * subDt;

      if (state.y < -10) {
        respawnAtSpawnMarker(state);
        return;
      }

      // Soft Magnetic Grind Detection
      if (state.vy <= 3.5 && state.airTime > 0.06) {
        const hitRail = findClosestRail(
          state.x,
          state.y,
          state.z,
          state.mapId,
          state.lastIgnoredRailId,
        );
        if (hitRail) {
          const pitchErr = angleRemainderToZero(state.pitch);
          if (pitchErr < 1.25) {
            const { grindType, dir } = classifyGrind(
              state.yaw,
              hitRail.rail,
              state.vx,
              state.vz,
            );
            state.stance = 'grinding';
            state.tricks.grindRailId = hitRail.rail.id;
            state.tricks.grindProgress = hitRail.t;
            state.tricks.grindDir = dir;
            state.tricks.grindType = grindType;
            state.x = hitRail.closestX;
            state.y = hitRail.closestY;
            state.z = hitRail.closestZ;
            state.pitch = 0;
            state.roll = 0;
            state.tricks.deckSpinAngle = 0;
            state.tricks.deckSpinVel = 0;
            state.tricks.tailwhipTimer = 0;
            state.tricks.kicklessTimer = 0;
            state.tricks.barSpinAngle = 0;
            state.tricks.barSpinVel = 0;
            state.tricks.barspinTimer = 0;
            state.tricks.briFlipAngle = 0;
            state.tricks.briFlipVel = 0;
            state.tricks.briflipTimer = 0;
            state.events.trickLanded = true;
            state.events.grindStarted = true;
            state.comboCount += 1;
            const pts = 180 * state.comboCount;
            state.score += pts;
            pushBanner(state, grindType, pts, hitRail.rail.label);
            return;
          }
        }
      }

      // Continuous surface contact / anti-clipping check (covers downward fall OR riding into sloped wall)
      landSurf = sampleParkSurface(state.x, state.z, state.mapId);
      const vDotN =
        state.vx * landSurf.normalX +
        state.vy * landSurf.normalY +
        state.vz * landSurf.normalZ;
      if (state.y <= landSurf.groundY && (state.vy <= 1.2 || vDotN < -0.15)) {
        landedOnStep = true;
        break;
      }
    }

    if (landedOnStep) {
      const impactSpeed = Math.max(0, -state.vy);
      state.y = landSurf.groundY;
      state.groundNormalX = landSurf.normalX;
      state.groundNormalY = landSurf.normalY;
      state.groundNormalZ = landSurf.normalZ;

      const nFx = -Math.sin(state.yaw);
      const nFz = -Math.cos(state.yaw);
      const slopePitch = Math.atan2(
        -(nFx * landSurf.normalX + nFz * landSurf.normalZ),
        landSurf.normalY,
      );
      const pitchError = angleRemainderToZero(state.pitch - slopePitch);

      const deckUnfinished = angleRemainderToZero(state.tricks.deckSpinAngle) > 1.65;
      const barUnfinished = angleRemainderToZero(state.tricks.barSpinAngle) > 1.65;
      const briUnfinished = angleRemainderToZero(state.tricks.briFlipAngle) > 1.65;
      const badTilt = pitchError > 1.15 && state.airTime > 0.25;

      if (badTilt || deckUnfinished || barUnfinished || briUnfinished) {
        state.stance = 'bailed';
        state.bailTimer = 1.3;
        state.bailSpinX = 0;
        state.bailSpinZ = 0;
        state.vy = 3.2;
        state.vx *= 0.6;
        state.vz *= 0.6;
        state.comboCount = 0;
        state.jumpBufferTimer = 0;
        state.jumpBufferPower = 0;
        state.events.bailed = true;
        resetTricks(state);
        pushBanner(
          state,
          'Chute !',
          0,
          badTilt ? 'Réception trop inclinée' : 'Figure non bouclée',
          true,
        );
        return;
      }

      // Tolerant landing auto-catch when trick was nearly finished
      if (state.tricks.deckSpinVel !== 0) {
        state.tricks.deckSpinsCompleted += 1;
      }
      if (state.tricks.barSpinVel !== 0) {
        state.tricks.barSpinsCompleted += 1;
      }
      if (state.tricks.briFlipVel !== 0) {
        state.tricks.briFlipsCompleted += 1;
      }

      // CLEAN LANDING + knee landing cushion!
      state.grounded = true;
      state.pitch = slopePitch;
      state.jumpCrouchTimer = Math.min(0.24, 0.08 + impactSpeed * 0.015);
      state.squashScale = Math.max(0.72, 1 - Math.min(0.25, impactSpeed * 0.02));
      state.events.landedIntensity = Math.min(1, impactSpeed / 14);

      const dotN =
        state.vx * landSurf.normalX +
        state.vy * landSurf.normalY +
        state.vz * landSurf.normalZ;
      state.vx -= dotN * landSurf.normalX;
      state.vy -= dotN * landSurf.normalY;
      state.vz -= dotN * landSurf.normalZ;

      if (
        landSurf.zone === 'spine' &&
        Math.abs(state.z - SPINE_CONFIG.cz) > 0.4
      ) {
        state.vx *= 1.06;
        state.vz *= 1.06;
      }

      const landedParts: string[] = [];
      let pts = 0;

      // Digital ZL / ZR Air Spins (180°, 360°, 540°)
      const spinSteps = Math.round(Math.abs(state.tricks.airYawAccum) / (Math.PI * 0.88));
      if (spinSteps >= 1) {
        const deg = Math.min(4, spinSteps) * 180;
        landedParts.push(`${deg}°`);
        pts += deg * 1.4;
      }

      // Left Stick Backflip / Frontflip detection
      const flipSteps = Math.round(Math.abs(state.tricks.airPitchAccum) / (Math.PI * 1.65));
      if (flipSteps >= 1) {
        const isFront = state.tricks.airPitchAccum < 0;
        landedParts.push(isFront ? 'Frontflip' : 'Backflip');
        pts += 400 * flipSteps;
      }

      for (const t of state.currentAirTricks) {
        if (t === 'Bunnyhop' && (landedParts.length > 0 || state.currentAirTricks.length > 1)) {
          continue;
        }
        landedParts.push(t);
        pts +=
          t === 'Briflip' || t === 'Superman'
            ? 450
            : t === 'Tailwhip' || t === 'Kickless' || t === 'No Hander'
              ? 280
              : t === 'Barspin'
                ? 220
                : 100;
      }

      if (landedParts.length > 0 && state.airTime > 0.14) {
        if (input.manualInput < -0.16) {
          landedParts.push('Manual');
          pts += 120;
        }
        state.comboCount += 1;
        const totalPts = Math.round(pts * (1 + (state.comboCount - 1) * 0.25));
        state.score += totalPts;
        state.events.trickLanded = true;
        pushBanner(state, landedParts.join(' + '), totalPts);
      }

      resetTricks(state);
      state.airTime = 0;

      // Execute buffered Bunnyhop immediately on clean landing if B was released within 0.14s
      if (state.jumpBufferTimer > 0) {
        const power = Math.max(0.54, state.jumpBufferPower);
        const jumpVel = 7.4 + power * 3.8;
        state.grounded = false;
        state.coyoteTimer = 0;
        state.jumpBufferTimer = 0;
        state.jumpBufferPower = 0;
        state.vy = Math.max(state.vy, 0) + jumpVel;
        state.squashScale = 1.18 + power * 0.14;
        state.events.jumped = true;
        state.currentAirTricks.push('Bunnyhop');
      }
    }

    state.speed = Math.hypot(state.vx, state.vz);
  }
}
