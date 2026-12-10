/* Nuvanza — Website V5 · The Competitive Edge · interacciones (sin dependencias) */

/* ---------------------------------------------------------------------------
   CONFIGURACIÓN — canales comerciales (placeholders configurables).
   Mientras estén vacíos, la página no simula envíos: lo dice con claridad.
   formEndpoint  : URL que recibe un POST JSON con cada solicitud (CRM, Formspree, etc.)
   contactEmail  : correo comercial; si no hay endpoint se abre el cliente de correo
   calendarUrl   : enlace de agenda (Cal.com, Calendly, Google Calendar…)
   sofiaEndpoint : futuro motor de Sofía (agente de investigación). Recibe por POST
                   el brief del X-Ray y puede responder oportunidades y preguntas
                   (ver «NUVANZA X-RAY» más abajo). Hoy no existe: no se muestra nada inventado.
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

const mind = $('#mindset');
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
   QUÉ CONSTRUIMOS — cinco capacidades, cada una con su sistema funcionando.
   Cada elemento con data-at aparece en ese paso; data-until lo retira;
   data-alt cambia su estado desde ese paso. Datos ficticios.
   ========================================================================== */
const demos = [
  { name: 'Agentes de IA', app: 'Sistema comercial · agente de IA', kind: 'comercial',
    claim: 'Atienden, cotizan y gestionan a cualquier hora, conectados a tus sistemas.',
    fix: 'Oportunidades que se enfrían y equipos atrapados en respuestas repetitivas.',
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
  { name: 'Automatización', app: 'Gestión documental automatizada', kind: 'documental',
    claim: 'Lo que hoy se copia, se revisa y se reenvía a mano, ocurre solo.',
    fix: 'Digitación, errores de copia y aprobaciones que se pierden en el correo.',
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
  { name: 'Software a medida', app: 'Plataforma propia', kind: 'software',
    claim: 'Software propio para lo que ninguna herramienta estándar resuelve.',
    fix: 'Operaciones sostenidas en planillas y procesos forzados a encajar en software genérico.',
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
      </section>` },
  { name: 'Integraciones', app: 'Sistemas conectados', kind: 'operaciones',
    claim: 'Tus sistemas comparten datos: cada dato se registra una sola vez.',
    fix: 'Re-digitación entre tienda, ERP, CRM y planillas, y cifras que no cuadran entre áreas.',
    steps: [
      { t: 'Entra un pedido', d: 'Un cliente compra tres productos en la tienda online.' },
      { t: 'Se registra una sola vez', d: 'El pedido llega al ERP sin re-digitación, con cliente, productos y dirección.' },
      { t: 'Reserva el stock', d: 'Descuenta inventario en tiempo real y detecta que un producto queda bajo el mínimo.' },
      { t: 'Compras aprueba la reposición', d: 'El sistema prepara la orden de compra sugerida; una persona la aprueba.', h: 1 },
      { t: 'Bodega prepara', d: 'El equipo recibe la lista de preparación ordenada por ubicación.' },
      { t: 'El cliente sabe dónde está', d: 'El pedido sale a despacho y el cliente recibe el seguimiento sin tener que preguntar.' },
      { t: 'Cada sistema quedó al día', d: 'Tienda, ERP, inventario, compras y cliente comparten el mismo dato, sin que nadie lo copie.' }],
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
      <section class="pn dir-pn"><header class="pn__h"><b>Registro de integraciones</b><span>Hoy</span></header>
        <div class="skel" data-at="0" data-until="0" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Esperando eventos</span></div>
        <div class="log">
          <p data-at="1"><b>Tienda → ERP</b><span>OV-1187 ✓</span></p>
          <p data-at="2"><b>ERP → Inventario</b><span>Stock reservado ✓</span></p>
          <p data-at="3"><b>Inventario → Compras</b><span>OC sugerida ✓</span></p>
          <p data-at="4"><b>ERP → Bodega</b><span>Lista de preparación ✓</span></p>
          <p data-at="5"><b>Despacho → WhatsApp</b><span>Aviso al cliente ✓</span></p>
        </div>
        <p class="box box--dark" data-at="6"><small>Resultado del flujo</small>Un pedido, cinco sistemas al día y ningún dato digitado dos veces.</p>
      </section>` },
  { name: 'Inteligencia empresarial', app: 'Panel de dirección', kind: 'bi',
    claim: 'Información dispersa convertida en decisiones a tiempo.',
    fix: 'Reportes que llegan tarde y problemas que se descubren cuando ya costaron.',
    steps: [
      { t: 'Tus datos viven en lugares distintos', d: 'Ventas en el ERP, clientes en el CRM, despachos en una planilla y cobranza en facturación.' },
      { t: 'Se unifican solos', d: 'Cada fuente se conecta una vez y se actualiza sin que nadie arme el reporte.' },
      { t: 'Indicadores definidos contigo', d: 'Los que tu dirección realmente usa, calculados igual para todas las áreas.' },
      { t: 'Detecta un cambio', d: 'Los atrasos de una zona suben por sobre lo habitual y el sistema avisa esa misma semana.' },
      { t: 'Explica la causa probable', d: 'Cruza los datos y muestra dónde se concentra el problema.' },
      { t: 'Dirección decide', d: 'Una persona define la acción y su responsable con la información completa.', h: 1 },
      { t: 'Mide el efecto', d: 'El indicador se sigue contra el punto de partida para saber si la decisión funcionó.' }],
    screen: `
      <section class="pn"><header class="pn__h"><b>Fuentes de datos</b><span>4 sistemas</span></header>
        <p class="src"><i>ERP</i><span>Ventas y pedidos<small>Sistema de gestión</small></span><em class="tag" data-at="1">Conectado ✓</em></p>
        <p class="src"><i>CRM</i><span>Clientes<small>Ejecutivos y cuentas</small></span><em class="tag" data-at="1">Conectado ✓</em></p>
        <p class="src"><i>XLS</i><span>Despachos<small>Planilla compartida</small></span><em class="tag" data-at="1">Conectado ✓</em></p>
        <p class="src"><i>FAC</i><span>Cobranza<small>Facturación</small></span><em class="tag" data-at="1">Conectado ✓</em></p>
        <p class="box" data-at="1"><small>Actualización</small>Automática, cada hora · sin reportes manuales</p>
      </section>
      <section class="pn"><header class="pn__h"><b>Panel de dirección</b><span>Semana 14</span></header>
        <div class="skel" data-at="0" data-until="1" data-quiet><i style="--w:72%"></i><i></i><i style="--w:56%"></i><span>Esperando datos unificados</span></div>
        <div class="kpis" data-at="2"><div>Pedidos del mes<b>1.284</b></div><div>Despachos a tiempo<b>87%</b></div><div>Cuentas vencidas<b>6</b></div></div>
        <div class="bars" data-at="2" data-alt="3"><small style="font:500 11px var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--ink-2)">Atrasos · zona sur · últimas 8 semanas</small><div><i style="--h:30%"></i><i style="--h:26%"></i><i style="--h:34%"></i><i style="--h:28%"></i><i style="--h:31%"></i><i style="--h:27%"></i><i style="--h:33%"></i><i style="--h:30%;--h2:86%"></i></div><p><span>S7</span><span>S14</span></p></div>
        <p class="alert" data-at="3"><b>Zona sur:</b> los atrasos de esta semana están muy por sobre lo habitual.</p>
        <p class="box" data-at="4"><small>Causa probable</small>Tres de cada cuatro atrasos comparten la ruta 7 de los jueves.</p>
        <div class="box box--sig" data-at="5"><small>Decisión de dirección</small><b>Reforzar la ruta 7 los jueves.</b> Responsable: Operaciones.</div>
        <p class="box box--dark" data-at="6"><small>Seguimiento</small>El indicador se compara cada semana con el punto de partida.</p>
      </section>` }
];

const capList = $('#cap-list'), capInfo = $('#cap-info'), capStep = $('#cap-step'), capTicks = $('#cap-ticks');
const demoScreen = $('#demo-screen');
const dPlay = $('#demo-play'), dPrev = $('#demo-prev'), dNext = $('#demo-next');
capList.innerHTML = demos.map((d, i) => `<button type="button" role="tab" id="cap-tab-${i}" aria-selected="${i === 0}" aria-controls="demo-screen"><b>${String(i + 1).padStart(2, '0')}</b>${d.name}</button>`).join('');
const capButtons = $$('button', capList);
let demo = 0, dIdx = 0, playing = !reduced, demoVisible = false, dClock = 0, dLast = 0;
const STEP_MS = 4200;

function setDemo(i) {
  demo = i;
  const d = demos[i];
  capButtons.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
  if (capList.scrollWidth > capList.clientWidth) capList.scrollTo({ left: capButtons[i].offsetLeft - capList.offsetLeft, behavior: reduced ? 'auto' : 'smooth' });
  capInfo.innerHTML = `<p>${d.claim}</p><small><b>Resuelve</b>${d.fix}</small>`;
  capInfo.style.animation = 'none'; void capInfo.offsetWidth; capInfo.style.animation = '';
  demoScreen.setAttribute('aria-labelledby', `cap-tab-${i}`);
  demoScreen.innerHTML = `<div class="scr scr--${d.kind}"><div class="scr__bar"><b>${d.app}</b><span>Vista conceptual</span></div><div class="scr__body">${d.screen}</div><div class="scr__dots" aria-hidden="true"></div></div>`;
  capTicks.innerHTML = d.steps.map((s, k) => `<button type="button" aria-label="Paso ${k + 1}: ${esc(s.t)}"></button>`).join('');
  $$('button', capTicks).forEach((b, k) => b.addEventListener('click', () => { setPlaying(false); showStep(k); }));
  const scrBody = $('.scr__body', demoScreen), dots = $('.scr__dots', demoScreen);
  dots.innerHTML = $$(':scope > .pn', scrBody).map(() => '<i></i>').join('');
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
  const d = demos[demo], s = d.steps[i];
  dIdx = i; dClock = 0;
  capStep.innerHTML = `<b>Paso ${i + 1} de ${d.steps.length}</b><strong>${s.t}</strong><p>${s.d}</p>${s.h ? '<em>Decide una persona</em>' : ''}`;
  $$('button', capTicks).forEach((b, k) => { b.classList.toggle('done', k < i); b.style.setProperty('--p', k < i ? 1 : 0); b.setAttribute('aria-current', String(k === i)); });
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
  if (now) { const pn = now.closest('.pn'); if (pn) { const dy = now.getBoundingClientRect().top - pn.getBoundingClientRect().top; if (dy > pn.clientHeight - 60 || dy < 0) pn.scrollTo({ top: pn.scrollTop + dy - 40, behavior: reduced ? 'auto' : 'smooth' }); } }
  if (phone.matches && now) {
    const pn = now.closest('.pn');
    if (pn && pn.parentElement === scrBody) scrBody.scrollTo({ left: pn.offsetLeft - 12, behavior: reduced ? 'auto' : 'smooth' });
  }
  syncDots(scrBody);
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
capButtons.forEach((b, i) => b.addEventListener('click', () => setDemo(i)));
capList.addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
  e.preventDefault();
  const n = (demo + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1) + demos.length) % demos.length;
  setDemo(n); capButtons[n].focus();
});
dNext.addEventListener('click', () => { setPlaying(false); nextStep(); });
dPrev.addEventListener('click', () => { setPlaying(false); prevStep(); });
dPlay.addEventListener('click', () => setPlaying(!playing));
setPlaying(playing);
setDemo(0);
new IntersectionObserver(([e]) => { demoVisible = e.isIntersecting; }, { threshold: .3 }).observe($('#cap'));
(function demoLoop(t) {
  requestAnimationFrame(demoLoop);
  const dt = dLast ? t - dLast : 0; dLast = t;
  if (!playing || !demoVisible || document.hidden) return;
  dClock += Math.min(dt, 100);
  const tick = $$('button', capTicks)[dIdx];
  if (tick) tick.style.setProperty('--p', clamp(dClock / STEP_MS).toFixed(3));
  if (dClock >= STEP_MS) nextStep();
})(0);

