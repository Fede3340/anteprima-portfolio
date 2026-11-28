import { element } from './media.js';

// The ways to the islands and the ways to write, drawn the same in the park and in the page of all
// the works (css/rimandi.css).

// Each island by its sculpture, the plaster picture of the park in the colour of its island. light:
// the small picture, enough for a card; otherwise the larger one. lazy: the picture's address is left
// in data-sprite for whoever fetches pictures as they come near (the page of all the works).
function sculpture(stage, { light, lazy }) {
  const path = light ? `img/sprites-light/${stage}.webp` : `img/sprites/${stage}-1024.webp`;
  const node = element('span', { className: 'via__sagoma' });
  if (lazy) node.dataset.sprite = path;
  else node.style.setProperty('--src', `url("${new URL(path, document.baseURI).href}")`);
  return element('span', { className: 'via__figura', ariaHidden: 'true' }, [node]);
}

// items: [{ title, stage, accent, href, line }]; go(stage), where given, goes there instead of the link.
export function ways(items, { go, light = false, lazy = false, className = '' } = {}) {
  return element('ul', { className: `vie ${className}` }, items.map((item) => {
    const link = element('a', { className: 'via', href: item.href ?? `#${item.stage}` }, [
      sculpture(item.stage, { light, lazy }),
      element('span', { className: 'via__testo' }, [
        element('span', { className: 'via__nome', textContent: item.title }),
        item.line ? element('span', { className: 'via__riga', textContent: item.line }) : '',
      ]),
    ]);
    link.style.setProperty('--accent', item.accent);
    if (go) {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        go(item.stage);
      });
    }
    return element('li', {}, [link]);
  }));
}

// The signs of the ways to write, all in one line, in the colour of the text: no marks of the
// companies, only what each way is.
const SIGNS = {
  linkedin: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 10.5V16M8 7.5v.1M11.5 16v-5.5M11.5 13c0-1.6 1-2.6 2.3-2.6s2.2 1 2.2 2.6V16"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5.5"/><circle cx="12" cy="12" r="4"/><path d="M17.3 6.7v.1"/>',
  telefono: '<path d="M7 3.5h2.6l1.5 4-1.9 1.3a10 10 0 0 0 6 6l1.3-1.9 4 1.5v2.6a2 2 0 0 1-2 2A15.5 15.5 0 0 1 5 5.5a2 2 0 0 1 2-2z"/>',
  whatsapp: '<path d="M4 20l1.2-3.7a8.2 8.2 0 1 1 3 2.9z"/><path d="M9.6 8.2h1.2l.7 1.9-.9.6a4.6 4.6 0 0 0 2.7 2.7l.6-.9 1.9.7v1.2a.9.9 0 0 1-.9.9 7.1 7.1 0 0 1-6.2-6.2.9.9 0 0 1 .9-.9z"/>',
};
const kind = (href) => (/linkedin\./.test(href) ? 'linkedin' : /instagram\./.test(href) ? 'instagram' : /wa\.me/.test(href) ? 'whatsapp' : 'telefono');

// links: [{ label, href, preview }]; preview, where there is one, a picture of the page it opens,
// shown over the way while the pointer is on it (not on a phone).
export function contacts(links, { className = '' } = {}) {
  return element('ul', { className: `contatti ${className}` }, links.map(({ label, href, preview }) => {
    const sign = element('span', { className: 'contatto__segno', ariaHidden: 'true' });
    sign.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${SIGNS[kind(href)]}</svg>`;
    const away = /^https?:/.test(href) ? { target: '_blank', rel: 'noopener' } : {};
    const link = element('a', { className: 'contatto', href, ...away }, [sign, element('span', { className: 'contatto__nome', textContent: label })]);
    if (preview) {
      link.append(element('img', { className: 'contatto__anteprima', src: preview, alt: '', loading: 'lazy', decoding: 'async', width: 640, height: 400 }));
    }
    return element('li', {}, [link]);
  }));
}
