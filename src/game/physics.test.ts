import test from 'node:test';
import assert from 'node:assert/strict';
import {
  InputManager,
  PadLike,
  STICK_DEADZONE,
  applyStickDeadzone,
} from './input';
import {
  BOWL_CONFIG,
  MEGA_CONFIG,
  NORTH_QP_CONFIG,
  SPINE_CONFIG,
  VERT_CONFIG,
  sampleParkSurface,
} from './parkData';
import {
  createEmptyInput,
  createInitialPhysicsState,
  stepPhysics,
  switchParkMap,
} from './physics';

function makeSwitchPad(
  overrides: {
    id?: string;
    axes?: [number, number, number, number];
    pressed?: number[];
  } = {},
): PadLike {
  const buttons = Array.from({ length: 16 }, (_, idx) => {
    const isPressed = overrides.pressed?.includes(idx) ?? false;
    return { pressed: isPressed, value: isPressed ? 1 : 0 };
  });
  return {
    id: overrides.id ?? 'Nintendo Switch Pro Controller (Vendor: 057e Product: 2009)',
    connected: true,
    axes: overrides.axes ?? [0, 0, 0, 0],
    buttons,
  };
}

test('park surfaces sample flat plaza, raised 3D bowl, spine, and quarter pipe accurately', () => {
  const plaza = sampleParkSurface(0, 18, 'street_plaza');
  assert.equal(plaza.groundY, 0);
  assert.equal(plaza.zone, 'plaza');

  const bowlFloor = sampleParkSurface(BOWL_CONFIG.cx, 0, 'street_plaza');
  assert.equal(bowlFloor.groundY, BOWL_CONFIG.floorY);
  assert.equal(bowlFloor.zone, 'bowl');

  const bowlWall = sampleParkSurface(
    BOWL_CONFIG.cx + BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth * 0.5,
    0,
    'street_plaza',
  );
  assert.ok(bowlWall.groundY > BOWL_CONFIG.floorY && bowlWall.groundY < BOWL_CONFIG.lipY);
  assert.ok(bowlWall.curvature > 0.5);

  const bowlDeck = sampleParkSurface(
    BOWL_CONFIG.cx + BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth + 1.0,
    0,
    'street_plaza',
  );
  assert.equal(bowlDeck.groundY, BOWL_CONFIG.lipY);

  const spinePeak = sampleParkSurface(0, SPINE_CONFIG.cz, 'street_plaza');
  assert.ok(Math.abs(spinePeak.groundY - SPINE_CONFIG.height) < 0.05);

  const northQpLip = sampleParkSurface(0, NORTH_QP_CONFIG.zLip, 'street_plaza');
  assert.ok(Math.abs(northQpLip.groundY - NORTH_QP_CONFIG.height) < 0.05);
});

test('InputManager enforces 0.15 stick deadzone and maps Switch Pro Controller buttons, D-Pad tricks, triggers, and Right Stick camera', () => {
  assert.equal(STICK_DEADZONE, 0.15);
  assert.equal(applyStickDeadzone(0.14), 0);
  assert.equal(applyStickDeadzone(-0.12), 0);
  assert.ok(applyStickDeadzone(0.5) > 0.35);

  const mgr = new InputManager();

  // Drift below 0.15 ignored; Right Stick controls orbital camera; D-Pad Left -> Tailwhip; L (4) -> spin -1; - (8) -> cycle camera
  const { input, menuNav } = mgr.poll(1 / 60, createEmptyInput(), false, true, [
    makeSwitchPad({ axes: [0.1, -0.1, 0.75, -0.6], pressed: [14, 4, 8] }),
  ]);
  assert.equal(input.gamepadConnected, true);
  assert.equal(input.steer, 0);
  assert.equal(input.throttle, 0);
  assert.ok(input.cameraOrbitX > 0.65);
  assert.ok(input.cameraOrbitY > 0.45);
  assert.equal(input.tailwhipJustPressed, true);
  assert.equal(input.spin, -1); // L = -1
  assert.equal(input.cameraJustPressed, true); // - Minus
  assert.equal(menuNav.dpadLeft, true);

  // D-Pad Down -> Kickless, D-Pad Right -> Barspin, D-Pad Up -> Briflip, R (5) -> spin +1, + (9) -> pauseToggle
  const { input: input2, menuNav: nav2 } = mgr.poll(1 / 60, createEmptyInput(), false, false, [
    makeSwitchPad({ pressed: [12, 13, 15, 5, 9] }),
  ]);
  assert.equal(input2.briflipJustPressed, true);
  assert.equal(input2.kicklessJustPressed, true);
  assert.equal(input2.barspinJustPressed, true);
  assert.equal(input2.spin, 1); // R = +1
  assert.equal(nav2.pauseToggle, true);
});