/* ==========================================================================
   NUVANZA X-RAY — punto de entrada al diagnóstico empresarial.
   Tres lentes en un solo recorrido: fricción → costo de lo manual (con datos
   del visitante) → radiografía preliminar de lo que podríamos construir.
   No inventa análisis: todo sale de lo que la persona responde.
   Integración futura con Sofía: CONFIG.sofiaEndpoint recibe xrBrief() y puede
   responder { oportunidades:[{titulo,detalle}], preguntas:[...] }.
   ========================================================================== */
const XR_AREAS = [
  ['atencion', 'Atención y respuestas a clientes'], ['ventas', 'Ventas y cotizaciones'],
  ['documentos', 'Documentos y facturas'], ['pedidos', 'Pedidos, inventario y despacho'],
  ['reportes', 'Reportes y decisiones'], ['coordinacion', 'Coordinación entre áreas'],
  ['planillas', 'Planillas y doble digitación'], ['terreno', 'Equipos en terreno']
];
const XR_IDEAS = {
  atencion: ['Agente de IA', 'Agente de atención conectado a tus sistemas', 'Responde estados, horarios y preguntas frecuentes con información real, y deriva a una persona cuando hace falta.'],
  ventas: ['Agente de IA', 'Agente que responde y cotiza a cualquier hora', 'Consulta stock y condiciones, prepara la cotización y la deja lista para que un vendedor la apruebe.'],
  documentos: ['Automatización', 'Lectura y validación automática de documentos', 'Facturas, órdenes y contratos se leen, se comparan con tus reglas y se registran sin digitación.'],
  pedidos: ['Integración', 'Pedidos conectados de punta a punta', 'Tienda, ERP, inventario y despacho comparten el mismo dato y avisan antes de un quiebre.'],
  reportes: ['Inteligencia empresarial', 'Panel de dirección con alertas', 'Indicadores definidos contigo, actualizados solos, que avisan cuando algo cambia y explican la causa probable.'],
  coordinacion: ['Automatización', 'Flujos de aprobación entre áreas', 'Solicitudes y traspasos con responsables y plazos claros, en vez de cadenas de correo.'],
  planillas: ['Software a medida', 'Aplicación que reemplaza planillas críticas', 'Lo que hoy vive en una planilla compartida pasa a una aplicación con permisos, historial y validaciones.'],
  terreno: ['Software a medida', 'Aplicación para equipos en terreno', 'Visitas, fotos, firmas y avances registrados desde el celular, conectados con la oficina.']
};
const XR_START = ['ventas', 'documentos', 'reportes'];
const xr = { q: '', web: '', desc: '', areas: new Set(), p: 0, h: 0, c: 0, step: 0 };
const xrIntro = $('#xr-intro'), xrFlow = $('#xr-flow'), xrStartForm = $('#xr-start'), xrQ = $('#xr-q');
const xrPanes = $$('.xr__pane', xrFlow), xrSteps = $$('#xr-steps li'), xrAreas = $('#xr-areas');
const xrRequest = $('#xr-request'), xrResult = $('#xr-result');
// Montos redondeados a miles: es una estimación, no una cifra contable
const fmtCLP = n => new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(Math.round(n / 1000) * 1000);
const fmtN = n => new Intl.NumberFormat('es-CL', { maximumFractionDigits: 0 }).format(n);
const isWeb = s => /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(s.trim());

