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

/* ---------- Vidrio líquido: refracción solo donde el navegador la soporta bien ---------- */
const isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand)));
if (isChromium && CSS.supports('backdrop-filter', 'blur(2px)')) root.classList.add('refract');

/* ---------- Intro ---------- */
function ready() {
  body.classList.remove('is-loading');
  body.classList.add('is-ready');
}
$$('.hero__row, .hero__meta').forEach(el => el.classList.add('fade-up'));
if (reduced) { ready(); }
else {
  const intro = $('.intro'), count = $('#intro-count');
  const start = performance.now(), dur = 1300;
  (function tick(now) {
    const p = clamp((now - start) / dur);
    count.textContent = Math.round((1 - Math.pow(1 - p, 3)) * 100);
    if (p < 1) return requestAnimationFrame(tick);
    intro.classList.add('is-done');
    setTimeout(ready, 250);
    setTimeout(() => intro.remove(), 1300);
  })(start);
}

/* ---------- Reloj de Santiago ---------- */
const clock = $('#clock');
function setClock() {
  try { clock.textContent = 'Santiago ' + new Date().toLocaleTimeString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit' }); } catch { clock.textContent = ''; }
}
setClock(); setInterval(setClock, 30000);

/* ---------- Puntero ---------- */
const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });

const cursor = $('.cursor');
if (finePointer && !reduced) {
  body.classList.add('has-cursor');
  const dot = $('.cursor__dot'), ring = $('.cursor__ring'), label = $('.cursor__label');
  const r = { x: mouse.x, y: mouse.y };
  (function loop() {
    r.x = lerp(r.x, mouse.x, .18); r.y = lerp(r.y, mouse.y, .18);
    dot.style.transform = `translate(${mouse.x}px,${mouse.y}px)`;
    ring.style.transform = `translate(${r.x}px,${r.y}px)`;
    requestAnimationFrame(loop);
  })();
  document.addEventListener('pointerover', e => {
    const t = e.target.closest('a,button,summary,label,input,textarea,[data-cursor]');
    cursor.classList.toggle('is-hover', !!t);
    const text = t && t.closest('[data-cursor]') ? t.closest('[data-cursor]').dataset.cursor : '';
    cursor.classList.toggle('is-label', !!text);
    label.textContent = text;
  });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));

  /* Botones magnéticos */
  $$('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect();
      const x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height / 2;
      el.style.transform = `translate(${x * .22}px,${y * .3}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
} else if (cursor) cursor.remove();

/* Brillo especular del vidrio */
document.addEventListener('pointermove', e => {
  const g = e.target.closest && e.target.closest('.glass');
  if (!g) return;
  const b = g.getBoundingClientRect();
  g.style.setProperty('--gx', ((e.clientX - b.left) / b.width * 100) + '%');
  g.style.setProperty('--gy', ((e.clientY - b.top) / b.height * 100) + '%');
}, { passive: true });

/* ---------- Portada: fondo líquido en WebGL ---------- */
const hero = $('.hero');
const canvas = $('#gl');
let heroVisible = true;
new IntersectionObserver(([e]) => { heroVisible = e.isIntersecting; }).observe(hero);

(function initGL() {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const vs = `attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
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
  vec3 col=vec3(.012,.01,.012);
  col=mix(col,vec3(.32,.04,.01),g*.9);
  col=mix(col,vec3(1.,.33,.1),pow(g,2.6));
  col+=vec3(1.,.74,.42)*rib*pow(g,1.5)*.75;
  col+=vec3(1.,.4,.15)*.22*exp(-d*2.2);
  float right=smoothstep(-.95,.45,uv.x);
  col*=mix(.28,1.,right);
  col*=smoothstep(1.6,.15,length(uv*vec2(.75,1.05)));
  col+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233))+t)*43758.5453)-.5)*.035;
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
  const scale = innerWidth < 700 ? .5 : .62;
  function size() {
    const w = Math.round(canvas.clientWidth * scale), h = Math.round(canvas.clientHeight * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
  }
  const sm = { x: innerWidth * .65, y: innerHeight * .45 };
  const t0 = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (!heroVisible && hero.classList.contains('has-gl')) return;
    size();
    const b = canvas.getBoundingClientRect();
    sm.x = lerp(sm.x, mouse.x, .05); sm.y = lerp(sm.y, mouse.y, .05);
    gl.uniform2f(U.r, canvas.width, canvas.height);
    gl.uniform1f(U.t, reduced ? 12 : (now - t0) / 1000);
    gl.uniform2f(U.m, (sm.x - b.left) * scale, (b.height - (sm.y - b.top)) * scale);
    gl.uniform1f(U.s, clamp(-b.top / b.height));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (!hero.classList.contains('has-gl')) hero.classList.add('has-gl');
  }
  requestAnimationFrame(frame);
})();

