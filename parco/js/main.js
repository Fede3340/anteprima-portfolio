// Only what the arrival needs comes with the page; the park (its modules and the data of the works)
// is asked for once the arrival has started, and comes during the way down (loadPark).
import * as THREE from 'three';
import { element, reducedMotion } from './media.js';
import { createSound } from './sound.js';
import { createThreshold } from './threshold.js';
import { EYE } from './world/camera.js';
import { mouth, planPark } from './world/layout.js';
import { ahead } from './world/textures.js';

let fillList;
let createStory;
let catalogue;
let createAnchors;
let createExhibits;
let createLight;
let createPark;
let createSigns;
let createWorld;
const version = document.documentElement.dataset.version;
// The modules of the park, asked for all at once rather than one import after another.
const PARK_MODULES = ['list', 'story', 'works', 'world/anchors', 'world/exhibits', 'world/light', 'world/park', 'world/signs', 'world/world', 'world/land', 'world/instances', 'world/shadows', 'world/controls', 'world/water', 'travel'];
async function loadPark() {
  for (const href of [...PARK_MODULES.map((name) => `js/${name}.js?v=${version}`), 'vendor/three/addons/BufferGeometryUtils.js']) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href }));
  }
  [{ fillList }, { createStory }, { catalogue }, { createAnchors }, { createExhibits }, { createLight }, { createPark }, { createSigns }, { createWorld }] = await Promise.all(
    ['./list.js', './story.js', './works.js', './world/anchors.js', './world/exhibits.js', './world/light.js', './world/park.js', './world/signs.js', './world/world.js'].map((path) => import(path)),
  );
}

const WORK = /^#lavoro\/([\w-]+)$/;
const ZONE = /^#([\w-]+)$/;
// Closer than this to a work, a tap on it opens it; further, it walks there.
const NEAR_ENOUGH = 6.5;
// A card of the visit is seen from this far, its sculpture under it.
const CARD_AWAY = 7;
const FLIGHT = 1.4;
// A click on the ground goes this far at most, and never off the island one is on: further, it walks
// this far that way and stops. Other islands are reached by «Avanti», their names and the bridges.
const REACH = 12;
// Round a work's frame on the screen, a click still opens it rather than walking (pixels).
const MARGIN = 40;
// Where «Avanti» goes next, said in full.
const VERSO = { apertura: "verso l'Apertura", siti: 'verso i Siti', negozi: 'verso i Negozi online', programmi: 'verso i Programmi', app: 'verso le App', videogioco: 'verso il Videogioco', marchi: 'verso i Marchi', manifesti: 'verso i Manifesti', google: 'verso le Campagne', contatti: 'verso i Contatti' };
// Where a click on the name of an island takes one, said in full.
const TOWARD = { apertura: "all'Apertura", siti: 'ai Siti', negozi: 'ai Negozi online', programmi: 'ai Programmi', app: 'alle App', videogioco: 'al Videogioco', marchi: 'ai Marchi', manifesti: 'ai Manifesti', google: 'alle Campagne', contatti: 'ai Contatti' };

const $ = (selector) => document.querySelector(selector);
const sound = createSound($('.sound'));
const hint = $('.hint');

export let world;
export let plan;
let works;
let story;
export let exhibits;
let chain = Promise.resolve();

const json = (path) => fetch(`${path}?v=${version}`).then((response) => response.json());
const centre = () => ({ x: innerWidth / 2, y: innerHeight / 2 });

// The address says where the walk is (#marchi) or which work is open (#lavoro/ghisa). Opening a work
// adds an entry, so that Back closes it.
const read = () => {
  const work = WORK.exec(location.hash)?.[1];
  if (work && works[work]) return { work };
  const zone = ZONE.exec(location.hash)?.[1];
  return plan.zones.some((each) => each.id === zone) ? { zone } : {};
};

// Opening a work: the eyes go to stand in front of it, then the work opens over the park, which stays
// alive around it. Closing: the work goes, and the walk goes on from where it was.
async function apply({ work }, point) {
  // From the list as a page the park is not there to walk in.
  const park = world && !leaning() ? world : undefined;
  if (story.work && story.work !== work) {
    await story.close(point ?? centre());
    document.dispatchEvent(new CustomEvent('park:work', { detail: { id: undefined } }));
    if (park?.rig.mode === 'hold') await park.rig.go('walk', reducedMotion.matches ? 0 : 0.5);
  }
  if (work && story.work !== work) {
    if (park) {
      park.stop();
      await park.rig.go('hold', reducedMotion.matches ? 0 : 0.6, exhibits.standing(workSpot(work)));
    }
    document.dispatchEvent(new CustomEvent('park:work', { detail: { id: work, rect: park ? exhibits.rect(work) : undefined } }));
    await story.open(work, point ?? centre());
  }
}

