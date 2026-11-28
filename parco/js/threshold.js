// The arrival: the park itself, seen from high in the sky at dawn, under the name. The page is tall
// and scrolls as any page does; where it is scrolled to is the way down of the eyes (descend, in
// js/world/camera.js), followed with a short ease. Almost nothing is on the screen: the sky and the
// sun; two large clouds passing close on the way down; at the fork two things only, the portal of all
// the works on one page and an islet of the park in miniature. The page ends at the fork: from there
// either way is taken the same way, by touching it (the thing or its words), by dragging sideways
// towards it, or with the side arrows and Enter. Taking the park, the eyes go on down by themselves:
// the park, not drawn until then, comes out of the haze, little by little, to where the walk begins.
// «Indietro» from its first stop climbs back to the fork.
import * as THREE from 'three';
import { descend } from './world/camera.js';
import { SPACE } from './world/sky.js';
import { createSprite } from './world/sprites.js';

// Where the fork is, in shares of the way down: the end of the page.
const FORK = 0.5;
// The way from the fork to where the walk begins, once the park is taken (seconds).
const INTO_PARK = 2.4;
// A drag sideways that takes a way (pixels).
const DRAG = 50;
// How quickly the eyes follow the page (per second): within about a tenth of a second.
const EASE = 22;
// The two things of the fork, seen from the eyes there: metres ahead, to the right and down to their
// foot: side by side at the same height, the portal on the left, a little further on a tall screen
// so that both stay whole.
const SPOTS = {
  wide: { portal: [16, -4.4, 4.6], islet: [16, 4, 4.6] },
  tall: { portal: [25, -3.5, 7], islet: [25, 3.7, 7] },
};
const PORTAL_HEIGHT = 6;
// The islet: the park in miniature (img/sprites/isola-parco), a cloud with three trees, a pond and a
// stretch of path, in plaster as the portal is but in its own colours: green crowns and blue water
// against the night blue of the portal. Height in metres.
const ISLET = { height: 6.2 };
// The far edge of the sea of clouds, as low as it is seen from the eyes (js/world/land.js): its depth and
// reach in metres.
const SEA = { y: -95, reach: 1500 };
// The sky is space at the top, the dawn of the park by the time the park has come out of the haze.
const SPACE_SPAN = [0.25, 0.85];

// The two clouds passing close on the way down: share of the way, metres to the right and ahead of
// the way, height.
const CLOUDS = [[0.24, -13, 4, 13], [0.34, 15, 8, 11]];
// Past the fork the two things fade and the park comes out of the haze.
const FADE = [0.6, 0.7];
const PARK = 0.56;
// The page scrolled for a share of the way down: softly to a stop at the fork.
const shareOf = (scrolled) => FORK * (1 - (1 - scrolled) ** 2);
const THEME = { space: '#232c6e', park: '#95c8ee' };
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const { smoothstep } = THREE.MathUtils;

// The cut-outs of the arrival turned wholly to the eyes, up and down too (those of the park turn only
// round the vertical, sprites.js): seen from above or below on the way down they would shrink in
// height and look stretched.
const turned = new THREE.Matrix4();
const at3 = new THREE.Vector3();
const size = new THREE.Vector3();
function faceWholly(sprite, camera) {
  sprite.spots.forEach((spot, index) => {
    sprite.mesh.setMatrixAt(index, turned.compose(at3.set(spot.x, spot.y, spot.z), camera.quaternion, size.set(spot.height * sprite.aspect, spot.height, 1)));
  });
  sprite.mesh.instanceMatrix.needsUpdate = true;
  sprite.mesh.computeBoundingSphere();
}

// A cut-out faded to a share of itself: drawn see-through while it is not whole.
function fade(material, k) {
  material.opacity = k;
  const through = k < 1;
  if (material.transparent === through) return;
  material.transparent = through;
  material.alphaTest = through ? 0.01 : 0.5;
  material.needsUpdate = true;
}

