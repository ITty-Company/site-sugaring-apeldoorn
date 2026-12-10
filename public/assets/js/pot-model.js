// «De Pot» — процедурна банка Sagarok. Кожна функція будує одну деталь; поз тут немає (вони в pot-poses.js).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../vendor/three-addons/utils/BufferGeometryUtils.js';
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), V2 = (x, y) => new THREE.Vector2(x, y), PI = Math.PI;
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const cnv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true, rep) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };

// ---------- матеріал пасти: бурштин (світло крізь товщу, завитки, бульбашки) → перлина ----------
const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float bub(vec3 p){vec3 i=floor(p),f=fract(p)-.5;float r=h31(i+7.);vec3 o=(vec3(h31(i+1.),h31(i+2.),h31(i+3.))-.5)*.5;float d=length(f-o);float s=.05+.11*r;return step(.72,r)*(smoothstep(s,s-.03,d)*smoothstep(s*.45,s*.95,d)+.8*smoothstep(s*.5,0.,length(f-o-vec3(s*.3,s*.4,s*.3))));}`;
export function paste({ thick = 1.6, pearl = 0, scale = 1, steps = 9, rough = .16, glow = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: rough, clearcoat: 1, clearcoatRoughness: .06, sheen: 0, specularIntensity: .9 });
  m.userData.u = { uPearl: { value: pearl }, uThick: { value: thick }, uScale: { value: scale }, uGlow: { value: glow } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.userData.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aS;varying vec3 vO,vOD,vS;').replace('#include <project_vertex>', `#include <project_vertex>
      vO=position; vS=aS; vOD=normalize(position-(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vO,vOD,vS;uniform float uPearl,uThick,uScale,uGlow;${NOISE}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float NV=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      vec3 rd=normalize(vOD), q=vO*uScale; vec3 wn=inverseTransformDirection(normal,viewMatrix); float th=uThick*mix(pow(NV,.75),.62,smoothstep(.55,.95,wn.y)), st=th/float(${steps}), sw=0., bb=0.; vec3 pp=q+rd*st*.5*uScale;
      for(int i=0;i<${steps};i++){ vec3 w=pp*vec3(1.5,2.6,1.5); w+=1.35*vec3(vn(w*.8+3.),vn(w*.8+9.),vn(w*.8+17.)); float n=vn(w*1.25); float rid=1.-abs(2.*n-1.); sw+=pow(rid,9.)*(1.-float(i)/float(${steps}))*1.6; bb+=bub(pp*6.2+vec3(0.,3.,0.))*(1.-float(i)/float(${steps})); pp+=rd*st*uScale; }
      sw/=float(${steps}); vec3 ab=exp(-vec3(.34,1.75,6.)*(th*.8+.20));
      float up=clamp(.5+.5*dot(normalize(normal),normalize(vec3(-.3,.75,.5))),0.,1.);
      vec3 amber=ab*(.62+.75*up)+vec3(1.,.50,.09)*sw*1.5+vec3(1.,.74,.34)*min(bb,.9)*.32;
      float ao=vS.z>0.?vS.z:1.; vec2 sc=vec2(cos(vS.x),sin(vS.x));
      float fib=mix(vn(vec3(sc*9.,vS.y*2.2)),vn(vec3(sc*26.,vS.y*3.+5.)),.5); float f2=vn(vec3(sc*48.,vS.y*4.));
      vec3 prl=mix(vec3(.92,.77,.54),vec3(1.,.95,.85),smoothstep(.16,.70,fib*.75+f2*.25+(NV-.6)*.35)); prl=mix(vec3(.50,.235,.06),prl,ao);
      diffuseColor.rgb=mix(amber*.16,prl*.93,uPearl);
      vec3 pasteE=mix(amber*.74*uGlow,vec3(1.,.60,.26)*(pow(1.-NV,2.)*.05+.05*ao),uPearl);`)
      .replace('#include <emissivemap_fragment>', '')
      .replace('#include <lights_physical_fragment>', `totalEmissiveRadiance+=pasteE; roughnessFactor=mix(roughnessFactor,.20+.16*f2,uPearl);\n#include <lights_physical_fragment>\nmaterial.clearcoat=mix(1.,.9,uPearl);`);
  };
  m.customProgramCacheKey = () => 'paste' + steps; return m;
}

