/* Nuvanza 2.0 — interacciones (sin dependencias) */
(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const desktop = matchMedia('(min-width: 981px)');
const root = document.documentElement;
const body = document.body;

/* ---------- Vidrio líquido: refracción solo en navegadores Chromium ---------- */
const isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand)));
if (isChromium && CSS.supports('backdrop-filter', 'blur(2px)')) root.classList.add('refract');

/* ---------- Intro ---------- */
function ready() { body.classList.remove('is-loading'); body.classList.add('is-ready'); }
if (reduced) ready();
else {
  const intro = $('.intro'), count = $('#intro-count');
  const start = performance.now(), dur = 1200;
  (function tick(now) {
    const p = clamp((now - start) / dur);
    count.textContent = Math.round((1 - Math.pow(1 - p, 3)) * 100);
    if (p < 1) return requestAnimationFrame(tick);
    intro.classList.add('is-done');
    setTimeout(ready, 250);
    setTimeout(() => intro.remove(), 1300);
  })(start);
}

/* ---------- Puntero ---------- */
const mouse = { x: innerWidth * .7, y: innerHeight * .45 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

if (finePointer && !reduced) {
  $$('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - b.left - b.width / 2) * .18}px,${(e.clientY - b.top - b.height / 2) * .25}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}
document.addEventListener('pointermove', e => {
  const g = e.target.closest && e.target.closest('.glass');
  if (!g) return;
  const b = g.getBoundingClientRect();
  g.style.setProperty('--gx', ((e.clientX - b.left) / b.width * 100) + '%');
  g.style.setProperty('--gy', ((e.clientY - b.top) / b.height * 100) + '%');
}, { passive: true });

/* ---------- Portada: fondo líquido en WebGL ---------- */
const hero = $('.hero');
let heroVisible = true;
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);

(function initGL() {
  const canvas = $('#gl');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 r;uniform float t;uniform vec2 m;uniform float s;
vec2 h(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.+2.*fract(sin(p)*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.-2.*f);
return mix(mix(dot(h(i),f),dot(h(i+vec2(1,0)),f-vec2(1,0)),u.x),mix(dot(h(i+vec2(0,1)),f-vec2(0,1)),dot(h(i+vec2(1,1)),f-vec2(1,1)),u.x),u.y);}
float fbm(vec2 p){float v=0.,a=.55;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.03;a*=.5;}return v;}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 mm=(m-.5*r)/r.y;
  float d=length(uv-mm);
  float tt=t*.07;
  uv.y+=s*.35;
  vec2 q=vec2(fbm(uv*1.3+vec2(0.,tt)),fbm(uv*1.3+vec2(5.2,1.3)-tt));
  vec2 w=uv+q*1.35+.22*exp(-d*3.2)*(uv-mm);
  vec2 k=vec2(fbm(w*1.6+vec2(1.7,9.2)+tt*1.4),fbm(w*1.6+vec2(8.3,2.8)-tt));
  float f=fbm(w*1.4+k*1.6);
  float band=sin((w.x*1.6+w.y*1.1+f*5.)*2.4-t*.35);
  float rib=pow(smoothstep(.55,1.,band),2.);
  float g=smoothstep(-.25,.75,f+.15);
  vec3 col=vec3(.03,.024,.024);
  col=mix(col,vec3(.30,.07,.02),g*.9);
  col=mix(col,vec3(1.,.42,.16),pow(g,2.6));
  col+=vec3(1.,.76,.52)*rib*pow(g,1.5)*.6;
  col+=vec3(1.,.42,.16)*.18*exp(-d*2.2);
  col*=mix(.35,1.,smoothstep(-.95,.45,uv.x));
  col*=smoothstep(1.7,.15,length(uv*vec2(.75,1.05)));
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+t)*43758.5453)-.5)*.03;
  gl_FragColor=vec4(col,1.);
}`;
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const v = sh(gl.VERTEX_SHADER, vs), f = sh(gl.FRAGMENT_SHADER, fs);
  if (!v || !f) return;
  const prog = gl.createProgram(); gl.attachShader(prog, v); gl.attachShader(prog, f); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = { r: gl.getUniformLocation(prog, 'r'), t: gl.getUniformLocation(prog, 't'), m: gl.getUniformLocation(prog, 'm'), s: gl.getUniformLocation(prog, 's') };
  const scale = innerWidth < 700 ? .5 : .6;
  const sm = { x: mouse.x, y: mouse.y };
  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!heroVisible && hero.classList.contains('has-gl')) return;
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const b = canvas.getBoundingClientRect();
    sm.x = lerp(sm.x, mouse.x, .05); sm.y = lerp(sm.y, mouse.y, .05);
    gl.uniform2f(U.r, w, h);
    gl.uniform1f(U.t, reduced ? 12 : (now - t0) / 1000);
    gl.uniform2f(U.m, (sm.x - b.left) * scale, (b.height - (sm.y - b.top)) * scale);
    gl.uniform1f(U.s, clamp(-b.top / b.height));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    hero.classList.add('has-gl');
  }
  requestAnimationFrame(frame);
})();

/* ---------- Esfera de vidrio con puntos ---------- */
(function sphere() {
  const cv = $('#sphere');
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  const N = innerWidth < 700 ? 320 : 520;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - y * y), phi = i * 2.399963;
    pts.push({ x: Math.cos(phi) * r, y, z: Math.sin(phi) * r, hot: Math.random() < .035, s: .6 + Math.random() * .9 });
  }
  const links = [];
  for (let i = 0; i < N; i++) {
    if (i % 2) continue;
    let best = [], a = pts[i];
    for (let j = 0; j < N; j++) {
      if (j === i) continue;
      const b = pts[j], d = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
      best.push([d, j]);
    }
    best.sort((p, q) => p[0] - q[0]);
    links.push([i, best[1 + (i % 3)][1]]);
    if (i % 6 === 0) links.push([i, best[6][1]]);
  }
  let rotY = 0, rotX = -.32, vel = .0022, drag = null;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    vel = (e.clientX - drag.x) * .0009;
    rotX = clamp(rotX + (e.clientY - drag.y) * .003, -1, 1);
    drag = { x: e.clientX, y: e.clientY };
  });
  const end = () => { drag = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  const proj = new Array(N);
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
  }
  addEventListener('resize', resize); resize();
  const t0 = performance.now();
  function draw(now) {
    requestAnimationFrame(draw);
    if (!heroVisible) return;
    if (cv.clientWidth !== W) resize();
    const t = (now - t0) / 1000;
    if (!drag) vel = lerp(vel, .0022, .02);
    rotY += reduced ? 0 : vel;
    const mx = (mouse.x / innerWidth - .5) * .25;
    const cy = Math.cos(rotY + mx), sy = Math.sin(rotY + mx), cx = Math.cos(rotX), sx = Math.sin(rotX);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const R = Math.min(W, H) * .38, ox = W / 2, oy = H / 2 + Math.sin(t * .6) * 6;

    // cuerpo de vidrio
    let g = ctx.createRadialGradient(ox - R * .35, oy - R * .45, R * .05, ox, oy, R * 1.02);
    g.addColorStop(0, 'rgba(255,255,255,.30)'); g.addColorStop(.45, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,.12)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, R * 1.02, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(ox, oy, R * .99, 0, 7); ctx.stroke();

    for (let i = 0; i < N; i++) {
      const p = pts[i];
      const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
      const y2 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
      proj[i] = [ox + x1 * R, oy + y2 * R, z2];
    }
    ctx.lineWidth = .7;
    for (const [a, b] of links) {
      const A = proj[a], B = proj[b], d = (A[2] + B[2]) / 2;
      ctx.strokeStyle = `rgba(255,236,224,${.04 + .22 * (d + 1) / 2})`;
      ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    }
    for (let i = 0; i < N; i++) {
      const [x, y, z] = proj[i], k = (z + 1) / 2, p = pts[i];
      if (p.hot) {
        ctx.fillStyle = `rgba(255,109,41,${.35 + .65 * k})`;
        ctx.beginPath(); ctx.arc(x, y, 1.6 + 2 * k, 0, 7); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,248,242,${.15 + .8 * k})`;
        const s = (.5 + 1.4 * k) * p.s;
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    }
    // brillo especular
    g = ctx.createRadialGradient(ox - R * .45, oy - R * .5, 0, ox - R * .45, oy - R * .5, R * .5);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(ox, oy, R, 0, 7); ctx.fill();

    // órbita con cometas
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(-.32);
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(0, 0, R * 1.42, R * .36, 0, 0, 7); ctx.stroke();
    for (let c = 0; c < 3; c++) {
      const base = (reduced ? 0 : t * .35) + c * 2.1;
      for (let k = 0; k < 14; k++) {
        const a = base - k * .03;
        ctx.fillStyle = `rgba(255,${120 + k * 6},${60 + k * 8},${(1 - k / 14) * .9})`;
        ctx.beginPath(); ctx.arc(Math.cos(a) * R * 1.42, Math.sin(a) * R * .36, 2.6 * (1 - k / 16), 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
  requestAnimationFrame(draw);
})();

/* ---------- Panel "en vivo" ---------- */
(function feed() {
  const list = $('#feed');
  const items = [['Cotización preparada', 'Por aprobar'], ['Factura conciliada', 'Lista'], ['Pedido 2381 en riesgo', 'Avisado'], ['Consulta respondida', 'Atendida'], ['Reporte semanal listo', 'Enviado'], ['Seguimiento enviado', 'Hecho']];
  let k = 0, minutes = 0;
  const time = offset => {
    try { return new Date(Date.now() - offset * 60000).toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false }); }
    catch { return '--:--'; }
  };
  function push(offset, animate) {
    const [text, tag] = items[k++ % items.length];
    const li = document.createElement('li');
    li.innerHTML = `<time>${time(offset)}</time><span></span><mark></mark>`;
    li.querySelector('span').textContent = text;
    li.querySelector('mark').textContent = tag;
    if (animate) li.classList.add('is-new');
    list.prepend(li);
    while (list.children.length > 3) list.lastElementChild.remove();
  }
  push(9, false); push(4, false); push(0, false);
  if (!reduced) setInterval(() => { if (heroVisible) push(minutes, true); }, 2800);
})();

