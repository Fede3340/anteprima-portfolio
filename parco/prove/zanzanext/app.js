const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('[data-app]');

// La finestra intera sta sempre dentro lo schermo: si rimpicciolisce, non si taglia.
function fit() {
  const k = Math.min(innerWidth / 1440, innerHeight / 900, 1);
  app.style.transform = `translate(-50%, -50%) scale(${k})`;
}
addEventListener('resize', fit);
fit();

function go(name) {
  $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
  $$('.rail [data-go]').forEach((b) => (b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) go(b.dataset.go);
});

const euro = (n) => `${n.toFixed(2).replace('.', ',')} €`;
const comma = (n) => n.toFixed(2).replace('.', ',');
const PRICE = 68 * 1.22; // euro al metro quadro, IVA compresa

// Ordine: le zanzariere già scritte e quella che si sta scrivendo.
const items = [
  { tipo: 'Laterale a molla', w: 100, h: 150, colore: 'Bianco' },
  { tipo: 'Laterale a molla', w: 80, h: 140, colore: 'Bianco' },
  { tipo: 'Verticale a catenella', w: 60, h: 120, colore: 'Avorio' },
  { tipo: 'Verticale a catenella', w: 90, h: 145, colore: 'Avorio' },
];
const cost = (i) => (i.w * i.h) / 10000 * (i.q ?? 1) * PRICE;
function riepilogo(fresh) {
  $('[data-items]').innerHTML = items.map((i, n) => `
    <li${n === fresh ? ' class="new"' : ''}><span class="shape" style="--r:${(i.w / i.h).toFixed(2)}"></span>
      <span>${i.tipo}<small>${i.w} × ${i.h} cm · ${i.colore}${(i.q ?? 1) > 1 ? ` · ${i.q} pezzi` : ''}</small></span><b>${euro(cost(i))}</b></li>`).join('');
  $('[data-count]').textContent = `${items.length} zanzariere`;
  $('[data-total]').textContent = euro(items.reduce((t, i) => t + cost(i), 0));
}
const draft = () => ({
  tipo: `${$('[data-tipo] .on').textContent} a ${$('.pair select').value.replace(/^A /, '').toLowerCase()}`,
  w: Number($('[data-w]').value) || 0,
  h: Number($('[data-h]').value) || 0,
  q: Number($('[data-q]').value) || 1,
  colore: $('[data-colore].on').dataset.colore,
});
function stima() {
  const d = draft();
  $('[data-m2]').textContent = `${comma((d.w * d.h) / 10000 * d.q)} m²`;
  $('[data-prezzo]').textContent = euro(cost(d));
}
$$('[data-w], [data-h], [data-q]').forEach((i) => i.addEventListener('input', stima));
$$('[data-colore], [data-tipo] button').forEach((b) => b.addEventListener('click', () => {
  $$('button', b.parentElement).forEach((x) => x.classList.toggle('on', x === b));
}));
function aggiungi() {
  items.push(draft());
  riepilogo(items.length - 1);
  $('[data-items]').lastElementChild.scrollIntoView({ block: 'nearest' });
}
$('[data-add]').addEventListener('click', aggiungi);
addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'Enter' && !$('[data-view="ordine"]').hidden) aggiungi(); });
riepilogo();
stima();

// Ordini: ogni chip sopra la colonna filtra quella colonna.
const rows = $$('[data-rows] .row');
function filtra() {
  const f = $$('[data-f]').map((s) => [Number(s.dataset.f), s.value]);
  let n = 0, tot = 0;
  for (const r of rows) {
    const c = [...r.children].map((x) => x.textContent.trim());
    r.hidden = !f.every(([i, v]) => !v || c[i].includes(v));
    if (!r.hidden) { n += 1; tot += Number(c[6].replace(/[^\d,]/g, '').replace(',', '.')); }
  }
  $$('[data-f]').forEach((s) => s.parentElement.classList.toggle('on', Boolean(s.value)));
  $('[data-sum]').textContent = `${n} ${n === 1 ? 'ordine' : 'ordini'} · ${euro(tot)} IVA compresa`;
}
$$('[data-f]').forEach((s) => s.addEventListener('change', filtra));
$('[data-clear]').addEventListener('click', () => { $$('[data-f]').forEach((s) => { s.value = ''; }); filtra(); });
rows.forEach((r) => r.addEventListener('click', () => rows.forEach((x) => x.classList.toggle('sel', x === r))));
filtra();

go(new URLSearchParams(location.search).get('vista') ?? 'ordine');
