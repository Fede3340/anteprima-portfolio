// The written things of the park: the name of each island floating over it when seen from elsewhere,
// and the cards of Chi siamo, Che cosa facciamo, Campagne and Contatti over their sculptures. From above, the
// names become the way to the islands.
import * as THREE from 'three';
import { element } from '../media.js';
import { MOODS } from './layout.js';
import { contacts, ways } from '../rimandi.js';

const NAME_NEAR = 120;
const CARD_NEAR = 11;

function card(zone, texts, works, { plan, onZone, onWork }) {
  const title = element('h2', { textContent: texts[zone.card].title ?? zone.title });
  if (zone.card === 'who') return [title, element('p', { textContent: texts.who.text })];
  if (zone.card === 'services') {
    const line = texts.services.items.find((item) => item.stage === 'google')?.line;
    return [title, ways(plan.zones.filter((each) => each.works.length).map((each) => ({ title: each.title, stage: each.id, accent: MOODS[each.island.id].accent, line: each.id === 'google' ? line : undefined })), { go: onZone, light: true })];
  }
  if (zone.card === 'google') {
    const go = element('button', { className: 'card__go', type: 'button', textContent: works[texts.google.work].title });
    go.addEventListener('click', () => onWork(texts.google.work));
    return [title, element('ul', { className: 'card__facts' }, texts.google.facts.map((fact) => element('li', { textContent: fact }))), go];
  }
  return [title, contacts(texts.contact.people)];
}

export function createSigns({ plan, texts, works, anchors, rig, state, camera, onZone, onWork }) {
  const name = (title, id, island, position, visible, className = 'zone-name') => {
    // A real button, reached with Tab too while it shows; before the name a dot in the island's colour,
    // the colour of the stones that lead there, ringed in the colour of the text.
    const node = element('button', { className, type: 'button', textContent: title });
    node.prepend(element('span', { ariaHidden: 'true', style: `display:inline-block;width:0.6em;height:0.6em;margin-right:0.4em;border-radius:50%;vertical-align:0.05em;background:${MOODS[island.id].accent};box-shadow:0 0 0 2px currentColor` }));
    node.dataset.zone = id;
    node.addEventListener('click', () => onZone(id));
    anchors.add(node, position, { visible, rank: 1 });
  };
  const away = (point) => Math.hypot(camera.position.x - point.x, camera.position.z - point.z);
  for (const island of plan.islands) {
    const [first] = island.zones;
    // High in the sky over the island, clear of what stands on it.
    const over = island.centre.clone().setY(island.centre.y + 11);
    // Seen from another island or from the path, the name floats over the island; on it, it goes.
    name(first.title, first.id, island, over, () => rig.mode === 'walk' && state.island !== island && away(over) < NAME_NEAR);
    name(first.title, first.id, island, island.centre, () => rig.mode === 'above', 'zone-name zone-name--above');
  }
  for (const zone of plan.zones.filter((each) => each.card)) {
    // Held over the sculpture of the place, in sight while one stands on its island near it.
    const over = new THREE.Vector3(zone.mark.x, zone.mark.y + 3.6, zone.mark.z);
    anchors.add(element('div', { className: 'card' }, card(zone, texts, works, { plan, onZone, onWork })), over, {
      visible: () => rig.mode === 'walk' && state.island === zone.island && away(over) < CARD_NEAR,
    });
  }
}
