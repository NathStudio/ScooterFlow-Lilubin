export type GameState = 'title' | 'playing' | 'paused';

export type ParkMapId = 'street_plaza' | 'mega_ramp' | 'vert_park';

export interface ParkMapMeta {
  id: ParkMapId;
  name: string;
  subtitle: string;
  spawn: { x: number; y: number; z: number; yaw: number };
}

export type CameraMode = 'third_person' | 'first_person' | 'free_drone';

export type StanceMode = 'riding' | 'on_foot' | 'grinding' | 'bailed';

export type GrindType = '50-50' | 'Boardslide' | 'Feeble';

export type RailColorVariant =
  | 'red'
  | 'yellow'
  | 'blue'
  | 'orange'
  | 'green'
  | 'chrome';

export interface MenuNavEvents {
  pauseToggle: boolean; // + (Plus, idx 9)
  confirmB: boolean; // B (idx 0) edge
  backA: boolean; // A (idx 1) edge
  dpadUp: boolean; // D-Pad Up (idx 12)
  dpadDown: boolean; // D-Pad Down (idx 13)
  dpadLeft: boolean; // D-Pad Left (idx 14)
  dpadRight: boolean; // D-Pad Right (idx 15)
}

export interface InputState {
  // Left stick (-1..1) after 0.15 deadzone
  steer: number;
  throttle: number; // +1 up (advance / pump / frontflip / walk fwd), -1 down (backflip / walk back)
  manualInput: number; // Left stick Y on ground (< -0.16 = Manual)
  // Triggers: ZR (idx 7) accelerate/push, ZL (idx 6) brake/reverse
  accelerateValue: number; // 0..1
  accelerateJustPressed: boolean;
  brakeValue: number; // 0..1
  // L (idx 4) / R (idx 5) air spins (-1 left L, +1 right R)
  spin: number;
  // B button (idx 0): hold & release for Bunnyhop
  jumpHeld: boolean;
  jumpCharge: number; // 0..1 while holding B
  jumpReleasePower: number; // >0 on release to jump (0.42..1.0)
  // D-Pad in-game scooter tricks
  tailwhipJustPressed: boolean; // D-Pad Left (idx 14)
  barspinJustPressed: boolean; // D-Pad Right (idx 15)
  briflipJustPressed: boolean; // D-Pad Up (idx 12)
  kicklessJustPressed: boolean; // D-Pad Down (idx 13)
  // Face buttons in air / ground
  noHanderJustPressed: boolean; // A (idx 1) in air
  supermanJustPressed: boolean; // Y (idx 2) in air
  dismountJustPressed: boolean; // X (idx 3)
  respawnJustPressed: boolean; // Y (idx 2) short tap on ground
  setSpawnJustPressed: boolean; // Y (idx 2) long hold on ground
  cameraJustPressed: boolean; // - Minus (idx 8)
  // Right Stick (-1..1 after 0.15 deadzone): 360° orbital camera + vertical tilt
  cameraOrbitX: number;
  cameraOrbitY: number;
  // Drone vertical controls (B / ZL)
  droneUp: number;
  gamepadConnected: boolean;
  gamepadName: string;
}

export interface RailSegment {
  id: string;
  label: string;
  ax: number;
  ay: number;
  az: number;
  bx: number;
  by: number;
  bz: number;
  radius: number;
  isCoping?: boolean;
  colorVariant?: RailColorVariant;
}

export interface ParkSurfaceSample {
  groundY: number;
  normalX: number;
  normalY: number;
  normalZ: number;
  /** Positive in concave curved transitions (bowl, quarter pipe, spine, mega, vert) */
  curvature: number;
  zone: 'plaza' | 'funbox' | 'street' | 'bowl' | 'spine' | 'quarter' | 'mega' | 'vert';
}

export interface ActiveTrickState {
  // Deck spin around fork axis (Tailwhip > 0), radians
  deckSpinAngle: number;
  deckSpinVel: number;
  deckSpinDir: -1 | 0 | 1;
  deckSpinsCompleted: number;
  tailwhipTimer: number; // 0..0.40s smooth kick & catch envelope