/* ---------- Barra ---------- */
const bar = $('.bar');
let lastY = scrollY;
const navLinks = $$('.bar nav a');
const navTargets = navLinks.map(a => $(a.getAttribute('href')));

/* ---------- Manifiesto ---------- */
const manifesto = $('[data-words]');
const hot = ['taller,', 'bodega', 'planilla', 'innecesaria.'];
manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/).map(w => `<span class="w${hot.includes(w) ? ' hot' : ''}">${w}</span>`).join(' ');
const words = $$('.w', manifesto);

/* ---------- Aplicaciones: hoy vs. con Nuvanza ---------- */
const cases = [
  { title: 'Una cotización que sí tiene seguimiento.', bar: 'Bandeja · Cotizaciones', measure: 'Tiempo hasta el primer seguimiento.',
    hoy: 'Una distribuidora envía una cotización por correo. El viernes, el vendedor revisa su bandeja para acordarse de a quién llamar.',
    nv: 'Conectamos correo y CRM. Cada mañana el vendedor recibe sus cotizaciones pendientes, el último mensaje y un borrador de seguimiento que puede editar.',
    rows: [['DS', 'Distribuidora Sur', 'Cotización 500 cajas', 'Sin respuesta · 6 d', 'Seguimiento listo'], ['CN', 'Clínica Norte', 'Insumos mensuales', 'Olvidada', 'Borrador listo'], ['FV', 'Ferretería Valle', 'Pedido urgente', '¿Quién la tiene?', 'Asignada'], ['LM', 'Lácteos del Maule', 'Reposición', 'Sin respuesta · 3 d', 'Seguimiento listo']],
    sum: [['4', 'cotizaciones sin seguimiento'], ['0', 'pendientes: cada vendedor tiene su borrador']] },
  { title: 'Una factura pasa una sola vez por tu equipo.', bar: 'Compras · Facturas', measure: 'Minutos de trabajo manual por factura.',
    hoy: 'Llega una factura en PDF por 48 unidades. La orden de compra dice 40. Alguien abre ambos archivos y compara línea por línea.',
    nv: 'El sistema extrae cantidades y precios, los contrasta con la orden y señala la diferencia de ocho unidades. Compras decide si pide una corrección.',
    rows: [['F', 'Factura 1043', 'Proveedor Andes · 48 u.', 'Por digitar', 'Diferencia: 8 u.'], ['F', 'Factura 1044', 'Embalajes Sur · 120 u.', 'Por digitar', 'Cuadra con OC'], ['F', 'Factura 1045', 'Transportes Ruta 5', 'Por revisar', 'Cuadra con OC'], ['F', 'Factura 1046', 'Insumos Pacífico', 'En PDF', 'Cuadra con OC']],
    sum: [['32', 'minutos por factura, a mano'], ['1', 'diferencia para que Compras decida']] },
  { title: 'Un pedido atrasado encuentra responsable.', bar: 'Despacho · Pedidos', measure: 'Tiempo entre la demora y la primera acción.',
    hoy: 'Despacho prometió entregar el jueves. El pedido sigue en preparación el miércoles en la tarde y ventas todavía lo ve como confirmado.',
    nv: 'Conectamos la orden con el estado de bodega. Cuando peligra el plazo, el responsable recibe el número de pedido y la fecha comprometida.',
    rows: [['#', 'Pedido 2381', 'Comprometido: jueves', 'Confirmado', 'En riesgo · avisado'], ['#', 'Pedido 2382', 'Comprometido: viernes', 'Confirmado', 'A tiempo'], ['#', 'Pedido 2383', 'Comprometido: jueves', 'Confirmado', 'A tiempo'], ['#', 'Pedido 2384', 'Comprometido: lunes', 'Sin estado', 'Preparando']],
    sum: [['?', 'pedidos en riesgo: nadie lo sabe aún'], ['1', 'pedido en riesgo, con responsable']] },
  { title: 'Una consulta llega con su historia.', bar: 'WhatsApp · Consultas', measure: 'Tiempo de respuesta a consultas de despacho.',
    hoy: 'Una compradora pregunta «¿dónde está mi pedido?». Tu equipo abre la tienda, busca la compra y copia el enlace del transportista.',
    nv: 'Un agente identifica el pedido y responde con el estado de despacho. Si hay un reclamo, una persona toma el caso con el historial completo.',
    rows: [['A', 'Andrea', '¿Dónde está mi pedido?', 'Sin responder · 3 h', 'Respondida · 20:41'], ['F', 'Felipe', '¿Despachan a regiones?', 'Sin responder · 5 h', 'Respondida · 22:15'], ['C', 'Carolina', 'No me llegó el pedido', 'Sin responder', 'Con una persona'], ['T', 'Tomás', '¿Cuándo llega?', 'Sin responder · 11 h', 'Respondida · 07:30']],
    sum: [['4', 'consultas esperando'], ['0', 'pendientes · 1 caso con una persona']] },
  { title: 'El reporte está listo antes de la reunión.', bar: 'Dirección · Reporte semanal', measure: 'Horas dedicadas a preparar el reporte semanal.',
    hoy: 'El lunes, dirección recibe tres cifras de venta distintas. Una planilla incluye devoluciones y otra cuenta pedidos aún sin pagar.',
    nv: 'Acordamos qué cuenta como venta y conectamos pedidos, pagos y devoluciones. El reporte conserva el detalle para revisar cada diferencia.',
    rows: [['A', 'Ventas · planilla A', 'Incluye devoluciones', '$48,2 M', 'Definición acordada'], ['B', 'Ventas · planilla B', 'Cuenta pedidos sin pagar', '$51,7 M', 'Definición acordada'], ['S', 'Ventas · sistema', 'Otra definición', '$45,9 M', 'Fuente única'], ['R', 'Reporte del lunes', 'Armado a mano', 'Domingo noche', 'Listo 08:00']],
    sum: [['3', 'cifras de venta distintas'], ['1', 'cifra, con el detalle para revisar']] }
];
const apps = $('.apps');
const appButtons = $$('#apps-list button');
const mock = $('#mock');
const toggle = $('.toggle');
const toggleButtons = $$('.toggle button');
const appsBar = $('#apps-bar');
let appIndex = -1, mode = 'hoy', flipTimer = 0;

