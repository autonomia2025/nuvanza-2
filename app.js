/* Nuvanza — Website Refinement V4 · interacciones (sin dependencias) */

/* ---------------------------------------------------------------------------
   CONFIGURACIÓN — canales comerciales (placeholders configurables).
   Mientras estén vacíos, la página no simula envíos: lo dice con claridad.
   formEndpoint  : URL que recibe un POST JSON con cada solicitud (CRM, Formspree, etc.)
   contactEmail  : correo comercial; si no hay endpoint se abre el cliente de correo
   calendarUrl   : enlace de agenda (Cal.com, Calendly, Google Calendar…)
   sofiaEndpoint : futuro motor de Sofía. Recibirá el brief del Potential Map
                   (sitio web, objetivos, áreas e ideas elegidas). Hoy no existe.
--------------------------------------------------------------------------- */
const CONFIG = {
  formEndpoint: '',
  contactEmail: '',
  calendarUrl: '',
  sofiaEndpoint: ''
};

(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const phone = matchMedia('(max-width: 760px)');
const body = document.body;

/* ---------- Arranque ---------- */
const heroImg = $('.hero__media img');
let started = false;
const start = () => { if (started) return; started = true; requestAnimationFrame(() => body.classList.add('is-ready')); };
if (heroImg.complete) start(); else { heroImg.addEventListener('load', start); heroImg.addEventListener('error', start); setTimeout(start, 1400); }

/* ---------- Botones magnéticos (solo con puntero fino) ---------- */
if (fine && !reduced) {
  $$('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - b.left - b.width / 2) * .14}px,${(e.clientY - b.top - b.height / 2) * .2}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
}

/* ---------- Titulares: palabra por palabra ---------- */
function splitWords(el) {
  const out = [];
  el.childNodes.forEach(node => {
    const tag = node.nodeType === 1 ? node.tagName.toLowerCase() : null;
    if (node.nodeType !== 3 && !tag) return;
    node.textContent.split(/(\s+)/).forEach(t => {
      if (!t) return;
      if (/^\s+$/.test(t)) out.push(' ');
      else out.push(`<span class="w"><span>${tag ? `<${tag}>${esc(t)}</${tag}>` : esc(t)}</span></span>`);
    });
  });
  el.innerHTML = out.join('');
  $$('.w > span', el).forEach((s, i) => { s.style.transitionDelay = (i * .045) + 's'; });
}
$$('.split').forEach(splitWords);
const splitIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); splitIO.unobserve(e.target); } }), { threshold: .3 });
$$('.split').forEach(el => reduced ? el.classList.add('in') : splitIO.observe(el));

/* ---------- Navegación ---------- */
const nav = $('#nav');
const themed = $$('[data-theme]');
const navLinks = $$('.nav__links a');
const navTargets = navLinks.map(a => $(a.getAttribute('href')));
const menuBtn = $('#menu-btn'), menu = $('#menu');
let lastY = scrollY, navLock = 0;
// Tras un salto con un enlace interno, la barra se mantiene visible
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) { navLock = performance.now() + 2200; nav.classList.remove('is-hidden'); } });
function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.querySelector('.sr').textContent = open ? 'Cerrar menú' : 'Menú';
  body.style.overflow = open ? 'hidden' : '';
  nav.classList.toggle('is-dark', open || nav.dataset.theme === 'dark');
  nav.classList.remove('is-hidden');
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
$$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });

const mind = $('#nosotros');
function updateNav() {
  const y = scrollY, probe = 40;
  let theme = 'dark';
  for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) { theme = s.dataset.theme; break; } }
  if (mind.classList.contains('is-final')) { const r = mind.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) theme = 'light'; }
  nav.dataset.theme = theme;
  if (menu.hidden) nav.classList.toggle('is-dark', theme === 'dark');
  nav.classList.toggle('is-scrolled', y > 30);
  if (menu.hidden && y > lastY + 4 && y > 700 && performance.now() > navLock) nav.classList.add('is-hidden');
  if (y < lastY - 4) nav.classList.remove('is-hidden');
  lastY = y;
  let cur = -1;
  navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * .4) cur = i; });
  navLinks.forEach((a, i) => a.classList.toggle('is-current', i === cur));
}

/* ==========================================================================
   TECNOLOGÍA EN ACCIÓN — cuatro sistemas con pantalla realista
   Cada elemento con data-at aparece en ese paso; data-until lo retira;
   data-alt cambia su estado desde ese paso. Datos ficticios.
   ========================================================================== */