  // Kickless (fast deck out-and-back swing), timer 0..0.38s
  kicklessTimer: number;

  // Handlebar spin around steering tube (Barspin), radians
  barSpinAngle: number;
  barSpinVel: number;
  barSpinsCompleted: number;
  barspinTimer: number; // 0..0.36s hand release & catch envelope

  // Briflip (entire deck + bars flips overhead), radians
  briFlipAngle: number;
  briFlipVel: number;
  briFlipsCompleted: number;
  briflipTimer: number; // 0..0.45s overhead lift & tuck envelope

  // Rider air pose tricks (A: No Hander, Y: Superman)
  noHanderTimer: number;
  supermanTimer: number;

  // Rider yaw spin accumulated during current airtime (radians)
  airYawAccum: number;
  // Rider flip pitch accumulated during current airtime (radians)
  airPitchAccum: number;

  // Manual pitch angle (radians, + = manual back wheel)
  manualPitch: number;
  manualType: 'none' | 'manual' | 'nose_manual';
  manualBalance: number;
  manualHoldTime: number;

  // Current grind info
  grindRailId: string | null;
  grindProgress: number; // 0..1 along rail
  grindDir: 1 | -1;
  grindType: GrindType | null;
  grindBalance: number;
}

export interface CompletedTrickBanner {
  id: number;
  label: string;
  subLabel?: string;
  points: number;
  isBail?: boolean;
  timestamp: number;
}

export interface PhysicsState {
  mapId: ParkMapId;

  // World position (bottom of wheels / feet)
  x: number;
  y: number;
  z: number;

  // World velocity (m/s)
  vx: number;
  vy: number;
  vz: number;

  // Facing yaw (radians, 0 = -Z forward, +PI/2 = -X left)
  yaw: number;
  // Pitch aligned to slope or flip (radians)
  pitch: number;
  // Carve roll (radians)
  roll: number;
  // Visual handlebar steer angle (radians)
  steerAngle: number;

  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpBufferPower: number;
  airTime: number;
  lastIgnoredRailId: string | null;
  lastIgnoredRailTimer: number;

  // Push / pump / jump crouch / footjam animation
  pushAnimTimer: number;
  pumpCompression: number; // 0..1 visual crouch
  jumpCrouchTimer: number; // brief knee bend / landing crouch
  jumpChargeRatio: number; // 0..1 while holding B
  footjamActive: boolean; // ZL brake/footjam
  squashScale: number; // 1 = normal

  stance: StanceMode;
  // Scooter parked position when on foot
  parkedScooterX: number;
  parkedScooterY: number;
  parkedScooterZ: number;
  parkedScooterYaw: number;

  // Spawn marker position
  spawnX: number;
  spawnY: number;
  spawnZ: number;
  spawnYaw: number;

  // Bail timer (>0 while tumbling)
  bailTimer: number;
  bailSpinX: number;
  bailSpinZ: number;

  // Speed in m/s
  speed: number;
  // Last surface normal
  groundNormalX: number;
  groundNormalY: number;
  groundNormalZ: number;

  // Tricks
  tricks: ActiveTrickState;
  currentAirTricks: string[];
  score: number;
  comboCount: number;
  lastBanner: CompletedTrickBanner | null;
  bannerCounter: number;

  // Feedback pulses consumed by audio/particles/haptics
  events: {
    jumped: boolean;
    landedIntensity: number;
    pushed: boolean;
    trickTriggered: boolean;
    trickLanded: boolean;
    bailed: boolean;
    grindTick: boolean;
    grindStarted: boolean;
  };
}

export interface HudSnapshot {
  mapId: ParkMapId;
  speedKmh: number;
  score: number;
  comboCount: number;
  stance: StanceMode;
  cameraMode: CameraMode;
  gamepadConnected: boolean;
  gamepadName: string;
  jumpChargeRatio: number;
  lastBanner: CompletedTrickBanner | null;
  activeTrickPreview: string;
  manualActive: 'none' | 'manual' | 'nose_manual';
  manualBalance: number;
}
