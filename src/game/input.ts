import { createEmptyInput } from './physics';
import { InputState, MenuNavEvents } from './types';

export const STICK_DEADZONE = 0.15;

export function applyStickDeadzone(v: number, dz = STICK_DEADZONE): number {
  if (Math.abs(v) < dz) return 0;
  return (v - Math.sign(v) * dz) / (1 - dz);
}

export interface PadLike {
  id?: string;
  connected?: boolean;
  axes: readonly number[];
  buttons: readonly { pressed: boolean; value?: number }[];
  vibrationActuator?: {
    playEffect?: (
      type: string,
      params: {
        startDelay?: number;
        duration: number;
        weakMagnitude: number;
        strongMagnitude: number;
      },
    ) => Promise<string>;
  };
}

export function createEmptyMenuNav(): MenuNavEvents {
  return {
    pauseToggle: false,
    confirmB: false,
    backA: false,
    dpadUp: false,
    dpadDown: false,
    dpadLeft: false,
    dpadRight: false,
  };
}

/**
 * Pure Nintendo Switch Pro Controller polling state so both live Gamepad API
 * and unit tests share exact button indices, 0.15 deadzone, B hold-charge Bunnyhop,
 * ZR/ZL accelerate & brake, D-Pad tricks, L/R spins, A No Hander, Y Superman/Spawn,
 * X dismount, - camera mode, and + pause/menu navigation.
 *
 * Switch Pro Controller USB Gamepad API mapping:
 *   btn 0 = B (bottom)      -> Bunnyhop (hold & release) / Menu confirm
 *   btn 1 = A (right)       -> Air No Hander / Menu back
 *   btn 2 = Y (left)        -> Air Superman / Ground Spawn (tap) & Set Spawn (hold)
 *   btn 3 = X (top)         -> Dismount / Remount (On-foot)
 *   btn 4 = L               -> Air Spin Left
 *   btn 5 = R               -> Air Spin Right
 *   btn 6 = ZL              -> Brake / Reverse
 *   btn 7 = ZR              -> Accelerate / Push
 *   btn 8 = - (Minus)       -> Cycle Camera
 *   btn 9 = + (Plus)        -> Toggle Pause
 *   btn 12..15 = D-Pad      -> In-game Tricks (Up: Briflip, Down: Kickless, Left: Tailwhip, Right: Barspin)
 *   Left Stick (axes 0,1)   -> Steer / Advance & Pump / Manual / Frontflip & Backflip
 *   Right Stick (axes 2,3)  -> Smooth 360° Orbital Camera
 */
function readBrowserGamepads(): readonly (PadLike | null | undefined)[] {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
    return [];
  }
  try {
    const raw = navigator.getGamepads();
    if (!raw || typeof raw.length !== 'number') return [];
    const list: (PadLike | null | undefined)[] = [];
    for (let i = 0; i < raw.length; i++) {
      list.push(raw[i] as unknown as PadLike | null | undefined);
    }
    return list;
  } catch {
    return [];
  }
}

export class InputManager {
  private prevPadButtons: boolean[] = [];
  private bHoldTimer = 0;
  private yHoldTimer = 0;
  private yLongFired = false;
  private yStartedInAir = false;
  private lastConnectedPadIndex = -1;
  private hasWindowListeners = false;