const demos = [
  { name: 'Comercial', app: 'Sistema comercial', kind: 'comercial',
    steps: [
      { t: 'Llega una consulta', d: 'Un cliente escribe por WhatsApp a las 21:40, fuera del horario de oficina.' },
      { t: 'El agente entiende la solicitud', d: 'Identifica producto, cantidad y fecha de entrega sin que nadie lo lea antes.' },
      { t: 'Reconoce al cliente', d: 'Consulta el CRM: cliente existente, condiciones comerciales vigentes y ejecutivo asignado.' },
      { t: 'Valida stock y precio', d: 'Revisa inventario, lista de precios y cupo de despacho antes de comprometer nada.' },
      { t: 'Prepara la cotización', d: 'Arma la cotización con las condiciones de ese cliente y la deja lista para revisión.' },
      { t: 'El vendedor aprueba', d: 'Una persona revisa y aprueba con un toque. El agente no envía precios sin autorización.', h: 1 },
      { t: 'Responde y agenda', d: 'Envía la cotización, propone una llamada y la deja en la agenda del vendedor.' },
      { t: 'Hace seguimiento', d: 'Si el cliente no responde, programa un recordatorio y avisa al vendedor.' }],
    screen: `
      <section class="pn"><header class="pn__h"><b>WhatsApp Business</b><span>+56 9 •••• ••12</span></header>
        <p class="msg" style="opacity:.45">Gracias, recibimos el pedido anterior.<time>Martes</time></p>
        <p class="msg" data-at="0">Hola, ¿tienen 200 unidades del modelo B-40 para el lunes? Es para nuestra sucursal norte.<time>21:40</time></p>
        <div class="tags" data-at="1"><span class="tag tag--sig">Intención · cotización</span><span class="tag">B-40</span><span class="tag">200 u.</span><span class="tag">Entrega · lunes</span></div>
        <p class="msg msg--out" data-at="6">Hola. Sí, tenemos stock para el lunes. Te envié la cotización con tus condiciones vigentes. ¿Te acomoda una llamada el martes a las 10:00 para revisarla?<time>21:44 · Agente</time></p>
        <p class="msg" data-at="6">Perfecto, el martes.<time>21:46</time></p>
        <p class="box" data-at="7"><small>Seguimiento</small>Recordatorio programado si no hay respuesta a la cotización en 48 horas.</p>
      </section>
      <section class="pn"><header class="pn__h"><b>CRM · Ficha</b><span>Vista del vendedor</span></header>
        <div class="skel" data-at="0" data-until="1" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Esperando una consulta</span></div>
        <div data-at="2"><p class="kv"><span>Cliente</span><b>Comercial Ejemplo Ltda.</b></p><p class="kv"><span>Condición</span><b>Lista mayorista · 30 días</b></p><p class="kv"><span>Ejecutivo</span><b>Asignado</b></p></div>
        <div data-at="3"><p class="kv"><span>Stock B-40</span><b class="ok">640 u. disponibles ✓</b></p><p class="kv"><span>Precio</span><b class="ok">Lista vigente ✓</b></p><p class="kv"><span>Despacho lunes</span><b class="ok">Con cupo ✓</b></p></div>
        <div class="box" data-at="4"><small>Cotización COT-0418 · borrador</small>B-40 × 200 u. · despacho lunes · condiciones del cliente aplicadas</div>
        <div class="box box--sig" data-at="5"><small>Aprobación</small><b>Aprobada por el vendedor</b> · el agente puede enviarla</div>
        <div class="box box--dark" data-at="6"><small>Agenda del vendedor</small>Martes 10:00 · llamada con Comercial Ejemplo</div>
      </section>` },
  { name: 'Gestión documental', app: 'Gestión documental', kind: 'documental',
    steps: [
      { t: 'Llegan documentos dispersos', d: 'Facturas, órdenes, contratos y fotos entran por correo, portal y WhatsApp.' },
      { t: 'Los clasifica', d: 'Reconoce qué es cada documento y a qué caso pertenece.' },
      { t: 'Extrae los datos', d: 'Lee proveedor, montos, cantidades y fechas, y los registra sin digitación.' },
      { t: 'Valida contra tus reglas', d: 'Compara la factura con la orden de compra y revisa la vigencia de cada certificado.' },
      { t: 'Ordena el expediente', d: 'Arma el caso con todos sus documentos, su estado y sus observaciones.' },
      { t: 'Pide lo que falta', d: 'Solicita al proveedor el certificado vigente, sin que nadie redacte el correo.' },
      { t: 'Compras decide', d: 'Recibe el caso listo, con la diferencia destacada, y decide cómo seguir.', h: 1 }],
    screen: `
      <section class="pn"><header class="pn__h"><b>Bandeja · Caso 2291</b><span>5 archivos</span></header>
        <div data-at="0">
          <p class="file"><i>PDF</i><span>factura_marzo.pdf<small>Correo</small></span><em class="tag" data-at="1">Factura</em></p>
          <p class="file"><i>XLS</i><span>orden_compra_5512.xlsx<small>Portal</small></span><em class="tag" data-at="1">Orden de compra</em></p>
          <p class="file"><i>PDF</i><span>contrato_servicio.pdf<small>Correo</small></span><em class="tag" data-at="1">Contrato</em></p>
          <p class="file"><i>PDF</i><span>certificado.pdf<small>WhatsApp</small></span><em class="tag" data-at="1">Certificado</em></p>
          <p class="file"><i>JPG</i><span>foto_guia.jpg<small>WhatsApp</small></span><em class="tag" data-at="1">Guía de despacho</em></p>
        </div>
        <div class="box" data-at="4"><small>Expediente</small><b>Caso 2291</b> · 5 documentos · 2 observaciones · en revisión</div>
      </section>
      <section class="pn"><header class="pn__h"><b>Factura · datos extraídos</b><span>Lectura automática</span></header>
        <div class="skel" data-at="0" data-until="1" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Sin documento seleccionado</span></div>
        <div data-at="2"><p class="kv"><span>Proveedor</span><b>Proveedor Ejemplo SpA</b></p><p class="kv"><span>Orden de compra</span><b>5512</b></p><p class="kv"><span>Cantidad facturada</span><b>192 u.</b></p><p class="kv"><span>Fecha</span><b>14 de marzo</b></p></div>
        <p class="alert" data-at="3"><b>Diferencia:</b> la orden de compra indica 200 u. y la factura 192 u.</p>
        <p class="alert" data-at="3"><b>Certificado vencido</b> el 28 de febrero.</p>
        <p class="box" data-at="5"><small>Correo enviado al proveedor</small>Solicitamos el certificado vigente para completar el caso 2291.</p>
        <div class="box box--sig" data-at="6"><small>Compras</small><b>Decisión registrada:</b> aprobar 192 u. y pedir nota de crédito por la diferencia.</div>
      </section>` },
  { name: 'Operaciones', app: 'Operaciones conectadas', kind: 'operaciones',
    steps: [
      { t: 'Entra un pedido', d: 'Un cliente compra tres productos en la tienda online.' },
      { t: 'Se registra una sola vez', d: 'El pedido llega al ERP sin re-digitación, con cliente, productos y dirección.' },
      { t: 'Reserva el stock', d: 'Descuenta inventario en tiempo real y detecta que un producto queda bajo el mínimo.' },
      { t: 'Compras aprueba la reposición', d: 'El sistema prepara la orden de compra sugerida; una persona la aprueba.', h: 1 },
      { t: 'Bodega prepara', d: 'El equipo recibe la lista de preparación ordenada por ubicación.' },
      { t: 'El cliente sabe dónde está', d: 'El pedido sale a despacho y el cliente recibe el seguimiento sin tener que preguntar.' },
      { t: 'Dirección ve el panorama', d: 'Un panel muestra pedidos, atrasos y alertas, con la causa probable de cada desvío.' }],
    screen: `
      <section class="pn board"><header class="pn__h"><b>Pedidos · hoy</b><span>Tablero de operaciones</span></header>
        <div class="cols">
          <div class="col"><h5>Recibido</h5><p class="ticket ticket--sig" data-at="0" data-until="3"><b>#5832 · Web</b>3 productos<span class="tag" data-at="1" style="display:inline-block;margin-top:6px">OV-1187 en ERP</span></p><p class="ticket mute"><b>#5831</b>Retiro en tienda</p></div>
          <div class="col"><h5>Preparación</h5><p class="ticket mute"><b>#5829</b>2 productos</p><p class="ticket ticket--sig" data-at="4" data-until="4"><b>#5832 · Web</b>Lista por ubicación: pasillo 3, 7, 12</p></div>
          <div class="col"><h5>Despacho</h5><p class="ticket ticket--sig" data-at="5" data-until="6"><b>#5832 · Web</b>Ruta norte · sale mañana</p></div>
          <div class="col"><h5>Entregado</h5><p class="ticket mute"><b>#5824</b>Firmado</p><p class="ticket mute"><b>#5826</b>Firmado</p></div>
        </div>
      </section>
      <section class="pn inv-pn"><header class="pn__h"><b>Inventario</b><span>Tiempo real</span></header>
        <p class="meter"><span>Producto A</span><i style="--w:74%"></i></p>
        <p class="meter"><span>Producto B</span><i style="--w:52%"></i></p>
        <p class="meter" data-alt="2"><span>Producto C</span><i style="--w:34%;--w2:9%"></i></p>
        <p class="box box--sig" data-at="3"><small>Orden de compra sugerida</small>Producto C · Proveedor Ejemplo · <b>aprobada por Compras</b></p>
        <p class="msg msg--out" data-at="5">Tu pedido #5832 sale mañana. Puedes seguirlo aquí.<time>Mensaje al cliente</time></p>
      </section>
      <section class="pn dir-pn"><header class="pn__h"><b>Panel de dirección</b><span>Actualizado solo</span></header>
        <div class="skel" data-at="0" data-until="5" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Se actualiza con cada pedido</span></div>
        <div class="kpis" data-at="6"><div>En curso<b>42</b></div><div>Por despachar<b>11</b></div><div>Atrasados<b>3</b></div></div>
        <p class="alert" data-at="6"><b>Zona sur</b> concentra los atrasos de la semana. Causa probable: capacidad de ruta. Revisar.</p>
      </section>` },
  { name: 'Software a medida', app: 'Plataforma propia', kind: 'software',
    steps: [
      { t: 'El cliente pide en tu portal', d: 'Ingresa a un portal propio de tu empresa y describe lo que necesita.' },
      { t: 'Un configurador calcula la propuesta', d: 'Aplica tus reglas técnicas y de precios, que ninguna herramienta estándar conoce.' },
      { t: 'Planificación asigna fecha y equipo', d: 'El trabajo entra al calendario según la capacidad disponible.' },
      { t: 'El técnico registra en terreno', d: 'Avances, fotos y firma del cliente desde una aplicación móvil.', h: 1 },
      { t: 'Gerencia ve cada trabajo', d: 'Un panel muestra el estado de todo sin pedir reportes a nadie.' },
      { t: 'El cliente sigue su avance', d: 'Consulta el estado de su trabajo en el portal, en tiempo real.' }],
    screen: `
      <section class="pn portal"><header class="pn__h"><b>Portal de clientes</b><span>Tu empresa</span></header>
        <div data-at="0"><p class="kv"><span>Servicio</span><b>Instalación</b></p><p class="kv"><span>Lugar</span><b>Sucursal norte</b></p><p class="kv"><span>Fecha deseada</span><b>Semana 14</b></p><p class="kv"><span>Detalle</span><b>3 equipos · acceso por bodega</b></p></div>
        <div class="box" data-at="1"><small>Propuesta calculada con tus reglas</small><p class="kv"><span>Equipos × 3</span><b>Incluidos</b></p><p class="kv"><span>Instalación</span><b>1 jornada</b></p><p class="kv"><span>Traslado</span><b>Zona norte</b></p></div>
        <div class="tl" data-at="5"><small>Lo que ve tu cliente</small><span>Solicitud recibida</span><span>Propuesta aceptada</span><span>Programado · jueves</span><span class="cur">En ejecución</span><span class="next">Terminado</span></div>
      </section>
      <section class="pn plan"><header class="pn__h"><b>Planificación</b><span>Semana 14</span></header>
        <div class="week"><p><span>Lun</span>Mantención · Planta 1</p><p><span>Mié</span>Visita técnica · Cliente 0142</p><p class="job" data-at="2"><span>Jue</span>Instalación · Sucursal norte · Equipo 2</p><p><span>Vie</span>Mantención · Planta 2</p></div>
      </section>
      <section class="pn ger"><header class="pn__h"><b>Panel de gerencia</b><span>Trabajos</span></header>
        <p class="kv"><span>Mantención · Planta 1</span><b>Terminado</b></p>
        <p class="kv" data-at="4"><span>Instalación · Sucursal norte</span><b>En ejecución</b></p>
        <p class="kv"><span>Mantención · Planta 2</span><b>Programado</b></p>
        <p class="kv"><span>Visita técnica · Cliente 0142</span><b>Terminado</b></p>
      </section>
      <section class="pn phone-pn"><div class="phone"><h6>App de terreno · Jueves</h6>
        <div class="skel" data-at="0" data-until="2" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Sin trabajos asignados</span></div>
        <div data-at="3" style="display:grid;gap:8px"><p class="check">Equipos instalados</p><p class="check">Prueba de funcionamiento</p><p class="check">Foto de cierre</p><p class="sign">Firma</p></div></div>
      </section>` }
];