function setMode(m) {
  mode = m;
  const c = cases[appIndex], nv = m === 'nuvanza';
  toggle.classList.toggle('is-nuvanza', nv);
  toggleButtons.forEach(b => b.classList.toggle('is-on', b.dataset.mode === m));
  mock.classList.toggle('mode-hoy', !nv);
  mock.classList.toggle('mode-nuvanza', nv);
  $$('.tag', mock).forEach((t, i) => { t.textContent = c.rows[i][nv ? 4 : 3]; });
  const [n, label] = c.sum[nv ? 1 : 0];
  $('.mock__sum strong', mock).textContent = n;
  $('.mock__sum span', mock).textContent = label;
  const desc = $('#app-desc');
  desc.textContent = nv ? c.nv : c.hoy;
  if (!reduced) { desc.classList.remove('swap'); void desc.offsetWidth; desc.classList.add('swap'); }
}
function setApp(i) {
  if (i === appIndex) return;
  appIndex = i;
  const c = cases[i];
  appButtons.forEach((b, n) => { b.classList.toggle('is-active', n === i); b.setAttribute('aria-pressed', String(n === i)); });
  mock.innerHTML = `<div class="mock__bar"><span></span><span class="mock__dots"><i></i><i></i><i></i></span></div><div class="mock__rows">${c.rows.map(() => '<div class="row"><span class="row__av"></span><span class="row__t"><b></b><span></span></span><span class="tag"></span></div>').join('')}</div><div class="mock__sum"><strong></strong><span></span></div>`;
  $('.mock__bar span', mock).textContent = c.bar;
  $$('.row', mock).forEach((r, n) => {
    $('.row__av', r).textContent = c.rows[n][0];
    $('.row__t b', r).textContent = c.rows[n][1];
    $('.row__t span', r).textContent = c.rows[n][2];
  });
  $('#app-title').textContent = c.title;
  $('#app-measure').textContent = c.measure;
  $('#app-link').dataset.process = i;
  if (!reduced) { mock.classList.remove('swap'); void mock.offsetWidth; mock.classList.add('swap'); }
  setMode('hoy');
  clearTimeout(flipTimer);
  flipTimer = setTimeout(() => setMode('nuvanza'), reduced ? 0 : 1700);
}
toggleButtons.forEach(b => b.addEventListener('click', () => { clearTimeout(flipTimer); setMode(b.dataset.mode); }));
setApp(0);
appButtons.forEach((b, i) => b.addEventListener('click', () => {
  if (!desktop.matches) return setApp(i);
  const span = apps.offsetHeight - innerHeight;
  scrollTo({ top: apps.offsetTop + span * ((i + .5) / cases.length), behavior: reduced ? 'auto' : 'smooth' });
}));