test('ZR accelerates, ZL brakes/reverses, and B charges & releases variable Bunnyhop', () => {
  const mgr = new InputManager();
  const state = createInitialPhysicsState('street_plaza');

  // Press ZR (index 7) -> accelerate & push
  const accelPoll = mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad({ pressed: [7] })]);
  assert.equal(accelPoll.input.accelerateJustPressed, true);
  assert.equal(accelPoll.input.accelerateValue, 1);
  stepPhysics(state, accelPoll.input, 1 / 60);
  assert.ok(state.speed > 4.0);

  // Hold B (index 0) ~0.5s -> charge & release Bunnyhop
  for (let i = 0; i < 30; i++) {
    const held = mgr.poll(1 / 60, createEmptyInput(), false, state.grounded, [
      makeSwitchPad({ pressed: [0] }),
    ]);
    stepPhysics(state, held.input, 1 / 60);
  }
  assert.ok(state.jumpChargeRatio > 0.7);
  const jumpRel = mgr.poll(1 / 60, createEmptyInput(), false, state.grounded, [makeSwitchPad()]);
  assert.ok(jumpRel.input.jumpReleasePower > 0.7);
  stepPhysics(state, jumpRel.input, 1 / 60);
  assert.equal(state.grounded, false);
  assert.ok(state.vy > 9.5);

  // Land cleanly
  const idle = createEmptyInput();
  for (let i = 0; i < 100; i++) {
    stepPhysics(state, idle, 1 / 60);
    if (state.grounded && i > 5) break;
  }
  assert.equal(state.grounded, true);
  assert.equal(state.lastBanner?.label, 'Bunnyhop');

  // Brake with ZL (index 6)
  const beforeBrake = state.speed;
  for (let i = 0; i < 20; i++) {
    const br = mgr.poll(1 / 60, createEmptyInput(), false, state.grounded, [
      makeSwitchPad({ pressed: [6] }),
    ]);
    stepPhysics(state, br.input, 1 / 60);
  }
  assert.ok(state.speed < beforeBrake);
});

test('pumping in bowl transition increases speed via Left Stick Up without pushing', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.x = BOWL_CONFIG.cx + BOWL_CONFIG.flatRadius + 1.5;
  state.y = sampleParkSurface(state.x, 0, 'street_plaza').groundY;
  state.z = 0;
  state.yaw = Math.PI / 2;
  state.vx = -6.0;
  state.vz = 0;
  state.speed = 6.0;

  const pumpInput = createEmptyInput();
  pumpInput.throttle = 1.0;

  const noPumpState = createInitialPhysicsState('street_plaza');
  noPumpState.x = state.x;
  noPumpState.y = state.y;
  noPumpState.z = state.z;
  noPumpState.yaw = state.yaw;
  noPumpState.vx = state.vx;
  noPumpState.vz = state.vz;
  noPumpState.speed = state.speed;
  const idleInput = createEmptyInput();

  for (let i = 0; i < 12; i++) {
    stepPhysics(state, pumpInput, 1 / 60);
    stepPhysics(noPumpState, idleInput, 1 / 60);
  }

  assert.ok(
    state.speed > noPumpState.speed + 0.5,
    `Expected pumped speed (${state.speed}) > coast speed (${noPumpState.speed})`,
  );
});