const run = (target, point) => {
  chain = chain.then(() => apply(target, point)).catch((error) => console.warn(error));
  return chain;
};

export function open(id, point) {
  if (story.work === id) return;
  history.pushState({ work: id }, '', `#lavoro/${id}`);
  run({ work: id }, point);
}

// Back to the park, where the visitor was. A work opened from inside the page is closed by walking
// its entry back; one reached from an address typed elsewhere has no entry before it.
function close() {
  if (!story.work) return chain;
  if (history.state?.work) {
    history.back();
    return chain;
  }
  history.replaceState(null, '', `#${plan.zones.find((zone) => zone.id === works[story.work].chapter)?.id ?? ''}`);
  return run({});
}

// A few steps before a zone, with its name and its sculpture in sight ahead.
const workSpot = (id) => plan.works.find((spot) => spot.id === id);

addEventListener('popstate', () => {
  if (!story) return;
  const target = read();
  const closing = Boolean(story.work);
  run(target).then(() => {
    if (target.zone && !closing) world?.goIsland(target.zone);
  });
});

// The list of the works as the page, when the park has given way on a slow machine. Its small covers
// are fetched only now. The button goes back to the park.
const leaning = () => document.documentElement.classList.contains('is-lean');
const leanNote = element('span', { textContent: 'Il parco su questo computer va a scatti: ecco tutti i lavori in elenco.' });
const leanBack = element('button', { className: 'pill', type: 'button', textContent: 'Torna al parco' });
leanBack.addEventListener('click', () => {
  document.documentElement.classList.remove('is-lean');
  world.pause(false);
});

const covers = () => {
  for (const image of $('.list').querySelectorAll('img[data-src]')) image.src = image.dataset.src;
};

function showList() {
  covers();
  document.documentElement.classList.add('is-lean');
  scrollTo(0, 0);
}

function setUp(data, texts) {
  works = catalogue(data);
  plan = planPark(data, texts);
  story = createStory($('.story'), { works, sound, onClose: close, onEnd: close });
  fillList($('.list'), { plan, works, onOpen: (id) => open(id) });
  $('.list').prepend(element('p', { className: 'lean' }, [leanNote, leanBack]));
}

const above = $('.above');
// The pictures of the park beyond the first light ones, fetched once the door is ready.
let unveil = () => {};
let here;
let flying = false;
const verb = () => (matchMedia('(pointer: coarse)').matches ? 'Tocca' : 'Clicca');

// The stops of «Avanti», in the order of the walk, one island after the other: each seen whole from
// where one arrives (in front of its works), then its cards, then its works one by one. at: the stop
// one is at or going to; -1 once one has gone off by oneself.
let stops = [];
let at = 0;
// The stop being walked to, turned to on the way and framed on arrival.
let arriving;

// Where a stop is seen from, and the point the eyes look at there.
function sight(stop) {
  if (stop.work) return exhibits.view(stop.work);
  const { arrival, centre } = stop.island;
  if (stop.card) {
    const { mark } = stop.card;
    const d = Math.hypot(arrival.x - mark.x, arrival.z - mark.z) || 1;
    return { x: mark.x + ((arrival.x - mark.x) / d) * CARD_AWAY, z: mark.z + ((arrival.z - mark.z) / d) * CARD_AWAY, look: { x: mark.x, y: mark.y + 2.4, z: mark.z } };
  }
  const places = plan.works.filter((spot) => spot.island === stop.island.index).map((spot) => spot.place);
  const mean = (key) => places.reduce((sum, place) => sum + place[key], 0) / places.length;
  // Level, from wherever the eyes are, so that the stands stand upright on the screen.
  const look = places.length ? { x: mean('x'), y: world.state.y + EYE, z: mean('z') } : { x: centre.x, y: centre.y + 0.6, z: centre.z };
  return { x: arrival.x, z: arrival.z, look };
}
// Where one is in the order of the walk: the stop one is at or going to; gone off by oneself (a click
// on the ground, the keys, a jump), the stop of this island seen from nearest where one stands.
function position() {
  if (at >= 0 && (arriving || stops[at].island === world.here())) return at;
  const { x, z } = world.state;
  const away = (index) => {
    const seen = sight(stops[index]);
    return Math.hypot(seen.x - x, seen.z - z);
  };
  return stops.reduce((best, stop, index) => (stop.island === world.here() && (best < 0 || away(index) < away(best)) ? index : best), -1);
}