const demoTabs = $('#demo-tabs'), demoList = $('#demo-list'), demoScreen = $('#demo-screen');
const dPlay = $('#demo-play'), dPrev = $('#demo-prev'), dNext = $('#demo-next'), dProgress = $('#demo-progress');
demoTabs.innerHTML = demos.map((d, i) => `<button type="button" role="tab" aria-selected="${i === 0}" aria-controls="demo-screen">${d.name}</button>`).join('');
const demoTabButtons = $$('button', demoTabs);
let demo = 0, dIdx = 0, playing = !reduced, demoVisible = false, dClock = 0, dLast = 0;
const STEP_MS = 4200;

function setDemo(i) {
  demo = i;
  const d = demos[i];
  demoTabButtons.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
  demoScreen.innerHTML = `<div class="scr scr--${d.kind}"><div class="scr__bar"><b>${d.app}</b><span>Vista conceptual</span></div><div class="scr__body">${d.screen}</div><div class="scr__dots" aria-hidden="true"></div></div>`;
  demoList.innerHTML = d.steps.map((s, k) => `<li><button type="button"><b>${String(k + 1).padStart(2, '0')}</b><strong>${s.t}</strong><p>${s.d}</p>${s.h ? '<em>Decide una persona</em>' : ''}</button></li>`).join('');
  $$('button', demoList).forEach((b, k) => b.addEventListener('click', () => { setPlaying(false); showStep(k); }));
  const scrBody = $('.scr__body', demoScreen), dots = $('.scr__dots', demoScreen);
  const panels = $$(':scope > .pn', scrBody);
  dots.innerHTML = panels.map(() => '<i></i>').join('');
  scrBody.addEventListener('scroll', () => syncDots(scrBody), { passive: true });
  showStep(0);
}
function syncDots(scrBody) {
  const panels = $$(':scope > .pn', scrBody), dots = $$('.scr__dots i', demoScreen);
  let k = 0;
  panels.forEach((p, i) => { if (p.offsetLeft - 12 <= scrBody.scrollLeft + 20) k = i; });
  dots.forEach((d, i) => d.classList.toggle('on', i === k));
}
function showStep(i) {
  const d = demos[demo];
  dIdx = i; dClock = 0;
  $$('li', demoList).forEach((li, k) => { li.classList.toggle('is-now', k === i); li.classList.toggle('is-done', k < i); });
  const scr = $('.scr', demoScreen);
  $$('[data-at]', scr).forEach(el => {
    const at = Number(el.dataset.at), until = el.dataset.until != null ? Number(el.dataset.until) : Infinity;
    el.classList.toggle('on', i >= at);
    el.classList.toggle('now', i === at && !el.hasAttribute('data-quiet'));
    if (el.dataset.until != null) el.classList.toggle('gone', i < at || i > until);
  });
  $$('[data-alt]', scr).forEach(el => el.classList.toggle('alt', i >= Number(el.dataset.alt)));
  // Cada panel se desplaza hasta lo último que ocurrió; en móvil, la pantalla muestra ese panel
  const scrBody = $('.scr__body', scr);
  const now = $('.now', scr);
  if (now) { const pn = now.closest('.pn'); if (pn) { const d = now.getBoundingClientRect().top - pn.getBoundingClientRect().top; if (d > pn.clientHeight - 60 || d < 0) pn.scrollTo({ top: pn.scrollTop + d - 40, behavior: reduced ? 'auto' : 'smooth' }); } }
  if (phone.matches && now) {
    const pn = now.closest('.pn');
    if (pn && pn.parentElement === scrBody) scrBody.scrollTo({ left: pn.offsetLeft - 12, behavior: reduced ? 'auto' : 'smooth' });
  }
  syncDots(scrBody);
  dProgress.style.transform = 'scaleX(0)';
  dPrev.disabled = i === 0 && demo === 0;
}
function nextStep() {
  if (dIdx + 1 < demos[demo].steps.length) showStep(dIdx + 1);
  else setDemo((demo + 1) % demos.length);
}
function prevStep() {
  if (dIdx > 0) showStep(dIdx - 1);
  else if (demo > 0) { setDemo(demo - 1); showStep(demos[demo].steps.length - 1); }
}
function setPlaying(p) {
  playing = p;
  dPlay.textContent = p ? '❚❚' : '▶';
  dPlay.setAttribute('aria-label', p ? 'Pausar demostración' : 'Reproducir demostración');
}
demoTabButtons.forEach((b, i) => b.addEventListener('click', () => setDemo(i)));
dNext.addEventListener('click', () => { setPlaying(false); nextStep(); });
dPrev.addEventListener('click', () => { setPlaying(false); prevStep(); });
dPlay.addEventListener('click', () => setPlaying(!playing));
setPlaying(playing);
setDemo(0);
new IntersectionObserver(([e]) => { demoVisible = e.isIntersecting; }, { threshold: .3 }).observe($('#demo'));
(function demoLoop(t) {
  requestAnimationFrame(demoLoop);
  const dt = dLast ? t - dLast : 0; dLast = t;
  if (!playing || !demoVisible || document.hidden) return;
  dClock += Math.min(dt, 100);
  dProgress.style.transform = `scaleX(${clamp(dClock / STEP_MS)})`;
  if (dClock >= STEP_MS) nextStep();
})(0);
// Desde cada solución: abrir su demostración
$$('.svc__go[data-demo]').forEach(a => a.addEventListener('click', () => { setDemo(Number(a.dataset.demo)); setPlaying(!reduced); }));