// ---------- геометрії ----------
// лицем назовні: якщо об’єм від’ємний, перевертає грані й нормалі
function out(g) { const p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, i = k => ix ? ix.getX(k) : k; let v = 0; const a = V(0, 0), b = V(0, 0), c = V(0, 0); for (let k = 0; k < n; k += 3) { a.fromBufferAttribute(p, i(k)); b.fromBufferAttribute(p, i(k + 1)); c.fromBufferAttribute(p, i(k + 2)); v += a.dot(b.cross(c)); }
  if (v < 0) { for (let k = 0; k < n; k += 3) { const t = ix.getX(k); ix.setX(k, ix.getX(k + 1)); ix.setX(k + 1, t); } const N = g.attributes.normal; if (N) for (let k = 0; k < N.count; k++) N.setXYZ(k, -N.getX(k), -N.getY(k), -N.getZ(k)); } return g; }
const lathe = (pts, seg = 96) => out(new THREE.LatheGeometry(pts, seg));
// профіль із заокругленнями: пари [x,y,r]
function round(pts, n = 7) { const o = []; pts.forEach(([x, y, r = 0], i) => { const a = pts[i - 1], b = pts[i + 1]; if (!r || !a || !b) return o.push(V2(x, y)); const P = V2(x, y), A = V2(a[0], a[1]).sub(P), B = V2(b[0], b[1]).sub(P), ra = Math.min(r, A.length() * .5), rb = Math.min(r, B.length() * .5); A.setLength(ra).add(P); B.setLength(rb).add(P); for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push(V2(u * u * A.x + 2 * u * t * P.x + t * t * B.x, u * u * A.y + 2 * u * t * P.y + t * t * B.y)); } }); return o; }
export function jarGeometry(seg) {                           // скло з товщиною, заплічком, трьома витками різьби і товстим дном
  const out = round([[0, .05], [.52, .05, .06], [.60, 0, .05], [.90, 0, .12], [1, .12, .16], [1, 1.50, .24], [.83, 1.66, .10], [.83, 1.72]]);
  for (let i = 0; i <= 36; i++) { const t = i / 36; out.push(V2(.83 + .045 * Math.pow(Math.max(0, Math.sin(t * PI * 6)), 1.4), 1.72 + t * .24)); }
  const rim = round([[.83, 1.97], [.85, 2.0, .02], [.85, 2.06, .03], [.75, 2.06, .03], [.75, 1.66, .12], [.915, 1.48, .2], [.915, .18, .2], [0, .13]]);
  return lathe([...out, ...rim], seg); }
export function amberGeometry(seg) {                         // стовпчик пасти: хвиляста поверхня, меніск по краю
  const g = lathe(round([[0, .145], [.87, .145, .18], [.905, .36, .1], [.905, 1.22], [.905, 1.335, .02], [.87, 1.30, .05], [0, 1.28]], 8), seg), p = g.attributes.position;
  const sub = lathe([...Array(28)].map((_, i) => V2(.865 * (1 - i / 27), 1.305)), seg), a = sub.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), f = Math.atan2(z, x); a.setY(i, 1.305 + .035 * Math.sin(r * 11 - f * 2) * (1 - r) + .05 * Math.pow(r / .865, 6) + .07 * Math.exp(-r * r * 14)); }
  g.deleteAttribute('uv'); sub.deleteAttribute('uv'); const m = mergeGeometries([g, sub]); m.computeVertexNormals(); return m; }
// трубка зі змінним радіусом і еліптичним перерізом
export function taper(curve, n, rs, rad, flat = 1, up = V(0, 0, 1)) { const pos = [], aS = [], idx = [], P = V(0, 0), T = V(0, 0), N = V(0, 0), B = V(0, 0);
  for (let i = 0; i <= n; i++) { const t = i / n; curve.getPointAt(t, P); curve.getTangentAt(t, T); N.crossVectors(up, T).normalize(); if (N.lengthSq() < .5) N.set(1, 0, 0); B.crossVectors(T, N).normalize(); const r = rad(t); for (let j = 0; j <= rs; j++) { const a = j / rs * 2 * PI, c = Math.cos(a) * r, s = Math.sin(a) * r * flat; pos.push(P.x + N.x * c + B.x * s, P.y + N.y * c + B.y * s, P.z + N.z * c + B.z * s); aS.push(a, t * 3, 0); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rs; j++) { const a = i * (rs + 1) + j, b = a + rs + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 3)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (rs + 1), b = a + rs; nn.setXYZ(b, nn.getX(a), nn.getY(a), nn.getZ(a)); } return out(g); }