// Goes to a stop: walks there along the paths; the look turns to what it shows as soon as one is on
// its island, so that it is framed before the feet stop.
function visit(index) {
  at = (index + stops.length) % stops.length;
  const { x, z } = sight(stops[at]);
  world.goTo(stops[at].island, x, z);
  arriving = { stop: stops[at] };
  hint.classList.add('is-gone');
}
const faceStop = (stop) => {
  const { look } = sight(stop);
  world.face(look.x, look.z, look.y);
  // Before a work reached by a command, the lens may frame it (exhibits.js); walking by oneself ends it.
  world.state.framed = Boolean(stop.work);
};

// One step of the walk, the only way to «Avanti» (way 1) and «Indietro» (way -1), for the bar, the
// keys, the wheel and a swipe: the stop after or before the one one is at. nextStop says where
// «Avanti» goes. «Avanti» pressed on the way from one island to another brings one there at once, for
// whoever does not want to wait; on the same island the walk turns to the next stop without stopping.
export const nextStop = () => stops[(position() + 1) % stops.length];
export function advance(way = 1) {
  if (!world || world.rig.mode !== 'walk' || story.work) return;
  // THE ARRIVAL (js/threshold.js): back from the first stop, or on the way to it, is back up into the
  // sky, to the portal. The only hook of the arrival in the steps of the visit.
  if (way < 0 && at === 0 && world.here() === stops[0]?.island) {
    threshold.back();
    return;
  }
  if (arriving && way > 0 && (world.state.path || world.state.route.some((step) => step.path))) {
    const { stop } = arriving;
    const { x, z, look } = sight(stop);
    arriving = undefined;
    world.place(stop.island, { x, z });
    world.state.heading = Math.atan2(look.z - z, look.x - x);
    faceStop(stop);
    return;
  }
  visit(position() + way);
}
// The work «Apri» opens: the one in front, near enough.
export const front = () => {
  const spot = world?.state.nearest;
  return spot && Math.hypot(world.state.x - spot.x, world.state.z - spot.z) < NEAR_ENOUGH ? spot : undefined;
};

// The label next to the mouse that says what a click does there; not on a phone.
const label = element('div', { className: 'pointer-label', hidden: true });
document.body.append(label);
// The mark in the middle of the screen while the mouse is the look: what a click acts on.
const aimMark = element('div', { className: 'mirino', ariaHidden: 'true' });
document.body.append(aimMark);
document.addEventListener('pointermove', (event) => {
  // Beside the hand, never past the right edge of the screen; with the pointer taken, beside the mark.
  const aiming = world?.controls.locked();
  const x = aiming ? innerWidth / 2 : event.clientX;
  const y = aiming ? innerHeight / 2 : event.clientY;
  if (event.pointerType === 'mouse') label.style.transform = `translate(${Math.min(x + 18, innerWidth - label.offsetWidth - 8)}px, ${y + 24}px)`;
});
const toward = (zone, title) => TOWARD[zone] ?? `a ${title}`;
// The jump to an island, which the travel bar makes.
const jump = (zone) => document.dispatchEvent(new CustomEvent('travel:jump', { detail: { zone } }));

function say(text) {
  if (label.textContent === text) return;
  label.textContent = text;
  label.hidden = !text;
}

// From above the whole island and the names of the zones; a zone touched is where the walk goes on.
async function fly(up, zone) {
  if (flying || !world || up === (world.rig.mode === 'above')) return;
  flying = true;
  sound.play('whoosh');
  above.setAttribute('aria-pressed', String(up));
  if (zone) world.place(zone);
  await world.rig.go(up ? 'above' : 'walk', reducedMotion.matches ? 0 : FLIGHT);
  flying = false;
}
// The button lets go of the focus once pressed, so that the keys are the park's again, not this button's.
above.addEventListener('click', () => {
  above.blur();
  fly(world?.rig.mode !== 'above');
});

// The path and the metres along it of a point on its stones.
function stoneAt(point) {
  let best;
  for (const path of plan.paths) {
    for (let i = 0; i <= 80; i++) {
      const at = path.curve.getPointAt(i / 80);
      const gap = at.distanceTo(point);
      if (!best || gap < best.gap) best = { gap, path, t: (i / 80) * path.length };
    }
  }
  return [best.path, best.t];
}