/* ==========================================================================
   DIAGNÓSTICO — Nuvanza Potential Map
   Biblioteca de oportunidades posibles (ideas generales, no análisis).
   ========================================================================== */
const GOALS = [['vender', 'Vender más'], ['atender', 'Atender mejor'], ['errores', 'Reducir errores'], ['volumen', 'Procesar más sin sumar carga'], ['decidir', 'Decidir con información'], ['ordenar', 'Ordenar la operación'], ['servicio', 'Crear un nuevo servicio']];
const AREAS = [['atencion', 'Atención de clientes'], ['ventas', 'Ventas y cotizaciones'], ['documentos', 'Documentos'], ['pedidos', 'Pedidos e inventario'], ['facturacion', 'Facturación y cobranza'], ['reportes', 'Reportes'], ['coordinacion', 'Coordinación entre áreas'], ['planillas', 'Planillas']];
const IDEAS = [
  { id: 'agente-wa', c: 'Agente de IA', t: 'Agente que responde y cotiza por WhatsApp', d: 'Atiende a cualquier hora, consulta stock y condiciones y deja la cotización lista para que un vendedor la apruebe.', g: ['vender', 'atender'], a: ['atencion', 'ventas'] },
  { id: 'seguimiento', c: 'Automatización', t: 'Seguimiento automático de cotizaciones', d: 'Cada cotización abierta recibe recordatorios y el vendedor sabe cuáles se están enfriando.', g: ['vender'], a: ['ventas'] },
  { id: 'agente-atencion', c: 'Agente de IA', t: 'Agente de atención conectado a tus sistemas', d: 'Responde estados de pedido, horarios y preguntas frecuentes con información real, y deriva a una persona cuando hace falta.', g: ['atender', 'volumen'], a: ['atencion'] },
  { id: 'portal', c: 'Software a medida', t: 'Portal de clientes', d: 'Tus clientes ven el estado de sus pedidos, documentos y solicitudes sin tener que preguntar.', g: ['atender', 'servicio'], a: ['atencion', 'pedidos'] },
  { id: 'lectura', c: 'Automatización', t: 'Lectura automática de documentos', d: 'Facturas, órdenes y contratos se leen, se validan contra tus reglas y se registran sin digitación.', g: ['errores', 'volumen'], a: ['documentos', 'facturacion'] },
  { id: 'conciliacion', c: 'Automatización', t: 'Conciliación de facturas y pagos', d: 'Cruza facturas, órdenes de compra y pagos, y muestra solo las diferencias que requieren revisión.', g: ['errores', 'volumen'], a: ['facturacion'] },
  { id: 'cobranza', c: 'Agente de IA', t: 'Asistente de cobranza', d: 'Prioriza cuentas por cobrar, redacta recordatorios y avisa cuando un cliente necesita una conversación.', g: ['volumen', 'ordenar'], a: ['facturacion'] },
  { id: 'expedientes', c: 'Software a medida', t: 'Gestor de expedientes', d: 'Cada caso con sus documentos, su estado y su responsable, en un solo lugar.', g: ['ordenar', 'errores'], a: ['documentos', 'coordinacion'] },
  { id: 'stock', c: 'Automatización', t: 'Reserva de stock y alertas de quiebre', d: 'El inventario se actualiza con cada pedido y avisa antes de quedarse sin un producto.', g: ['volumen', 'errores'], a: ['pedidos'] },
  { id: 'demanda', c: 'Inteligencia empresarial', t: 'Proyección de demanda', d: 'Anticipa qué reponer y cuándo, a partir de tu historial de ventas.', g: ['decidir', 'volumen'], a: ['pedidos'] },
  { id: 'panel', c: 'Inteligencia empresarial', t: 'Panel de dirección con alertas', d: 'Indicadores que definimos contigo, actualizados solos, que avisan cuando algo cambia y explican la causa probable.', g: ['decidir'], a: ['reportes'] },
  { id: 'reportes', c: 'Automatización', t: 'Reportes que se generan solos', d: 'El reporte semanal se arma desde las fuentes originales, sin copiar ni pegar.', g: ['decidir', 'errores'], a: ['reportes', 'planillas'] },
  { id: 'app-planillas', c: 'Software a medida', t: 'Aplicación que reemplaza planillas críticas', d: 'Lo que hoy vive en una planilla compartida pasa a una aplicación con permisos, historial y validaciones.', g: ['ordenar', 'errores'], a: ['planillas', 'coordinacion'] },
  { id: 'aprobaciones', c: 'Automatización', t: 'Flujos de aprobación entre áreas', d: 'Solicitudes y traspasos con responsables y plazos claros, en vez de cadenas de correo.', g: ['ordenar', 'volumen'], a: ['coordinacion'] },
  { id: 'asistente', c: 'Agente de IA', t: 'Asistente interno con el conocimiento de la empresa', d: 'Responde a tu equipo sobre procedimientos, productos y políticas, citando las fuentes de tu empresa.', g: ['ordenar', 'atender'], a: ['coordinacion'] },
  { id: 'terreno', c: 'Software a medida', t: 'Aplicación para equipos en terreno', d: 'Visitas, fotos, firmas y avances registrados desde el celular, conectados con la oficina.', g: ['servicio', 'ordenar'], a: ['coordinacion', 'pedidos'] },
  { id: 'nuevo', c: 'Software a medida', t: 'Un servicio digital nuevo para tus clientes', d: 'Configuradores, cotizadores o plataformas que te permiten ofrecer algo que hoy no puedes.', g: ['servicio', 'vender'], a: ['ventas'] },
  { id: 'integracion', c: 'Integración', t: 'Conectar los sistemas que ya usas', d: 'Que el CRM, el ERP, la tienda y las planillas compartan datos y cada dato se registre una sola vez.', g: ['errores', 'ordenar', 'decidir'], a: ['planillas', 'pedidos', 'reportes'] }
];
const STARTERS = ['agente-wa', 'lectura', 'panel', 'app-planillas', 'portal', 'integracion'];
const pm = { mode: 'goal', goals: new Set(), areas: new Set(), picked: new Set() };
const pmList = $('#pm-list'), pmCount = $('#pm-count'), pmPicked = $('#pm-picked'), pmWeb = $('#pm-web');
const pmExplore = $('#pm-explore'), pmRequest = $('#pm-request'), pmBar = $('#pm-bar');
const label = (arr, k) => (arr.find(x => x[0] === k) || [, k])[1];