export function pearlGeometry(hi) {                          // розім’ята паста: товсті пасма, складені одне на одне
  const L = [], n = hi ? 70 : 40, rs = hi ? 26 : 16; const strand = (f, tw, R, r, t0, t1, sq = .62) => { const pts = []; for (let i = 0; i <= 14; i++) { const t = t0 + (t1 - t0) * i / 14, th = t * PI, a = f + tw * (t - .5); pts.push(V(R * Math.sin(th) * Math.cos(a), R * sq * Math.cos(th), R * Math.sin(th) * Math.sin(a))); }
    L.push(taper(new THREE.CatmullRomCurve3(pts), n, rs, t => r * (.30 + .70 * Math.pow(Math.sin(PI * Math.min(1, Math.max(0, t * .94 + .03))), .55)), .82, V(0, 1, 0.001))); };
  for (let i = 0; i < 6; i++) strand(i / 6 * 2 * PI, 2.5, .55, .30, .06, .86);
  strand(.4, 3.4, .60, .22, .10, .60, .78); strand(.4 + 2.2, 3.2, .60, .20, .08, .56, .80); strand(.4 + 4.2, 3.3, .60, .21, .09, .58, .79);
  const c = new THREE.SphereGeometry(.52, 40, 24); c.scale(1, .6, 1); c.deleteAttribute('uv'); c.setAttribute('aS', new THREE.Float32BufferAttribute(new Float32Array(c.attributes.position.count * 3), 3)); L.push(c);
  const g = mergeGeometries(L), p = g.attributes.position, s = g.attributes.aS; for (let i = 0; i < p.count; i++) { const e = Math.hypot(p.getX(i), p.getZ(i), p.getY(i) / .72), q = Math.min(1, Math.max(0, (e - .52) / .24)); s.setZ(i, .04 + .96 * q * q * (3 - 2 * q)); } return g; }