export function createThreshold(root, { onSound, onArrive }) {
  const name = root.querySelector('.threshold__name');
  const works = root.querySelector('.threshold__lavori');
  const enter = root.querySelector('.threshold__entra');
  const avanti = root.querySelector('.threshold__avanti');
  const sound = root.querySelector('.threshold__sound');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  // The colour the browser gives its own bar: the sky of space over the arrival, the park's after it.
  const theme = document.querySelector('meta[name="theme-color"]');
  const heard = () => sound.getAttribute('aria-checked') === 'true';

  let world;
  let decor;
  let sun;
  let planets = [];
  // The share of the page scrolled, and of the page shown (it follows); past the fork the way the eyes
  // go by themselves into the park, or back up from it: { from, to, start } in shares of the way.
  let scrolled = 0;
  let shown = 0;
  let going;
  let swipe;
  let soundOn = false;
  let warmed = 0;
  let prepared = false;
  let warmedAt = performance.now();
  // In the colours of the screen, so that the programs prepared are those the screen will use.
  const unseen = new THREE.WebGLRenderTarget(1, 1, { colorSpace: THREE.SRGBColorSpace });
  const at = new THREE.Vector3();
  const look = new THREE.Vector3();
  const point = new THREE.Vector3();

  const room = () => root.scrollHeight - root.clientHeight;
  const read = () => {
    scrolled = Math.min(1, Math.max(0, root.scrollTop / (room() || 1)));
  };
  root.addEventListener('scroll', read, { passive: true });
  addEventListener('resize', () => {
    read();
    if (world && !root.hidden) place();
  });

  // «Avanti» and the sun scroll the page softly down to the fork; a gesture takes it back.
  const scrollTo = (share) => root.scrollTo({ top: share * room(), behavior: still.matches ? 'instant' : 'smooth' });
  const atFork = () => !going && scrolled > 0.98;
  // The two ways of the fork. The park: on down by itself. All the works: their page.
  const takePark = () => {
    if (!going) going = { from: shareOf(shown), to: 1, start: performance.now() };
  };
  const takeWorks = () => location.assign(works.href);

  // Sound may start only inside a tap or a key: the first one starts it, if it is wanted.
  const wake = () => {
    if (soundOn || !heard()) return;
    soundOn = true;
    onSound(true);
  };

  // A point seen from the eyes at a share of the way down: metres ahead, to the right, and down.
  function from(share, [ahead, right, below], out) {
    const { state } = world;
    descend(state, share, out, look);
    return out.set(out.x + Math.cos(state.heading) * ahead - Math.sin(state.heading) * right, out.y - below, out.z + Math.sin(state.heading) * ahead + Math.cos(state.heading) * right);
  }

  // The two things of the fork and the two clouds, placed along the way down to where the walk begins.
  function place() {
    const spots = SPOTS[innerWidth >= innerHeight ? 'wide' : 'tall'];
    from(FORK, spots.portal, at);
    Object.assign(decor.portal.spots[0], { x: at.x, y: at.y, z: at.z, height: PORTAL_HEIGHT });
    from(FORK, spots.islet, at);
    Object.assign(decor.islet.spots[0], { x: at.x, y: at.y, z: at.z, height: ISLET.height });
    CLOUDS.forEach(([share, right, ahead, height], index) => {
      from(share, [ahead, right, height * 0.45], at);
      Object.assign(decor.clouds.spots[index], { x: at.x, y: at.y, z: at.z, height });
    });
  }

  // A word held under a point of the sky, kept on the screen; seen only within its stretch of the way.
  function hold(node, x, y, z, seen) {
    point.set(x, y, z).project(world.camera);
    const width = node.offsetWidth / 2 + 16;
    const left = Math.min(innerWidth - width, Math.max(width, ((point.x + 1) / 2) * innerWidth));
    const top = Math.min(innerHeight - 120, ((1 - point.y) / 2) * innerHeight);
    node.style.transform = `translate(${left}px, ${top}px) translate(-50%, 0)`;
    const open = point.z < 1 ? seen : 0;
    node.style.opacity = String(open);
    node.style.visibility = open > 0.02 ? 'visible' : '';
    node.inert = open < 0.6;
  }

  // The sun of the sky on the screen, if it is in front.
  const sunOnScreen = () => {
    point.copy(sun.value).multiplyScalar(500).add(world.camera.position).project(world.camera);
    return point.z < 1 ? { x: ((point.x + 1) / 2) * innerWidth, y: ((1 - point.y) / 2) * innerHeight } : undefined;
  };

  // The park drawn once into a target nobody sees, from a little above where the walk begins; the
  // eyes are put back by the rig before the frame is drawn.
  function warm() {
    const { camera, renderer, scene } = world;
    descend(world.state, 0.8, camera.position, look);
    camera.lookAt(look);
    camera.updateMatrixWorld();
    camera.layers.mask = 3;
    renderer.setRenderTarget(unseen);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
  }

  // Each frame of the park while the arrival is on, after the light of the hour is set: the eyes
  // follow the page; before the fork only the sky and the things of the arrival are drawn (layer 1),
  // past it the haze of the hour (light.js) opens from nothing to its own reach, and the planets
  // come in with it. Without motion the way down is three stops, sky, fork, park, the change hidden by
  // a short fade.
  const stopOf = () => (scrolled < 0.5 ? 0 : 1);
  let fading = false;
  // Where on the way down the eyes are: following the page, or on their own way past the fork.
  function shareNow() {
    if (!going) return shareOf(shown);
    const t = still.matches ? 1 : Math.min(1, (performance.now() - going.start) / (INTO_PARK * 1000));
    const share = going.from + (going.to - going.from) * ease(t);
    if (t >= 1) {
      if (going.to === 1) arrive();
      going = undefined;
    }
    return share;
  }
  let share = 0;
  function update(dt) {
    if (still.matches) {
      if (stopOf() !== shown && !fading) {
        fading = true;
        root.classList.add('is-fading');
        setTimeout(() => {
          shown = stopOf();
          root.classList.remove('is-fading');
          fading = false;
        }, 250);
      }
    } else {
      shown += (scrolled - shown) * (1 - Math.exp(-dt * EASE));
      if (Math.abs(scrolled - shown) < 0.0005) shown = scrolled;
    }
    share = shareNow();
    world.rig.descent = share;
    // While the name is read and nothing moves, the park as it will come out of the haze is drawn
    // unseen a few times, once a second and a half: what it has made since it was ready (the near
    // pictures arrive later) is prepared then, and not in the frame where it first shows.
    if (share < 0.02 && warmed < 4 && performance.now() - warmedAt > 1500) {
      warmed++;
      warmedAt = performance.now();
      warm();
    }
    // Pictures that came later still change programs: on the way to the fork every program the park
    // needs is made in the background.
    if (!prepared && share > 0.3) {
      prepared = true;
      world.renderer.compileAsync(world.scene, world.camera).catch((error) => console.warn(error));
    }
    const park = smoothstep(share, PARK, 1);
    world.camera.layers.mask = park > 0 ? 3 : 2;
    const { fog } = world.scene;
    fog.near *= park;
    fog.far = Math.max(1, fog.far * park * park);
    // The planets are drawn on the arrival's layer too, unseen until the park comes: they arrive late,
    // and so their programs are made up here and not in the frame where they first show.
    for (const planet of planets) {
      planet.layers.enable(1);
      fade(planet.material, park);
    }
    // The two things come out of the haze on the way to the fork, and fade past it.
    const gone = smoothstep(share, 0.28, 0.38) * (1 - smoothstep(share, ...FADE));
    for (const mesh of [decor.portal.mesh, decor.islet.mesh]) {
      fade(mesh.material, gone);
      mesh.visible = gone > 0;
    }
    // Space up high, the dawn of the park lower down; the horizon (and the glow's soft end under it)
    // only as the park comes out of the haze.
    const sky = world.land.sky.material.uniforms;
    const space = 1 - smoothstep(share, ...SPACE_SPAN);
    sky.uSpace.value = space;
    // The light of the sun is round in space; before the park comes it already fades softly under the
    // far edge of the sea, where the haze's colour (space low down, while space still shows) meets it.
    sky.uCut.value = smoothstep(share, 0.4, PARK);
    sky.uEdge.value = -(world.camera.position.y - SEA.y) / SEA.reach;
    fog.color.lerp(SPACE.low, space);
    // Under the scene, where the browser's own bar has been, the page shows the colour of the haze, the
    // colour of the sky low down: no band shows while the bar comes and goes.
    document.documentElement.style.backgroundColor = `#${fog.color.getHexString()}`;
  }

  // After the eyes have moved: the name rising away, and the words under the two things of the fork.
  function frame() {
    const lift = smoothstep(share, 0, 0.1);
    name.style.transform = `translateY(${-lift * 18}vh)`;
    name.style.opacity = String(1 - lift);
    name.style.visibility = lift < 1 ? '' : 'hidden';
    document.documentElement.classList.toggle('is-named', lift >= 1);
    const seen = smoothstep(share, 0.45, 0.49) * (1 - smoothstep(share, 0.52, 0.56));
    root.classList.toggle('is-at-fork', atFork());
    const { portal, islet } = decor;
    hold(works, portal.spots[0].x, portal.spots[0].y - 0.6, portal.spots[0].z, seen);
    hold(enter, islet.spots[0].x, islet.spots[0].y - 0.6, islet.spots[0].z, seen);
  }

  function arrive() {
    root.hidden = true;
    decor.group.visible = false;
    world.camera.layers.set(0);
    const sky = world.land.sky.material.uniforms;
    sky.uSpace.value = 0;
    sky.uCut.value = 1;
    sky.uEdge.value = -0.07;
    document.documentElement.classList.remove('is-named');
    document.documentElement.style.backgroundColor = '';
    theme.content = THEME.park;
    world.rig.go('walk');
    onArrive();
  }

  // The sun pressed: a wave of light leaves it and the way goes down by itself to the fork. The
  // portal itself opens the page of all the works, as its name under it does.
  function wave(x, y) {
    if (still.matches) return;
    for (let i = 0; i < 3; i++) {
      const ring = document.createElement('span');
      ring.className = 'threshold__onda';
      Object.assign(ring.style, { left: `${x}px`, top: `${y}px`, animationDelay: `${i * 0.22}s` });
      ring.addEventListener('animationend', () => ring.remove());
      root.append(ring);
    }
  }
  const nearSun = (x, y) => {
    const spot = sun && scrolled < 0.98 && sunOnScreen();
    return spot && Math.hypot(spot.x - x, spot.y - y) < 56 ? spot : undefined;
  };
  root.addEventListener('click', (event) => {
    wake();
    if (!world || event.target.closest('a, button')) return;
    const spot = nearSun(event.clientX, event.clientY);
    if (spot) {
      wave(spot.x, spot.y);
      scrollTo(1);
    } else if (!works.inert && world.hit(event.clientX, event.clientY, [decor.portal.mesh])) takeWorks();
    else if (!enter.inert && world.hit(event.clientX, event.clientY, [decor.islet.mesh])) takePark();
  });
  // At the fork, a drag sideways takes the way it goes towards: left the portal, right the park.
  root.addEventListener('pointerdown', (event) => {
    swipe = atFork() && event.isPrimary ? { x: event.clientX, y: event.clientY } : undefined;
  }, { passive: true });
  root.addEventListener('pointerup', (event) => {
    if (!swipe || !event.isPrimary) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    swipe = undefined;
    if (Math.abs(dx) < DRAG || Math.abs(dx) < 1.5 * Math.abs(dy)) return;
    wake();
    if (dx < 0) takeWorks();
    else takePark();
  }, { passive: true });
  root.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'mouse') root.classList.toggle('is-over', Boolean(nearSun(event.clientX, event.clientY)));
  }, { passive: true });

  // Space is «Avanti» down to the fork (with Shift, back up); the up and down arrows and the page keys
  // scroll the page by themselves. At the fork the side arrows go to one way or the other, and Enter
  // takes it. On a button or a link Space and Enter are its own click; a key the park has taken (the
  // step back from its first stop) is not taken twice.
  addEventListener('keydown', (event) => {
    if (root.hidden || event.defaultPrevented) return;
    wake();
    if (atFork() && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      (event.key === 'ArrowLeft' ? works : enter).focus();
      return;
    }
    if (event.key !== ' ' || event.target.closest?.('a, button')) return;
    event.preventDefault();
    if (event.repeat) return;
    scrollTo(event.shiftKey ? 0 : 1);
  });

  avanti.addEventListener('click', () => scrollTo(1));
  enter.addEventListener('click', takePark);
  sound.addEventListener('click', () => {
    sound.setAttribute('aria-checked', String(!heard()));
    if (soundOn !== heard()) {
      soundOn = heard();
      onSound(soundOn);
    }
  });

  return {
    // The things of the arrival, made from the pictures of the park, out of the haze and on a layer of
    // their own.
    prepare(park, pictures) {
      world = park;
      const make = (entry, count = 1) => createSprite(entry, count, { renderer: world.renderer, fog: false });
      decor = { portal: make(pictures.portal), islet: make(pictures.islet), clouds: make(pictures.cloud, CLOUDS.length), group: new THREE.Group() };
      const sprites = [decor.portal, decor.islet, decor.clouds];
      // On the arrival's own layer, and on the first one too, where a touch looks for them.
      for (const { mesh } of sprites) {
        mesh.layers.enable(1);
        decor.group.add(mesh);
      }
      // The islet keeps the colours of its picture: of the tones of the hour (js/world/grade.js) only
      // the reading of a cut-out's picture, back to its own colour, is kept.
      const material = decor.islet.mesh.material;
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          #ifdef USE_MAP
          diffuseColor.rgb /= max(sampledDiffuseColor.a, 0.004);
          diffuseColor.rgb *= diffuseColor.rgb;
          #endif`);
      };
      material.customProgramCacheKey = () => 'cut-own-colours';
      material.needsUpdate = true;
      // The sky, and the lights, so that the light of the park is the same before and after the fork
      // (a change of lights would prepare every program of the park again, in one long frame).
      for (const thing of [world.land.sky, world.sky, world.sun]) thing.layers.enable(1);
      sun = world.land.sky.material.uniforms.uSun;
      place();
      world.add({
        object: decor.group,
        update(dt, time, state, camera) {
          if (root.hidden) return;
          planets = world.scene.children.filter((mesh) => mesh.userData.planet);
          update(dt);
          for (const sprite of sprites) faceWholly(sprite, camera);
        },
      });
      world.on({
        frame() {
          if (!root.hidden) frame();
        },
      });
      // The light pictures first, the sharper ones after them: none of them is seen before the way
      // down has begun, so the arrival does not wait for them.
      for (const sprite of sprites) {
        sprite.use('light');
        sprite.use('small');
      }
    },
    // The park is ready: high in the sky, the page may be scrolled.
    ready() {
      world.rig.go('arrive');
      world.start();
      // The light way, if this machine takes it, is in place now: its programs are prepared too, here,
      // and not in the frame where the park first comes out of the haze.
      world.camera.layers.mask = 3;
      world.renderer.compile(world.scene, world.camera);
      read();
      root.classList.add('is-ready');
      root.focus({ preventScroll: true });
    },
    // «Indietro» from the first stop: up from where the walk begins, back to the fork.
    back() {
      root.hidden = false;
      place();
      decor.group.visible = true;
      world.rig.go('arrive');
      root.scrollTop = room();
      read();
      shown = 1;
      going = { from: 1, to: FORK, start: performance.now() };
      theme.content = THEME.space;
      root.focus({ preventScroll: true });
    },
  };
}