xrAreas.innerHTML = XR_AREAS.map(([k, l]) => `<button type="button" aria-pressed="false" data-k="${k}">${l}</button>`).join('');
$$('button', xrAreas).forEach(b => b.addEventListener('click', () => {
  const k = b.dataset.k, on = xr.areas.has(k);
  if (!on && xr.areas.size >= 3) return;
  on ? xr.areas.delete(k) : xr.areas.add(k);
  b.setAttribute('aria-pressed', String(!on));
  xrAreas.classList.toggle('is-max', xr.areas.size >= 3);
}));

function xrGo(n) {
  xr.step = n;
  xrPanes.forEach(p => { p.hidden = Number(p.dataset.step) !== n; });
  xrSteps.forEach((li, k) => { li.classList.toggle('is-now', k === n); li.classList.toggle('is-done', k < n); });
  if (n === 1) xrCalc();
  if (n === 2) xrMap();
  // Mantiene el panel a la vista, justo bajo la barra de navegación
  const ft = xrFlow.getBoundingClientRect().top;
  if (ft < 60 || ft > innerHeight * .45) scrollTo({ top: ft + scrollY - (phone.matches ? 76 : 96), behavior: reduced ? 'auto' : 'smooth' });
  const focusEl = $('h3, input', xrPanes[n]);
  if (focusEl) { focusEl.setAttribute('tabindex', focusEl.tagName === 'H3' ? '-1' : focusEl.getAttribute('tabindex') || '0'); setTimeout(() => focusEl.focus({ preventScroll: true }), reduced ? 0 : 450); }
}
function xrStart(q) {
  xr.q = q.trim();
  xr.web = isWeb(xr.q) ? xr.q.replace(/^https?:\/\//, '').replace(/\/$/, '') : '';
  xr.desc = xr.web ? '' : xr.q;
  $('#xr-ctx').textContent = xr.q ? '· ' + xr.q : '· tu empresa';
  xrIntro.hidden = true; xrFlow.hidden = false;
  xrGo(0);
}
xrStartForm.addEventListener('submit', e => { e.preventDefault(); xrStart(xrQ.value); });
$('#xr-close').addEventListener('click', () => { xrFlow.hidden = true; xrIntro.hidden = false; xrQ.focus({ preventScroll: true }); });
$$('[data-go]', xrFlow).forEach(b => b.addEventListener('click', () => xrGo(Number(b.dataset.go))));
// Prellenado desde un enlace: ?xray=tuempresa.cl
const preset = new URLSearchParams(location.search).get('xray');
if (preset) xrQ.value = preset.slice(0, 200);

/* Lente 2 · costo de lo manual: solo aritmética con los datos de la persona */
const num = el => { const v = parseFloat(String(el.value).replace(/\./g, '').replace(',', '.')); return isFinite(v) && v > 0 ? v : 0; };
function xrCalc() {
  xr.p = Math.min(num($('#xr-p')), 500); xr.h = Math.min(num($('#xr-h')), 45); xr.c = num($('#xr-c'));
  if (!xr.p || !xr.h) { xrResult.innerHTML = '<small>Tu cálculo</small><p>Completa personas y horas para ver cuánto tiempo de tu equipo se va hoy en trabajo manual.</p>'; return; }
  const hMes = xr.p * xr.h * 4.33;
  let html = `<small>Con tus datos</small><strong>≈ ${fmtN(hMes)} <em>horas al mes</em></strong><p>de tu equipo dedicadas a trabajo manual.</p>`;
  if (xr.c) {
    const cMes = xr.p * xr.c * (xr.h / 42);
    html += `<div class="xr__money"><small>Lo que hoy cuesta ese tiempo</small><strong>≈ ${fmtCLP(cMes)} <em>al mes</em></strong><p>≈ ${fmtCLP(cMes * 12)} al año.</p></div>`;
  }
  xrResult.innerHTML = html;
}
['#xr-p', '#xr-h', '#xr-c'].forEach(s => $(s).addEventListener('input', xrCalc));
$('#xr-c').addEventListener('blur', e => { const v = num(e.target); e.target.value = v ? fmtN(v) : ''; });

/* Lente 3 · radiografía preliminar: lo que nos contaste → lo que podríamos construir */
function xrBrief() {
  const areas = [...xr.areas];
  const ideas = (areas.length ? areas : XR_START).map(k => XR_IDEAS[k]);
  return {
    origen: 'Nuvanza X-Ray',
    sitioWeb: xr.web, descripcion: xr.desc,
    friccion: areas.map(k => XR_AREAS.find(a => a[0] === k)[1]),
    costoManual: xr.p && xr.h ? { personas: xr.p, horasSemanalesPorPersona: xr.h, horasMes: Math.round(xr.p * xr.h * 4.33), costoMensualPorPersona: xr.c || null, costoMes: xr.c ? Math.round(xr.p * xr.c * (xr.h / 42)) : null } : null,
    posibilidades: ideas.map(i => i[1])
  };
}
window.NuvanzaXRay = { brief: xrBrief, start: xrStart };
function xrMap() {
  const b = xrBrief(), areas = [...xr.areas];
  const rows = (areas.length ? areas : XR_START).map((k, i) => {
    const [cap, t, d] = XR_IDEAS[k];
    const from = areas.length ? XR_AREAS.find(a => a[0] === k)[1] : 'Punto de partida frecuente';
    return `<li style="animation-delay:${reduced ? 0 : i * 120}ms"><span class="from">${esc(from)}</span><i class="arrow" aria-hidden="true"></i><span class="to"><small>${cap}</small><b>${t}</b><span>${d}</span></span></li>`;
  }).join('');
  const told = [
    ['Empresa', b.sitioWeb || b.descripcion || 'Sin indicar'],
    ['Fricción', b.friccion.length ? b.friccion.join(' · ') : 'Por definir juntos'],
    ['Trabajo manual', b.costoManual ? `≈ ${fmtN(b.costoManual.horasMes)} h/mes` : 'Sin calcular'],
    ...(b.costoManual && b.costoManual.costoMes ? [['Costo de ese tiempo', `≈ ${fmtCLP(b.costoManual.costoMes)}/mes`]] : [])
  ].map(([k, v]) => `<p class="kv"><span>${k}</span><b>${esc(v)}</b></p>`).join('');
  $('#xr-map').innerHTML = `<div class="xr__told"><h4>Lo que nos contaste</h4>${told}</div>
    <div class="xr__build"><h4>Radiografía preliminar</h4><h3>Esto es lo que podríamos construir.</h3><p>${areas.length ? 'Posibilidades según lo que marcaste.' : 'No marcaste áreas: estos son puntos de partida frecuentes.'} Es una orientación, no un análisis de tu empresa.</p><ol class="xr__rows">${rows}</ol></div>`;
  xrSofia(b);
}
/* Sofía: solo se consulta si existe un endpoint real; si no, se informa con honestidad */
let sofiaAsked = '';
async function xrSofia(b) {
  if (!CONFIG.sofiaEndpoint) return;
  const key = JSON.stringify(b);
  if (key === sofiaAsked) return;
  sofiaAsked = key;
  const box = $('#xr-sofia');
  box.innerHTML = '<b>Sofía · prototipo</b><p>Investigando tu empresa…</p>';
  try {
    const ctrl = new AbortController(); setTimeout(() => ctrl.abort(), 15000);
    const r = await fetch(CONFIG.sofiaEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: key, signal: ctrl.signal });
    const j = r.ok ? await r.json() : null;
    const ops = (j && j.oportunidades || []).slice(0, 4), qs = (j && j.preguntas || []).slice(0, 3);
    if (!ops.length && !qs.length) throw 0;
    box.innerHTML = '<b>Sofía · prototipo</b>' + (ops.length ? `<p>${ops.map(o => `<strong>${esc(o.titulo)}</strong> — ${esc(o.detalle || '')}`).join('<br>')}</p>` : '') + (qs.length ? `<p>Preguntas para la reunión: ${qs.map(esc).join(' · ')}</p>` : '');
  } catch { box.innerHTML = '<b>Sofía</b><p>No pudimos completar la investigación automática. Nuestro equipo la hará antes de la reunión.</p>'; }
}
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
xrRequest.addEventListener('submit', e => {
  e.preventDefault();
  const status = $('#xr-status');
  if (!validate(xrRequest)) { status.textContent = 'Revisa los campos marcados: necesitamos nombre, empresa y un correo válido.'; return; }
  const f = Object.fromEntries(new FormData(xrRequest));
  const b = xrBrief();
  const data = { tipo: 'x-ray', ...f, ...b };
  const c = b.costoManual;
  const text = ['Solicitud · Nuvanza X-Ray', `Nombre: ${f.nombre}`, `Empresa: ${f.empresa}`, `Cargo: ${f.cargo || '—'}`, `Correo: ${f.correo}`, '',
    `Sitio web: ${b.sitioWeb || '—'}`, `Descripción: ${b.descripcion || '—'}`, `Fricción: ${b.friccion.join(', ') || '—'}`,
    `Trabajo manual: ${c ? `${c.personas} personas × ${c.horasSemanalesPorPersona} h/semana ≈ ${c.horasMes} h/mes` + (c.costoMes ? ` · ≈ ${fmtCLP(c.costoMes)}/mes` : '') : '—'}`,
    `Posibilidades revisadas: ${b.posibilidades.join('; ')}`].join('\n');
  submitLead(data, text, status, 'X-Ray · ' + f.empresa, 'Nuvanza-X-Ray.txt');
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
   Apariciones con intención: preguntas, brecha y método
   ========================================================================== */
const litIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add(e.target.id === 'gap' ? 'in' : 'lit'); litIO.unobserve(e.target); } }), { rootMargin: '0px 0px -38% 0px' });
$$('.pains li, .moment, #gap').forEach(el => reduced ? el.classList.add(el.id === 'gap' ? 'in' : 'lit') : litIO.observe(el));