// Builds the park; the promise is kept when what is seen from the arrival is decoded and drawn.
function build(texts, pictures, sprites, eyes) {
  world = createWorld($('.park'), { plan, reducedMotion, ...eyes });
  const anchors = createAnchors($('.anchors'), world.camera);
  exhibits = createExhibits({ plan, works, renderer: world.renderer, anchors, rig: world.rig, camera: world.camera });
  const park = createPark({ plan, renderer: world.renderer, pictures, sprites });
  world.add(exhibits);
  world.add(park);
  world.block([...exhibits.solid, ...park.solid]);
  const tappable = [...exhibits.targets, ...park.tappable];
  stops = plan.islands.flatMap((island) => [
    { island, label: VERSO[island.zones[0].id] ?? `verso ${island.zones[0].title}` },
    ...island.zones.filter((zone) => zone.card).map((card) => ({ island, card, label: card.title })),
    ...plan.works.filter((spot) => spot.island === island.index).map((work) => ({ island, work, label: works[work.id].title })),
  ]);
  // A name never falls on a work.
  anchors.avoid(() => exhibits.inSight());
  world.add(createLight({ plan, sky: world.sky, sun: world.sun, fog: world.scene.fog, park }));
  createSigns({
    plan,
    texts,
    works,
    anchors,
    rig: world.rig,
    state: world.state,
    camera: world.camera,
    // A name in the sky: the island beside is walked to, one further is jumped to (the travel bar
    // makes the jump).
    onZone(id) {
      if (world.rig.mode === 'above') return fly(false, id);
      const first = stops.findIndex((stop) => stop.island.zones.some((zone) => zone.id === id));
      const apart = Math.abs(stops[first].island.index - world.here().index);
      if (Math.min(apart, plan.islands.length - apart) <= 1) visit(first);
      else jump(id);
    },
    onWork: (id) => open(id),
  });
  // What lies under a point of the screen, for a click and for the hand: a work (it wins over the
  // ground, with a wide margin round its frame), a thing of the park, the ground or a stone.
  const pick = (x, y) => {
    // The frame the point is in, or else the nearest whose margin it is in.
    const off = (r) => Math.max(r.left - x, x - r.left - r.width, r.top - y, y - r.top - r.height, 0);
    const near = exhibits.inSight()
      .filter((r) => r.distance < 22 && off(r) < MARGIN)
      .sort((a, b) => off(a) - off(b) || a.distance - b.distance)[0];
    if (near) return { work: near.spot };
    const hit = world.hit(x, y, [...tappable, ...world.land.floors, ...world.land.stones]);
    if (!hit) return {};
    if (exhibits.targets.includes(hit.object)) return { work: exhibits.spotOf(hit) };
    if (park.tappable.includes(hit.object)) return { thing: hit };
    return { ground: hit };
  };

  // The ring on the ground under the hand: «here», before the click.
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false }));
  ring.renderOrder = 3;
  ring.visible = false;
  world.scene.add(ring);
  // Where a click on the ground is taking one: a light ring there, gone on arrival or on a stop.
  const goalRing = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4ec', transparent: true, opacity: 0.9, depthWrite: false }));
  goalRing.renderOrder = 3;
  goalRing.visible = false;
  world.scene.add(goalRing);
  // Where a click on the ground or a stone may take one, within REACH and on the island one is on
  // (whole: the point itself is reached); undefined where it cannot.
  const reach = (ground) => {
    const { state } = world;
    if (world.land.stones.includes(ground.object)) {
      const [path, t] = stoneAt(ground.point);
      const island = world.here();
      const near = state.path === path ? state.t : island.index === path.from ? 0 : island.index === path.to ? path.length : undefined;
      // From an island, the walk to the first stone counts in the reach; with none left, or on a
      // path that does not leave this island, one walks that way on the island, below.
      const end = near !== undefined && state.path !== path && path.curve.getPointAt(near / path.length);
      const left = REACH - (end ? Math.hypot(end.x - state.x, end.z - state.z) : 0);
      if (near !== undefined && left > 0) {
        const to = Math.min(near + left, Math.max(near - left, t));
        return { path, to, whole: Math.abs(to - t) < 0.1 };
      }
    }
    if (state.path) return undefined;
    const dx = ground.point.x - state.x;
    const dz = ground.point.z - state.z;
    const metres = Math.hypot(dx, dz) || 1;
    const whole = metres <= REACH && ground.object.userData.island === world.here();
    const k = whole ? 1 : Math.min(metres, REACH) / metres;
    return { island: world.here(), x: state.x + dx * k, z: state.z + dz * k, whole };
  };

  // Under the hand, one frame in three, walking too: the hand presses over what a click opens; the
  // label beside it always says what a click does there; the ring marks the ground. Over a name in
  // the sky its own label stays (below).
  let frame = 0;
  let overName = false;
  // What is written in the park (a name, a card's way, a contact) under a point of the screen: with the
  // pointer taken, the middle of the screen clicks it as the hand would.
  const written = (x, y) => document.elementsFromPoint(x, y).find((node) => node.closest('.anchors') && node.matches('button, a, [data-zone]'));
  const point = () => {
    const at = world.controls.pointer();
    if (!at || world.rig.mode !== 'walk') {
      ring.visible = false;
      if (!overName) say('');
      return;
    }
    if (frame++ % 3) return;
    const text = world.controls.locked() && written(at.x, at.y);
    if (text) {
      ring.visible = false;
      say(`${verb()}: ${text.textContent.trim()}`);
      return;
    }
    const { work, thing, ground } = pick(at.x, at.y);
    $('.park').classList.toggle('is-over', Boolean(work || thing));
    const goal = ground && reach(ground);
    ring.visible = Boolean(goal);
    if (goal) ring.position.copy(ground.point).setY(ground.point.y + 0.04);
    const title = work && works[work.id].title;
    if (world.state.route.length && (work || goal)) say(`${verb()} per fermarti`);
    else if (work) say(work === front() ? `${verb()} per aprire: ${title}` : `${verb()} per andare a: ${title}`);
    else if (goal) say(goal.whole ? `${verb()} per andare qui` : `${verb()} per avvicinarti`);
    else say('');
  };

  let goal;
  // With the pointer free, the hand held at the left or right edge of the scene turns the look that
  // way, faster the nearer the edge, and stops as soon as it leaves the band: 900 units of the mouse's
  // movement a second at the very edge, about 45 degrees.
  const EDGE = 0.1;
  const EDGE_PACE = 900;
  world.add({
    update(dt) {
      const hand = !world.controls.locked() && world.rig.mode === 'walk' && world.controls.pointer();
      if (hand) {
        const side = hand.x / innerWidth;
        const push = side < EDGE ? side / EDGE - 1 : side > 1 - EDGE ? (side - 1) / EDGE + 1 : 0;
        if (push) world.controls.aim(push * EDGE_PACE * dt, 0);
        edges[0]?.classList.toggle('is-on', push < 0);
        edges[1]?.classList.toggle('is-on', push > 0);
      } else for (const edge of edges) edge.classList.remove('is-on');
      if (goal && !world.state.route.length) goal = undefined;
      goalRing.visible = Boolean(goal);
      if (goal) goalRing.position.set(goal.x, goal.y + 0.05, goal.z);
      world.controls.allow(world.rig.mode === 'walk' && $('.threshold').hidden && !story.work && !leaning());
      // The light of the sun fades out down to the far edge of the sea of clouds as high as it is seen
      // from the eyes (js/world/sky.js): seen from above too, where that edge is far lower, the sky
      // meets the sea without a line (the arrival sets it itself while it is on).
      if ($('.threshold').hidden) world.land.sky.material.uniforms.uEdge.value = -(world.camera.position.y + 95) / 1500;
      keep();
      anchors.update();
      point();
      if (!arriving) return;
      // On the island of the stop one is going to, the look turns to it while one still walks; once
      // there, it is framed.
      const { stop } = arriving;
      const there = !world.moving();
      if (!arriving.turned && stop.island === world.here() && !world.state.path && !world.state.route.some((step) => step.path)) {
        arriving.turned = true;
        faceStop(stop);
      }
      if (!there) return;
      arriving = undefined;
      if (stop.island === world.here()) faceStop(stop);
    },
  });
  // Come to an island by a jump («I mondi», a name in the sky): «Avanti» goes on from there.
  document.addEventListener('travel:arrived', () => {
    at = -1;
    faceStop(stops[position()]);
  });
  $('.anchors').addEventListener('pointerover', (event) => {
    const name = event.pointerType === 'mouse' && event.target.closest('.zone-name');
    if (!name) return;
    overName = true;
    say(`${verb()} per andare ${toward(name.dataset.zone, name.textContent)}`);
  });
  $('.anchors').addEventListener('pointerout', (event) => {
    if (!event.target.closest('.zone-name')) return;
    overName = false;
    say('');
  });
  // Room kept for the buttons at the top and for the travel bar and the words at the start at the
  // foot; read every frame, as they come and go.
  const keep = () => {
    // Only what is laid out on the screen: one not shown (the guide, seen from above) has no top.
    const low = [$('.travel__bar'), hint, guide].filter((node) => node && !node.hidden && !node.classList.contains('is-gone') && node.getClientRects().length).map((node) => node.getBoundingClientRect().top);
    anchors.keep({
      top: $('.hud').getBoundingClientRect().bottom + 8,
      bottom: low.length ? innerHeight - Math.min(...low) + 8 : 8,
    });
  };
  addEventListener('resize', () => anchors.remeasure());
  hint.textContent = `Premi Avanti, oppure ${verb().toLowerCase()} dove vuoi andare`;
  // The keys, said always, in a corner: the mode on top, then one line for each thing, the key in bold.
  const GUIDE = {
    free: world.controls.aims()
      ? ['Modalità semplice', [['Clic', 'vai lì'], ['Bordi', 'gira'], ['W A S D', 'cammina'], ['Maiusc', 'corri'], ['Q', 'modalità gioco']]]
      : ['Comandi', [['Clic', 'vai lì'], ['Trascina', 'gira'], ['W A S D', 'cammina'], ['Maiusc', 'corri']]],
    aiming: ['Modalità gioco', [['Mouse', 'guarda'], ['Clic', 'vai dove guardi'], ['W A S D', 'cammina'], ['Maiusc', 'corri'], ['Q', 'modalità semplice']]],
    touch: [undefined, [['Tocca', 'vai lì'], ['Trascina', 'gira']]],
  };
  const guide = element('div', { className: 'guide' });
  const tell = ([title, lines]) => guide.replaceChildren(
    ...(title ? [element('p', { className: 'guide__title', textContent: title })] : []),
    ...lines.map(([key, text]) => element('p', { className: 'guide__line' }, [element('strong', { textContent: key }), element('span', { textContent: text })])),
  );
  tell(verb() === 'Tocca' ? GUIDE.touch : GUIDE.free);
  document.body.append(guide);
  // Where the hand turns the look, said on the spot at both edges, large and plain (a mouse only): an
  // arrow and what to do, lit while the hand is there.
  const edges = verb() === 'Clicca' && world.controls.aims() ? ['left', 'right'].map((side) => element('p', { className: `edge edge--${side}`, ariaHidden: 'true' }, [element('span', { className: 'edge__arrow', textContent: side === 'left' ? '‹' : '›' }), element('span', { textContent: 'Porta qui il puntatore per girare' })])) : [];
  document.body.append(...edges);
  // Before everything already asked for: on an island with works, the covers near; then the
  // cut-outs of the island one is on, small; then the covers if they have not come first, and the
  // rest at its size.
  unveil = () => ahead(() => {
    const works = plan.works.some((spot) => spot.island === here.index);
    if (works) exhibits.island(here);
    park.load(here.index, 'small');
    if (!works) exhibits.island(here);
    park.island(here);
  });
  world.on({
    // Pictures are fetched for the island one is on and its neighbours, once past the door.
    island(island) {
      here = island;
      if ($('.threshold').hidden) unveil();
      if (story.work || !$('.threshold').hidden) return;
      history.replaceState(null, '', island.index === 0 ? location.pathname + location.search : `#${island.zones[0].id}`);
    },
    // A slow machine: the park goes the light way; too slow even so, the list of the works is the
    // page, with a way back to the park.
    light(on) {
      park.light(on);
      exhibits.light(on);
    },
    crawl() {
      world.pause(true);
      showList();
    },
    // A swipe: a step of the walk.
    step: (way) => advance(way),
    // The mouse taken as the look, or given back: the mark in the middle and the guide say which.
    aim(on) {
      document.documentElement.classList.toggle('is-aiming', on);
      tell(on ? GUIDE.aiming : GUIDE.free);
      if (on) hint.classList.add('is-gone');
    },
    // Walking by oneself with the wheel or a drag: «Avanti» goes on from where one gets to.
    wander() {
      arriving = undefined;
      at = -1;
      hint.classList.add('is-gone');
    },
    // One click, one obvious thing: a work near opens, one far is walked to and framed, a thing of the
    // park answers, the ground or a stone is walked to (with rings where it was touched), the sky takes
    // a few steps ahead. On the way somewhere, the walk turns to the new place without stopping.
    tap(x, y) {
      if (world.rig.mode !== 'walk') return;
      hint.classList.add('is-gone');
      const text = world.controls.locked() && written(x, y);
      if (text) return text.click();
      // On the way somewhere (a click or «Avanti»), a click stops there, and does nothing else.
      if (world.state.route.length) {
        world.stop();
        arriving = undefined;
        at = -1;
        return;
      }
      const { work, thing, ground } = pick(x, y);
      if (work) {
        sound.play('tap');
        if (work === front() || Math.hypot(world.camera.position.x - work.x, world.camera.position.z - work.z) < NEAR_ENOUGH) open(work.id, { x, y });
        else visit(stops.findIndex((stop) => stop.work === work));
        return;
      }
      arriving = undefined;
      at = -1;
      if (thing) {
        if (park.touch(thing)) sound.play('tap');
      } else if (ground) {
        const to = reach(ground);
        if (!to) return;
        sound.play('drop');
        if (to.path) {
          world.goAlong(to.path, to.to);
          const at = to.path.curve.getPointAt(to.to / to.path.length);
          goal = { x: at.x, y: at.y, z: at.z };
        } else {
          world.land.ripple(to.x, to.z);
          world.goTo(to.island, to.x, to.z);
          goal = { x: to.x, y: ground.point.y, z: to.z };
        }
      }
    },
  });
  // The door opens when the first island is drawn, in its light pictures (tools/build-light.py).
  // Then, while the door is read, the same sharper and what is near; once in, each island change
  // asks for what comes near and lets go what is far.
  return Promise.all([park.load(0, 'light'), exhibits.load(0)]);
}