/* ---------- Método e imagen ---------- */
const method = $('.method');
const track = $('#method-track');
const steps = $$('.step');
const methodBar = $('#method-bar');
const reveal = $('.reveal-img');
const frame = $('#reveal-frame');

function progress(el) {
  const b = el.getBoundingClientRect();
  return clamp(-b.top / (b.height - innerHeight));
}
let ticking = false;
function onScroll() {
  ticking = false;
  const y = scrollY;
  bar.classList.toggle('is-hidden', y > lastY && y > 300);
  lastY = y;
  let current = -1;
  navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * .4) current = i; });
  navLinks.forEach((a, i) => a.classList.toggle('is-current', i === current));

  const mb = manifesto.getBoundingClientRect();
  const lit = Math.round(clamp((innerHeight * .85 - mb.top) / (mb.height + innerHeight * .35)) * words.length);
  words.forEach((w, i) => w.classList.toggle('on', i < lit));

  if (desktop.matches) {
    const ap = progress(apps);
    setApp(Math.min(cases.length - 1, Math.floor(ap * cases.length)));
    appsBar.style.transform = `scaleX(${ap})`;
    const mp = progress(method);
    track.style.transform = `translate3d(${-mp * (track.scrollWidth - innerWidth)}px,0,0)`;
    methodBar.style.transform = `scaleX(${mp})`;
    steps.forEach((s, i) => s.classList.toggle('is-lit', mp >= i / steps.length - .02));
  }
  const e = 1 - Math.pow(1 - clamp(progress(reveal) * 1.6), 3);
  frame.style.setProperty('--ci', (28 * (1 - e)) + '%');
  frame.style.setProperty('--cx', ((desktop.matches ? 30 : 12) * (1 - e)) + '%');
  frame.style.setProperty('--cr', (40 * (1 - e)) + 'px');
  frame.style.setProperty('--cs', 1.25 - .25 * e);
  frame.nextElementSibling.style.setProperty('--ts', .6 + .4 * e);
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Simulación ---------- */
const sequence = [
  ['Correo entrante', '«Necesitamos 40 cajas para el jueves».', 'El agente identifica el producto, la cantidad y la fecha. La consulta queda asociada a la ficha del cliente.', '40 cajas · Entrega solicitada para el jueves', 'Ver la preparación', 'Nueva'],
  ['Borrador preparado', 'La propuesta reúne precio y disponibilidad.', 'El flujo consulta el inventario y la lista de precios acordada. Deja el plazo de despacho pendiente de confirmación.', 'Inventario consultado · Despacho por confirmar', 'Ver la aprobación', 'Borrador listo'],
  ['Decisión del equipo', 'El vendedor confirma el plazo.', 'Revisa el borrador, acuerda la entrega y autoriza el envío. El sistema registra la decisión y prepara el seguimiento.', 'Propuesta aprobada · Seguimiento pendiente', 'Reiniciar simulación', 'Aprobada por el vendedor']
];
const nodes = $$('.node');
const wire = $('#wire');
const demo = $('#demo');
const timer = $('#sim-timer');
const ticketRows = $$('.ticket__row');
const ticketStatus = $('#ticket-status');
let stage = 0, simVisible = false, simClock = 0, simLast = 0;
const SIM_STEP = 5200;
function displayStage(i) {
  stage = i; simClock = 0;
  const [who, action, detail, receipt, next, status] = sequence[i];
  $('#who').textContent = who;
  $('#action').textContent = action;
  $('#detail').textContent = detail;
  $('#receipt').textContent = receipt;
  $('#advance').innerHTML = next + ' <i>' + (i === 2 ? '↺' : '→') + '</i>';
  nodes.forEach((n, k) => { n.classList.toggle('is-on', k <= i); n.classList.toggle('is-current', k === i); n.setAttribute('aria-pressed', String(k === i)); });
  wire.style.strokeDashoffset = String(1000 - i * 500);
  ticketRows.forEach(r => r.classList.toggle('is-off', Number(r.dataset.from || 0) > i));
  ticketStatus.textContent = status;
  ticketStatus.classList.toggle('is-done', i === 2);
  if (!reduced) ['#who', '#action', '#detail', '#receipt'].forEach(s => { const el = $(s); el.classList.remove('swap'); void el.offsetWidth; el.classList.add('swap'); });
}
nodes.forEach((n, i) => n.addEventListener('click', () => displayStage(i)));
$('#advance').addEventListener('click', () => displayStage((stage + 1) % sequence.length));
new IntersectionObserver(([e]) => { simVisible = e.isIntersecting; }, { threshold: .4 }).observe(demo);
demo.addEventListener('pointerenter', () => { demo.dataset.hold = '1'; });
demo.addEventListener('pointerleave', () => { delete demo.dataset.hold; });
displayStage(0);
if (!reduced) {
  (function simLoop(now) {
    requestAnimationFrame(simLoop);
    const dt = simLast ? now - simLast : 0; simLast = now;
    if (!simVisible || demo.dataset.hold) return;
    simClock += dt;
    timer.style.transform = `scaleX(${clamp(simClock / SIM_STEP)})`;
    if (simClock >= SIM_STEP) displayStage((stage + 1) % sequence.length);
  })(0);
}

