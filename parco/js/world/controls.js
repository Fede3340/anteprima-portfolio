// How the visitor moves. «Avanti» (main.js) is the one action for whoever does not want to think.
// On a computer the look is the mouse's, as in a game: a press on the scene, click or drag, takes the pointer (pointer
// lock) and from then on the look turns one to one with the mouse's movement, nothing more, no drift;
// a click goes where the middle of the screen points (main.js). Esc or Q gives the pointer back for the
// buttons; another click on the scene takes it again. Where the lock is refused, dragging with the mouse
// held turns the look instead. On a phone the finger drags the look; a tap goes where it touches; a
// quick swipe up takes the next stop and down the one before; holding the lower part of the screen
// walks ahead. The wheel walks along the look (world.js). Keys: W and S or the up and down arrows walk,
// A and D step sideways, the side arrows turn, Shift held runs.
const DRAG = { mouse: 0.0035, touch: 0.00225 };
// The mouse's look: about 0.05 degrees for each unit of its movement.
const AIM = (0.05 * Math.PI) / 180;
// Turning with the keys: up to 90 degrees a second within a third of a second, stopped at once.
const TURN = Math.PI / 2;
const TURN_RISE = 0.3;
// A press that moves more than this (pixels) or lasts longer than TAP_TIME (ms) is not a click.
const SLOP = 9;
const TAP_TIME = 300;
const HOLD_TIME = 260;
const DOUBLE_TAP = 320;
const LOWER = 0.55;
// A swipe that takes a stop: mostly up or down, this long (pixels), this quick (ms).
const SWIPE = 50;
const SWIPE_TIME = 600;
const FORWARD = new Set(['ArrowUp', 'w', 'W']);
const BACK = new Set(['ArrowDown', 's', 'S']);
const LEFT = new Set(['ArrowLeft']);
const RIGHT = new Set(['ArrowRight']);
const ASIDE = { a: -1, A: -1, d: 1, D: 1 };