addEventListener('keydown', (event) => {
  if (!story || (world && !$('.threshold').hidden)) return;
  if (event.key === 'Escape') {
    if (world?.rig.mode === 'above') fly(false);
    else if (story.work) close();
    else if (world?.state.route.length) {
      world.stop();
      arriving = undefined;
      at = -1;
    }
    return;
  }
  if ((event.key === 'q' || event.key === 'Q') && world) {
    if (world.controls.locked()) world.controls.unlock();
    else world.controls.lock();
    return;
  }
  if (story.work) {
    if (story.key(event)) event.preventDefault();
    return;
  }
  if (!world) return;
  if (event.key === 'm' || event.key === 'M') {
    fly(world.rig.mode !== 'above');
    return;
  }
  if (event.target.closest?.('input, .list') || world.rig.mode !== 'walk') return;
  // Space only jumps on the spot, whatever has the focus: pressed by mistake it takes nobody anywhere.
  if (event.key === ' ') {
    event.preventDefault();
    world.jump();
    return;
  }
  // The walking keys work with a button of the bar still in focus; Enter presses that button.
  if (world.controls.key(event, true)) {
    event.preventDefault();
    world.stop();
    arriving = undefined;
    at = -1;
  }
  else if (event.target.closest?.('a, button')) return;
  else if (event.key === 'Enter' && front()) open(front().id);
  else if (event.key === 'Enter') {
    event.preventDefault();
    advance();
  }
});
addEventListener('keyup', (event) => {
  // A button in focus would be pressed by Space as the key comes up: in the park it is not.
  if (event.key === ' ' && world?.rig.mode === 'walk' && !story.work && !event.target.closest?.('input, .list')) event.preventDefault();
  world?.controls.key(event, false);
});