/* ---------- Mapa de piloto ---------- */
const pilots = [
  ['Revisa las últimas 10 cotizaciones junto al vendedor. Prepara un seguimiento solo para las que siguen abiertas.', 'Correo enviado, ficha de cliente y estado del CRM.', 'El vendedor valida el precio y autoriza el mensaje.', 'Tiempo hasta el seguimiento y mensajes que el vendedor tuvo que corregir.'],
  ['Contrasta 10 facturas con sus órdenes de compra. Incluye una con diferencias de cantidad o precio.', 'Factura, orden de compra y tolerancias acordadas.', 'Compras resuelve diferencias antes de autorizar el pago.', 'Minutos por factura y diferencias correctamente detectadas.'],
  ['Toma 10 pedidos con fecha comprometida. Comprueba cuáles habrían dado una alerta útil antes del atraso.', 'Estado de bodega, fecha prometida y responsable.', 'Despacho decide si cambia la ruta o informa un nuevo plazo.', 'Horas de anticipación de la alerta y falsas alarmas.'],
  ['Revisa 10 consultas sobre despachos. Prueba respuestas sobre pedidos en tránsito, entregados y extraviados.', 'Consulta, pedido de Shopify y estado del transportista.', 'Atención resuelve reclamos y decide sobre compensaciones.', 'Respuestas correctas y casos derivados a tiempo.'],
  ['Reconstruye un reporte semanal con pedidos, pagos y devoluciones. Contrasta el total con el cierre aprobado.', 'Pedidos, pagos, devoluciones y definición acordada de venta.', 'Finanzas revisa diferencias y aprueba el cierre.', 'Tiempo de preparación y diferencias pendientes de conciliación.']
];
const processNames = ['Cotizaciones sin seguimiento', 'Facturas digitadas a mano', 'Pedidos que se atrasan', 'Consultas repetidas por WhatsApp', 'Reportes que llegan tarde'];
const headings = ['Datos necesarios', 'Quién decide', 'Qué medir'];
const radios = $$('input[name=process]');
const volume = $('#volume'), duration = $('#duration');
const hoursEl = $('#hours');
const contextNote = $('#context-note');
const dotsEl = $('#dots');
const DOTS = 160;
dotsEl.innerHTML = '<i></i>'.repeat(DOTS);
const dots = $$('i', dotsEl);
const fmt = v => v.toLocaleString('es-CL', { maximumFractionDigits: 1 });
let shownHours = 10, targetHours = 10, counting = false;
const selected = () => Math.max(0, radios.findIndex(r => r.checked));

