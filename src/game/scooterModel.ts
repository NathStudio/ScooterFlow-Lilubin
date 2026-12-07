import * as THREE from 'three';
import { PhysicsState } from './types';

export interface ScooterRig {
  root: THREE.Group;
  scooterRoot: THREE.Group;
  briRoot: THREE.Group;
  deckGroup: THREE.Group;
  barsGroup: THREE.Group;
  frontWheel: THREE.Group;
  rearWheel: THREE.Group;
  riderRoot: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  contactShadow: THREE.Mesh;
  spawnMarker: THREE.Group;
  parkedScooterGroup: THREE.Group;
  updateFromPhysics: (
    state: PhysicsState,
    dt: number,
    elapsed: number,
    groundYBelow: number,
  ) => void;
}

function makeWheel(
  radius: number,
  width: number,
  tireMat: THREE.Material,
  hubMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;

  const hubGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.004, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, hubMat);

  // Visual spoke bar so wheel rotation is clearly visible!
  const spokeGeo = new THREE.BoxGeometry(width + 0.006, radius * 1.05, 0.014);
  const spoke = new THREE.Mesh(spokeGeo, hubMat);

  g.add(tire, hub, spoke);
  return g;
}

export function createScooterAndRiderRig(
  gripMap: THREE.Texture,
  contactShadowMap: THREE.Texture,
): ScooterRig {
  const root = new THREE.Group();

  const aluMat = new THREE.MeshStandardMaterial({
    color: 0xdbe0e6,
    roughness: 0.22,
    metalness: 0.9,
  });
  const titaniumBarMat = new THREE.MeshStandardMaterial({
    color: 0x20252e,
    roughness: 0.28,
    metalness: 0.86,
  });
  const orangeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xea580c,
    roughness: 0.4,
    metalness: 0.28,
  });
  const gripMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: gripMap,
    roughness: 0.92,
    metalness: 0.04,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x16191f,
    roughness: 0.72,
    metalness: 0.05,
  });

  // =========================================================================
  // COMPOSITE SCOOTER MODEL
  // =========================================================================
  const scooterRoot = new THREE.Group();
  const briRoot = new THREE.Group();
  briRoot.position.set(0, 0.36, 0);
  scooterRoot.add(briRoot);

  const forkPivot = new THREE.Group();
  forkPivot.position.set(0, -0.36, -0.25);
  forkPivot.rotation.x = 0.14;
  briRoot.add(forkPivot);

  const deckGroup = new THREE.Group();
  deckGroup.position.set(0, 0.11, 0);
  forkPivot.add(deckGroup);

  const headtube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.022, 0.11, 12),
    orangeAccentMat,
  );
  headtube.position.set(0, 0.04, 0);
  headtube.castShadow = true;
  deckGroup.add(headtube);

  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.045, 0.15), aluMat);
  neck.position.set(0, -0.015, 0.065);
  neck.rotation.x = -0.35;
  neck.castShadow = true;
  deckGroup.add(neck);

  const deckShape = new THREE.Shape();
  const hw = 0.064;
  deckShape.moveTo(-hw, 0);
  deckShape.lineTo(hw, 0);
  deckShape.lineTo(hw, 0.50);
  deckShape.lineTo(-hw, 0.50);
  deckShape.closePath();
  const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  deckGeo.rotateX(Math.PI / 2);
  const deckMesh = new THREE.Mesh(deckGeo, aluMat);
  deckMesh.position.set(0, -0.03, 0.08);
  deckMesh.castShadow = true;
  deckMesh.receiveShadow = true;
  deckGroup.add(deckMesh);

  const gripMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.122, 0.004, 0.48),
    gripMat,
  );
  gripMesh.position.set(0, -0.024, 0.325);
  deckGroup.add(gripMesh);

  const brakeMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.032, 12, 1, false, -0.4, 1.3),
    titaniumBarMat,
  );
  brakeMesh.rotation.z = Math.PI / 2;
  brakeMesh.position.set(0, -0.04, 0.56);
  deckGroup.add(brakeMesh);

  const rearWheel = makeWheel(0.058, 0.026, tireMat, orangeAccentMat);
  rearWheel.position.set(0, -0.052, 0.56);
  deckGroup.add(rearWheel);

  // Steering fork + handlebars group (steers with A/D and spins on Barspin!)
  const steerGroup = new THREE.Group();
  steerGroup.position.set(0, 0.11, 0);
  forkPivot.add(steerGroup);

  const barsGroup = new THREE.Group();
  steerGroup.add(barsGroup);

  const forkStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.12, 10),
    aluMat,
  );
  forkStem.position.set(0, -0.01, 0);
  barsGroup.add(forkStem);

  const frontWheel = makeWheel(0.058, 0.026, tireMat, orangeAccentMat);
  frontWheel.position.set(0, -0.052, 0);
  barsGroup.add(frontWheel);

  const clamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.055, 12),
    orangeAccentMat,
  );
  clamp.position.set(0, 0.11, 0);
  barsGroup.add(clamp);

  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.017, 0.017, 0.68, 12),
    titaniumBarMat,
  );
  stem.position.set(0, 0.45, 0);
  stem.castShadow = true;
  barsGroup.add(stem);

  const crossbar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.54, 12),
    titaniumBarMat,
  );
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, 0.78, 0);
  crossbar.castShadow = true;
  barsGroup.add(crossbar);

  const gripL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.021, 0.021, 0.14, 10),
    orangeAccentMat,
  );
  gripL.rotation.z = Math.PI / 2;
  gripL.position.set(-0.21, 0.78, 0);
  const gripR = gripL.clone();
  gripR.position.set(0.21, 0.78, 0);
  barsGroup.add(gripL, gripR);

  // =========================================================================
  // ARTICULATED STYLIZED RIDER
  // =========================================================================
  const riderRoot = new THREE.Group();
  const hoodieMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.85,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.88,
    metalness: 0.02,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xdca57d,
    roughness: 0.65,
    metalness: 0.02,
  });
  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.18,
    metalness: 0.1,
    clearcoat: 0.85,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.75,
    metalness: 0.05,
  });

  const makeLeg = () => {
    const leg = new THREE.Group();
    const upper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.068, 0.34, 4, 10),
      pantsMat,
    );
    upper.position.set(0, -0.2, 0);
    upper.castShadow = true;
    const lower = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.058, 0.34, 4, 10),
      pantsMat,
    );
    lower.position.set(0, -0.56, 0.03);
    lower.castShadow = true;
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.22), shoeMat);
    shoe.position.set(0, -0.77, -0.02);
    shoe.castShadow = true;
    leg.add(upper, lower, shoe);
    return leg;
  };

  const leftLeg = makeLeg();
  leftLeg.position.set(-0.08, 0.88, 0.02);
  const rightLeg = makeLeg();
  rightLeg.position.set(0.08, 0.88, 0.18);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.set(0, 0.88, 0.08);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.2), pantsMat);
  pelvis.position.set(0, 0.02, 0);
  pelvis.castShadow = true;

  const chest = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.155, 0.28, 6, 12),
    hoodieMat,
  );
  chest.scale.set(1.05, 1, 0.78);
  chest.position.set(0, 0.28, 0);
  chest.castShadow = true;

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.07, 0.24),
    orangeAccentMat,
  );
  stripe.position.set(0, 0.30, 0);

  const hoodMat = new THREE.MeshStandardMaterial({
    color: 0x162032,
    roughness: 0.9,
    metalness: 0.04,
  });
  const hoodCollar = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.026, 8, 16),
    hoodMat,
  );
  hoodCollar.rotation.x = Math.PI / 2 - 0.22;
  hoodCollar.position.set(0, 0.485, 0.015);
  hoodCollar.castShadow = true;

  const hoodBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hoodMat,
  );
  hoodBack.scale.set(0.95, 0.42, 0.78);
  hoodBack.rotation.x = Math.PI * 0.56;
  hoodBack.position.set(0, 0.44, 0.108);
  hoodBack.castShadow = true;

  const hoodAccentTab = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.018, 0.014),
    orangeAccentMat,
  );
  hoodAccentTab.position.set(0, 0.42, 0.165);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.56, -0.02);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 14), skinMat);
  head.position.set(0, 0.07, 0);
  head.castShadow = true;

  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat,
  );
  helmet.position.set(0, 0.09, 0.01);
  helmet.rotation.x = -0.12;
  helmet.castShadow = true;

  const goggleBand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.124, 0.124, 0.03, 16, 1, true),
    orangeAccentMat,
  );
  goggleBand.position.set(0, 0.09, 0.01);

  const visorLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.1,
    metalness: 0.42,
    clearcoat: 0.95,
  });
  const visorLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.118, 0.044, 14, 1, true, Math.PI * 0.72, Math.PI * 0.56),
    visorLensMat,
  );
  visorLens.position.set(0, 0.075, -0.006);

  const visorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(0.175, 0.014, 0.035),
    orangeAccentMat,
  );
  visorFrame.position.set(0, 0.098, -0.105);

  headGroup.add(head, helmet, goggleBand, visorLens, visorFrame);

  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.19, 0.42, -0.02);
    const sleeve = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.052, 0.46, 4, 8),
      hoodieMat,
    );
    sleeve.rotation.x = Math.PI * 0.35;
    sleeve.position.set(0, -0.1, -0.22);
    sleeve.castShadow = true;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), skinMat);
    hand.position.set(0, -0.21, -0.42);
    arm.add(sleeve, hand);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  torsoGroup.add(pelvis, chest, stripe, hoodCollar, hoodBack, hoodAccentTab, headGroup, leftArm, rightArm);
  riderRoot.add(leftLeg, rightLeg, torsoGroup);

  root.add(scooterRoot, riderRoot);

  // Soft radial contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.58, 24), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;

  // Spawn Marker 3D pad
  const spawnMarker = new THREE.Group();
  const markerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.44, 24),
    new THREE.MeshBasicMaterial({
      color: 0xea580c,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    }),
  );
  markerRing.rotation.x = -Math.PI / 2;
  markerRing.position.y = 0.02;
  const markerCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.11, 0.28, 12),
    orangeAccentMat,
  );
  markerCone.position.set(0.42, 0.14, 0);
  markerCone.castShadow = true;
  spawnMarker.add(markerRing, markerCone);

  const parkedScooterGroup = scooterRoot.clone();
  parkedScooterGroup.visible = false;

  let wheelAngle = 0;

  return {
    root,
    scooterRoot,
    briRoot,
    deckGroup,
    barsGroup,
    frontWheel,
    rearWheel,
    riderRoot,
    torsoGroup,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    contactShadow,
    spawnMarker,
    parkedScooterGroup,
    updateFromPhysics(
      state: PhysicsState,
      dt: number,
      elapsed: number,
      groundYBelow: number,
    ) {
      root.position.set(state.x, state.y, state.z);
      root.rotation.order = 'YXZ';
      root.rotation.y = state.yaw;
      root.rotation.x = state.pitch;
      root.rotation.z = state.roll;

      const sqY = state.squashScale;
      const sqXZ = 1 / Math.sqrt(Math.max(0.5, sqY));
      root.scale.set(sqXZ, sqY, sqXZ);

      spawnMarker.position.set(state.spawnX, state.spawnY, state.spawnZ);
      markerCone.position.y = 0.16 + Math.sin(elapsed * 3.0) * 0.03;

      const airDist = Math.max(0, state.y - groundYBelow);
      contactShadow.position.set(state.x, groundYBelow + 0.025, state.z);
      const shadowScale = Math.max(0.35, 1 - airDist * 0.12);
      contactShadow.scale.set(shadowScale, shadowScale, 1);
      (contactShadow.material as THREE.MeshBasicMaterial).opacity = Math.max(
        0.1,
        0.48 - airDist * 0.08,
      );

      // Spin wheels proportionally to signed real travel speed (radius = 0.058m)
      if (state.grounded || state.stance === 'grinding') {
        const fwdX = -Math.sin(state.yaw);
        const fwdZ = -Math.cos(state.yaw);
        const signedDir = fwdX * state.vx + fwdZ * state.vz >= -0.05 ? 1 : -1;
        wheelAngle -= (signedDir * state.speed * dt) / 0.058;
      }
      frontWheel.rotation.x = wheelAngle;
      rearWheel.rotation.x = wheelAngle;

      // Turn handlebars visibly with steering!
      steerGroup.rotation.y = state.steerAngle;

      if (state.stance === 'on_foot') {
        scooterRoot.visible = false;
        deckGroup.rotation.set(0, 0, 0);
        barsGroup.rotation.set(0, 0, 0);
        briRoot.position.set(0, 0.36, 0);
        briRoot.rotation.set(0, 0, 0);
        parkedScooterGroup.visible = true;
        parkedScooterGroup.position.set(
          state.parkedScooterX,
          state.parkedScooterY,
          state.parkedScooterZ,
        );
        parkedScooterGroup.rotation.set(0, state.parkedScooterYaw, 0.25);

        const walkPhase = state.speed > 0.3 ? Math.sin(elapsed * 10) * 0.55 : 0;
        riderRoot.position.set(0, 0, 0);
        riderRoot.rotation.set(0, 0, 0);
        leftLeg.position.set(-0.1, 0.88, 0);
        rightLeg.position.set(0.1, 0.88, 0);
        leftLeg.rotation.set(walkPhase, 0, 0);
        rightLeg.rotation.set(-walkPhase, 0, 0);
        torsoGroup.rotation.set(0.08, 0, 0);
        headGroup.rotation.set(0, state.steerAngle * 0.5, 0);
        leftArm.rotation.set(-walkPhase * 0.6 - 0.5, 0, 0);
        rightArm.rotation.set(walkPhase * 0.6 - 0.5, 0, 0);
        return;
      }

      if (state.stance === 'bailed') {
        scooterRoot.visible = true;
        parkedScooterGroup.visible = false;
        deckGroup.rotation.set(0, 0, 0);
        barsGroup.rotation.set(0, 0, 0);
        briRoot.position.set(0, 0.36, 0);
        briRoot.rotation.set(0, 0, 0);
        scooterRoot.position.set(0.45, 0.15, -0.35);
        scooterRoot.rotation.set(state.bailSpinX, state.bailSpinZ, 1.2);
        riderRoot.position.set(-0.35, 0.25, 0.25);
        riderRoot.rotation.set(-state.bailSpinX * 0.8, 0.4, state.bailSpinZ * 0.9);
        return;
      }

      scooterRoot.visible = true;
      parkedScooterGroup.visible = false;
      scooterRoot.position.set(0, 0, 0);
      scooterRoot.rotation.set(0, 0, 0);

      // Visual Scooter Trick Rotations + Overhead Briflip Lift (strict 0 reset when inactive/grounded)
      const isAirborne = !state.grounded && state.stance !== 'grinding';
      const kicklessActive = isAirborne && state.tricks.kicklessTimer > 0;
      const kicklessU = kicklessActive ? 1 - state.tricks.kicklessTimer / 0.38 : 0;
      const kicklessSwing = kicklessActive
        ? Math.pow(Math.sin(kicklessU * Math.PI), 0.72) * 3.15
        : 0;

      const briActive = isAirborne && (state.tricks.briflipTimer > 0 || state.tricks.briFlipVel !== 0);
      const briU = state.tricks.briflipTimer > 0 ? 1 - state.tricks.briflipTimer / 0.45 : 0;
      const briLift = briActive && state.tricks.briflipTimer > 0 ? Math.sin(briU * Math.PI) * 0.38 : 0;

      const deckActive = isAirborne && (state.tricks.tailwhipTimer > 0 || state.tricks.deckSpinVel !== 0 || kicklessActive);
      const barActive = isAirborne && (state.tricks.barspinTimer > 0 || state.tricks.barSpinVel !== 0);

      deckGroup.rotation.set(0, deckActive ? state.tricks.deckSpinAngle + kicklessSwing : 0, 0);
      barsGroup.rotation.set(0, barActive ? state.tricks.barSpinAngle : 0, 0);
      briRoot.position.set(0, 0.36 + briLift, 0);
      briRoot.rotation.set(0, 0, briActive ? state.tricks.briFlipAngle : 0);

      // Superman air trick pose (Y)
      if (state.tricks.supermanTimer > 0) {
        const blend = Math.sin(
          Math.min(1, state.tricks.supermanTimer / 0.78) * Math.PI,
        );
        riderRoot.position.set(0, 0.32 * blend, 0.66 * blend);
        riderRoot.rotation.set(1.25 * blend, 0, 0);
        torsoGroup.rotation.set(0.22, 0, 0);
        headGroup.rotation.set(-0.35 * blend, 0, 0);
        leftLeg.position.set(-0.08, 0.88, 0.02);
        rightLeg.position.set(0.08, 0.88, 0.08);
        leftLeg.rotation.set(-0.28 * blend, 0, 0);
        rightLeg.rotation.set(-0.28 * blend, 0, 0);
        leftArm.rotation.set(-0.82 * blend, 0, 0);
        rightArm.rotation.set(-0.82 * blend, 0, 0);
        return;
      }

      // Dynamic knees, body carve lean, air tuck, and landing cushion
      const airTuck = !state.grounded ? Math.min(0.14, state.airTime * 0.4) : 0;
      const crouch =
        state.pumpCompression * 0.16 +
        state.jumpChargeRatio * 0.14 +
        (state.jumpCrouchTimer > 0 ? 0.15 : 0) +
        airTuck * 0.55;

      const tailU =
        state.tricks.tailwhipTimer > 0
          ? 1 - state.tricks.tailwhipTimer / 0.40
          : 0;
      const whipActive = state.tricks.tailwhipTimer > 0 || state.tricks.kicklessTimer > 0;
      const whipWave =
        state.tricks.tailwhipTimer > 0
          ? Math.sin(tailU * Math.PI)
          : state.tricks.kicklessTimer > 0
            ? Math.sin(kicklessU * Math.PI)
            : 0;
      // Foot flick impulse happens early (0..0.45), legs tuck during spin, then catch cleanly
      const kickImpulse =
        state.tricks.tailwhipTimer > 0
          ? Math.sin(Math.min(1, tailU / 0.42) * Math.PI)
          : state.tricks.kicklessTimer > 0
            ? Math.sin(Math.min(1, kicklessU / 0.45) * Math.PI)
            : 0;

      riderRoot.position.set(0, -crouch + briLift * 0.18, 0);
      riderRoot.rotation.set(0, 0, -state.steerAngle * 0.24);
      torsoGroup.rotation.set(
        0.22 + crouch * 1.25 + whipWave * 0.14,
        whipWave * 0.26,
        -state.steerAngle * 0.38 - whipWave * 0.12,
      );
      headGroup.rotation.set(
        -crouch * 0.32,
        state.steerAngle * 0.65 - whipWave * 0.18,
        -state.steerAngle * 0.16,
      );

      // Legs: Push kick / Footjam / Whip flick & air tuck / crouch
      if (state.pushAnimTimer > 0) {
        const kickWave = Math.sin((state.pushAnimTimer / 0.38) * Math.PI);
        rightLeg.position.set(0.12, 0.88, 0.12 + kickWave * 0.24);
        rightLeg.rotation.set(-kickWave * 0.82, 0, 0);
        leftLeg.position.set(-0.08, 0.88, 0.02);
        leftLeg.rotation.set(crouch * 1.55, 0, 0);
      } else if (state.footjamActive) {
        rightLeg.position.set(0.06, 0.88, -0.14);
        rightLeg.rotation.set(0.54, 0, 0);
        leftLeg.position.set(-0.08, 0.88, 0.02);
        leftLeg.rotation.set(crouch * 1.55, 0, 0);
      } else if (whipActive) {
        // Right leg kicks deck laterally/back to start spin; both knees tuck while deck clears underneath
        rightLeg.position.set(0.10 + kickImpulse * 0.14, 0.88 + whipWave * 0.12, 0.18 + kickImpulse * 0.12);
        rightLeg.rotation.set(crouch * 1.9 + whipWave * 0.55 - kickImpulse * 0.45, 0, kickImpulse * 0.42);
        leftLeg.position.set(-0.09, 0.88 + whipWave * 0.12, 0.02);
        leftLeg.rotation.set(crouch * 1.9 + whipWave * 0.52, 0, -whipWave * 0.18);
      } else if (state.tricks.briflipTimer > 0) {
        // Deep mid-air tuck so the scooter clears overhead cleanly during Briflip
        rightLeg.position.set(0.08, 0.88 + briLift * 0.3, 0.18);
        rightLeg.rotation.set(crouch * 2.1 + Math.sin(briU * Math.PI) * 0.65, 0, 0);
        leftLeg.position.set(-0.08, 0.88 + briLift * 0.3, 0.02);
        leftLeg.rotation.set(crouch * 2.1 + Math.sin(briU * Math.PI) * 0.65, 0, 0);
      } else {
        rightLeg.position.set(0.08, 0.88, 0.18);
        rightLeg.rotation.set(crouch * 1.65, 0, 0);
        leftLeg.position.set(-0.08, 0.88, 0.02);
        leftLeg.rotation.set(crouch * 1.65, 0, 0);
      }

      // Arms: No Hander (A), Barspin grip release & catch, Briflip overhead throw, Whip bar-whip counter-motion
      if (state.tricks.noHanderTimer > 0) {
        const nh = Math.sin(Math.min(1, state.tricks.noHanderTimer / 0.72) * Math.PI);
        leftArm.rotation.set(-0.82 * nh, 0, -1.15 * nh);
        rightArm.rotation.set(-0.82 * nh, 0, 1.15 * nh);
      } else if (state.tricks.barspinTimer > 0) {
        const barU = 1 - state.tricks.barspinTimer / 0.36;
        const release = Math.sin(Math.min(1, Math.max(0, (barU - 0.06) / 0.84)) * Math.PI);
        // Hands lift off grips and open while handlebars spin 360°, then snap back to re-grip
        leftArm.rotation.set(-0.46 * release, -0.25 * release, -0.62 * release);
        rightArm.rotation.set(-0.46 * release, 0.25 * release, 0.62 * release);
      } else if (state.tricks.briflipTimer > 0) {
        const throwWave = Math.sin(briU * Math.PI);
        leftArm.rotation.set(-0.75 * throwWave, 0, -0.35 * throwWave);
        rightArm.rotation.set(-0.75 * throwWave, 0, 0.35 * throwWave);
      } else if (whipActive) {
        // Arms circularly pump the bars to keep deck spinning around the fork axis
        const circle = Math.sin(
          (state.tricks.tailwhipTimer > 0 ? tailU : kicklessU) * Math.PI * 2,
        );
        leftArm.rotation.set(circle * 0.2, state.steerAngle * 0.4 + whipWave * 0.22, -0.14 * whipWave);
        rightArm.rotation.set(-circle * 0.2, state.steerAngle * 0.4 + whipWave * 0.22, 0.14 * whipWave);
      } else {
        leftArm.rotation.set(0, state.steerAngle * 0.42, 0);
        rightArm.rotation.set(0, state.steerAngle * 0.42, 0);
      }
    },
  };
}