const ease = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
export function spatulaGeometry() {                          // сталевий шпатель: лезо, шийка, ручка; поверхня параметрична, легкий вигин леза
  const n = 200, m = 36, L = 2.6, pos = [], uv = [], idx = []; const w = y => { const tip = Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, y / .16), 2.4))), end = Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, (L - y) / .17), 2))); return (.245 - .145 * ease(.62, 1.08, y) + .058 * ease(1.15, 1.6, y)) * tip * end; };
  for (let i = 0; i <= n; i++) { const t = i / n, y = L * (t < .5 ? Math.pow(t * 2, 1.35) / 2 : 1 - Math.pow((1 - t) * 2, 1.35) / 2), W = Math.max(.0005, w(y)), T = .016 + .030 * ease(.3, 1.1, y), z = .16 * Math.pow(Math.max(0, 1 - y / 1.0), 2) + .05 * Math.sin(y * 1.1); for (let j = 0; j <= m; j++) { const a = j / m * 2 * PI, c = Math.cos(a), s = Math.sin(a), e = .34; const X = Math.sign(c) * Math.pow(Math.abs(c), e), Z = Math.sign(s) * Math.pow(Math.abs(s), .86); pos.push(X * W, y - L / 2, z + Z * Math.min(T, W * .5)); uv.push(X * W * 1.6 + .5, y * .4); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; for (let i = 0; i <= n; i++) { const a = i * (m + 1); nn.setXYZ(a + m, nn.getX(a), nn.getY(a), nn.getZ(a)); } return out(g); }
export function stripGeometry(hi) {                          // смужка пасти «трикутником»
  const A = [[-.40, .72, .20], [-.20, .56, .16], [.10, .52, .10], [.40, .52, .02], [.70, .46, -.04], [.80, .22, -.02], [.52, -.22, .04], [.16, -.68, .08], [-.08, -.80, .06], [-.28, -.62, .0], [-.56, -.14, -.08], [-.78, .28, -.14], [-.66, .46, -.12], [-.36, .46, -.06], [-.06, .42, -.02], [.14, .34, .02]];
  const c = new THREE.CatmullRomCurve3(A.map(a => V(...a)), false, 'centripetal'); return taper(c, hi ? 180 : 90, hi ? 22 : 14, t => .128 * Math.pow(Math.sin(PI * Math.min(.985, t * .97 + .02)), .52) * (1 + .07 * Math.sin(t * 27)), .74); }
export function padGeometry(W, r, hi) {                      // силіконовий валик для lash lift: гладка дуга за формою ока, тонкі кінці
  const p = [], A = 1.02; for (let i = 0; i <= 16; i++) { const a = (i / 16 * 2 - 1) * A; p.push(V(Math.sin(a) * W / Math.sin(A), (Math.cos(a) - Math.cos(A)) * W * .95, -.16 * a * a)); }
  return taper(new THREE.CatmullRomCurve3(p), hi ? 110 : 60, hi ? 30 : 18, t => r * Math.pow(Math.sin(PI * Math.min(.998, Math.max(.002, t))), .42), .74, V(0, 0, 1)); }
export function lashGeometry(W, r, n, hi) {                  // вії, що лежать на валику й загинаються вгору
  const A = 1.02, L = [], u = V(0, 1, 0); for (let i = 0; i < n; i++) { const a = ((i + .5) / n * 2 - 1) * A * .80, c = V(Math.sin(a) * W / Math.sin(A), (Math.cos(a) - Math.cos(A)) * W * .95, -.16 * a * a), o = V(Math.sin(a), Math.cos(a), 0), R = r * Math.pow(Math.cos(a / A * PI / 2), .42) * 1.04, l = .9 + .2 * Math.abs(Math.sin(i * 12.9)), P = [];
    for (let k = 0; k <= 6; k++) { const q = -.75 + k / 6 * 1.75; P.push(V(c.x + o.x * Math.sin(q) * R, c.y + o.y * Math.sin(q) * R, c.z + Math.cos(q) * R * .78)); } for (const [h, z] of [[.10, .035], [.20, .10], [.28, .19]]) P.push(V(c.x + o.x * (R + h * l) + Math.sin(a) * .04, c.y + o.y * (R + h * l), c.z + .25 * R + z));
    L.push(taper(new THREE.CatmullRomCurve3(P), hi ? 26 : 16, hi ? 7 : 5, t => .0115 * (1 - .86 * t), 1, u)); } return mergeGeometries(L); }
function lidGeometry(seg) { const g = lathe(round([[0, .30], [.70, .30, .02], [.735, .265, .03], [.80, .265, .03], [.86, .30, .04], [.93, .28, .07], [.955, .18, .05], [.955, .06, .02], [.975, .03, .02], [.955, 0, .02], [.90, 0, .02], [.90, .22, .04], [0, .22]], 6), seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > .945 && y > .05 && y < .215) { const k = 1 + .011 * Math.sin(Math.atan2(z, x) * 96) * Math.sin((y - .05) / .165 * PI); p.setX(i, x * k); p.setZ(i, z * k); } } g.computeVertexNormals(); return g; }

// ---------- текстури ----------
function brushed() { const [c, x] = cnv(512, 512), r = rng(4); x.fillStyle = '#808080'; x.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { x.globalAlpha = .05 + r() * .12; x.fillStyle = r() > .5 ? '#fff' : '#000'; x.fillRect(r() * 512, r() * 512, r() < .5 ? 1 : 1.5, 60 + r() * 300); } return tex(c, false, [1, 1]); }
function medal(t) { const S = 1024, [c, x] = cnv(S, S), h = S / 2; x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, S, S); const ring = (r, w, v) => { x.strokeStyle = v; x.lineWidth = w; x.beginPath(); x.arc(h, h, r, 0, 2 * PI); x.stroke(); }; ring(498, 26, '#fff'); ring(472, 10, '#222'); ring(352, 6, '#e8e8e8');
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 56px "Anonymous Pro",monospace'; const s = t.ring, n = s.length; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI - PI / 2 - .9; x.save(); x.translate(h + Math.cos(a) * 412, h + Math.sin(a) * 412); x.rotate(a + PI / 2); x.fillText(s[i], 0, 0); x.restore(); }
  for (const d of [-1, 1]) for (let i = 0; i < 10; i++) { const a = PI / 2 + d * (.30 + i * .235), R = 286; x.save(); x.translate(h + Math.cos(a) * R, h + Math.sin(a) * R); x.rotate(a + (d > 0 ? .5 : PI - .5)); x.beginPath(); x.ellipse(0, -8 * d, 13, 38, 0, 0, 2 * PI); x.fill(); x.restore(); }
  x.font = '700 330px "Merriweather VF",Georgia,serif'; x.fillText('3', h, h + 22); const [b, y] = cnv(S, S); y.filter = 'blur(2.5px)'; y.drawImage(c, 0, 0); return tex(b, false); }
