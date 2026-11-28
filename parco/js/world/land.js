// Sky, the sea of clouds far below, the islands' ground and the stones of the paths between them. The
// ground of an island is a soft white floor, a little uneven, with a very fine felt; its rim and its
// underside are clouds (see park.js). The stones are thick round plaster discs hanging in the sky.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { instances } from './instances.js';
import { tones } from './grade.js';
import { MOODS, mouth } from './layout.js';
import { loadTexture } from './textures.js';

// The haze far away, light blue, and the sea of clouds under it.
export const HAZE = '#cfe3f6';
const RIPPLES = 6;

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// The island under a point, if any.
export function islandAt(plan, x, z) {
  return plan.islands.find((island) => Math.hypot(x - island.centre.x, z - island.centre.z) < island.radius);
}

// Low soft billows of the cloud floor.
const bump = (x, z) => 0.5 * Math.sin(x * 0.42 + 1.3) * Math.cos(z * 0.36) + 0.22 * Math.sin(x * 0.9 + z * 0.75) + 0.08 * Math.cos(x * 2.1 - z * 1.7);

// The height of the floor of an island or islet at a point (by default the nearest): a little uneven,
// curving down at the rim; around a pond it levels into a low rim and sinks under the water.
export function heightAt(plan, x, z, island = islandAt(plan, x, z) ?? [...plan.islands, ...plan.islets].reduce((a, b) => (Math.hypot(x - a.centre.x, z - a.centre.z) < Math.hypot(x - b.centre.x, z - b.centre.z) ? a : b))) {
  const r = Math.hypot(x - island.centre.x, z - island.centre.z);
  const edge = Math.max(0, r - (island.radius - 2));
  const y = island.centre.y + bump(x, z) * (1 - smooth(island.radius - 3, island.radius, r)) - edge * edge * 0.25;
  const pond = plan.ponds.find((each) => each.island === island);
  if (!pond) return y;
  const d = Math.hypot(x - pond.x, z - pond.z);
  const bowl = pond.level + 0.14 - 0.55 * (1 - smooth(pond.r - 0.7, pond.r + 0.2, d));
  return y + (bowl - y) * (1 - smooth(pond.r + 0.4, pond.r + 2.6, d));
}