/* Lente de vidrio que sigue al cursor en la portada */
if (finePointer && !reduced) {
  const lens = $('.lens');
  const l = { x: innerWidth * .6, y: innerHeight * .5 };
  hero.addEventListener('pointerenter', () => hero.classList.add('is-lensing'));
  hero.addEventListener('pointerleave', () => hero.classList.remove('is-lensing'));
  hero.addEventListener('pointerover', e => hero.classList.toggle('is-lensing', !e.target.closest('a,button,h1,p')));
  (function loop() {
    requestAnimationFrame(loop);
    if (!heroVisible) return;
    const b = hero.getBoundingClientRect();
    l.x = lerp(l.x, mouse.x, .09); l.y = lerp(l.y, mouse.y - b.top, .09);
    lens.style.transform = `translate(${l.x}px,${l.y}px)`;
  })();
}

/* ---------- Barra: se esconde al bajar, vuelve al subir ---------- */
const bar = $('.bar');
let lastY = scrollY;
const navLinks = $$('.bar nav a');
const navTargets = navLinks.map(a => $(a.getAttribute('href')));

/* ---------- Manifiesto: palabras que se encienden ---------- */
const manifesto = $('[data-words]');
const hot = ['taller,', 'bodega', 'planilla', 'innecesaria.'];
manifesto.innerHTML = manifesto.textContent.trim().split(/\s+/).map(w => `<span class="w${hot.includes(w) ? ' hot' : ''}">${w}</span>`).join(' ');
const words = $$('.w', manifesto);

/* ---------- Aplicaciones: escenas que avanzan con el scroll ---------- */
const apps = $('.apps');
const appButtons = $$('#apps-list button');
const scenes = $$('.scene');
const appsBar = $('#apps-bar');
let appIndex = -1;
function setApp(i) {
  if (i === appIndex && scenes[i].classList.contains('is-active')) return;
  appIndex = i;
  scenes.forEach((s, n) => s.classList.toggle('is-active', n === i));
  appButtons.forEach((b, n) => { b.classList.toggle('is-active', n === i); b.setAttribute('aria-pressed', String(n === i)); });
}
setApp(0);
appButtons.forEach((b, i) => b.addEventListener('click', () => {
  if (!desktop.matches) return setApp(i);
  const top = apps.offsetTop, span = apps.offsetHeight - innerHeight;
  scrollTo({ top: top + span * ((i + .5) / scenes.length), behavior: reduced ? 'auto' : 'smooth' });
}));

/* ---------- Método: recorrido horizontal ---------- */
const method = $('.method');
const track = $('#method-track');
const steps = $$('.step');
const methodBar = $('#method-bar');

/* ---------- Mindset: imagen que se abre ---------- */
const reveal = $('.reveal-img');
const frame = $('#reveal-frame');