function label(t) { const W = 2048, H = 512, [c, x] = cnv(W, H), r = rng(9); x.fillStyle = '#F5EEE3'; x.fillRect(0, 0, W, H); for (let i = 0; i < 5200; i++) { x.globalAlpha = .035; x.fillStyle = r() > .5 ? '#8A4A12' : '#fff'; x.fillRect(r() * W, r() * H, 2 + r() * 14, 1); } x.globalAlpha = 1;
  x.fillStyle = '#0F2531'; x.fillRect(0, 22, W, 5); x.fillRect(0, H - 27, W, 5); x.fillStyle = '#E39233'; x.fillRect(0, 36, W, 12); x.fillRect(0, H - 48, W, 12);
  const one = cx => { x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#0F2531'; x.font = '800 156px "Merriweather VF",Georgia,serif'; x.fillText('Sagarok', cx, 252); x.fillStyle = '#8A4A12'; x.font = 'italic 400 60px "Merriweather VF",Georgia,serif'; x.fillText('sugaring & training', cx, 336); x.fillStyle = '#0F2531'; x.font = '700 38px "Anonymous Pro",monospace'; x.fillText(t.since, cx, 410); }; one(W * .25); one(W * .75);
  for (const cx of [W * .5, 0, W]) { x.save(); x.translate(cx, 120); x.fillStyle = '#C27D47'; x.beginPath(); x.roundRect(-70, 0, 140, 18, 9); x.fill(); const g = x.createLinearGradient(0, 20, 0, 260); g.addColorStop(0, '#E39233'); g.addColorStop(1, '#8A4A12'); x.strokeStyle = g; x.lineWidth = 12; x.lineCap = 'round'; x.beginPath(); x.moveTo(0, 20); x.bezierCurveTo(0, 70, 64, 70, 64, 118); x.bezierCurveTo(64, 168, -60, 152, -60, 206); x.bezierCurveTo(-60, 246, 0, 258, 34, 246); x.stroke(); x.fillStyle = '#8A4A12'; x.beginPath(); x.arc(46, 242, 18, 0, 7); x.fill(); x.restore(); }
  return tex(c); }

// ---------- середовище: темна студія з софтбоксами, теплою кулею-лампою і синім вікном ----------
export function studio(renderer) { const s = new THREE.Scene(), box = (w, h, d, col, k, p) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k) })); m.position.set(...p); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.34,.23,.15),vec3(.16,.19,.21),smoothstep(-.35,.1,p.y));c=mix(c,vec3(.62,.60,.57),smoothstep(.1,1.,p.y));gl_FragColor=vec4(c,1.);}' })));
  box(3.2, 8, .1, '#fff4e4', 5.2, [-8, 3, 4]); box(1.1, 9, .1, '#ffffff', 9, [8.5, 2, 3]); box(6, 3, .1, '#fff0dc', 4.2, [0, 9, 2]); box(3.5, 5, .1, '#7fa9d8', 2.2, [7, 3, -8]); box(5, 2.5, .1, '#ffc27a', 3, [-6, -1, -9]); box(7, 7, .1, '#efe6d8', 1.7, [0, 2.2, 13]); box(.7, 12, .1, '#05090c', 1, [6.2, 1, 7.5]); box(.8, 12, .1, '#05090c', 1, [-5.6, 1, 8]);
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, .025, .1, 60).texture; pm.dispose(); return t; }