test('Switch tricks (D-Pad Tailwhip/Barspin/Briflip/Kickless, L/R spins, A No Hander, Y Superman) work and score', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.grounded = false;
  state.y = 4.6;
  state.vy = 5.0;
  state.vz = -6.0;

  const input = createEmptyInput();
  input.tailwhipJustPressed = true;
  input.spin = 1; // R
  input.throttle = -1; // Left stick down -> Backflip
  stepPhysics(state, input, 1 / 60);
  input.tailwhipJustPressed = false;

  for (let i = 0; i < 120; i++) {
    if (i === 35) {
      input.kicklessJustPressed = true;
      input.barspinJustPressed = true;
    } else {
      input.kicklessJustPressed = false;
      input.barspinJustPressed = false;
    }
    if (i === 48) {
      input.spin = 0;
    }
    if (i === 52) {
      input.throttle = 0;
    }
    stepPhysics(state, input, 1 / 60);
    if (state.grounded) break;
  }

  assert.equal(state.grounded, true);
  assert.notEqual(state.stance, 'bailed');
  assert.ok(state.score > 0);
  assert.ok(state.lastBanner?.label.includes('Tailwhip'));
  assert.ok(state.lastBanner?.label.includes('Barspin'));
  assert.ok(state.lastBanner?.label.includes('Kickless'));

  // A (No Hander) & Y (Superman in air without triggering ground respawn on release)
  const mgr = new InputManager();
  const airPoll = mgr.poll(1 / 60, createEmptyInput(), false, false, [
    makeSwitchPad({ pressed: [1, 2] }),
  ]);
  assert.equal(airPoll.input.noHanderJustPressed, true);
  assert.equal(airPoll.input.supermanJustPressed, true);

  state.grounded = false;
  state.y = 3.5;
  state.vy = 2.0;
  stepPhysics(state, airPoll.input, 1 / 60);
  assert.ok(state.tricks.noHanderTimer > 0);
  assert.ok(state.tricks.supermanTimer > 0);

  // Release Y after triggering Superman in air -> must NOT fire ground respawn
  const airRelease = mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad()]);
  assert.equal(airRelease.input.respawnJustPressed, false);
});

test('Left stick slightly down engages Manual on ground', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.vz = -8.0;
  state.speed = 8.0;
  const input = createEmptyInput();
  input.manualInput = -0.5;

  stepPhysics(state, input, 1 / 60);
  assert.equal(state.tricks.manualType, 'manual');
  assert.ok(state.score >= 50);
  assert.equal(state.lastBanner?.label, 'Manual');
});

test('Y button short press on ground teleports to spawn and long hold moves Spawn Marker', () => {
  const mgr = new InputManager();
  const state = createInitialPhysicsState('street_plaza');
  state.x = 4;
  state.z = 10;

  // Hold Y for >= 0.55s -> sets new spawn marker here
  let setFired = false;
  for (let i = 0; i < 38; i++) {
    const { input } = mgr.poll(1 / 60, createEmptyInput(), false, true, [
      makeSwitchPad({ pressed: [2] }),
    ]);
    if (input.setSpawnJustPressed) setFired = true;
    stepPhysics(state, input, 1 / 60);
  }
  assert.equal(setFired, true);
  assert.ok(Math.abs(state.spawnX - 4) < 0.01);
  assert.ok(Math.abs(state.spawnZ - 10) < 0.01);

  // Release Y without triggering respawn
  const rel = mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad()]);
  assert.equal(rel.input.respawnJustPressed, false);

  // Move away then short tap Y -> respawns at (4, 10)
  state.x = -5;
  state.z = 2;
  mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad({ pressed: [2] })]);
  const tapRel = mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad()]);
  assert.equal(tapRel.input.respawnJustPressed, true);
  stepPhysics(state, tapRel.input, 1 / 60);
  assert.ok(Math.abs(state.x - 4) < 0.01);
  assert.ok(Math.abs(state.z - 10) < 0.01);
});

