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

// The signs of the ways to write: full shapes in the colour of the text on a tile of plaster, all of
// one weight, as the sculptures of the islands are all of one plaster; what each way is, not the
// marks of the companies.
const SIGNS = {
  linkedin: '<g transform="translate(-0.8 0)"><circle cx="7.2" cy="6.6" r="2"/><rect x="5.4" y="9.6" width="3.6" height="9.4" rx="0.8"/><path d="M11 9.6h3.4v1.5c.7-1.1 1.9-1.8 3.3-1.8 2.5 0 3.6 1.6 3.6 4.3V19h-3.6v-5.1c0-1.3-.5-2.1-1.6-2.1s-1.6.8-1.6 2.1V19H11z"/></g>',
  instagram: '<path fill-rule="evenodd" d="M8.5 3.5h7a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5h-7a5 5 0 0 1-5-5v-7a5 5 0 0 1 5-5zM8.7 5.7a3 3 0 0 0-3 3v6.6a3 3 0 0 0 3 3h6.6a3 3 0 0 0 3-3V8.7a3 3 0 0 0-3-3zM12 7.9a4.1 4.1 0 1 1 0 8.2 4.1 4.1 0 0 1 0-8.2zM12 10a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM16.4 6.4a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2z"/>',
  telefono: '<path d="M7.2 2.8c.6-.2 1.3.1 1.6.7l1.6 3.4c.3.6.1 1.3-.4 1.7l-1.6 1.2a11.5 11.5 0 0 0 5.8 5.8l1.2-1.6c.4-.5 1.1-.7 1.7-.4l3.4 1.6c.6.3.9 1 .7 1.6l-.6 2.2c-.3 1-1.2 1.6-2.2 1.6A16.6 16.6 0 0 1 2.8 6.8c0-1 .6-1.9 1.6-2.2z"/>',
  whatsapp: '<path fill-rule="evenodd" d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.6-1.2A9 9 0 1 0 12 3zM9.2 7.4c.3-.1.7 0 .8.3l.9 2c.1.3 0 .6-.2.8l-.8.6a6.2 6.2 0 0 0 3 3l.6-.8c.2-.2.5-.3.8-.2l2 .9c.3.1.4.5.3.8l-.3 1.1c-.2.5-.7.9-1.2.9A8.6 8.6 0 0 1 7 9.2c0-.5.4-1 .9-1.2z"/>',
};
const kind = (href) => (/linkedin\./.test(href) ? 'linkedin' : /instagram\./.test(href) ? 'instagram' : /wa\.me/.test(href) ? 'whatsapp' : 'telefono');

// links: [{ label, href, preview }]; preview, where there is one, a picture of the page it opens,
// shown over the way while the pointer is on it (not on a phone).
export function contacts(links, { className = '' } = {}) {
  return element('ul', { className: `contatti ${className}` }, links.map(({ label, href, preview }) => {
    const sign = element('span', { className: 'contatto__segno', ariaHidden: 'true' });
    sign.innerHTML = `<svg viewBox="0 0 24 24" fill="currentColor">${SIGNS[kind(href)]}</svg>`;
    const away = /^https?:/.test(href) ? { target: '_blank', rel: 'noopener' } : {};
    const link = element('a', { className: 'contatto', href, ...away }, [sign, element('span', { className: 'contatto__nome', textContent: label })]);
    if (preview) {
      link.append(element('img', { className: 'contatto__anteprima', src: preview, alt: '', loading: 'lazy', decoding: 'async', width: 640, height: 400 }));
    }
    return element('li', {}, [link]);
  }));
}