function paintDots(h) {
  const lit = Math.min(DOTS, Math.round(h));
  dots.forEach((d, i) => { d.classList.toggle('on', i < lit); d.classList.toggle('hot', i < lit && i >= lit - 4); });
}
function animateHours() {
  if (counting) return;
  counting = true;
  (function step() {
    shownHours = lerp(shownHours, targetHours, reduced ? 1 : .16);
    if (Math.abs(shownHours - targetHours) < .05) shownHours = targetHours;
    hoursEl.textContent = fmt(shownHours);
    paintDots(shownHours);
    if (shownHours !== targetHours) requestAnimationFrame(step); else counting = false;
  })();
}
const fill = input => input.style.setProperty('--fill', ((input.value - input.min) / (input.max - input.min) * 100) + '%');
function updateEstimate() {
  $('#vol').value = volume.value;
  $('#mins').value = duration.value;
  fill(volume); fill(duration);
  targetHours = volume.value * duration.value / 60;
  animateHours();
  if (!contextNote.hidden) includeEstimate();
}
function includeEstimate() {
  contextNote.textContent = processNames[selected()] + ' · Carga estimada: ' + volume.value + ' repeticiones por semana × ' + duration.value + ' minutos = ' + fmt(targetHours) + ' h semanales.';
  contextNote.hidden = false;
}
function updatePilot() {
  const [trial, ...fields] = pilots[selected()];
  $('#trial').textContent = trial;
  $('#plan-fields').replaceChildren(...fields.map((value, i) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = headings[i];
    const dd = document.createElement('dd'); dd.textContent = value;
    row.append(dt, dd);
    return row;
  }));
  if (!reduced) { const plan = $('#pilot-plan'); plan.classList.remove('swap'); void plan.offsetWidth; plan.classList.add('swap'); }
  if (!contextNote.hidden) includeEstimate();
  $('#saved-map').textContent = '';
}
[volume, duration].forEach(i => i.addEventListener('input', updateEstimate));
radios.forEach(r => r.addEventListener('change', updatePilot));
$('#carry').addEventListener('click', includeEstimate);
$$('[data-process]').forEach(link => link.addEventListener('click', () => {
  radios[Number(link.dataset.process)].checked = true;
  updatePilot();
}));
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
$('#save-map').addEventListener('click', () => {
  const [trial, ...fields] = pilots[selected()];
  download(['# Mi mapa de piloto · Nuvanza', processNames[selected()],
    'Carga actual estimada: ' + volume.value + ' repeticiones × ' + duration.value + ' min = ' + fmt(targetHours) + ' h/semana.',
    'Primera prueba: ' + trial, ...fields.map((v, i) => headings[i] + ': ' + v), 'Responsable del piloto: __________', 'Fecha de revisión: __________'].join('\n\n'), 'Nuvanza-mi-mapa-de-piloto.txt');
  $('#saved-map').textContent = 'Mapa preparado. Puedes editarlo y compartirlo con tu equipo.';
});
updateEstimate(); updatePilot();