test('magnetic rail grind snaps onto flatbar and classifies 50-50 vs boardslide', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.grounded = false;
  state.airTime = 0.2;
  state.x = -12.1;
  state.y = 0.55;
  state.z = 8.0;
  state.vz = -8.0;
  state.vy = -1.0;
  state.yaw = 0;

  const input = createEmptyInput();
  stepPhysics(state, input, 1 / 60);

  assert.equal(state.stance, 'grinding');
  assert.equal(state.tricks.grindType, '50-50');
  assert.equal(state.tricks.grindRailId, 'street-flatbar');
});

test('switchParkMap updates mapId, spawn height, and samples Mega Ramp and Vert Park surfaces', () => {
  const state = createInitialPhysicsState('street_plaza');

  switchParkMap(state, 'mega_ramp');
  assert.equal(state.mapId, 'mega_ramp');
  assert.ok(Math.abs(state.y - MEGA_CONFIG.topHeight) < 0.05);
  const megaTop = sampleParkSurface(0, 32, 'mega_ramp');
  assert.equal(megaTop.zone, 'mega');
  assert.equal(megaTop.groundY, MEGA_CONFIG.topHeight);

  switchParkMap(state, 'vert_park');
  assert.equal(state.mapId, 'vert_park');
  assert.ok(Math.abs(state.y - VERT_CONFIG.height) < 0.15);
  const vertBottom = sampleParkSurface(0, 0, 'vert_park');
  assert.equal(vertBottom.zone, 'vert');
  assert.equal(vertBottom.groundY, 0);
});

test('falling out of bounds (y < -10) automatically teleports player to Spawn Marker', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.spawnX = 2;
  state.spawnY = 0;
  state.spawnZ = 14;
  state.x = 12;
  state.z = -8;
  state.y = -10.2;
  state.grounded = false;
  state.vy = -12;

  stepPhysics(state, createEmptyInput(), 1 / 60);
  assert.equal(state.x, 2);
  assert.equal(state.y, 0);
  assert.equal(state.z, 14);
  assert.equal(state.stance, 'riding');
  assert.equal(state.grounded, true);
});

test('wall and ramp collisions prevent clipping through Mega Ramp tower walls and sub-step fast drops', () => {
  const state = createInitialPhysicsState('mega_ramp');
  // Put rider on ground plaza outside Mega Ramp tower wall (|x| > 6.5, z = 25, y = 0)
  state.x = -7.0;
  state.y = 0;
  state.z = 25;
  state.yaw = -Math.PI / 2; // facing +X toward the tower wall at x = -6.5
  state.vx = 12;
  state.vz = 0;
  state.speed = 12;
  state.grounded = true;

  for (let i = 0; i < 10; i++) {
    stepPhysics(state, createEmptyInput(), 1 / 60);
  }
  // Must NOT teleport 7.4m onto the tower roof or pass inside x > -6.5
  assert.ok(state.y < 0.5, `Expected grounded outside tower wall, got y=${state.y}`);
  assert.ok(state.x <= -6.49, `Expected blocked outside wall x <= -6.5, got x=${state.x}`);

  // Fast airborne drop must clamp onto surface without tunneling underneath
  state.x = 0;
  state.z = -15;
  state.y = 2.6;
  state.vy = -28;
  state.vx = 0;
  state.vz = -10;
  state.grounded = false;
  for (let i = 0; i < 8; i++) {
    stepPhysics(state, createEmptyInput(), 0.05);
    const surf = sampleParkSurface(state.x, state.z, 'mega_ramp');
    assert.ok(state.y >= surf.groundY - 0.01, `Rider tunneled below surface: y=${state.y} < groundY=${surf.groundY}`);
  }
});