export function createSky() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    fog: false,
    uniforms: { top: { value: new THREE.Color('#7fbdf1') }, horizon: { value: new THREE.Color(HAZE) } },
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        // On the far plane, drawn after everything else: only where nothing else is.
        gl_Position.z = gl_Position.w;
      }`,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 horizon;
      varying vec3 vDirection;
      void main() {
        gl_FragColor = vec4(mix(horizon, top, smoothstep(-0.05, 0.4, vDirection.y)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), material);
  sky.renderOrder = 10;
  sky.frustumCulled = false;
  return sky;
}

const NOISE = `
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }`;

// The sea of clouds far below: white billows with patches of blue between them, drifting, over broad
// low swells, so that from above it is soft and not a flat sheet.
const SWELL = `
  float swell(vec2 p) {
    return (sin(p.x * 0.017 + 1.3) * cos(p.y * 0.014) * 0.6 + sin((p.x - p.y) * 0.009) * 0.4) * 9.0;
  }`;
function createSea() {
  const material = new THREE.ShaderMaterial({
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uTime: { value: 0 },
      uCloud: { value: new THREE.Color('#f4f8fd') },
      uGap: { value: new THREE.Color('#5f93d3') },
    }]),
    vertexShader: `
      varying vec2 vAt;
      #include <fog_pars_vertex>
      ${SWELL}
      void main() {
        vAt = position.xy;
        vec4 mvPosition = modelViewMatrix * vec4(position.xy, swell(position.xy), 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uCloud, uGap;
      varying vec2 vAt;
      #include <fog_pars_fragment>
      ${NOISE}
      ${SWELL}
      void main() {
        vec2 at = vAt * 0.012 + vec2(uTime * 0.004, 0.0);
        float n = noise(at) * 0.6 + noise(at * 2.7) * 0.3 + noise(at * 7.0) * 0.1;
        float cloud = smoothstep(0.38, 0.62, n);
        // The swells lit from above and a little aside.
        float h = swell(vAt);
        vec3 normal = normalize(vec3(h - swell(vAt + vec2(4.0, 0.0)), 4.0, h - swell(vAt + vec2(0.0, 4.0))));
        float lit = mix(0.84, 1.04, clamp(dot(normal, normalize(vec3(-0.5, 1.0, 0.4))), 0.0, 1.0));
        gl_FragColor = vec4(mix(uGap, uCloud, cloud) * mix(0.86, 1.0, noise(at * 9.0)) * lit, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const sea = new THREE.Mesh(new THREE.RingGeometry(0, 1500, 96, 48), material);
  sea.rotation.x = -Math.PI / 2;
  sea.position.y = -95;
  sea.userData.sea = true;
  return sea;
}

// The floor of an island, as a disc of rings so that the rim can curve down.
// rim: for each point, how far towards the rim it is (0 in the middle, 1 at the rim).
function createFloor(plan, island) {
  const positions = [];
  const rims = [];
  const index = [];
  // Finer where a pond sinks into the floor; coarser on the small islets.
  const rings = Math.round(island.radius * (plan.ponds.some((pond) => pond.island === island) ? 2.1 : 1.4));
  const around = island.radius > 8 ? 96 : 48;
  for (let ring = 0; ring <= rings; ring++) {
    const r = (ring / rings) * island.radius;
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      const x = island.centre.x + Math.cos(a) * r;
      const z = island.centre.z + Math.sin(a) * r;
      positions.push(x, heightAt(plan, x, z, island), z);
      rims.push(r / island.radius);
      if (!ring) continue;
      const here = ring * around + i;
      const next = ring * around + ((i + 1) % around);
      index.push(here - around, next, here, here - around, next - around, next);
    }
  }
  const floor = new THREE.BufferGeometry();
  floor.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  floor.setAttribute('rim', new THREE.Float32BufferAttribute(rims, 1));
  floor.setIndex(index);
  floor.computeVertexNormals();
  return floor;
}

// The way on each island, the clearest line of the place: strokes of light peach paint from where one
// arrives to where the next path leaves and a few steps towards the works; in the island's own colour
// (MOODS) on its last stretch, from where the path comes in to where one arrives, like the stones of the
// path that brings one there. Each stroke is a ribbon laid on the floor and painted with a real stroke
// of a brush, as wide as the ribbon: its start, its body laid again and again along it at its own
// length (never stretched), its end.
const WAY_WIDTH = 1.5;
// Over the floor, and drawn over it where the ribbon dips under a bump between two of its corners.
const WAY_LIFT = 0.05;
const WAY_STEP = 0.5;
const WAY_PICTURES = { start: 'img/park/pennellata-attacco.webp', body: 'img/park/pennellata-corpo.webp', end: 'img/park/pennellata-coda.webp' };
const accentOf = (island) => MOODS[island.id].accent;
// The two ends of the way through the whole park, where a brush lies (park.js): its first stroke
// begins four metres ahead of where the visit begins, in the first look; on its last one, where the
// path back to the first island leaves the last, the brush lies on the dry end, clear of the rim and
// of the stones.
export function wayEnds(plan) {
  const first = plan.landing;
  const leave = mouth(plan, first, first.out);
  const d = Math.hypot(leave.x - first.start.x, leave.z - first.start.z);
  const begin = { x: first.start.x + ((leave.x - first.start.x) / d) * 4, z: first.start.z + ((leave.z - first.start.z) / d) * 4 };
  const last = plan.islands.at(-1);
  const leaveLast = mouth(plan, last, last.out);
  const e = Math.hypot(leaveLast.x - last.arrival.x, leaveLast.z - last.arrival.z);
  return { begin, end: { x: leaveLast.x - ((leaveLast.x - last.arrival.x) / e) * 2.8, z: leaveLast.z - ((leaveLast.z - last.arrival.z) / e) * 2.8 } };
}
// [from, to, colour, metres it runs on past to] of every stroke, the islands' own stretches last, so
// that they lie over the others where they meet. A stroke that ends where another begins runs a metre
// on, so that its dry end lies over the other's start.
function strokes(plan) {
  const peach = [];
  const own = [];
  for (const island of plan.islands) {
    const here = island.arrival;
    const out = mouth(plan, island, island.out);
    // On the first island, two strokes: the second begins where the brush lies.
    if (island === plan.landing) {
      const { begin } = wayEnds(plan);
      peach.push([here, begin, 1], [begin, out, 0]);
    } else peach.push([here, out, 0]);
    const works = plan.works.filter((work) => work.island === island.index);
    if (works.length) {
      const x = works.reduce((sum, work) => sum + work.x, 0) / works.length;
      const z = works.reduce((sum, work) => sum + work.z, 0) / works.length;
      peach.push([here, { x: here.x + (x - here.x) * 0.6, z: here.z + (z - here.z) * 0.6 }, 0]);
    }
    own.push([mouth(plan, island, island.in), here, accentOf(island), 1]);
  }
  return [...peach.map(([a, b, on]) => [a, b, '#ffffff', on]), ...own];
}
// The paint: the picture's own colour in the light of the hour (its lit tone), where a white copy
// keeps the peach of the paint and a coloured one takes its colour at the paint's lightness. The
// pictures come premultiplied and undecoded (textures.js), so that the dark of their clear pixels
// never rims the edge: back to their colour first.
function paint(map) {
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLit = tones.uLit;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uLit;')
      .replace('#include <color_fragment>', `diffuseColor.rgb /= max(sampledDiffuseColor.a, 0.004);
        diffuseColor.rgb *= diffuseColor.rgb;
        vec3 paintLuma = vec3(0.2126, 0.7152, 0.0722);
        if (vColor.r + vColor.g + vColor.b < 2.99) diffuseColor.rgb = min(vec3(1.0), vColor.rgb * dot(diffuseColor.rgb, paintLuma) / max(dot(vColor.rgb, paintLuma), 0.01));
        diffuseColor.rgb *= uLit;`);
  };
  return material;
}
// The ribbons of the way, empty until their three pictures arrive (they are small); then the start of
// every stroke, the body and the end, each one mesh for the whole park.
function createWay(plan) {
  const object = new THREE.Group();
  const lines = strokes(plan);
  const names = Object.keys(WAY_PICTURES);
  Promise.all(names.map((name) => loadTexture(WAY_PICTURES[name], undefined, { cutOut: true, repeat: name === 'body' }))).then((pictures) => {
    // The length on the ground of each picture, at the width of the way.
    const lengths = pictures.map((picture) => (WAY_WIDTH * picture.image.width) / picture.image.height);
    const parts = names.map(() => ({ positions: [], uvs: [], colours: [], index: [] }));
    const colour = new THREE.Color();
    // A piece of the ribbon from `from` to `to` metres along the stroke a→b, its picture running from
    // u0 to u1 along it.
    const lay = (part, a, b, from, to, u0, u1) => {
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const dx = (b.x - a.x) / length;
      const dz = (b.z - a.z) / length;
      const steps = Math.max(1, Math.ceil((to - from) / WAY_STEP));
      const first = part.positions.length / 3;
      for (let i = 0; i <= steps; i++) {
        const s = from + ((to - from) * i) / steps;
        for (let j = 0; j <= 2; j++) {
          const side = (j / 2 - 0.5) * WAY_WIDTH;
          const x = a.x + dx * s - dz * side;
          const z = a.z + dz * s + dx * side;
          part.positions.push(x, heightAt(plan, x, z) + WAY_LIFT, z);
          part.uvs.push(u0 + ((u1 - u0) * i) / steps, j / 2);
          part.colours.push(colour.r, colour.g, colour.b);
        }
        if (!i) continue;
        for (let j = 0; j < 2; j++) {
          const here = first + i * 3 + j;
          part.index.push(here - 3, here, here + 1, here - 3, here + 1, here - 2);
        }
      }
    };
    for (const [a, b, hex, on] of lines) {
      colour.set(hex);
      const length = Math.hypot(b.x - a.x, b.z - a.z) + on;
      // A short stroke is all start and end, each shortened in proportion.
      const squeeze = Math.min(1, length / (lengths[0] + lengths[2]));
      const start = lengths[0] * squeeze;
      const end = length - lengths[2] * squeeze;
      lay(parts[0], a, b, 0, start, 0, 1);
      if (end > start) lay(parts[1], a, b, start, end, 0, (end - start) / lengths[1]);
      lay(parts[2], a, b, end, length, 0, 1);
    }
    parts.forEach((part, k) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.positions, 3));
      geometry.setAttribute('uv', new THREE.Float32BufferAttribute(part.uvs, 2));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(part.colours, 3));
      geometry.setIndex(part.index);
      const mesh = new THREE.Mesh(geometry, paint(pictures[k]));
      // Never in the way of a touch on the floor under it.
      mesh.raycast = () => {};
      object.add(mesh);
    });
  });
  return object;
}