// The name in the corner: back to the start of the site, the crossroads, not across the islands; a
// short veil hides the change (none without motion).
$('.brand').addEventListener('click', async (event) => {
  event.preventDefault();
  if (!world || !$('.threshold').hidden) return;
  close();
  await chain;
  const veil = !reducedMotion.matches;
  if (veil) {
    document.documentElement.classList.add('is-veiled');
    await new Promise((done) => setTimeout(done, 260));
  }
  above.setAttribute('aria-pressed', 'false');
  world.place(plan.landing, plan.landing.start);
  history.replaceState(null, '', location.pathname + location.search);
  threshold.toFork();
  document.documentElement.classList.remove('is-veiled');
});

let parkIn = false;
let soundWanted;
const threshold = createThreshold($('.threshold'), {
  // The music and the sounds are files the size of the park: asked for on a tap before the park has
  // come, they wait for it, so as not to take the line it comes on.
  onSound(on) {
    if (parkIn) sound.begin(on);
    else soundWanted = on;
  },
  onArrive() {
    sound.play('drop');
    const target = read();
    if (target.work) {
      history.replaceState(null, '', `#${works[target.work].chapter}`);
      history.pushState({ work: target.work }, '', `#lavoro/${target.work}`);
      run(target);
    }
    hint.hidden = false;
    unveil();
  },
});