function chipGroup(panel, items, set) {
  panel.innerHTML = items.map(([k, l]) => `<button type="button" aria-pressed="false" data-k="${k}">${l}</button>`).join('');
  $$('button', panel).forEach(b => b.addEventListener('click', () => {
    const on = set.has(b.dataset.k);
    on ? set.delete(b.dataset.k) : set.add(b.dataset.k);
    b.setAttribute('aria-pressed', String(!on));
    renderIdeas();
  }));
}
chipGroup($('[data-panel="goal"]'), GOALS, pm.goals);
chipGroup($('[data-panel="area"]'), AREAS, pm.areas);
$$('.pm__modes button').forEach(b => b.addEventListener('click', () => {
  pm.mode = b.dataset.mode;
  $$('.pm__modes button').forEach(x => x.setAttribute('aria-selected', String(x === b)));
  $$('[data-panel]', pmExplore).forEach(p => { p.hidden = p.dataset.panel !== pm.mode; });
  if (pm.mode === 'web') pmWeb.focus({ preventScroll: true });
  renderIdeas();
}));
function visibleIdeas() {
  if (pm.mode === 'goal' && pm.goals.size) return [IDEAS.filter(x => x.g.some(g => pm.goals.has(g))), `${[...pm.goals].map(k => '«' + label(GOALS, k) + '»').join(' y ')}`];
  if (pm.mode === 'area' && pm.areas.size) return [IDEAS.filter(x => x.a.some(a => pm.areas.has(a))), `${[...pm.areas].map(k => label(AREAS, k).toLowerCase()).join(', ')}`];
  return [STARTERS.map(id => IDEAS.find(x => x.id === id)), ''];
}
function renderIdeas() {
  const [list, ctx] = visibleIdeas();
  pmCount.textContent = ctx ? `${list.length} ideas para ${ctx}` : 'Para empezar · ideas que suelen tener sentido en muchas empresas';
  pmList.innerHTML = list.map((x, i) => `<li style="animation-delay:${reduced ? 0 : i * 40}ms"><div><small>${x.c}</small><h4>${x.t}</h4><p>${x.d}</p></div><button type="button" class="pm__pick" data-id="${x.id}" aria-pressed="${pm.picked.has(x.id)}">${pm.picked.has(x.id) ? 'Me interesa ✓' : 'Me interesa +'}</button></li>`).join('');
  $$('.pm__pick', pmList).forEach(b => b.addEventListener('click', () => {
    const id = b.dataset.id, on = pm.picked.has(id);
    on ? pm.picked.delete(id) : pm.picked.add(id);
    b.setAttribute('aria-pressed', String(!on));
    b.textContent = !on ? 'Me interesa ✓' : 'Me interesa +';
    updateBar();
  }));
  updateBar();
}
function updateBar() {
  const n = pm.picked.size;
  pmPicked.innerHTML = n ? `Elegiste <b>${n} ${n === 1 ? 'idea' : 'ideas'}</b>. Las revisaremos contigo en el diagnóstico.` : 'Marca las ideas que te interesan, o solicita el diagnóstico directamente.';
}
renderIdeas();

