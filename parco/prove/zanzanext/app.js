const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('[data-app]');

// La finestra intera sta sempre dentro lo schermo: si rimpicciolisce, non si taglia.
function fit() {
  const k = Math.min(innerWidth / 1366, innerHeight / 768, 1);
  app.style.transform = `translate(-50%, -50%) scale(${k})`;
}
addEventListener('resize', fit);
fit();

function go(name) {
  $$('[data-view]').forEach((v) => { v.hidden = v.dataset.view !== name; });
  const here = $(`.nav [data-go="${name}"]`);
  $$('.nav button').forEach((b) => (b === here ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]');
  if (b) go(b.dataset.go);
});
addEventListener('keydown', (e) => { if (e.key === 'F2') { e.preventDefault(); go('ordine'); } });

// Pagina dell'ordine: i conti si rifanno mentre si scrive.
const euro = (n) => `${n.toFixed(2).replace('.', ',')} €`;
function conti() {
  const w = Number($('[data-w]').value) || 0;
  const h = Number($('[data-h]').value) || 0;
  const q = Number($('[data-q]').value) || 0;
  const m2 = (w * h) / 10000 * q;
  const imp = m2 * 68;
  $('[data-m2]').textContent = m2.toFixed(2).replace('.', ',');
  $('[data-mf]').textContent = Math.max(m2, q * 1.5).toFixed(2).replace('.', ',');
  $('[data-imp]').textContent = euro(imp);
  $('[data-tot]').textContent = euro(imp * 1.22);
}
$$('[data-w], [data-h], [data-q]').forEach((i) => i.addEventListener('input', conti));
$$('[data-colore]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-colore]').forEach((x) => x.classList.toggle('on', x === b));
  $('.form .blue').textContent = b.dataset.colore;
}));

// Gli ordini inseriti: ogni casella rosa filtra la sua colonna.
const rows = $$('[data-list] tbody tr');
function filtra() {
  const f = $$('[data-f]').map((i) => i.value.trim().toLowerCase());
  let n = 0, tot = 0;
  for (const r of rows) {
    const c = [...r.cells].map((td) => td.textContent.toLowerCase());
    const ok = f.every((v, i) => !v || c[i].includes(v));
    r.hidden = !ok;
    if (ok) { n += 1; tot += Number(r.cells[8].textContent.replace(/[^\d,]/g, '').replace(',', '.')); }
  }
  const ordini = new Set(rows.filter((r) => !r.hidden).map((r) => r.cells[2].textContent)).size;
  $('[data-sum]').textContent = `${ordini} ${ordini === 1 ? 'ordine' : 'ordini'} · ${n} ${n === 1 ? 'zanzariera' : 'zanzariere'} · ${euro(tot)} IVA compresa`;
}
$$('[data-f]').forEach((i) => i.addEventListener('input', filtra));
$('[data-clear]').addEventListener('click', () => { $$('[data-f]').forEach((i) => { i.value = ''; }); filtra(); });
rows.forEach((r) => r.addEventListener('click', () => rows.forEach((x) => x.classList.toggle('sel', x === r))));
filtra();

const start = new URLSearchParams(location.search).get('vista');
if (start) go(start);