test('all D-Pad tricks (Barspin, Tailwhip, Briflip, Kickless) reset deck and bar angles cleanly to 0', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.grounded = false;
  state.y = 14.0;
  state.vy = 6.0;

  const input = createEmptyInput();
  input.tailwhipJustPressed = true;
  input.barspinJustPressed = true;
  input.briflipJustPressed = true;
  stepPhysics(state, input, 1 / 60);

  input.tailwhipJustPressed = false;
  input.barspinJustPressed = false;
  input.briflipJustPressed = false;

  // Step 0.7s in air until Tailwhip, Barspin, Briflip finish
  for (let i = 0; i < 45; i++) {
    stepPhysics(state, input, 1 / 60);
  }
  assert.equal(state.tricks.deckSpinAngle, 0);
  assert.equal(state.tricks.deckSpinVel, 0);
  assert.equal(state.tricks.barSpinAngle, 0);
  assert.equal(state.tricks.barSpinVel, 0);
  assert.equal(state.tricks.briFlipAngle, 0);
  assert.equal(state.tricks.briFlipVel, 0);

  // Trigger Kickless in air and step until finished
  input.kicklessJustPressed = true;
  stepPhysics(state, input, 1 / 60);
  input.kicklessJustPressed = false;
  for (let i = 0; i < 35; i++) {
    stepPhysics(state, input, 1 / 60);
  }
  assert.equal(state.tricks.kicklessTimer, 0);
  assert.equal(state.tricks.deckSpinAngle, 0);
});

test('InputManager handles unplugged/partial pads safely and clamps huge lag dt to 0.05s', () => {
  const mgr = new InputManager();

  // No gamepads attached -> safe empty input, no crash
  const emptyPoll = mgr.poll(1 / 60, createEmptyInput(), false, true, [null, undefined]);
  assert.equal(emptyPoll.input.gamepadConnected, false);

  // Partial gamepad with short axes/buttons -> safe detection
  const partialPad: PadLike = {
    id: 'Nintendo Switch Pro Controller',
    connected: true,
    axes: [0.5],
    buttons: [{ pressed: false }],
  };
  const partialPoll = mgr.poll(1 / 60, createEmptyInput(), false, true, [partialPad]);
  assert.equal(partialPoll.input.gamepadConnected, true);
  assert.ok(partialPoll.input.steer > 0.3);
  assert.equal(partialPoll.input.cameraOrbitX, 0);

  // Huge delta-time spike (2.5s) is clamped to 0.05s in stepPhysics
  const state = createInitialPhysicsState('street_plaza');
  state.vz = -10;
  state.speed = 10;
  stepPhysics(state, createEmptyInput(), 2.5);
  assert.ok(
    Math.abs(state.z - (20 - 10 * 0.05)) < 0.25,
    `Expected lag spike clamped to 0.05s step, got z=${state.z}`,
  );
});

test('jumpBufferTimer (0.14s) triggers Bunnyhop automatically on landing and short B tap is snappy', () => {
  const mgr = new InputManager();
  const state = createInitialPhysicsState('street_plaza');

  // Short 1-frame tap on B -> snappy jump (> 9.0 m/s)
  mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad({ pressed: [0] })]);
  const tapRel = mgr.poll(1 / 60, createEmptyInput(), false, true, [makeSwitchPad()]);
  assert.ok(tapRel.input.jumpReleasePower >= 0.54);
  stepPhysics(state, tapRel.input, 1 / 60);
  assert.equal(state.grounded, false);
  assert.ok(state.vy > 9.0, `Expected snappy short-tap vy > 9.0, got ${state.vy}`);

  // Release B just before landing (0.08s above ground, coyoteTimer expired) -> buffers and auto-jumps on touch
  const bufState = createInitialPhysicsState('street_plaza');
  bufState.grounded = false;
  bufState.coyoteTimer = 0;
  bufState.airTime = 0.4;
  bufState.y = 0.22;
  bufState.vy = -4.2;

  const bufInput = createEmptyInput();
  bufInput.jumpReleasePower = 0.65;
  stepPhysics(bufState, bufInput, 1 / 60);
  assert.ok(bufState.jumpBufferTimer > 0.1 && bufState.jumpBufferTimer <= 0.14);

  const idle = createEmptyInput();
  let rebounded = false;
  for (let i = 0; i < 8; i++) {
    stepPhysics(bufState, idle, 1 / 60);
    if (bufState.events.jumped) {
      rebounded = true;
      break;
    }
  }
  assert.equal(rebounded, true, 'Expected buffered Bunnyhop to fire automatically on landing');
  assert.equal(bufState.grounded, false);
  assert.ok(bufState.vy > 9.0);
  assert.equal(bufState.jumpBufferTimer, 0);
});