// stones: the stones of the paths, each in the colour of its copy (the island it leads to). plain:
// without the felt, the billows of light, the shadows of the clouds and the rings, for slow machines.
function floorMaterial(uniforms, { stones = false, plain = false } = {}) {
  const material = new THREE.MeshLambertMaterial({ color: '#f2f6fc', emissive: '#2f3e58' });
  material.customProgramCacheKey = () => `floor-${stones}-${plain}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nattribute float rim;\nvarying float vRim;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;\nvRim = rim;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround;
        varying float vRim;
        uniform float uTime;
        uniform vec3 uLine;
        uniform vec4 uRipples[${RIPPLES}];
        ${NOISE}
        float line(float d, float pixels) {
          return 1.0 - smoothstep(pixels * 0.5, pixels * 0.5 + 1.0, abs(d) / max(fwidth(d), 1e-5));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 at = vGround.xz;
        // Towards the rim the floor turns away and darkens a little, so that its edge reads against
        // the sky and the clouds behind it (the tones of the hour make that darker cooler).
        vec3 colour = diffuseColor.rgb * (1.0 - 0.16 * smoothstep(0.72, 1.0, vRim));
        #ifndef PLAIN
        // A very fine felt, only where its grain is larger than a pixel; soft billows of light and shade.
        float felt = noise(at * 16.0) * 0.6 + noise(at * 45.0) * 0.4;
        float grain = 1.0 - smoothstep(0.03, 0.12, fwidth(at.x));
        colour *= (1.0 + (felt - 0.5) * 0.2 * grain) * mix(0.93, 1.04, noise(at * 0.35));
        // Shadows of the clouds going by.
        float cloud = noise(at * 0.045 + vec2(uTime * 0.015, uTime * 0.007));
        colour *= 1.0 - smoothstep(0.6, 0.74, cloud) * 0.16;
        #endif
        #ifdef STONES
        // A stone wears the colour of the island its path leads to (its instance colour), only here.
        colour /= max(vColor.rgb, vec3(0.01));
        #endif
        #ifndef PLAIN
        // Rings spreading from where the visitor touched.
        float touched = 0.0;
        for (int i = 0; i < ${RIPPLES}; i++) {
          float age = uTime - uRipples[i].z;
          touched += line(distance(at, uRipples[i].xy) - age * 2.6, 2.5) * max(0.0, 1.0 - age / 2.2);
        }
        colour = mix(colour, uLine, clamp(touched, 0.0, 1.0) * 0.8);
        #endif
        diffuseColor.rgb = colour;`)
      // The stone's colour after the tones of the hour (grade.js), which would take it back to white.
      .replace('#include <tonemapping_fragment>', `#ifdef STONES
        vec3 hueLuma = vec3(0.2126, 0.7152, 0.0722);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, min(vec3(1.0), vColor.rgb * (0.9 * dot(gl_FragColor.rgb, hueLuma) / max(dot(vColor.rgb, hueLuma), 0.01))), 0.92);
        #endif
        #include <tonemapping_fragment>`);
    const defines = [...(stones ? ['STONES'] : []), ...(plain ? ['PLAIN'] : [])];
    shader.fragmentShader = `${defines.map((name) => `#define ${name}\n`).join('')}${shader.fragmentShader}`;
  };
  return material;
}