/* ==========================================================================
   MINDSET — cortes por desplazamiento: 9 planos, 6 tiempos del manifiesto
   ========================================================================== */
const mFrames = $$('.mind__frame'), mScenes = $$('.scene');
const mN = $('#mind-n'), mBar = $('#mind-bar');
const beats = mFrames.map(f => Number(f.dataset.beat));
let frame = -1;
function setFrame(i) {
  if (i === frame) return;
  frame = i;
  const beat = beats[i];
  mFrames.forEach((f, k) => f.classList.toggle('on', k <= i));
  mScenes.forEach(s => { const on = Number(s.dataset.beat) === beat; s.classList.toggle('on', on); s.setAttribute('aria-hidden', String(!on)); });
  mN.textContent = String(beat).padStart(2, '0');
  mind.classList.toggle('is-final', beat === beats[beats.length - 1]);
}
setFrame(0);

/* ==========================================================================
   Bucle de desplazamiento
   ========================================================================== */
const heroMedia = $('#hero-media'), hero = $('.hero');
const closeBand = $('.close__band'), methodPhoto = $('.method__photo');
function progress(el) { const b = el.getBoundingClientRect(); return clamp(-b.top / (b.height - innerHeight)); }
const zoom = (el, prop) => { const b = el.getBoundingClientRect(); if (b.top < innerHeight && b.bottom > 0) el.style.setProperty(prop, (1.1 - .1 * clamp((innerHeight - b.top) / (innerHeight + b.height))).toFixed(4)); };
let ticking = false;
function onScroll() {
  ticking = false;
  updateNav();
  if (!reduced) {
    const hb = hero.getBoundingClientRect();
    if (hb.bottom > 0) heroMedia.style.transform = `translate3d(0,${-hb.top * .28}px,0) scale(${1 + clamp(-hb.top / hb.height) * .08})`;
    zoom(methodPhoto, '--mz');
    zoom(closeBand, '--cz');
  }
  const mp = progress(mind);
  setFrame(Math.min(mFrames.length - 1, Math.floor(mp * mFrames.length * .999)));
  mBar.style.transform = `scaleX(${mp})`;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ---------- Apariciones ---------- */
const risers = $$('.edge__claim, .edge__ask p, .edge__ask .link, .build__head .lead, .cap, .build__foot, .xr__start, .xr__lenses, .xr__scan, .xr__note, .method__top .lead, .method__photo, .close__copy .lead, .close__alt, .brief, .faq details');
risers.forEach(el => el.classList.add('rise'));
if (!reduced) {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .08, rootMargin: '0px 0px -6% 0px' });
  risers.forEach(el => io.observe(el));
} else risers.forEach(el => el.classList.add('in'));
})();