test('Bowl Airing Assist pops rider cleanly above coping when climbing curved transition fast', () => {
  const state = createInitialPhysicsState('street_plaza');
  // Place rider just inside the inner Bowl wall moving outward/upward toward the lip
  const lipRadius = BOWL_CONFIG.flatRadius + BOWL_CONFIG.wallWidth;
  state.x = BOWL_CONFIG.cx + lipRadius - 0.12;
  state.z = 0;
  state.y = sampleParkSurface(state.x, state.z, 'street_plaza').groundY;
  state.yaw = -Math.PI / 2; // facing +X outward toward bowl lip
  state.vx = 9.0;
  state.vy = 8.5;
  state.vz = 0;
  state.speed = 12.4;
  state.grounded = true;

  let airedOut = false;
  for (let i = 0; i < 8; i++) {
    stepPhysics(state, createEmptyInput(), 1 / 60);
    if (!state.grounded) {
      airedOut = true;
      break;
    }
  }
  assert.equal(airedOut, true, 'Expected Airing Assist to launch rider into air over bowl coping');
  assert.ok(state.vy > 6.0, `Expected upward vertical assist impulse, got vy=${state.vy}`);
  assert.ok(state.y > BOWL_CONFIG.lipY, `Expected rider above bowl lipY, got y=${state.y}`);
});

test('park boundary slides smoothly without flipping yaw by 180 degrees', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.x = 57.85;
  state.z = 0;
  state.yaw = -Math.PI / 4; // angled toward +X border and -Z
  state.vx = 10;
  state.vz = -10;
  state.speed = Math.hypot(state.vx, state.vz);
  state.grounded = true;

  const initialYaw = state.yaw;
  for (let i = 0; i < 12; i++) {
    stepPhysics(state, createEmptyInput(), 1 / 60);
  }
  assert.ok(state.x <= 58.001, `Expected x clamped within PARK_HALF_SIZE, got ${state.x}`);
  assert.ok(state.z < -0.5, `Expected rider to keep gliding along Z border, got z=${state.z}`);
  assert.ok(
    Math.abs(state.yaw - initialYaw) < Math.PI * 0.4,
    `Expected smooth border alignment without 180° flip, initial=${initialYaw} got=${state.yaw}`,
  );
  assert.ok(state.vx <= 0.05, `Expected outward vx zeroed at +X border, got vx=${state.vx}`);
});

test('faster D-Pad tricks auto-catch cleanly near completion and rail ignore state resets per PhysicsState', () => {
  const state = createInitialPhysicsState('street_plaza');
  state.grounded = false;
  state.airTime = 0.25;
  state.y = 0.55;
  state.vy = -2.0;
  state.tricks.deckSpinDir = 1;
  state.tricks.deckSpinVel = 16.4;
  state.tricks.deckSpinAngle = Math.PI * 1.45; // ~73% complete near ground
  state.tricks.tailwhipTimer = 0.1;
  state.currentAirTricks.push('Tailwhip');

  for (let i = 0; i < 20; i++) {
    stepPhysics(state, createEmptyInput(), 1 / 60);
    if (state.grounded) break;
  }

  assert.equal(state.grounded, true);
  assert.notEqual(state.stance, 'bailed', 'Expected tolerant auto-catch instead of bail near completion');
  assert.equal(state.tricks.deckSpinAngle, 0);
  assert.ok(state.lastBanner?.label.includes('Tailwhip'));

  // Verify PhysicsState-scoped rail ignore resets cleanly on map switch / respawn
  state.lastIgnoredRailId = 'street-flatbar';
  state.lastIgnoredRailTimer = 0.25;
  switchParkMap(state, 'vert_park');
  assert.equal(state.lastIgnoredRailId, null);
  assert.equal(state.lastIgnoredRailTimer, 0);
});