// The stones of the given paths: thick round plaster discs with a soft edge, a little uneven.
// colourOf(path), if given: the colour of each path's stones.
export function createStones(paths, material = new THREE.MeshLambertMaterial({ color: '#edf2f9', emissive: '#6f82a3' }), colourOf) {
  // From the foot up to the middle of the top, so that the faces look outwards.
  // Closed underneath, and light there too: a stone overhead is plaster, not a grey disc.
  // Thick and soft: a rounded belly under a flat top, as in the pictures.
  const profile = [[0, -0.24], [0.5, -0.22], [0.78, -0.16], [0.94, -0.07], [1, 0.01], [0.97, 0.065], [0.9, 0.085], [0, 0.085]].map(([x, y]) => new THREE.Vector2(x, y));
  const template = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), material);
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const spots = paths.flatMap((path) => Array.from({ length: path.stones + 1 }, (_, i) => {
    const f = Math.abs(Math.sin((path.index * 31 + i) * 12.9898) * 43758.5453) % 1;
    const at = path.curve.getPointAt(i / path.stones);
    const size = 0.42 + f * 0.1;
    return { x: at.x, z: at.z, path, matrix: new THREE.Matrix4().compose(at, q.setFromAxisAngle(up, f * 6.28), new THREE.Vector3(size, 1, size)) };
  }));
  const drawn = instances(template, spots, { slices: 16 });
  if (colourOf) {
    const colour = new THREE.Color();
    drawn.each(template, (mesh, slot, index) => mesh.setColorAt(slot, colour.set(colourOf(spots[index].path))));
  }
  return drawn.drawn;
}