export function createControls(surface, { onLook, onTap, onJump, onHold, onStep, onWheel, onAim }) {
  const keys = { walk: 0, side: 0, turn: 0, run: false };
  // How long the turn key has been held.
  let turning = 0;
  // Where the mouse rests over the park itself (not over a button, the bar or a panel), if it does.
  let mouse;
  let press;
  let holdTimer;
  let lastTap = 0;
  // A fine pointer (a mouse) looks by the lock; refused once, it drags instead. allowed: the park may
  // take the pointer (not over the arrival, an open work, the view from above).
  const fine = matchMedia('(pointer: fine)').matches;
  let refused = false;
  let allowed = false;
  // Once given, a later refusal is only the browser's pause after Esc: the next click asks again.
  let granted = false;
  const locked = () => document.pointerLockElement === surface;
  const middle = () => ({ x: innerWidth / 2, y: innerHeight / 2 });

  function lock() {
    if (!fine || refused || !allowed || locked()) return;
    // Raw movement where there is one, the ordinary one where not; refused, the drag stays.
    const refuse = () => {
      refused = !granted;
    };
    const asked = surface.requestPointerLock?.({ unadjustedMovement: true });
    if (!asked?.catch) return;
    asked.catch((error) => {
      if (error?.name !== 'NotSupportedError') return refuse();
      const plain = surface.requestPointerLock();
      plain?.catch?.(refuse);
    });
  }
  document.addEventListener('pointerlockerror', () => {
    refused = !granted;
  });
  document.addEventListener('pointerlockchange', () => {
    // Given after a first refusal (the raw movement asked where there is none): it is given.
    if (locked()) {
      granted = true;
      refused = false;
    }
    onAim?.(locked());
  });

  // The mouse's movement while the pointer is taken: the look turns with it, one to one.
  const aim = (x, y) => onLook(x * AIM, -y * AIM, 'aim');
  document.addEventListener('pointermove', (event) => {
    if (locked()) {
      aim(event.movementX, event.movementY);
      return;
    }
    if (event.pointerType === 'mouse') mouse = event.target === surface ? { x: event.clientX, y: event.clientY } : undefined;
  });
  document.documentElement.addEventListener('pointerleave', () => { mouse = undefined; });
  addEventListener('blur', () => { mouse = undefined; });

  // The wheel in pixels: a line is about 40, a page the screen's height.
  surface.addEventListener('wheel', (event) => {
    event.preventDefault();
    const scale = event.deltaMode === 1 ? 40 : event.deltaMode === 2 ? innerHeight : 1;
    if (event.deltaY) onWheel(event.deltaY * scale);
  }, { passive: false });

  surface.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button) return;
    // With the pointer taken, a press is a click at the middle of the screen, nothing else.
    if (locked()) {
      press = { aimed: true, t: event.timeStamp };
      return;
    }
    press = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, t: event.timeStamp, moved: false, holding: false, look: DRAG[event.pointerType] ?? DRAG.mouse, mouse: event.pointerType === 'mouse' };
    surface.setPointerCapture(event.pointerId);
    // A mouse pressed on the scene takes the pointer at once, click or drag alike: that press does not walk.
    press.took = press.mouse && fine && !refused && allowed;
    if (press.took) lock();
    // A finger held still in the lower part of the screen walks ahead.
    if (event.pointerType !== 'mouse' && event.clientY > innerHeight * LOWER) {
      holdTimer = setTimeout(() => {
        if (!press || press.moved) return;
        press.holding = true;
        onHold(true);
      }, HOLD_TIME);
    }
  });

  surface.addEventListener('pointermove', (event) => {
    if (!press || press.aimed || !event.isPrimary || press.holding) return;
    if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) < SLOP) return;
    press.moved = true;
    onLook(-(event.clientX - press.lastX) * press.look, (event.clientY - press.lastY) * press.look, 'drag');
    press.lastX = event.clientX;
    press.lastY = event.clientY;
  });

  const release = (event) => {
    if (!press || !event.isPrimary) return;
    clearTimeout(holdTimer);
    const quick = event.timeStamp - press.t;
    if (press.aimed) {
      if (quick < TAP_TIME && event.type === 'pointerup') onTap(middle().x, middle().y, 'mouse');
      press = undefined;
      return;
    }
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (press.holding) onHold(false);
    else if (press.moved) {
      // A quick swipe up or down takes a stop; any other drag leaves the look where it is.
      if (!press.mouse && Math.abs(dy) > SWIPE && Math.abs(dy) > Math.abs(dx) * 1.5 && quick < SWIPE_TIME) onStep(dy < 0 ? 1 : -1);
    } else if (quick < TAP_TIME && event.type === 'pointerup' && !press.took) {
      if (event.pointerType !== 'mouse' && event.timeStamp - lastTap < DOUBLE_TAP) {
        lastTap = 0;
        onJump();
      } else {
        lastTap = event.timeStamp;
        onTap(event.clientX, event.clientY, event.pointerType);
      }
    }
    press = undefined;
  };
  surface.addEventListener('pointerup', release);
  surface.addEventListener('pointercancel', release);

  return {
    // Whether the park may take the pointer now; when it may not, it gives it back.
    allow(value) {
      allowed = value;
      if (!value && locked()) document.exitPointerLock();
    },
    // The pointer given back (the key Q, the travel bar's panel).
    unlock() {
      if (locked()) document.exitPointerLock();
    },
    locked,
    // Whether the mouse looks by the lock (and a click on the scene takes it first).
    aims: () => fine && !refused,
    // The mouse's movement, as the lock gives it: also how a check turns the look without the lock.
    aim,
    // Keys that walk and turn; true when the key was one of them.
    key(event, down) {
      // Shift only changes the pace: it is not a key that walks.
      keys.run = event.shiftKey || (event.key === 'Shift' && down);
      const set = (name, value) => {
        keys[name] = down ? value : keys[name] === value ? 0 : keys[name];
        return true;
      };
      if (FORWARD.has(event.key)) return set('walk', 1);
      if (BACK.has(event.key)) return set('walk', -1);
      if (LEFT.has(event.key)) return set('turn', -1);
      if (RIGHT.has(event.key)) return set('turn', 1);
      if (ASIDE[event.key]) return set('side', ASIDE[event.key]);
      return false;
    },
    // Held keys: the walk wanted (-1, 0, 1) and the turn to make this frame, in radians.
    held(dt) {
      turning = keys.turn ? turning + dt : 0;
      const rise = Math.min(1, turning / TURN_RISE);
      return { walk: keys.walk, side: keys.side, run: keys.run, turn: keys.turn * TURN * rise * rise * (3 - 2 * rise) * dt };
    },
    // Where the mouse points over the park, for the label that says what a click does there: with the
    // pointer taken, the middle of the screen.
    pointer: () => (locked() ? middle() : mouse),
    stop() {
      keys.walk = 0;
      keys.side = 0;
      keys.turn = 0;
      keys.run = false;
      if (press?.holding) onHold(false);
      press = undefined;
    },
  };
}