// The pictures listed by img/sprites/manifest.json, in the shape the park reads.
const library = (manifest) => Object.fromEntries(Object.entries(manifest).map(([id, entry]) => [id, {
  w: entry.larghezza,
  h: entry.altezza,
  metres: entry.altezza_m,
  lift: entry.sospesa_m ?? 0,
  // The planets of the sky have no foot to stand on.
  anchor: entry.appoggio && [entry.appoggio.x, 1 - entry.appoggio.y],
  large: { file: `img/sprites/${entry.file}` },
  small: { file: `img/sprites/${entry.file_1024}` },
  light: { file: `img/sprites-light/${id}.webp` },
}]));

// The arrival: the pictures of its few things, the renderer and the eyes the park will take over.
const [pictures, manifest] = await Promise.all([json('img/park/park.json'), json('img/sprites/manifest.json')]);
const sprites = library(manifest);
const things = { portal: sprites.siti, cloud: pictures['nuvola-2'], islet: sprites['isola-parco'] };
let eyes;
try {
  // The sharpness the park starts from (world.js): a step of 1.5, 1.25 or 1, within the screen's own
  // density and about 2.6 million pixels.
  const fits = [1.5, 1.25, 1].find((ratio) => ratio <= Math.min(devicePixelRatio, Math.sqrt(2.6e6 / (innerWidth * innerHeight)))) ?? 1;
  eyes = { renderer: new THREE.WebGLRenderer({ canvas: $('.park'), antialias: true, powerPreference: 'high-performance' }), camera: new THREE.PerspectiveCamera(60, 1, 0.1, 2000) };
  eyes.renderer.setPixelRatio(fits);
} catch (error) {
  console.warn(error);
}
// Where the walk begins, from the shape of the park alone (the islands and their paths do not depend
// on the works): at the first island, looking along the way to its path out (world.js, place). An
// address that asks for a place or a work waits for the park, as it needs the works to be found.
// #parco: the park chosen already on the page of all the works; #bivio: straight to the crossroads.
const comeFor = { '#parco': 'park', '#bivio': 'fork' }[location.hash];
if (comeFor) history.replaceState(null, '', location.pathname + location.search);
const asked = WORK.test(location.hash) || ZONE.test(location.hash);
if (eyes && !asked) {
  const outline = planPark({ chapters: [] }, {});
  const { landing } = outline;
  const toward = mouth(outline, landing, landing.out);
  const { start } = landing;
  threshold.start({ ...eyes, state: { x: start.x, y: landing.centre.y, z: start.z, heading: Math.atan2(toward.z - start.z, toward.x - start.x), pitch: 0.06 } }, things);
  if (comeFor === 'park') threshold.straight();
  else if (comeFor === 'fork') threshold.toFork();
}