/* El brief que recibirá Sofía (y hoy, el equipo comercial) */
function pmBrief() {
  return {
    sitioWeb: pmWeb.value.trim(),
    objetivos: [...pm.goals].map(k => label(GOALS, k)),
    areas: [...pm.areas].map(k => label(AREAS, k)),
    ideas: [...pm.picked].map(id => IDEAS.find(x => x.id === id).t)
  };
}
window.NuvanzaPotentialMap = { brief: pmBrief };

$('#pm-go').addEventListener('click', () => {
  const b = pmBrief();
  const block = (h, items) => items.length ? `<div><h5>${h}</h5><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>` : '';
  const html = block('Quieres', b.objetivos) + block('Hoy te quita tiempo', b.areas) + block('Ideas que te interesan', b.ideas) + block('Sitio web', b.sitioWeb ? [b.sitioWeb] : []);
  $('#pm-summary').innerHTML = html || '<p class="lead" style="margin:0">Aún no elegiste ideas. No importa: partimos desde tu operación y te ayudamos a priorizar.</p>';
  if (b.sitioWeb && !pmRequest.web.value) pmRequest.web.value = b.sitioWeb;
  pmExplore.hidden = true; pmBar.hidden = true; pmRequest.hidden = false;
  $('#pm').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  setTimeout(() => pmRequest.nombre.focus({ preventScroll: true }), reduced ? 0 : 600);
});
$('#pm-back').addEventListener('click', () => { pmExplore.hidden = false; pmBar.hidden = false; pmRequest.hidden = true; });