/* ---------- Progreso de una sección fija (0 → 1) ---------- */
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

  // manifiesto
  const mb = manifesto.getBoundingClientRect();
  const mp = clamp((innerHeight * .85 - mb.top) / (mb.height + innerHeight * .35));
  const lit = Math.round(mp * words.length);
  words.forEach((w, i) => w.classList.toggle('on', i < lit));

  if (desktop.matches) {
    const ap = progress(apps);
    setApp(Math.min(scenes.length - 1, Math.floor(ap * scenes.length)));
    appsBar.style.transform = `scaleX(${ap})`;

    const mpg = progress(method);
    const dist = track.scrollWidth - innerWidth;
    track.style.transform = `translate3d(${-mpg * dist}px,0,0)`;
    methodBar.style.transform = `scaleX(${mpg})`;
    steps.forEach((s, i) => s.classList.toggle('is-lit', mpg >= i / steps.length - .02));
  }

  const rp = clamp(progress(reveal) * 1.6);
  const e = 1 - Math.pow(1 - rp, 3);
  frame.style.setProperty('--ci', (28 * (1 - e)) + '%');
  frame.style.setProperty('--cx', ((desktop.matches ? 30 : 12) * (1 - e)) + '%');
  frame.style.setProperty('--cr', (40 * (1 - e)) + 'px');
  frame.style.setProperty('--cs', 1.25 - .25 * e);
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Simulación ---------- */
const sequence = [
  ['Correo entrante', '«Necesitamos 40 cajas para el jueves».', 'El agente identifica el producto, la cantidad y la fecha. La consulta queda asociada a la ficha del cliente.', '40 cajas · Entrega solicitada para el jueves', 'Ver la preparación'],
  ['Borrador preparado', 'La propuesta reúne precio y disponibilidad.', 'El flujo consulta el inventario y la lista de precios acordada. Deja el plazo de despacho pendiente de confirmación.', 'Inventario consultado · Despacho por confirmar', 'Ver la aprobación'],
  ['Decisión del equipo', 'El vendedor confirma el plazo.', 'Revisa el borrador, acuerda la entrega y autoriza el envío. El sistema registra la decisión y prepara el seguimiento.', 'Propuesta aprobada · Seguimiento pendiente', 'Reiniciar simulación']
];
const nodes = $$('.node');
const wire = $('#wire');
const demo = $('#demo');
const timer = $('#sim-timer');
let stage = 0, simVisible = false, simClock = 0, simLast = 0;
const SIM_STEP = 5200;
function displayStage(i) {
  stage = i; simClock = 0;
  const [who, action, detail, receipt, next] = sequence[i];
  $('#who').textContent = who;
  $('#action').textContent = action;
  $('#detail').textContent = detail;
  $('#receipt').textContent = receipt;
  $('#advance').innerHTML = next + ' <i>' + (i === 2 ? '↺' : '→') + '</i>';
  nodes.forEach((n, k) => {
    n.classList.toggle('is-on', k <= i);
    n.classList.toggle('is-current', k === i);
    n.setAttribute('aria-pressed', String(k === i));
  });
  wire.style.strokeDashoffset = String(1000 - i * 500);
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
const fmt = v => v.toLocaleString('es-CL', { maximumFractionDigits: 1 });
let shownHours = 10, targetHours = 10, counting = false;
const selected = () => Math.max(0, radios.findIndex(r => r.checked));

function animateHours() {
  if (counting) return;
  counting = true;
  (function step() {
    shownHours = lerp(shownHours, targetHours, reduced ? 1 : .16);
    if (Math.abs(shownHours - targetHours) < .05) shownHours = targetHours;
    hoursEl.textContent = fmt(shownHours);
    if (shownHours !== targetHours) requestAnimationFrame(step); else counting = false;
  })();
}
function fill(input) { input.style.setProperty('--fill', ((input.value - input.min) / (input.max - input.min) * 100) + '%'); }
function hoursText() { return fmt(targetHours); }
function updateEstimate() {
  $('#vol').value = volume.value;
  $('#mins').value = duration.value;
  fill(volume); fill(duration);
  targetHours = volume.value * duration.value / 60;
  animateHours();
  if (!contextNote.hidden) includeEstimate();
}
function includeEstimate() {
  contextNote.textContent = processNames[selected()] + ' · Carga estimada: ' + volume.value + ' repeticiones por semana × ' + duration.value + ' minutos = ' + hoursText() + ' h semanales.';
  contextNote.hidden = false;
}
function updatePilot() {
  const [trial, ...fields] = pilots[selected()];
  const trialEl = $('#trial');
  trialEl.textContent = trial;
  const rows = fields.map((value, i) => {
    const row = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = headings[i];
    const dd = document.createElement('dd'); dd.textContent = value;
    row.append(dt, dd);
    return row;
  });
  $('#plan-fields').replaceChildren(...rows);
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
  const text = ['# Mi mapa de piloto · Nuvanza', processNames[selected()],
    'Carga actual estimada: ' + volume.value + ' repeticiones × ' + duration.value + ' min = ' + hoursText() + ' h/semana.',
    'Primera prueba: ' + trial, ...fields.map((v, i) => headings[i] + ': ' + v), 'Responsable del piloto: __________', 'Fecha de revisión: __________'].join('\n\n');
  download(text, 'Nuvanza-mi-mapa-de-piloto.txt');
  $('#saved-map').textContent = 'Mapa preparado. Puedes editarlo y compartirlo con tu equipo.';
});
updateEstimate(); updatePilot();

const pilot = $('.pilot'), pilotGlow = $('.pilot__glow');
pilot.addEventListener('pointermove', e => {
  const b = pilot.getBoundingClientRect();
  pilotGlow.style.setProperty('--px', ((e.clientX - b.left) - b.width * .3) * .35 + 'px');
  pilotGlow.style.setProperty('--py', ((e.clientY - b.top) - b.height * .5) * .35 + 'px');
});

/* ---------- Colección de esculturas ---------- */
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
  const x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
  tilt.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 18}deg)`;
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
if (!reduced) setInterval(() => { if (sculptVisible && !stageEl.matches(':hover')) { sculptTimer += 1; if (sculptTimer >= 5) showPiece(1); } }, 1000);

/* ---------- Resumen del diagnóstico ---------- */
$('#brief').addEventListener('submit', e => {
  e.preventDefault();
  const fields = new FormData(e.currentTarget);
  const summary = ['Diagnóstico inicial · Nuvanza', fields.get('empresa'), '', 'Proceso que queremos mejorar', fields.get('proceso'), contextNote.hidden ? '' : contextNote.textContent].filter(Boolean).join('\n');
  download(summary, 'Mi-resumen-Nuvanza.txt');
  $('#status').textContent = 'Resumen preparado. Puedes compartir el archivo con tu contacto de Nuvanza.';
});

/* ---------- Apariciones ---------- */
const risers = $$('main section:not(.hero) h2, .sub, .console, .form, .sim__panel, .pipeline, .faq details, .sculpture, .big-number');
risers.forEach(el => el.classList.add('rise'));
if ('IntersectionObserver' in window && !reduced) {
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
  }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  risers.forEach(el => io.observe(el));
} else risers.forEach(el => el.classList.add('in'));
})();