// The park, during the way down; the line under «Entra nel parco» says how far it has come.
threshold.progress(0.1);
await loadPark();
threshold.progress(0.35);
const [data, texts] = await Promise.all([json('data/works.json'), json('data/racconto.json')]);
threshold.progress(0.6);
setUp(data, texts);
let loaded;
if (eyes) {
  try {
    loaded = build(texts, pictures, sprites, eyes);
  } catch (error) {
    console.warn(error);
  }
}
if (world) {
  if (asked) {
    // The way down from the sky ends where the visit was asked to begin.
    const target = read();
    if (target.work) world.place(plan.islands[workSpot(target.work).island]);
    else if (target.zone) world.place(target.zone);
    threshold.start({ ...eyes, state: world.state }, things);
  }
  threshold.attach(world);
  threshold.progress(0.75);
  // Hook of the drawing (world.js): one frame drawn now, as the arrival goes on, so that nothing is
  // prepared when the park first shows.
  world.warm();
  // The bar of the visit, with its look, once the park is there.
  document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `css/travel.css?v=${version}` }));
  import(`./travel.js?v=${version}`);
  // The first island in its light pictures makes the park ready to enter; till then the line goes on
  // with each picture that comes (how many there are is not known ahead, so it only nears its end).
  let come = 0;
  const pictured = new PerformanceObserver((list) => {
    come += list.getEntries().filter((entry) => /\.webp/.test(entry.name)).length;
    threshold.progress(0.75 + (0.25 * come) / (come + 8));
  });
  pictured.observe({ type: 'resource' });
  // Then, before anything else, the same sharper and what is near.
  const ready = () => {
    pictured.disconnect();
    parkIn = true;
    if (soundWanted !== undefined) sound.begin(soundWanted);
    threshold.parkReady();
    here ??= plan.landing;
    unveil();
  };
  loaded.then(ready, (error) => {
    console.warn(error);
    ready();
  });
} else {
  // Without WebGL a work asked for opens closely; otherwise the page of all the works is the way in.
  const target = read();
  if (target.work) run(target);
  else location.replace('veloce/');
}