/* ==========================================================================
   ENVÍO DE SOLICITUDES — sin envíos simulados
   ========================================================================== */
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function validate(form) {
  let ok = true;
  $$('.field', form).forEach(f => {
    const el = $('input,textarea', f);
    const bad = (el.required && !el.value.trim()) || !el.checkValidity();
    f.classList.toggle('is-error', bad);
    if (bad) ok = false;
  });
  return ok;
}
async function submitLead(data, text, status, subject, file) {
  if (CONFIG.formEndpoint) {
    status.textContent = 'Enviando…';
    try {
      const r = await fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      status.textContent = r.ok ? 'Recibimos tu solicitud. Te escribiremos al correo que indicaste.' : 'No pudimos enviar la solicitud. Intenta nuevamente en unos minutos.';
    } catch { status.textContent = 'No pudimos enviar la solicitud. Revisa tu conexión e intenta nuevamente.'; }
    return;
  }
  if (CONFIG.contactEmail) {
    location.href = `mailto:${CONFIG.contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    status.textContent = 'Abrimos tu correo con la solicitud lista para enviar.';
    return;
  }
  download(text, file);
  status.textContent = 'El canal de envío todavía no está configurado, así que no enviamos nada. Descargamos tu solicitud para que la compartas con Nuvanza.';
}
pmRequest.addEventListener('submit', e => {
  e.preventDefault();
  const status = $('#pm-status');
  if (!validate(pmRequest)) { status.textContent = 'Revisa los campos marcados: necesitamos nombre, empresa y un correo válido.'; return; }
  const f = Object.fromEntries(new FormData(pmRequest));
  const b = pmBrief(); b.sitioWeb = f.web || b.sitioWeb;
  const data = { tipo: 'diagnostico', ...f, ...b };
  const text = ['Solicitud de diagnóstico · Nuvanza Potential Map', `Nombre: ${f.nombre}`, `Empresa: ${f.empresa}`, `Correo: ${f.correo}`, `Sitio web: ${b.sitioWeb || '—'}`, '',
    `Objetivos: ${b.objetivos.join(', ') || '—'}`, `Áreas: ${b.areas.join(', ') || '—'}`, `Ideas de interés: ${b.ideas.join('; ') || '—'}`, '', f.mensaje || ''].join('\n');
  submitLead(data, text, status, 'Diagnóstico · ' + f.empresa, 'Nuvanza-diagnostico.txt');
  if (CONFIG.sofiaEndpoint && b.sitioWeb) fetch(CONFIG.sofiaEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).catch(() => {});
});
const brief = $('#brief'), briefStatus = $('#brief-status'), cal = $('#calendar-link');
if (CONFIG.calendarUrl) { cal.href = CONFIG.calendarUrl; cal.target = '_blank'; cal.rel = 'noopener'; }
else cal.addEventListener('click', e => { e.preventDefault(); briefStatus.textContent = 'La agenda en línea se habilitará pronto. Mientras tanto, completa el formulario y te contactamos para coordinar.'; });
brief.addEventListener('submit', e => {
  e.preventDefault();
  if (!validate(brief)) { briefStatus.textContent = 'Revisa los campos marcados: necesitamos nombre, empresa, un correo válido y una breve descripción.'; return; }
  const f = Object.fromEntries(new FormData(brief));
  const text = [`Nombre: ${f.nombre}`, `Empresa: ${f.empresa}`, `Correo: ${f.correo}`, '', f.mensaje].join('\n');
  submitLead({ tipo: 'proyecto', ...f }, text, briefStatus, 'Proyecto · ' + f.empresa, 'Nuvanza-solicitud.txt');
});

/* ==========================================================================
   MÉTODO
   ========================================================================== */
const momentIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('lit'); }), { rootMargin: '0px 0px -45% 0px' });
$$('.moment').forEach(m => reduced ? m.classList.add('lit') : momentIO.observe(m));

/* ==========================================================================
   MINDSET — escenas por desplazamiento, con barridos
   ========================================================================== */
const mFrames = $$('.mind__frame'), mScenes = $$('.scene');
const mN = $('#mind-n'), mBar = $('#mind-bar');
const mobilePos = [, '38% 50%', '78% 50%', '83% 50%', '68% 50%', '74% 50%', '50% 60%'];
mFrames.forEach((f, i) => { if (mobilePos[i]) f.style.setProperty('--mpos', mobilePos[i]); });
let scene = -1;
function setScene(i) {
  if (i === scene) return;
  scene = i;
  mFrames.forEach((f, k) => f.classList.toggle('on', k <= i));
  mScenes.forEach((s, k) => { s.classList.toggle('on', k === i); s.setAttribute('aria-hidden', String(k !== i)); });
  mN.textContent = String(i).padStart(2, '0');
  mind.classList.toggle('is-final', i === mFrames.length - 1);
}
setScene(0);

/* ==========================================================================
   Bucle de desplazamiento
   ========================================================================== */
const heroMedia = $('#hero-media'), hero = $('.hero');
const closeMedia = $('.close__media'), methodPhoto = $('.method__photo');
const drift = $$('.svc__art img, .integ__art img, .method__art img');
function progress(el) { const b = el.getBoundingClientRect(); return clamp(-b.top / (b.height - innerHeight)); }
let ticking = false;
function onScroll() {
  ticking = false;
  updateNav();
  if (!reduced) {
    const hb = hero.getBoundingClientRect();
    if (hb.bottom > 0) heroMedia.style.transform = `translate3d(0,${-hb.top * .28}px,0) scale(${1 + clamp(-hb.top / hb.height) * .08})`;
    if (!phone.matches) drift.forEach(img => {
      const r = img.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      const p = (r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      img.style.setProperty('--py', (p * -60).toFixed(1) + 'px');
      img.style.setProperty('--rot', (p * 7).toFixed(2) + 'deg');
    });
    const mb = methodPhoto.getBoundingClientRect();
    if (mb.top < innerHeight && mb.bottom > 0) methodPhoto.style.setProperty('--mz', (1.12 - .12 * clamp((innerHeight - mb.top) / (innerHeight + mb.height))).toFixed(4));
    const cb = closeMedia.getBoundingClientRect();
    if (cb.top < innerHeight && cb.bottom > 0) closeMedia.style.setProperty('--cz', (1.12 - .12 * clamp((innerHeight - cb.top) / (innerHeight + cb.height))).toFixed(4));
  }
  const mp = progress(mind);
  setScene(Math.min(mFrames.length - 1, Math.floor(mp * mFrames.length * .999)));
  mBar.style.transform = `scaleX(${mp})`;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Apariciones ---------- */
const risers = $$('.sol__head .lead, .svc__body, .integ__body, .act__head .lead, .demo, .act__cta, .diag__head .lead, .pm, .diag__note, .method__head .lead, .moment, .method__cta, .faq details, .close__copy, .brief');
risers.forEach(el => el.classList.add('rise'));
if (!reduced) {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .08, rootMargin: '0px 0px -6% 0px' });
  risers.forEach(el => io.observe(el));
} else risers.forEach(el => el.classList.add('in'));
})();