/* ---------- Colección ---------- */
const collection = [
  ['expansion', 'Potencial', 'Cinta de vidrio naranja que se expande en dos bucles'],
  ['inteligencia', 'Inteligencia', 'Esferas de vidrio conectadas por filamentos'],
  ['ambicion', 'Ambición', 'Láminas de vidrio que ascienden en una espiral'],
  ['colaboracion', 'Colaboración', 'Dos bandas de vidrio entrelazadas'],
  ['transformacion', 'Transformación', 'Un cubo de vidrio se extiende hasta formar una gota'],
  ['ingenieria', 'Ingeniería', 'Prismas de vidrio ensamblados con precisión']
];
collection.forEach(([f]) => { const i = new Image(); i.src = 'assets/' + f + '.webp'; });
const img = $('#sculpture'), stageEl = $('#sculpture-stage'), tilt = $('#tilt');
let current = 0, sculptVisible = false, sculptTimer = 0;
function showPiece(offset) {
  current = (current + offset + collection.length) % collection.length;
  const [file, title, alt] = collection[current];
  img.classList.add('is-out');
  setTimeout(() => {
    img.src = 'assets/' + file + '.webp';
    img.alt = alt;
    $('#piece').textContent = title;
    $('#piece-n').textContent = String(current + 1).padStart(2, '0');
    img.classList.remove('is-out');
  }, reduced ? 0 : 320);
  sculptTimer = 0;
}
$('#prev').addEventListener('click', () => showPiece(-1));
$('#next').addEventListener('click', () => showPiece(1));
stageEl.addEventListener('pointermove', e => {
  const b = stageEl.getBoundingClientRect();
  tilt.style.transform = `rotateY(${((e.clientX - b.left) / b.width - .5) * 18}deg) rotateX(${-((e.clientY - b.top) / b.height - .5) * 18}deg)`;
});
stageEl.addEventListener('pointerleave', () => { tilt.style.transform = ''; });
let sx = null;
stageEl.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
stageEl.addEventListener('touchend', e => {
  if (sx === null) return;
  const dx = e.changedTouches[0].clientX - sx;
  if (Math.abs(dx) > 40) showPiece(dx < 0 ? 1 : -1);
  sx = null;
});
new IntersectionObserver(([e]) => { sculptVisible = e.isIntersecting; }, { threshold: .5 }).observe(stageEl);
if (!reduced) setInterval(() => { if (sculptVisible && !stageEl.matches(':hover') && ++sculptTimer >= 5) showPiece(1); }, 1000);

/* ---------- Resumen del diagnóstico ---------- */
$('#brief').addEventListener('submit', e => {
  e.preventDefault();
  const fields = new FormData(e.currentTarget);
  download(['Diagnóstico inicial · Nuvanza', fields.get('empresa'), '', 'Proceso que queremos mejorar', fields.get('proceso'), contextNote.hidden ? '' : contextNote.textContent].filter(Boolean).join('\n'), 'Mi-resumen-Nuvanza.txt');
  $('#status').textContent = 'Resumen preparado. Puedes compartir el archivo con tu contacto de Nuvanza.';
});

/* ---------- Apariciones ---------- */
const risers = $$('main section:not(.hero):not(.reveal-img) h2, .sub, .pilot__box, .form, .sim__panel, .pipeline, .faq details, .sculpture, .apps__panel');
risers.forEach(el => el.classList.add('rise'));
if (!reduced) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  risers.forEach(el => io.observe(el));
} else risers.forEach(el => el.classList.add('in'));
})();