// The white of the billows and the soft blue of their folds.
const FOLD = new THREE.Color('#a9bbdb');
const PUFF = new THREE.Color('#ffffff');

// The belly of every island and islet: a closed mass under its whole floor, so that nothing is seen
// through it from below. Just under the rim it is a thin lid; deeper down it draws in, behind the
// cut-out sheets of cloud that make the island's outline (park.js), to a round bottom in billows, white
// above and the soft blue of the folds below. [distance from the middle as a share of the radius,
// depth under the centre in metres, more depth as a share of the radius].
const BELLY = [[0.97, 0.7, 0], [0.82, 1.05, 0], [0.7, 1.6, 0], [0.6, 1.6, 0.15], [0.42, 1.6, 0.33], [0.2, 1.6, 0.42], [0, 1.6, 0.45]];
function createBellies(list, light) {
  const parts = list.map((island) => {
    const R = island.radius;
    const profile = BELLY.map(([r, metres, share]) => new THREE.Vector2(r * R, -(metres + share * R))).reverse();
    const belly = new THREE.LatheGeometry(profile, light ? 24 : 48);
    const position = belly.attributes.position;
    const colours = new Float32Array(position.count * 3);
    const tint = new THREE.Color();
    const seed = island.index * 1.7;
    for (let v = 0; v < position.count; v++) {
      const x = position.getX(v);
      const y = position.getY(v);
      const z = position.getZ(v);
      const u = x / R;
      const w = z / R;
      const down = Math.min(1, -y / (1.6 + 0.45 * R));
      // Round swellings over the surface, growing towards the bottom.
      const lump = Math.max(0, Math.sin(u * 7 + seed) * Math.sin(w * 6 + seed * 1.3)) * 0.6 + Math.max(0, Math.sin((u + w) * 11 + seed * 2) * Math.sin((u - w) * 9 - down * 5)) * 0.4;
      const grow = 1 + lump * 0.22 * down;
      position.setXYZ(v, island.centre.x + x * grow, island.centre.y + y - lump * down * R * 0.08, island.centre.z + z * grow);
      tint.copy(PUFF).lerp(FOLD, Math.min(1, down * 0.8 + (1 - lump) * 0.2 * down)).toArray(colours, v * 3);
    }
    belly.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    belly.deleteAttribute('uv');
    belly.deleteAttribute('normal');
    // One normal where the turns meet (the bottom point, the seam), not one per turn.
    const joined = mergeVertices(belly);
    joined.computeVertexNormals();
    return joined.toNonIndexed();
  });
  return mergeGeometries(parts);
}