  constructor() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('gamepadconnected', this.handleGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
      this.hasWindowListeners = true;
    }
  }

  private handleGamepadConnected = (e: GamepadEvent): void => {
    if (e.gamepad && typeof e.gamepad.index === 'number') {
      this.lastConnectedPadIndex = e.gamepad.index;
    }
  };

  private handleGamepadDisconnected = (e: GamepadEvent): void => {
    if (e.gamepad && e.gamepad.index === this.lastConnectedPadIndex) {
      this.lastConnectedPadIndex = -1;
      this.clearAll();
    }
  };

  public dispose(): void {
    if (this.hasWindowListeners && typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.handleGamepadDisconnected);
      this.hasWindowListeners = false;
    }
  }

  public clearAll(): void {
    this.prevPadButtons = [];
    this.bHoldTimer = 0;
    this.yHoldTimer = 0;
    this.yLongFired = false;
    this.yStartedInAir = false;
  }

  public triggerVibration(
    durationMs: number,
    weakMagnitude: number,
    strongMagnitude: number,
  ): void {
    const pads = readBrowserGamepads();
    if (pads.length === 0) return;

    let pad: PadLike | null = null;
    if (this.lastConnectedPadIndex >= 0 && this.lastConnectedPadIndex < pads.length) {
      const candidate = pads[this.lastConnectedPadIndex];
      if (candidate && candidate.connected !== false) {
        pad = candidate;
      }
    }
    if (!pad) {
      for (let i = 0; i < pads.length; i++) {
        const candidate = pads[i];
        if (candidate && candidate.connected !== false) {
          pad = candidate;
          break;
        }
      }
    }

    const actuator = pad?.vibrationActuator;
    if (!actuator?.playEffect) return;
    try {
      actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(20, Math.round(durationMs)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        })
        ?.catch(() => {});
    } catch {
      // Ignore unsupported browsers/drivers
    }
  }

  public poll(
    dt = 1 / 60,
    out: InputState = createEmptyInput(),
    menuOpen = false,
    isGrounded = true,
    injectedPads?: readonly (PadLike | null | undefined)[],
  ): {
    input: InputState;
    menuNav: MenuNavEvents;
  } {
    const menuNav = createEmptyMenuNav();

    let steer = 0;
    let throttle = 0;
    let manualInput = 0;
    let accelerateValue = 0;
    let accelerateJustPressed = false;
    let brakeValue = 0;
    let spin = 0;

    let jumpHeld = false;
    let jumpCharge = 0;
    let jumpReleasePower = 0;

    let tailwhipJustPressed = false;
    let barspinJustPressed = false;
    let briflipJustPressed = false;
    let kicklessJustPressed = false;

    let noHanderJustPressed = false;
    let supermanJustPressed = false;

    let dismountJustPressed = false;
    let respawnJustPressed = false;
    let setSpawnJustPressed = false;
    let cameraJustPressed = false;

    let cameraOrbitX = 0;
    let cameraOrbitY = 0;
    let droneUp = 0;

    let gamepadConnected = false;
    let gamepadName = '';

    const pads = injectedPads ?? readBrowserGamepads();

    // Prefer Switch Pro Controller if multiple devices are attached
    let padIndex = -1;
    let pad: PadLike | null = null;
    for (let i = 0; i < pads.length; i++) {
      const candidate = pads[i];
      if (!candidate || candidate.connected === false) continue;
      if (!pad || /nintendo|pro controller|switch|057e/i.test(candidate.id ?? '')) {
        pad = candidate;
        padIndex = i;
        if (/nintendo|pro controller|switch|057e/i.test(candidate.id ?? '')) break;
      }
    }
    this.lastConnectedPadIndex = padIndex;

    if (pad) {
      gamepadConnected = true;
      gamepadName = pad.id || 'Nintendo Switch Pro Controller';

      const axes = pad.axes ?? [];
      const buttons = pad.buttons ?? [];

      // Left Stick & Right Stick with strict 0.15 deadzone
      const lx = applyStickDeadzone(axes[0] ?? 0, STICK_DEADZONE);
      const ly = applyStickDeadzone(-(axes[1] ?? 0), STICK_DEADZONE); // +1 up, -1 down
      const rx = applyStickDeadzone(axes[2] ?? 0, STICK_DEADZONE);
      const ry = applyStickDeadzone(-(axes[3] ?? 0), STICK_DEADZONE); // +1 up, -1 down

      steer = lx;
      throttle = ly;
      manualInput = ly;
      cameraOrbitX = rx;
      cameraOrbitY = ry;

      // Triggers ZL (6) / ZR (7)
      const rawZL = buttons[6]?.pressed
        ? Math.max(1, buttons[6]?.value ?? 1)
        : (buttons[6]?.value ?? 0);
      const rawZR = buttons[7]?.pressed
        ? Math.max(1, buttons[7]?.value ?? 1)
        : (buttons[7]?.value ?? 0);
      const btnZL = rawZL > 0.2;
      const btnZR = rawZR > 0.2;

      // Switch face, shoulder & system buttons
      const btnB = Boolean(buttons[0]?.pressed); // Bottom (index 0)
      const btnA = Boolean(buttons[1]?.pressed); // Right (index 1)
      const btnY = Boolean(buttons[2]?.pressed); // Left (index 2)
      const btnX = Boolean(buttons[3]?.pressed); // Top (index 3)
      const btnL = Boolean(buttons[4]?.pressed); // L (index 4)
      const btnR = Boolean(buttons[5]?.pressed); // R (index 5)
      const btnMinus = Boolean(buttons[8]?.pressed); // - Minus (index 8)
      const btnPlus = Boolean(buttons[9]?.pressed); // + Plus (index 9)

      const dUp = Boolean(buttons[12]?.pressed);
      const dDown = Boolean(buttons[13]?.pressed);
      const dLeft = Boolean(buttons[14]?.pressed);
      const dRight = Boolean(buttons[15]?.pressed);

      const justB = btnB && !this.prevPadButtons[0];
      const releasedB = !btnB && Boolean(this.prevPadButtons[0]);
      const justA = btnA && !this.prevPadButtons[1];
      const justY = btnY && !this.prevPadButtons[2];
      const releasedY = !btnY && Boolean(this.prevPadButtons[2]);
      const justX = btnX && !this.prevPadButtons[3];
      const justZR = btnZR && !this.prevPadButtons[7];
      const justMinus = btnMinus && !this.prevPadButtons[8];
      const justPlus = btnPlus && !this.prevPadButtons[9];
      const justDUp = dUp && !this.prevPadButtons[12];
      const justDDown = dDown && !this.prevPadButtons[13];
      const justDLeft = dLeft && !this.prevPadButtons[14];
      const justDRight = dRight && !this.prevPadButtons[15];

      this.prevPadButtons[0] = btnB;
      this.prevPadButtons[1] = btnA;
      this.prevPadButtons[2] = btnY;
      this.prevPadButtons[3] = btnX;
      this.prevPadButtons[4] = btnL;
      this.prevPadButtons[5] = btnR;
      this.prevPadButtons[6] = btnZL;
      this.prevPadButtons[7] = btnZR;
      this.prevPadButtons[8] = btnMinus;
      this.prevPadButtons[9] = btnPlus;
      this.prevPadButtons[12] = dUp;
      this.prevPadButtons[13] = dDown;
      this.prevPadButtons[14] = dLeft;
      this.prevPadButtons[15] = dRight;

      // Menu navigation events (always emitted to UI)
      menuNav.pauseToggle = justPlus;
      menuNav.confirmB = justB;
      menuNav.backA = justA;
      menuNav.dpadUp = justDUp;
      menuNav.dpadDown = justDDown;
      menuNav.dpadLeft = justDLeft;
      menuNav.dpadRight = justDRight;

      if (!menuOpen) {
        // ZR = Accelerate / Push, ZL = Brake / Reverse
        accelerateValue = btnZR ? Math.min(1, rawZR) : 0;
        accelerateJustPressed = justZR;
        brakeValue = btnZL ? Math.min(1, rawZL) : 0;

        // L / R = Air Spins Left / Right
        spin = (btnR ? 1 : 0) - (btnL ? 1 : 0);

        // B button: Bunnyhop (snappy tap, hold to charge higher, release to jump!)
        jumpHeld = btnB;
        if (justB) {
          this.bHoldTimer = 0;
        }
        if (btnB) {
          this.bHoldTimer += dt;
          jumpCharge = Math.max(0, Math.min(1, this.bHoldTimer / 0.36));
        } else if (releasedB) {
          jumpReleasePower = Math.max(0.54, Math.min(1, 0.54 + (this.bHoldTimer / 0.36) * 0.46));
          this.bHoldTimer = 0;
        }

        // A button: No Hander in air
        if (justA) noHanderJustPressed = true;

        // Y button: In air = Superman; On ground = short tap Spawn, long hold (>= 0.55s) Set Spawn
        if (justY) {
          this.yHoldTimer = 0;
          this.yLongFired = false;
          this.yStartedInAir = !isGrounded;
          if (!isGrounded) {
            supermanJustPressed = true;
          }
        }
        if (btnY) {
          if (!this.yStartedInAir) {
            this.yHoldTimer += dt;
            if (!this.yLongFired && this.yHoldTimer >= 0.55) {
              setSpawnJustPressed = true;
              this.yLongFired = true;
            }
          }
        } else if (releasedY) {
          if (!this.yStartedInAir && !this.yLongFired) {
            respawnJustPressed = true;
          }
          this.yHoldTimer = 0;
          this.yLongFired = false;
          this.yStartedInAir = false;
        }

        // X button: Dismount / Remount
        if (justX) dismountJustPressed = true;

        // - Minus button: Cycle Camera Mode
        if (justMinus) cameraJustPressed = true;

        // D-Pad in-game -> Scooter Tricks:
        // Left = Tailwhip, Right = Barspin, Up = Briflip, Down = Kickless
        if (justDLeft) tailwhipJustPressed = true;
        if (justDRight) barspinJustPressed = true;
        if (justDUp) briflipJustPressed = true;
        if (justDDown) kicklessJustPressed = true;

        // Drone vertical movement (B up / ZL down)
        droneUp = (btnB ? 1 : 0) - (btnZL ? 1 : 0);
      } else {
        // Reset hold timers while navigating menus
        this.bHoldTimer = 0;
        this.yHoldTimer = 0;
        this.yLongFired = false;
        this.yStartedInAir = false;
      }
    }

    out.steer = Math.max(-1, Math.min(1, steer));
    out.throttle = Math.max(-1, Math.min(1, throttle));
    out.manualInput = Math.max(-1, Math.min(1, manualInput));
    out.accelerateValue = Math.max(0, Math.min(1, accelerateValue));
    out.accelerateJustPressed = accelerateJustPressed;
    out.brakeValue = Math.max(0, Math.min(1, brakeValue));
    out.spin = Math.max(-1, Math.min(1, spin));
    out.jumpHeld = jumpHeld;
    out.jumpCharge = jumpCharge;
    out.jumpReleasePower = jumpReleasePower;
    out.tailwhipJustPressed = tailwhipJustPressed;
    out.barspinJustPressed = barspinJustPressed;
    out.briflipJustPressed = briflipJustPressed;
    out.kicklessJustPressed = kicklessJustPressed;
    out.noHanderJustPressed = noHanderJustPressed;
    out.supermanJustPressed = supermanJustPressed;
    out.dismountJustPressed = dismountJustPressed;
    out.respawnJustPressed = respawnJustPressed;
    out.setSpawnJustPressed = setSpawnJustPressed;
    out.cameraJustPressed = cameraJustPressed;
    out.cameraOrbitX = Math.max(-1, Math.min(1, cameraOrbitX));
    out.cameraOrbitY = Math.max(-1, Math.min(1, cameraOrbitY));
    out.droneUp = droneUp;
    out.gamepadConnected = gamepadConnected;
    out.gamepadName = gamepadName;

    return { input: out, menuNav };
  }
}