// ---------- збірка ----------
export function buildPot(t, { hi = true } = {}) {
  const root = new THREE.Group(), parts = {}, seg = hi ? 128 : 72; const add = (id, ...m) => { const g = new THREE.Group(), inner = new THREE.Group(); inner.add(...m); g.add(inner); g.userData = { id, inner }; m.forEach(o => o.traverse(c => { if (c.isMesh) { c.userData.part = id; c.castShadow = true; c.receiveShadow = true; } })); root.add(g); parts[id] = g; return g; };
  const M = (g, m) => new THREE.Mesh(g, m);
  // 1 кришка з медальйоном
  const lidM = new THREE.MeshPhysicalMaterial({ color: '#16394a', metalness: .35, roughness: .32, clearcoat: 1, clearcoatRoughness: .12 }), md = medal(t), bronze = new THREE.MeshStandardMaterial({ color: '#b87440', metalness: 1, roughness: .3, bumpMap: md, bumpScale: 5, envMapIntensity: 1.7 });
  const disc = M(new THREE.CircleGeometry(.60, 96), bronze), edge = M(lathe(round([[.60, 0], [.625, 0, .01], [.66, .012, .02], [.672, -.05, .01], [.672, -.09]], 5), 96), new THREE.MeshStandardMaterial({ color: '#d08a48', metalness: 1, roughness: .2 })); disc.rotation.x = -PI / 2; disc.position.y = .372; edge.position.y = .372; add('lid', M(lidGeometry(hi ? 384 : 200), lidM), disc, edge);
  // 2 перлина, 3 бурштин
  const pearlM = paste({ pearl: 1, thick: 1.2, steps: hi ? 9 : 6 }); add('pearl', M(pearlGeometry(hi), pearlM)); const amberM = paste({ thick: 1.5, steps: hi ? 10 : 6 }); const am = M(amberGeometry(seg), amberM); am.position.y = -.74; add('amber', am);
  // 4, 5 шпателі
  const br = brushed(), steel = new THREE.MeshPhysicalMaterial({ color: '#d3d8da', metalness: 1, roughness: .24, bumpMap: br, bumpScale: .06, envMapIntensity: 1 });
  const slotM = new THREE.MeshStandardMaterial({ color: '#0a1419', roughness: .5, metalness: .4 }), dipM = paste({ thick: .95, steps: 6, scale: 1.7 });
  const spat = n => { const o = [M(spatulaGeometry(), steel)]; for (let i = 0; i < n; i++) { const g = new THREE.CapsuleGeometry(.026, .13, 8, 20); g.rotateZ(PI / 2); g.scale(1, 1, 1.9); const m = M(g, slotM); m.position.set(0, 1.0 - i * .15, .05 * Math.sin((2.3 - i * .15) * 1.1)); o.push(m); const r = M(new THREE.TorusGeometry(.04, .006, 8, 30), steel); r.scale.set(2.6, 1, 1); r.position.copy(m.position); r.position.z += .044; }
    // паста на лезі: обтікає кінчик і стікає ниткою
    const pts = [V(0, -.62, .06), V(0, -.85, .10), V(.01, -1.08, .14), V(.0, -1.30, .17), V(.02, -1.50, .17), V(.03, -1.74, .16)]; const g = taper(new THREE.CatmullRomCurve3(pts), 70, 24, t => t < .62 ? .235 * Math.pow(Math.sin(PI * Math.min(.999, .07 + t * 1.14)), .55) + .012 : .012 + .10 * Math.pow(Math.max(0, 1 - (t - .62) / .16), 2) * .9 + .022 * Math.exp(-Math.pow((t - .96) / .035, 2)), .34, V(0, 0, 1)); o.push(M(g, dipM)); return o; };
  add('sp1', ...spat(1)); add('sp2', ...spat(2));
  // 6 смужка
  const stripM = paste({ thick: 1.05, steps: 6, scale: 1.7 }); add('strip', M(stripGeometry(hi), stripM));
  // 7 валики
  const pink = new THREE.MeshPhysicalMaterial({ color: '#e79a93', roughness: .30, clearcoat: .9, clearcoatRoughness: .18, sheen: .6, sheenColor: new THREE.Color('#ffd9d0'), emissive: '#8a2f2a', emissiveIntensity: .16 }), lashM = new THREE.MeshStandardMaterial({ color: '#17110d', roughness: .42, metalness: 0 }), p1 = M(padGeometry(.80, .165, hi), pink), p2 = M(padGeometry(.62, .125, hi), pink), p3 = M(padGeometry(.46, .095, hi), pink), hs = M(lashGeometry(.80, .165, hi ? 34 : 24, hi), lashM); p1.position.set(0, .16, 0); hs.position.copy(p1.position); p2.position.set(.02, -.24, .12); p3.position.set(.03, -.56, .22); add('pad', p1, hs, p2, p3);
  // 8 етикетка + 9 скло
  const lab = new THREE.MeshStandardMaterial({ map: label(t), roughness: .78, emissive: '#E4DC5C', emissiveIntensity: 0, transparent: true }), labIn = new THREE.MeshStandardMaterial({ color: '#F0E4D0', roughness: .9, side: THREE.BackSide, transparent: true, emissive: '#E9DCC6', emissiveIntensity: .18 }); const lg = new THREE.CylinderGeometry(1.012, 1.012, .74, seg, 1, true); lg.rotateY(PI / 2); add('label', M(lg, lab), M(lg, labIn)); parts.label.userData.mat = lab;
  const glass = hi ? new THREE.MeshPhysicalMaterial({ color: '#ffffff', transmission: 1, thickness: .07, ior: 1.46, roughness: .02, attenuationColor: new THREE.Color('#dfeee6'), attenuationDistance: 3, specularIntensity: 1, envMapIntensity: 1.35, side: THREE.FrontSide })
    : new THREE.MeshPhysicalMaterial({ color: '#dfeae6', transparent: true, opacity: .22, roughness: .03, clearcoat: 1, envMapIntensity: 1.8, depthWrite: false });
  if (!hi) glass.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'float fr=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),2.2); outgoingLight=mix(outgoingLight,vec3(.10,.19,.20),fr*.55); diffuseColor.a=clamp(.10+fr*.85+max(outgoingLight.r-.55,0.)*.9,0.,1.);\n#include <opaque_fragment>'); };
  const edge2 = { value: 0 }; if (hi) glass.onBeforeCompile = s => { s.uniforms.uEdge = edge2; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEdge;').replace('#include <opaque_fragment>', 'float nv=clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.); float fr=pow(1.-nv,1.35); outgoingLight*=mix(vec3(1.),vec3(.16,.27,.28),clamp(fr*uEdge*1.15,0.,.92)); outgoingLight*=mix(vec3(1.),vec3(.83,.885,.865),uEdge);\n#include <opaque_fragment>'); };
  const jar = M(jarGeometry(seg), glass); add('jar', jar); jar.castShadow = false; jar.position.y = 0; jar.renderOrder = 5;
  // нитка між бурштином і перлиною: геометрія однакова, вершини рахуються від відстані
  const N = hi ? 56 : 32, RS = 14, sg = taper(new THREE.LineCurve3(V(0, 0), V(0, 1)), N, RS, () => 1), str = M(sg, paste({ thick: .7, steps: 5, scale: 2 })); str.frustumCulled = false; str.castShadow = true; root.add(str);
  const strand = (a, b, k) => { str.visible = k > .004; if (!str.visible) return; const p = sg.attributes.position, d = a.distanceTo(b), sag = .10 * Math.min(1, d); for (let i = 0; i <= N; i++) { const t = i / N, e = Math.pow(Math.abs(t * 2 - 1), 3.2), r = (.016 + .05 * k) * k + e * (.17 + .05 * k) * Math.min(1, k * 1.6), x = a.x + (b.x - a.x) * t + Math.sin(t * PI) * sag * .4, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t + Math.sin(t * PI * 2) * sag * .25; for (let j = 0; j <= RS; j++) { const q = j / RS * 2 * PI; p.setXYZ(i * (RS + 1) + j, x + Math.cos(q) * r, y, z + Math.sin(q) * r); } } p.needsUpdate = true; sg.computeVertexNormals(); };
  return { root, parts, strand, mats: { pearlM, amberM, stripM, lab, glass, lidM, bronze, steel, pink, edge2 } };
}
