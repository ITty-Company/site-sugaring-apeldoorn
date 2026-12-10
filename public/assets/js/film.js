// Фільм: webp-секвенція на canvas. На зупинках стоїть різкий k-кадр, між ними рух; стик у переході 2→3 накриває Flick.
// ?fp=0.4 — стоп-кадр, ?demo=1 — автопрогін (див. demo.js у site.js).
import { drawFlick } from './flick.js?v=ab2999e0';
const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function film({ g, RM, MOB, Q, rek, scrollTo, onReady }) {
  const F = document.querySelector('.film'); if (!F) return null; if (RM) { onReady(); return null; }
  const caps = [...F.querySelectorAll('.cap')], cv = F.querySelector('canvas'), x = cv.getContext('2d', { alpha: false }), btn = [...F.querySelectorAll('.draad button')], svg = F.querySelector('.draad svg'), d0 = svg.querySelector('.d0'), d1 = svg.querySelector('.d1'), hint = F.querySelector('.hint');
  const base = new URL('../film/', import.meta.url), m = MOB.matches, N = 7, HOLD = .95, GOS = [1, 1, .75, .7, .7, .7], ST0 = GOS.reduce((a, v) => [...a, a.at(-1) + HOLD + v], [0]), TOT = ST0[6] + HOLD, WIN = m ? 14 : 20;
  let meta = { n: 289, fpt: 48, mstep: 2, v: 0, cuts: {} }, n = 0, fpt = 48, w = 0, h = 0, dpr = 1, cur = 0, last = -1, K = [], blobs = [], maps = new Map(), pend = new Set(), got = 0, vis = true, dirty = true, cuts = {};
  const load = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.blob(); });
  const size = () => { dpr = Math.min(devicePixelRatio, m ? 2 : 1.5); w = cv.clientWidth; h = cv.clientHeight; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); x.imageSmoothingQuality = 'high'; dirty = true; }; size(); new ResizeObserver(size).observe(cv);
  const at = p => { const u = p * TOT; let i = 6; while (i > 0 && u < ST0[i]) i--; const v = u - ST0[i]; if (v <= HOLD || i === 6) return { f: i * fpt, stop: i, h: cl(v / HOLD), pos: i, p }; const k = (v - HOLD) / GOS[i]; return { f: (i + k) * fpt, stop: -1, pos: i + k, p }; };
  const pOf = (i, k = .5) => (ST0[i] + HOLD * k) / TOT;
  const drop = i => { maps.get(i)?.close(); maps.delete(i); };
  const decode = i => { if (i < 0 || i >= n || maps.has(i) || pend.has(i) || !blobs[i]) return; pend.add(i); createImageBitmap(blobs[i]).then(b => { pend.delete(i); maps.set(i, b); if (Math.abs(i - cur) > WIN + 5) drop(i); else dirty = true; }, () => pend.delete(i)); };
  const near = f => { let b = -1, d = 1e9; const c = cuts[Math.floor(f / fpt) + 1], side = i => c == null || (i % fpt < c * fpt) === (f % fpt < c * fpt); for (const i of maps.keys()) { const e = Math.abs(i - f); if (e < d && side(i)) { d = e; b = i; } } return b; };
  // кадрування: у главі 1 кадр піднято, щоб рядок заголовка ліг на темне поле під стільницею; на mobile кадр займає верх, у русі весь екран
  const lift = pos => m ? 0 : .15 * (1 - ss(0, .55, pos));
  let full = 0; const put = (im, a = 1, z = 1, up = 0) => { if (!im) return; const H = m ? cv.height * (.70 + .30 * full) : cv.height, iw = im.width, ih = im.height, s = Math.max(cv.width / iw, H / ih) * z; x.globalAlpha = a; x.drawImage(im, (cv.width - iw * s) / 2, (H - ih * s) / 2 - up * cv.height, iw * s, ih * s); x.globalAlpha = 1; };
  const gr = document.createElement('canvas'); gr.width = gr.height = 256; { const q = gr.getContext('2d'), im = q.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 13; } q.putImageData(im, 0, 0); } const gp = x.createPattern(gr, 'repeat');
  function paint(s) {
    const f = s.f, i = Math.floor(f), k = f - i, up = lift(s.pos); cur = i; if (m) { const q = s.stop >= 0 ? 0 : s.pos % 1; full = ss(0, .28, q) * (1 - ss(.72, 1, q)); } x.fillStyle = '#0F2531'; x.fillRect(0, 0, cv.width, cv.height); F.style.setProperty('--pan', m ? 1 - full : 1);
    const a = maps.get(i), b = maps.get(i + 1), c = cuts[Math.floor(f / fpt) + 1], isCut = c != null && (i % fpt) + 1 === Math.floor(c * fpt);
    if (s.stop >= 0) { const z = 1 + .03 * (s.stop ? Math.sin(Math.PI * s.h) : 0); put(K[s.stop] || maps.get(near(f)), 1, z, up); }
    else if (a) { const mix = i < 2 * fpt; if (!mix && b && k > .5 && !isCut) put(b, 1, 1, up); else { put(a, 1, 1, up); if (mix && b && k > .02 && !isCut) put(b, k, 1, up); } } else { const nn = near(f), q = K[Math.round(s.pos)]; put(nn >= 0 && (Math.abs(nn - f) < fpt * .5 || !q) ? maps.get(nn) : q, 1, 1, up); }
    if (up > .001) { const e = cv.height * (1 - up), q = x.createLinearGradient(0, e - cv.height * .16, 0, e); q.addColorStop(0, 'rgba(15,37,49,0)'); q.addColorStop(1, '#0F2531'); x.fillStyle = q; x.fillRect(0, e - cv.height * .16, cv.width, cv.height); }
    if (c != null && s.stop < 0) { const u = s.pos % 1, r = .15, l = u < c ? ss(c - r, c - .015, u) : 1 - ss(c + .015, c + r * .9, u); if (l > 0) drawFlick(x, cv.width, cv.height, -.14, -.12 + l * 1.28, { seed: 3 + s.pos | 0, pearl: s.pos > 3 ? 1 : 0 }); }
    x.globalCompositeOperation = 'overlay'; const ox = (i * 73) % 256, oy = (i * 131) % 256; x.setTransform(1, 0, 0, 1, -ox, -oy); x.fillStyle = gp; x.fillRect(0, 0, cv.width + 256, cv.height + 256); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over';
  }
  // нитка-лічильник: провисає від швидкості скролу, росте з прогресом, на 07 стає перлинною
  let sway = 0, sv = 0, capOn = -1, started = false; const L = 600;
  const thread = (k, b) => { let d = 'M20 0'; for (let j = 1; j <= 24; j++) { const t = j / 24; if (t > k) { d += `L${20 + b * Math.sin(k * Math.PI)} ${k * L}`; break; } d += `L${(20 + b * Math.sin(t * Math.PI) + 2.4 * Math.sin(t * 19)).toFixed(2)} ${(t * L).toFixed(1)}`; } return d; };
  function ui(s) {
    const u = s.p * TOT; let on = -1; caps.forEach((c, i) => { const v = (i === 0 || u > ST0[i] - .13) && (i === N - 1 || u < ST0[i] + HOLD + .03); if (v) on = i; if (c._v !== v) { c._v = v; c.classList.toggle('vis', v); c.inert = !v; } });
    if (on !== capOn) { if (capOn >= 0 && capOn !== on) rek.reset(caps[capOn]); if (on >= 0 && started) rek.play(caps[on]); capOn = on; }
    const r = Math.round(s.pos); btn.forEach((b, i) => { b.classList.toggle('on', i === r); b.classList.toggle('was', i < s.pos - .3); b.setAttribute('aria-current', i === r ? 'step' : 'false'); }); hint.style.opacity = s.p > .01 ? 0 : 1; F.classList.toggle('slot', s.pos > 5.8);
  }
  const prog = () => cl((scrollY - F.offsetTop) / (F.offsetHeight - innerHeight)), FIX = Q.has('fp') ? +Q.get('fp') : null; let sp = FIX ?? prog();
  g.ticker.add((t, dt) => { if (!vis) return; const want = FIX ?? prog(), d = want - sp; sp += d * (1 - Math.exp(-dt / 95)); if (Math.abs(want - sp) < 2e-4) sp = want;
    sv += (d * 260 - sway) * .12 - sv * .14; sway += sv; if (Math.abs(sway) > .05 || sp !== last) { d0.setAttribute('d', thread(1, sway)); d1.setAttribute('d', thread(Math.max(.001, at(sp).pos / 6), sway)); btn.forEach((b, i) => { b.style.transform = `translateX(${(sway * Math.sin(i / 6 * Math.PI)).toFixed(1)}px)`; }); }
    if (sp === last && !dirty) return; const s = at(sp), i = Math.floor(s.f), dir = sp >= last ? 1 : -1; cur = i; for (let q = 0; q <= WIN; q++) { decode(i + q * dir); if (q < WIN / 2) decode(i - q * dir); } for (const j of maps.keys()) if (Math.abs(j - i) > WIN + 6) drop(j); dirty = false; last = sp; paint(s); ui(s); });
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) dirty = true; }).observe(F);
  btn.forEach((b, i) => b.addEventListener('click', () => scrollTo(F.offsetTop + pOf(i) * (F.offsetHeight - innerHeight), 2.2)));
  // ---- завантаження: спершу k1, далі решетом 16→8→4→2→1 ----
  const ready = { k1: 0, first: 0, fonts: 0 }; document.fonts.ready.then(() => { ready.fonts = 1; });
  const kimg = i => load(new URL(`k${i}${m ? '-m' : ''}.webp?v=${meta.v}`, base)).then(b => createImageBitmap(b)).then(b => { K[i - 1] = b; dirty = true; });
  (async () => {
    try { meta = await fetch(new URL('film.json', base)).then(r => r.json()); } catch (e) {}
    const step = m ? meta.mstep : 1; fpt = meta.fpt / step; cuts = Object.fromEntries(Object.entries(meta.cuts || {}).map(([k, v]) => [+k, v])); n = Math.floor((meta.n - 1) / step) + 1; blobs = new Array(n); dirty = true;
    await kimg(1).catch(() => 0); ready.k1 = 1; [2, 3, 4, 5, 6, 7].reduce((p, i) => p.then(() => kimg(i)).catch(() => 0), Promise.resolve());
    const seen = new Set(), order = []; for (const s of [16, 8, 4, 2, 1]) for (let i = 0; i < n; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
    const firstN = Math.ceil(n / 8) + 2; let q = 0; const work = async () => { while (q < order.length) { const i = order[q++]; try { blobs[i] = await load(new URL(`${m ? 'm' : 'd'}/${String(i).padStart(3, '0')}.webp?v=${meta.v}`, base)); } catch (e) {} got++; ready.first = Math.min(1, got / firstN); if (Math.abs(i - cur) <= WIN) { dirty = true; } if (got === order.length) api.done = true; } }; for (let k = 0; k < 6; k++) work();
  })();
  const api = { start() { started = true; capOn = -1; dirty = true; last = -1; }, ready, pOf, HOLD, N, el: F, done: false, get progress() { return 30 * ready.k1 + 60 * ready.first + 10 * ready.fonts; } }; return api;
}