export function createGround(plan) {
  const uniforms = {
    uTime: { value: 0 },
    uLine: { value: new THREE.Color('#9cb6db') },
    uRipples: { value: Array.from({ length: RIPPLES }, () => new THREE.Vector4(0, 0, -99, 0)) },
  };
  const material = floorMaterial(uniforms);
  const floors = plan.islands.map((island) => {
    const floor = new THREE.Mesh(createFloor(plan, island), material);
    floor.userData.island = island;
    return floor;
  });
  const sea = createSea();
  // The stones of the paths wear the felt of the floor too.
  const plaster = floorMaterial(uniforms, { stones: true });
  plaster.color.set('#edf2f9');
  plaster.emissive.set('#6f82a3');
  const stones = createStones(plan.paths, plaster, (path) => accentOf(plan.islands[path.to]));
  // The bellies wear the felt of the floor; on the light way, plain and coarser.
  // Lit a little from within, as cloud is, so that from below it stays white and not grey.
  const felt = floorMaterial(uniforms);
  felt.vertexColors = true;
  felt.emissive.set('#7487a8');
  // The islets' floors go with the bodies: seen, never walked on nor touched.
  const tops = plan.islets.map((islet) => {
    const top = createFloor(plan, islet).toNonIndexed();
    top.deleteAttribute('rim');
    top.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(top.attributes.position.count * 3).fill(1), 3));
    return top;
  });
  const all = [...plan.islands, ...plan.islets];
  const bodies = new THREE.Mesh(mergeGeometries([createBellies(all, false), ...tops]), felt);
  // The paint of the way rides on the bodies, which are always drawn.
  bodies.add(createWay(plan));
  const shapes = { full: bodies.geometry, light: mergeGeometries([createBellies(all, true), ...tops]) };
  // The light way: the floor in its plain colour, the sea of clouds as one soft colour.
  const plain = { floor: floorMaterial(uniforms, { plain: true }), sea: new THREE.MeshBasicMaterial({ color: '#c9dcf2' }), bodies: new THREE.MeshLambertMaterial({ color: '#f2f6fc', emissive: '#7487a8', vertexColors: true }), shape: shapes.light };
  const full = { floor: material, sea: sea.material, bodies: felt, shape: shapes.full };
  let next = 0;
  return {
    floors,
    // The floor's own material (all floors share it), for whoever sets the light.
    floor: material,
    stones,
    sea,
    bodies,
    light(on) {
      const use = on ? plain : full;
      for (const floor of floors) floor.material = use.floor;
      sea.material = use.sea;
      bodies.material = use.bodies;
      bodies.geometry = use.shape;
    },
    update(time) {
      uniforms.uTime.value = time;
      full.sea.uniforms.uTime.value = time;
    },
    // Rings start where the ground was touched.
    ripple(x, z) {
      uniforms.uRipples.value[next].set(x, z, uniforms.uTime.value, 0);
      next = (next + 1) % RIPPLES;
    },
  };
}
