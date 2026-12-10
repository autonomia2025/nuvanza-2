/* Nuvanza — Website Reinvention V3 · interacciones (sin dependencias) */

/* ---------------------------------------------------------------------------
   CONFIGURACIÓN — canales comerciales (placeholders configurables).
   Mientras estén vacíos, la página no simula envíos: lo dice con claridad.
   formEndpoint : URL que recibe un POST JSON con la solicitud (CRM, Formspree, etc.)
   contactEmail : correo comercial; si no hay endpoint se abre el cliente de correo
   calendarUrl  : enlace de agenda (Cal.com, Calendly, Google Calendar…)
--------------------------------------------------------------------------- */
const CONFIG = {
  formEndpoint: '',
  contactEmail: '',
  calendarUrl: ''
};

(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const wide = matchMedia('(min-width: 901px)');
const phone = matchMedia('(max-width: 760px)');
const root = document.documentElement, body = document.body;

const isChromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some(b => /Chromium/.test(b.brand)));
if (isChromium && CSS.supports('backdrop-filter', 'blur(2px)')) root.classList.add('refract');

/* ---------- Arranque ---------- */
const heroImg = $('.hero__media img');
let started = false;
const start = () => { if (started) return; started = true; requestAnimationFrame(() => body.classList.add('is-ready')); };
if (heroImg.complete) start(); else { heroImg.addEventListener('load', start); heroImg.addEventListener('error', start); setTimeout(start, 1400); }

/* ---------- Puntero: botones magnéticos y brillo del vidrio ---------- */
if (fine && !reduced) {
  $$('.magnetic').forEach(el => {
    el.addEventListener('pointermove', e => {
      const b = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - b.left - b.width / 2) * .14}px,${(e.clientY - b.top - b.height / 2) * .2}px)`;
    });
    el.addEventListener('pointerleave', () => { el.style.transform = ''; });
  });
  document.addEventListener('pointermove', e => {
    const g = e.target.closest && e.target.closest('.glass');
    if (!g) return;
    const b = g.getBoundingClientRect();
    g.style.setProperty('--gx', ((e.clientX - b.left) / b.width * 100) + '%');
    g.style.setProperty('--gy', ((e.clientY - b.top) / b.height * 100) + '%');
  }, { passive: true });
}

/* ---------- Titulares: palabra por palabra ---------- */
function splitWords(el) {
  const out = [];
  el.childNodes.forEach(node => {
    if (node.nodeType === 3) {
      node.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return;
        if (/^\s+$/.test(t)) out.push(' ');
        else out.push(`<span class="w"><span>${esc(t)}</span></span>`);
      });
    } else if (node.nodeType === 1) {
      const tag = node.tagName.toLowerCase();
      node.textContent.split(/(\s+)/).forEach(t => {
        if (!t) return;
        if (/^\s+$/.test(t)) out.push(' ');
        else out.push(`<span class="w"><span><${tag}>${esc(t)}</${tag}></span></span>`);
      });
    }
  });
  el.innerHTML = out.join('');
  $$('.w > span', el).forEach((s, i) => { s.style.transitionDelay = (i * .045) + 's'; });
}
$$('.split').forEach(splitWords);
const splitIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); splitIO.unobserve(e.target); } }), { threshold: .3 });
$$('.split').forEach(el => reduced ? el.classList.add('in') : splitIO.observe(el));

/* ---------- Declaración: se enciende con la lectura ---------- */
const statement = $('[data-words]');
const hotWords = ['equipo', 'construye', 'faltaba.'];
statement.innerHTML = statement.textContent.trim().split(/\s+/).map(w => `<span class="w${hotWords.includes(w) ? ' sig' : ''}">${esc(w)}</span>`).join(' ');
const statementWords = $$('.w', statement);

/* ---------- Navegación ---------- */
const nav = $('#nav');
const themed = $$('[data-theme]');
const navLinks = $$('.nav__links a');
const navTargets = navLinks.map(a => $(a.getAttribute('href')));
const menuBtn = $('#menu-btn'), menu = $('#menu');
let lastY = scrollY;
function setMenu(open) {
  menu.hidden = !open;
  menuBtn.setAttribute('aria-expanded', String(open));
  body.style.overflow = open ? 'hidden' : '';
  nav.classList.toggle('is-dark', open || nav.dataset.theme === 'dark');
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
$$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) setMenu(false); });

function updateNav() {
  const y = scrollY;
  const probe = 36;
  let theme = 'dark';
  for (const s of themed) { const r = s.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) { theme = s.dataset.theme; break; } }
  const mind = $('#mindset');
  if (mind.classList.contains('is-final')) { const r = mind.getBoundingClientRect(); if (r.top <= probe && r.bottom > probe) theme = 'light'; }
  nav.dataset.theme = theme;
  if (menu.hidden) nav.classList.toggle('is-dark', theme === 'dark');
  nav.classList.toggle('is-scrolled', y > 30);
  nav.classList.toggle('is-hidden', menu.hidden && y > lastY + 4 && y > 700);
  if (y < lastY - 4) nav.classList.remove('is-hidden');
  lastY = y;
  let cur = -1;
  navTargets.forEach((t, i) => { if (t && t.getBoundingClientRect().top < innerHeight * .4) cur = i; });
  navLinks.forEach((a, i) => a.classList.toggle('is-current', i === cur));
}

/* ==========================================================================
   CAPACIDADES
   ========================================================================== */
const caps = [
  { tag: 'Agentes de inteligencia artificial', title: 'Agentes que trabajan dentro de tu operación, no al lado de ella.',
    facts: [['Qué construimos', 'Agentes comerciales, administrativos, operativos, de atención y telefónicos, entrenados con la información de tu empresa.'],
      ['Qué resuelve', 'Consultas sin responder, oportunidades que se enfrían y equipos atrapados en tareas repetitivas.'],
      ['Cómo funciona', 'Atiende por WhatsApp, correo o teléfono, consulta tus sistemas, ejecuta la acción y deriva a una persona cuando hace falta criterio.'],
      ['Valor para tu empresa', 'Respuesta inmediata a cualquier hora y un equipo concentrado en lo que sí requiere personas.']], art: 'chat' },
  { tag: 'Automatización inteligente', title: 'El trabajo repetitivo, hecho por sistemas que no se cansan ni se equivocan al copiar.',
    facts: [['Qué construimos', 'Flujos que procesan documentos, comunicaciones y tareas entre sistemas, con decisiones asistidas por IA.'],
      ['Qué resuelve', 'Digitación manual, errores de copia y aprobaciones que se pierden en el correo.'],
      ['Cómo funciona', 'Un documento llega, el sistema lo lee, lo valida contra tus reglas, lo registra y avisa a quien debe decidir.'],
      ['Valor para tu empresa', 'Más volumen con el mismo equipo y menos errores en los procesos críticos.']], art: 'pipe' },
  { tag: 'Ingeniería de software', title: 'Software a medida para lo que ninguna herramienta estándar resuelve.',
    facts: [['Qué construimos', 'Plataformas, aplicaciones, portales, herramientas internas y dashboards diseñados para cómo trabaja tu empresa.'],
      ['Qué resuelve', 'Planillas que sostienen la operación y procesos forzados a encajar en software genérico.'],
      ['Cómo funciona', 'Diseñamos con tu equipo, construimos por etapas y lo dejamos funcionando en producción, con mantenimiento.'],
      ['Valor para tu empresa', 'Un sistema propio que se convierte en ventaja y crece con la empresa.']], art: 'app' },
  { tag: 'Integración de sistemas', title: 'Que tus sistemas por fin conversen entre ellos.',
    facts: [['Qué construimos', 'Conexiones entre CRM, ERP, canales de comunicación, bases de datos y las herramientas que ya usas.'],
      ['Qué resuelve', 'Información duplicada, cifras que no cuadran entre áreas y personas actuando como puente entre sistemas.'],
      ['Cómo funciona', 'Conectamos por API o, cuando no existe, construimos el puente. Un dato se registra una vez y llega a donde se necesita.'],
      ['Valor para tu empresa', 'Una sola versión de la verdad y departamentos que trabajan conectados.']], art: 'graph' },
  { tag: 'Inteligencia empresarial', title: 'Información dispersa convertida en decisiones a tiempo.',
    facts: [['Qué construimos', 'Sistemas que reúnen datos dispersos, detectan problemas y oportunidades y los presentan a quien decide.'],
      ['Qué resuelve', 'Reportes manuales que llegan tarde, cifras contradictorias e información valiosa que nadie mira.'],
      ['Cómo funciona', 'Unificamos fuentes, definimos indicadores contigo y entregamos alertas y reportes que explican qué cambió y por qué.'],
      ['Valor para tu empresa', 'Decisiones más rápidas, basadas en lo que realmente ocurre en la operación.']], art: 'chart' }
];

function artHTML(kind) {
  const bar = (l) => `<div class="art__bar"><span><b>●</b> ${l}</span><span>Interfaz ilustrativa</span></div>`;
  if (kind === 'chat') return `<div class="art">${bar('WhatsApp · Agente comercial')}<div class="chat">
    <p class="me" style="animation-delay:.2s">Hola, necesito cotizar 200 unidades para el lunes.</p>
    <p class="ai" style="animation-delay:1.1s">Hola. Tenemos stock para el lunes. ¿Despacho a la misma dirección de tu último pedido?</p>
    <p class="me" style="animation-delay:2.1s">Sí, por favor.</p>
    <p class="sys" style="animation-delay:2.9s">Cotización enviada a revisión del vendedor</p>
    <p class="ai" style="animation-delay:3.7s">Listo, la recibirás en minutos. <b>¿Agendamos una llamada el martes?</b></p></div></div>`;
  if (kind === 'pipe') return `<div class="art">${bar('Flujo · Factura de proveedor')}<ol class="pipe" data-pipe>
    <li><i>1</i>Recibida por correo<span>00:00</span></li><li><i>2</i>Datos extraídos del PDF<span>00:02</span></li>
    <li><i>3</i>Comparada con la orden de compra<span>00:03</span></li><li><i>4</i>Diferencia detectada: 8 unidades<span>00:03</span></li>
    <li><i>5</i>Enviada a Compras para decidir<span>00:04</span></li></ol></div>`;
  if (kind === 'app') return `<div class="art">${bar('Plataforma interna · Operaciones')}<div class="app">
    <div class="app__side"><span class="on">Resumen</span><span>Proyectos</span><span>Clientes</span><span>Equipo</span><span>Reportes</span></div>
    <div class="app__main"><div class="app__kpis"><div>En curso<b>18</b></div><div>Por aprobar<b>4</b></div><div>Atrasados<b>1</b></div></div>
    <div class="app__rows"><div>Instalación · Sucursal Norte<em class="ok">Al día</em></div><div>Mantención · Planta 2<em>Revisión</em></div><div>Proyecto · Bodega Sur<em class="ok">Al día</em></div><div>Visita técnica · Cliente 0142<em>Agendada</em></div></div></div></div></div>`;
  if (kind === 'graph') {
    const n = [['CRM', 16, 22], ['ERP', 84, 22], ['WhatsApp', 14, 80], ['Correo', 50, 96], ['Base de datos', 84, 80]];
    return `<div class="art">${bar('Integraciones · Flujo de datos')}<div class="graph" data-graph><svg viewBox="0 0 100 100" preserveAspectRatio="none">${n.map(([, x, y]) => `<line x1="50" y1="50" x2="${x}" y2="${y}"/>`).join('')}</svg>
      ${n.map(([l, x, y]) => `<span style="--x:${x}%;--y:${y}%">${l}</span>`).join('')}<span class="core" style="--x:50%;--y:50%">Nuvanza</span></div></div>`;
  }
  return `<div class="art">${bar('Inteligencia · Ventas semanales por zona')}<div class="chart"><svg viewBox="0 0 300 100" preserveAspectRatio="none">
    <defs><linearGradient id="chart-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#FF5926" stop-opacity=".5"/><stop offset="1" stop-color="#FF5926" stop-opacity="0"/></linearGradient></defs>
    <path class="a" d="M0 60 L30 52 L60 56 L90 44 L120 48 L150 40 L180 46 L210 42 L240 74 L270 80 L300 78 L300 100 L0 100Z"/>
    <path class="l" d="M0 60 L30 52 L60 56 L90 44 L120 48 L150 40 L180 46 L210 42 L240 74 L270 80 L300 78"/>
    <circle cx="240" cy="74" r="5"/></svg>
    <p class="chart__note"><b>Alerta</b> La zona sur cae respecto de su tendencia. Causa probable: despachos atrasados.</p></div></div>`;
}
function capHTML(c, i) {
  return `<div class="cap"><p class="cap__tag">${String(i + 1).padStart(2, '0')} · ${c.tag}</p>${artHTML(c.art)}
    <h3 class="cap__title">${c.title}</h3><dl class="cap__facts">${c.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`;
}
const capsPanel = $('#caps-panel'), capsStage = $('#caps-stage'), capsBar = $('#caps-bar');
const capButtons = $$('#caps-list button');
let capIndex = -1;
function animateArt(scope) {
  $$('[data-pipe]', scope).forEach(p => {
    const items = $$('li', p); let k = 0;
    clearInterval(p._t);
    const tick = () => { items.forEach((li, j) => li.classList.toggle('on', j <= k)); k = (k + 1) % (items.length + 2); };
    tick(); if (!reduced) p._t = setInterval(tick, 700);
  });
  $$('[data-graph]', scope).forEach(g => {
    const lines = $$('line', g); let k = 0;
    clearInterval(g._t);
    const tick = () => { lines.forEach((l, j) => l.classList.toggle('hot', j === k % lines.length || j === (k + 2) % lines.length)); k++; };
    tick(); if (!reduced) g._t = setInterval(tick, 900);
  });
}
function setCap(i) {
  if (i === capIndex) return;
  capIndex = i;
  capButtons.forEach((b, n) => { b.classList.toggle('is-on', n === i); b.setAttribute('aria-pressed', String(n === i)); });
  capsPanel.innerHTML = capHTML(caps[i], i);
  const cap = capsPanel.firstElementChild;
  if (!reduced) cap.classList.add('swap');
  animateArt(capsPanel);
}
setCap(0);
function scrollToCap(i) {
  if (!wide.matches) { const el = $(`#capm-${i}`); if (el) el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' }); return; }
  const span = capsStage.offsetHeight - innerHeight;
  const top = capsStage.getBoundingClientRect().top + scrollY + span * ((i + .5) / caps.length);
  scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
}
capButtons.forEach((b, i) => b.addEventListener('click', () => scrollToCap(i)));
$$('.hero__index a[data-cap]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollToCap(Number(a.dataset.cap)); }));
/* capítulos móviles */
$('#caps-mobile').innerHTML = caps.map((c, i) => `<article class="capm rise" id="capm-${i}"><p class="capm__n">${String(i + 1).padStart(2, '0')} / 05</p><h3>${['Agentes de IA', 'Automatización', 'Software a medida', 'Integraciones', 'Inteligencia empresarial'][i]}</h3>${capHTML(c, i).replace('<p class="cap__tag">', '<p class="cap__tag" hidden>')}</article>`).join('');
const capmIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { animateArt(e.target); capmIO.unobserve(e.target); } }), { threshold: .25 });
$$('.capm').forEach(el => capmIO.observe(el));

/* ==========================================================================
   TECNOLOGÍA EN ACCIÓN — motor de demostraciones
   ========================================================================== */
const demos = [
  { name: 'Sistema comercial', nodes: {
      wa: ['Consulta por WhatsApp', 10, 50, 50, 6], ag: ['Agente comercial', 31, 50, 50, 21], crm: ['CRM', 31, 15, 18, 35], pr: ['Precios e inventario', 31, 85, 80, 35],
      cot: ['Cotización', 55, 50, 50, 50], ven: ['Vendedor', 58, 16, 22, 66, 1], agd: ['Agenda', 82, 30, 78, 72], seg: ['Seguimiento', 82, 74, 50, 91] },
    edges: [['wa', 'ag'], ['ag', 'crm'], ['ag', 'pr'], ['ag', 'cot'], ['cot', 'ven'], ['ven', 'agd'], ['agd', 'seg']],
    steps: [
      ['wa', [], 'Llega una consulta', '«Hola, ¿tienen 200 unidades para el lunes?» entra por WhatsApp a las 21:40, fuera del horario de oficina.', 'WhatsApp · nueva conversación', ['Canal', 'WhatsApp']],
      ['ag', ['wa-ag'], 'El agente comprende la solicitud', 'Identifica producto, cantidad y fecha, y reconoce que quien escribe es una empresa.', 'Agente · intención: cotización · 200 u.', ['Solicitud', '200 u. · lunes']],
      ['crm', ['ag-crm'], 'Revisa quién es el cliente', 'Consulta el CRM: cliente existente, condiciones comerciales vigentes y ejecutivo asignado.', 'CRM · cliente encontrado', ['Cliente', 'Existente']],
      ['pr', ['ag-pr'], 'Valida precio y disponibilidad', 'Consulta la lista de precios y el inventario antes de comprometer nada.', 'Inventario · stock suficiente', ['Stock', 'Disponible']],
      ['cot', ['ag-cot'], 'Califica y prepara la cotización', 'Prioriza la oportunidad por volumen y plazo y arma la cotización con las condiciones del cliente.', 'Cotización · borrador listo · prioridad alta', ['Prioridad', 'Alta']],
      ['ven', ['cot-ven'], 'Una persona decide', 'El vendedor revisa y aprueba con un toque. El agente envía la cotización al cliente.', 'Vendedor · aprobada', ['Cotización', 'Enviada']],
      ['agd', ['ven-agd'], 'Agenda la reunión', 'Propone horarios según la agenda del vendedor y confirma la reunión con el cliente.', 'Agenda · reunión confirmada', ['Reunión', 'Agendada']],
      ['seg', ['agd-seg'], 'Hace seguimiento', 'Si el cliente no responde, programa un recordatorio y avisa al vendedor.', 'Seguimiento · programado en 48 h', ['Seguimiento', 'Activo']]] },
  { name: 'Gestión documental', nodes: {
      in: ['Correo y portal', 9, 50, 50, 6], cls: ['Clasificador IA', 29, 50, 50, 22], lec: ['Lectura de datos', 50, 18, 22, 40], val: ['Validación', 50, 82, 78, 40],
      exp: ['Expediente', 70, 50, 50, 58], falt: ['Solicitud de faltantes', 88, 18, 28, 78], resp: ['Responsable', 88, 82, 74, 91, 1] },
    edges: [['in', 'cls'], ['cls', 'lec'], ['cls', 'val'], ['lec', 'exp'], ['val', 'exp'], ['exp', 'falt'], ['exp', 'resp']],
    steps: [
      ['in', [], 'Llegan documentos dispersos', 'Catorce archivos entran por correo, portal y WhatsApp: facturas, contratos, certificados y fotos.', 'Recepción · 14 archivos', ['Documentos', '14']],
      ['cls', ['in-cls'], 'Los clasifica', 'Reconoce qué es cada documento y a qué cliente o caso pertenece.', 'Clasificador · 5 tipos detectados', ['Tipos', '5']],
      ['lec', ['cls-lec'], 'Extrae la información', 'Lee montos, fechas, RUT y firmas, y los registra sin digitación.', 'Lectura · datos extraídos', ['Datos', 'Registrados']],
      ['val', ['cls-val'], 'Valida contra tus reglas', 'Detecta un certificado vencido y un contrato sin firma.', 'Validación · 2 observaciones', ['Observaciones', '2']],
      ['exp', ['lec-exp', 'val-exp'], 'Ordena el expediente', 'Arma el expediente del caso con todo en su lugar y su estado al día.', 'Expediente · actualizado', ['Expediente', 'Ordenado']],
      ['falt', ['exp-falt'], 'Pide lo que falta', 'Solicita automáticamente el certificado vigente y la firma pendiente.', 'Solicitud · enviada al cliente', ['Faltantes', 'Solicitados']],
      ['resp', ['exp-resp'], 'El responsable decide', 'Recibe el caso listo para revisión, con las observaciones destacadas.', 'Responsable · notificado', ['Estado', 'Listo para revisión']]] },
  { name: 'Operaciones conectadas', nodes: {
      ped: ['Pedido web', 9, 50, 50, 6], erp: ['ERP', 29, 50, 50, 21], inv: ['Inventario', 50, 18, 22, 36], prov: ['Proveedor', 78, 14, 76, 30],
      lgt: ['Logística', 50, 82, 28, 64], bod: ['Equipo de bodega', 75, 62, 74, 56, 1], cli: ['Cliente', 91, 86, 50, 91] },
    edges: [['ped', 'erp'], ['erp', 'inv'], ['inv', 'prov'], ['erp', 'lgt'], ['lgt', 'bod'], ['bod', 'cli']],
    steps: [
      ['ped', [], 'Entra un pedido', 'Un cliente compra tres productos en la tienda online.', 'Tienda · pedido recibido', ['Pedido', 'Recibido']],
      ['erp', ['ped-erp'], 'Se registra una sola vez', 'El pedido llega al ERP sin re-digitación, con cliente, productos y dirección.', 'ERP · orden creada', ['Orden', 'Creada']],
      ['inv', ['erp-inv'], 'Reserva el stock', 'Descuenta inventario en tiempo real y detecta que un producto queda bajo el mínimo.', 'Inventario · 1 producto bajo mínimo', ['Stock', 'Reservado']],
      ['prov', ['inv-prov'], 'Anticipa la reposición', 'Prepara una orden de compra sugerida para el proveedor, lista para aprobar.', 'Compras · orden sugerida', ['Reposición', 'Por aprobar']],
      ['lgt', ['erp-lgt'], 'Programa el despacho', 'Asigna ruta y fecha según la zona y la capacidad del día.', 'Logística · despacho programado', ['Despacho', 'Programado']],
      ['bod', ['lgt-bod'], 'Bodega prepara', 'El equipo recibe la lista de preparación ordenada por ubicación.', 'Bodega · preparación asignada', ['Preparación', 'En curso']],
      ['cli', ['bod-cli'], 'El cliente sabe dónde está', 'Recibe el seguimiento de su envío sin tener que preguntar.', 'Cliente · seguimiento enviado', ['Cliente', 'Informado']]] },
  { name: 'Inteligencia empresarial', nodes: {
      ven: ['Ventas', 10, 16, 18, 6], fin: ['Finanzas', 10, 50, 50, 6], ope: ['Operaciones', 10, 84, 82, 6], mot: ['Motor de análisis', 38, 50, 50, 30],
      ale: ['Alerta', 64, 20, 24, 56], rep: ['Reporte', 64, 80, 76, 56], dir: ['Dirección', 88, 50, 50, 88, 1] },
    edges: [['ven', 'mot'], ['fin', 'mot'], ['ope', 'mot'], ['mot', 'ale'], ['mot', 'rep'], ['ale', 'dir'], ['rep', 'dir']],
    steps: [
      [['ven', 'fin', 'ope'], [], 'Reúne la información dispersa', 'Ventas, finanzas y operaciones, cada una desde su propio sistema.', 'Conectores · 3 fuentes sincronizadas', ['Fuentes', '3']],
      ['mot', ['ven-mot', 'fin-mot', 'ope-mot'], 'Unifica y ordena', 'Aplica las definiciones acordadas contigo: qué cuenta como venta, margen o atraso.', 'Modelo · indicadores calculados', ['Indicadores', 'Al día']],
      ['mot', [], 'Detecta un cambio', 'Las ventas de una zona caen respecto de su tendencia habitual.', 'Análisis · variación detectada · zona sur', ['Variación', 'Detectada']],
      ['mot', [], 'Busca la causa probable', 'Cruza la caída con operaciones: coincide con despachos atrasados en esa zona.', 'Análisis · causa probable: despachos', ['Causa probable', 'Despachos']],
      ['ale', ['mot-ale'], 'Avisa a tiempo', 'Envía una alerta a los responsables con el detalle para revisar.', 'Alerta · enviada a operaciones', ['Alerta', 'Enviada']],
      ['rep', ['mot-rep'], 'Prepara el reporte', 'El reporte semanal está listo el lunes a las 08:00, con la explicación de cada cambio.', 'Reporte · generado', ['Reporte', 'Listo']],
      ['dir', ['ale-dir', 'rep-dir'], 'Dirección decide', 'Con la información completa, la decisión se toma el mismo día.', 'Dirección · decisión registrada', ['Decisión', 'Tomada']]] },
  { name: 'Software a medida', nodes: {
      por: ['Portal de clientes', 11, 24, 28, 6], cfg: ['Configurador', 34, 24, 74, 16], bd: ['Base de datos', 50, 58, 50, 44], prod: ['Planificación', 64, 16, 24, 30],
      app: ['App de terreno', 86, 40, 78, 62, 1], pan: ['Panel de gerencia', 84, 84, 26, 74], cli2: ['Cliente', 14, 82, 62, 92] },
    edges: [['por', 'cfg'], ['cfg', 'bd'], ['bd', 'prod'], ['prod', 'app'], ['app', 'bd'], ['bd', 'pan'], ['bd', 'cli2']],
    steps: [
      ['por', [], 'El cliente hace su solicitud', 'Ingresa a un portal propio de tu empresa y describe lo que necesita.', 'Portal · solicitud nueva', ['Solicitud', 'Recibida']],
      ['cfg', ['por-cfg'], 'Se calcula al instante', 'Un configurador aplica tus reglas técnicas y de precios, que ninguna herramienta estándar conoce.', 'Configurador · propuesta calculada', ['Propuesta', 'Calculada']],
      ['bd', ['cfg-bd'], 'Todo queda en un solo lugar', 'Solicitud, propuesta y cliente se guardan en una base de datos propia.', 'Base de datos · registro creado', ['Registro', 'Creado']],
      ['prod', ['bd-prod'], 'Producción planifica', 'El trabajo entra a la planificación con fecha y capacidad disponibles.', 'Planificación · trabajo asignado', ['Planificación', 'Asignada']],
      ['app', ['prod-app'], 'El equipo registra en terreno', 'Los técnicos registran avances, fotos y firmas desde una app móvil.', 'App · avance registrado', ['Avance', 'En terreno']],
      ['pan', ['app-bd', 'bd-pan'], 'Gerencia ve todo', 'Un panel muestra el estado de cada trabajo, sin pedir reportes a nadie.', 'Panel · actualizado', ['Panel', 'Al día']],
      ['cli2', ['bd-cli2'], 'El cliente ve su avance', 'Consulta el estado de su trabajo en el portal, en tiempo real.', 'Portal · cliente notificado', ['Cliente', 'Informado']]] }
];
const tabs = $('#demo-tabs'), edgesSvg = $('#demo-edges'), nodesEl = $('#demo-nodes');
const dTitle = $('#demo-title'), dDetail = $('#demo-detail'), dStep = $('#demo-step'), dLog = $('#demo-log'), dOut = $('#demo-out');
const dPlay = $('#demo-play'), dNext = $('#demo-next'), dProgress = $('#demo-progress'), consoleEl = $('#console');
tabs.innerHTML = demos.map((d, i) => `<button type="button" role="tab" aria-selected="${i === 0}"><small>0${i + 1}</small>${d.name}</button>`).join('');
const tabButtons = $$('button', tabs);
let demo = 0, dIdx = 0, playing = !reduced, consoleVisible = false, dClock = 0, dLast = 0;
const STEP_MS = 3400;
const arr = v => Array.isArray(v) ? v : [v];

function layoutDemo() {
  const d = demos[demo], m = phone.matches;
  nodesEl.innerHTML = Object.entries(d.nodes).map(([id, n], k) => {
    const x = m ? n[3] : n[1], y = m ? n[4] : n[2];
    return `<span class="node${n[5] ? ' human' : ''}" data-id="${id}" style="--x:${x}%;--y:${y}%"><i>${n[5] ? '◐' : k + 1}</i>${n[0]}</span>`;
  }).join('');
  edgesSvg.innerHTML = d.edges.map(([a, b]) => {
    const A = d.nodes[a], B = d.nodes[b];
    const [x1, y1, x2, y2] = m ? [A[3], A[4], B[3], B[4]] : [A[1], A[2], B[1], B[2]];
    return `<line data-e="${a}-${b}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join('');
  fitDemo();
}
// Mantiene cada nodo dentro del mapa (las etiquetas largas no se cortan en ningún ancho)
function fitDemo() {
  const W = nodesEl.clientWidth, H = nodesEl.clientHeight;
  if (!W || !H) return;
  const pos = {}, pad = 8;
  $$('.node', nodesEl).forEach(n => {
    const w = n.offsetWidth, h = n.offsetHeight;
    let x = parseFloat(n.style.getPropertyValue('--x')) / 100 * W, y = parseFloat(n.style.getPropertyValue('--y')) / 100 * H;
    x = clamp(x, w / 2 + pad, W - w / 2 - pad); y = clamp(y, h / 2 + pad, H - h / 2 - pad);
    pos[n.dataset.id] = [x / W * 100, y / H * 100];
    n.style.setProperty('--x', pos[n.dataset.id][0] + '%'); n.style.setProperty('--y', pos[n.dataset.id][1] + '%');
  });
  $$('line', edgesSvg).forEach(l => {
    const [a, b] = l.dataset.e.split('-');
    if (!pos[a] || !pos[b]) return;
    l.setAttribute('x1', pos[a][0]); l.setAttribute('y1', pos[a][1]); l.setAttribute('x2', pos[b][0]); l.setAttribute('y2', pos[b][1]);
  });
}
function showDemoStep(i) {
  const d = demos[demo];
  dIdx = i; dClock = 0;
  const s = d.steps[i];
  dStep.textContent = `Paso ${i + 1} de ${d.steps.length}`;
  dTitle.textContent = s[2];
  dDetail.textContent = s[3];
  const now = $('.console__now');
  if (!reduced) { now.classList.remove('swap'); void now.offsetWidth; now.classList.add('swap'); }
  const doneNodes = new Set(), doneEdges = new Set();
  d.steps.slice(0, i).forEach(p => { arr(p[0]).forEach(n => doneNodes.add(n)); p[1].forEach(e => doneEdges.add(e)); });
  $$('.node', nodesEl).forEach(n => {
    const id = n.dataset.id;
    n.classList.toggle('live', arr(s[0]).includes(id));
    n.classList.toggle('done', doneNodes.has(id) && !arr(s[0]).includes(id));
  });
  $$('line', edgesSvg).forEach(l => { l.classList.toggle('live', s[1].includes(l.dataset.e)); l.classList.toggle('done', doneEdges.has(l.dataset.e)); });
  dLog.innerHTML = d.steps.slice(0, i + 1).map((p, k) => `<li><time>00:${String(k * 4 + 2).padStart(2, '0')}</time><span>${esc(p[4])}</span></li>`).reverse().join('');
  const out = new Map();
  d.steps.slice(0, i + 1).forEach(p => out.set(p[5][0], p[5][1]));
  dOut.innerHTML = Array.from(out).slice(-4).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  dProgress.style.transform = 'scaleX(0)';
}
function setDemo(i) {
  demo = i;
  tabButtons.forEach((b, k) => b.setAttribute('aria-selected', String(k === i)));
  layoutDemo();
  showDemoStep(0);
}
function nextStep() {
  const d = demos[demo];
  if (dIdx + 1 < d.steps.length) showDemoStep(dIdx + 1);
  else setDemo((demo + 1) % demos.length);
}
tabButtons.forEach((b, i) => b.addEventListener('click', () => setDemo(i)));
dNext.addEventListener('click', nextStep);
function setPlaying(p) {
  playing = p;
  dPlay.textContent = p ? '❚❚' : '▶';
  dPlay.setAttribute('aria-label', p ? 'Pausar demostración' : 'Reproducir demostración');
}
dPlay.addEventListener('click', () => setPlaying(!playing));
setPlaying(playing);
new IntersectionObserver(([e]) => { consoleVisible = e.isIntersecting; }, { threshold: .35 }).observe(consoleEl);
phone.addEventListener('change', () => { layoutDemo(); showDemoStep(dIdx); });
document.fonts && document.fonts.ready.then(() => { layoutDemo(); showDemoStep(dIdx); });
let fitT; addEventListener('resize', () => { clearTimeout(fitT); fitT = setTimeout(() => { layoutDemo(); showDemoStep(dIdx); }, 150); });
setDemo(0);
(function demoLoop(t) {
  requestAnimationFrame(demoLoop);
  const dt = dLast ? t - dLast : 0; dLast = t;
  if (!playing || !consoleVisible) return;
  dClock += dt;
  dProgress.style.transform = `scaleX(${clamp(dClock / STEP_MS)})`;
  if (dClock >= STEP_MS) nextStep();
})(0);

/* ==========================================================================
   TRANSFORMACIÓN
   ========================================================================== */
const org = $('#org'), shifts = $('#shifts'), sw = $('#shift-switch');
function setShift(m) {
  const nv = m === 'nv';
  sw.classList.toggle('is-nv', nv);
  $$('button', sw).forEach(b => { const on = b.dataset.mode === m; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); });
  [org, shifts].forEach(el => { el.classList.toggle('mode-nv', nv); el.classList.toggle('mode-hoy', !nv); });
}
let shiftTouched = false;
$$('button', sw).forEach(b => b.addEventListener('click', () => { shiftTouched = true; setShift(b.dataset.mode); }));
const shiftIO = new IntersectionObserver(([e]) => {
  if (e.isIntersecting && !shiftTouched) { setTimeout(() => { if (!shiftTouched) setShift('nv'); }, reduced ? 0 : 1600); shiftIO.disconnect(); }
}, { threshold: .55 });
shiftIO.observe(org);

/* ==========================================================================
   MINDSET — escenas por desplazamiento
   ========================================================================== */
const mind = $('#mindset');
const mFrames = $$('.mind__frame'), mLines = $$('.mind__line');
const mN = $('#mind-n'), mBar = $('#mind-bar');
const mobilePos = ['38% 50%', '78% 50%', '83% 50%', '68% 50%', '50% 50%', '50% 60%'];
mFrames.forEach((f, i) => { if (mobilePos[i]) f.style.setProperty('--mpos', mobilePos[i]); });
let scene = -1;
function setScene(i) {
  if (i === scene) return;
  scene = i;
  mFrames.forEach((f, k) => f.classList.toggle('on', k === i));
  mLines.forEach((l, k) => l.classList.toggle('on', k === i));
  mN.textContent = String(i + 1).padStart(2, '0');
  mind.classList.toggle('is-final', i === mFrames.length - 1);
}
setScene(0);

/* ==========================================================================
   MÉTODO
   ========================================================================== */
const stepIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.classList.add('lit'); }), { rootMargin: '0px 0px -40% 0px' });
$$('#steps li').forEach(li => stepIO.observe(li));

/* ==========================================================================
   Bucle de desplazamiento
   ========================================================================== */
const heroMedia = $('#hero-media'), hero = $('.hero');
const collSec = $('#coleccion'), collTrack = $('#coll-track');
const closeMedia = $('.close__media');
function progress(el) { const b = el.getBoundingClientRect(); return clamp(-b.top / (b.height - innerHeight)); }
let ticking = false;
function onScroll() {
  ticking = false;
  updateNav();
  const hb = hero.getBoundingClientRect();
  if (!reduced && hb.bottom > 0) heroMedia.style.transform = `translate3d(0,${-hb.top * .28}px,0) scale(${1 + clamp(-hb.top / hb.height) * .08})`;

  const sb = statement.getBoundingClientRect();
  const lit = Math.round(clamp((innerHeight * .82 - sb.top) / (sb.height + innerHeight * .3)) * statementWords.length);
  statementWords.forEach((w, i) => w.classList.toggle('on', i < lit));

  if (wide.matches) {
    const cp = progress(capsStage);
    setCap(Math.min(caps.length - 1, Math.floor(cp * caps.length)));
    capsBar.style.transform = `scaleX(${cp})`;
    const kp = progress(collSec);
    collTrack.style.transform = `translate3d(${-kp * Math.max(0, collTrack.scrollWidth - innerWidth)}px,0,0)`;
  }
  const cb = closeMedia.getBoundingClientRect();
  if (!reduced && cb.top < innerHeight && cb.bottom > 0) closeMedia.style.setProperty('--cz', (1.12 - .12 * clamp((innerHeight - cb.top) / (innerHeight + cb.height))).toFixed(4));
  const mp = progress(mind);
  setScene(Math.min(mFrames.length - 1, Math.floor(mp * mFrames.length * .999)));
  mBar.style.transform = `scaleX(${mp})`;
}
addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
addEventListener('resize', onScroll);
onScroll();

/* ==========================================================================
   NUVANZA POTENTIAL MAP
   ========================================================================== */
const RULES = {
  atencion: { label: 'Atención', b: 'Consultas repetidas que consumen horas del equipo y respuestas que dependen de quién esté disponible.', a: 'Respuestas y derivaciones automáticas según el tipo de consulta.', ai: 'Agente de atención por WhatsApp y correo, conectado a tus datos.', sw: 'Portal donde tus clientes ven el estado de sus solicitudes.', q: '¿Cuántas consultas reciben por semana y cuántas se repiten?' },
  ventas: { label: 'Ventas', b: 'Cotizaciones que tardan o quedan sin seguimiento.', a: 'Seguimiento automático de cotizaciones abiertas.', ai: 'Agente comercial que califica oportunidades y prepara cotizaciones.', sw: 'Configurador de cotizaciones con tus reglas de precios.', q: '¿Cuánto tiempo pasa desde que llega una solicitud hasta que el cliente recibe la cotización?' },
  documentos: { label: 'Documentos', b: 'Documentos que se revisan y digitan a mano.', a: 'Clasificación y extracción automática de datos desde documentos.', ai: 'Lectura inteligente que detecta antecedentes faltantes.', sw: 'Gestor de expedientes con estados y responsables.', q: '¿Qué documentos reciben con más frecuencia y quién los procesa?' },
  pedidos: { label: 'Pedidos', b: 'Pedidos sin visibilidad de inventario ni de plazos.', a: 'Reserva de stock y alertas de quiebre automáticas.', ai: 'Proyección de demanda para anticipar reposiciones.', sw: 'Panel de operaciones con pedidos, stock y despachos.', q: '¿En qué punto se pierde hoy la información de un pedido?' },
  facturacion: { label: 'Facturación', b: 'Facturación y cobranza que dependen de revisiones manuales.', a: 'Conciliación de facturas con órdenes de compra y pagos.', ai: 'Asistente de cobranza que prioriza y redacta recordatorios.', sw: 'Módulo de cuentas por cobrar con alertas.', q: '¿Cuántas facturas procesan al mes y cuántas presentan diferencias?' },
  reportes: { label: 'Reportes', b: 'Reportes manuales que llegan tarde o con cifras distintas.', a: 'Reportes que se generan solos desde las fuentes originales.', ai: 'Análisis que detecta variaciones y explica sus causas probables.', sw: 'Dashboard de dirección con indicadores acordados.', q: '¿Qué decisión tomarían mejor si tuvieran la información a tiempo?' },
  coordinacion: { label: 'Coordinación', b: 'Áreas que se coordinan por correo, chat y reuniones.', a: 'Flujos de aprobación y traspasos con responsables claros.', ai: 'Asistente interno que responde con el conocimiento de la empresa.', sw: 'Herramienta interna que conecta los procesos entre áreas.', q: '¿Qué traspasos entre áreas generan más demoras?' },
  planillas: { label: 'Planillas', b: 'Procesos críticos sostenidos por planillas.', a: 'Sincronización automática entre planillas y sistemas.', ai: 'Validación inteligente de datos para evitar errores.', sw: 'Aplicación propia que reemplaza las planillas críticas.', q: '¿Qué planilla no podría dejar de existir mañana?' }
};
const qSets = $$('.q'), qSteps = $$('#q-steps span');
const qBack = $('#q-back'), qNext = $('#q-next'), qHint = $('#q-hint');
const form = $('#explorer-form'), result = $('#result');
let q = 0, mapText = '';
$$('.chips').forEach(group => {
  const single = group.hasAttribute('data-single'), max = Number(group.dataset.max || 0);
  $$('button', group).forEach(b => {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') === 'true';
      if (single) $$('button', group).forEach(x => x.setAttribute('aria-pressed', 'false'));
      if (!on && max && $$('[aria-pressed=true]', group).length >= max) { qHint.textContent = `Puedes elegir hasta ${max}.`; return; }
      b.setAttribute('aria-pressed', String(!on || single));
      qHint.textContent = '';
    });
  });
});
const picked = name => $$(`.chips[data-name="${name}"] [aria-pressed=true]`);
const needs = ['Elige el rubro que más se parece al tuyo.', 'Elige al menos un área donde se atasca el trabajo.', 'Elige al menos un sistema (o «Nada en particular»).', 'Elige al menos un objetivo.'];
function showQ(i) {
  q = i;
  qSets.forEach((f, k) => f.classList.toggle('is-on', k === i));
  qSteps.forEach((s, k) => { s.classList.toggle('is-on', k === i); s.classList.toggle('done', k < i); });
  qBack.disabled = i === 0;
  qNext.innerHTML = i === 3 ? 'Generar mi mapa <i>→</i>' : 'Continuar <i>→</i>';
  qHint.textContent = '';
}
qBack.addEventListener('click', () => showQ(Math.max(0, q - 1)));
qNext.addEventListener('click', () => {
  const ok = [picked('rubro').length, picked('dolor').length, picked('sistemas').length, picked('objetivos').length][q] > 0;
  if (!ok) { qHint.textContent = needs[q]; return; }
  if (q < 3) showQ(q + 1); else buildMap();
});
function buildMap() {
  const web = form.web.value.trim();
  const name = web ? web.replace(/^https?:\/\//, '').replace(/\/.*$/, '').slice(0, 40) : 'Tu empresa';
  const rubro = picked('rubro')[0].textContent;
  const pains = picked('dolor').map(b => b.dataset.k);
  const systems = picked('sistemas').map(b => b.textContent).filter(s => s !== 'Nada en particular');
  const goals = picked('objetivos').map(b => b.textContent);
  const R = pains.map(k => RULES[k]);
  const integ = [];
  if (systems.length >= 2) integ.push(`Conectar ${systems.slice(0, -1).join(', ')} y ${systems[systems.length - 1]} para que cada dato se registre una sola vez.`);
  if (systems.includes('WhatsApp')) integ.push('Registrar cada conversación de WhatsApp en tus sistemas, con su historial.');
  if (systems.includes('Excel o Google Sheets')) integ.push('Sincronizar las planillas que hoy sostienen procesos con una fuente única.');
  if (!systems.length) integ.push('Definir una base de datos central antes de sumar herramientas.');
  if (systems.length === 1 && !integ.length) integ.push(`Conectar ${systems[0]} con el resto de la operación para que sus datos no se copien a mano.`);
  if (systems.some(s => s === 'ERP' || s === 'Software propio')) integ.push('Revisar qué datos expone hoy tu ERP o software propio (API, exportaciones o base de datos) para integrarlo sin reemplazarlo.');
  const cols = [
    ['Posibles cuellos de botella', R.map(r => r.b)],
    ['Oportunidades de automatización', R.map(r => r.a)],
    ['Aplicaciones de inteligencia artificial', R.map(r => r.ai)],
    ['Ideas de software a medida', R.map(r => r.sw)],
    ['Integraciones a explorar', integ],
    ['Preguntas para el diagnóstico', [...R.map(r => r.q), ...goals.map(g => `¿Cómo medirían hoy el objetivo «${g.toLowerCase()}»?`)]]
  ];
  $('#result-name').textContent = name;
  $('#result-title').textContent = `${pains.length} ${pains.length === 1 ? 'área' : 'áreas'} con potencial para explorar en una empresa de ${rubro.toLowerCase()}.`;
  $('#result-cols').innerHTML = cols.map(([h, items], i) => `<section${i === 5 ? ' class="wide"' : ''}><h4>${h}</h4><ul>${items.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`).join('');
  drawMap(name, pains, systems);
  mapText = [`Nuvanza Potential Map · ${name}`, `Rubro: ${rubro}`, `Áreas con fricción: ${R.map(r => r.label).join(', ')}`, `Sistemas: ${systems.join(', ') || 'Nada en particular'}`, `Objetivos: ${goals.join(', ')}`, '',
    ...cols.flatMap(([h, items]) => [h.toUpperCase(), ...items.map(t => '· ' + t), '']),
    'Prototipo: hipótesis armadas con reglas fijas a partir de las respuestas. No es un análisis de la empresa ni incluye estimaciones.'].join('\n');
  form.hidden = true;
  result.hidden = false;
  qSteps.forEach((s, k) => { s.classList.toggle('is-on', k === 4); s.classList.toggle('done', k < 4); });
  $('#explorer').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}
function drawMap(name, pains, systems) {
  const cx = 300, cy = 300, n = pains.length;
  let s = '<defs><radialGradient id="rm-glow"><stop offset="0" stop-color="#FF5926" stop-opacity=".45"/><stop offset="1" stop-color="#FF5926" stop-opacity="0"/></radialGradient></defs>';
  s += `<circle cx="${cx}" cy="${cy}" r="250" fill="none" stroke="rgba(247,245,240,.08)"/><circle cx="${cx}" cy="${cy}" r="170" fill="none" stroke="rgba(247,245,240,.1)" stroke-dasharray="3 6"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="140" fill="url(#rm-glow)"/>`;
  systems.slice(0, 7).forEach((sys, i, a) => {
    const ang = -Math.PI / 2 + (i + .5) * 2 * Math.PI / a.length;
    const x = cx + Math.cos(ang) * 250, y = cy + Math.sin(ang) * 250;
    s += `<circle cx="${x}" cy="${y}" r="4" fill="rgba(247,245,240,.5)"/><text x="${x}" y="${y + (y > cy ? 22 : -12)}" text-anchor="middle" style="font-size:12px;font-weight:500;fill:rgba(247,245,240,.55)">${esc(sys.split(' ')[0])}</text>`;
  });
  pains.forEach((k, i) => {
    const ang = -Math.PI / 2 + i * 2 * Math.PI / n;
    const x = cx + Math.cos(ang) * 170, y = cy + Math.sin(ang) * 170;
    s += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#FF5926" stroke-width="1.5" stroke-dasharray="5 6"><animate attributeName="stroke-dashoffset" from="22" to="0" dur="1.2s" repeatCount="indefinite"/></line>`;
    s += `<g><circle cx="${x}" cy="${y}" r="44" fill="#232323" stroke="rgba(255,89,38,.6)"/><text x="${x}" y="${y + 5}" text-anchor="middle" style="font-size:14px">${esc(RULES[k].label)}</text></g>`;
  });
  const short = name.length > 16 ? name.slice(0, 15) + '…' : name;
  s += `<g class="rm-core"><circle cx="${cx}" cy="${cy}" r="70" fill="#FF5926"/><text x="${cx}" y="${cy + 6}" text-anchor="middle" style="font-size:${short.length > 11 ? 15 : 18}px">${esc(short)}</text></g>`;
  $('#result-svg').innerHTML = s;
}
$('#map-restart').addEventListener('click', () => {
  $$('.chips [aria-pressed=true]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  form.reset(); form.hidden = false; result.hidden = true; mapText = ''; showQ(0);
});
function download(text, name) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
$('#map-download').addEventListener('click', () => download(mapText, 'Nuvanza-Potential-Map.txt'));
$('#map-to-contact').addEventListener('click', () => {
  const note = $('#brief-map');
  note.textContent = 'Incluiremos tu Potential Map en la solicitud: ' + $('#result-title').textContent;
  note.hidden = false;
  const brief = $('#brief');
  if (!brief.empresa.value && $('#result-name').textContent !== 'Tu empresa') brief.empresa.value = $('#result-name').textContent;
  if (!brief.mensaje.value) brief.mensaje.value = 'Quiero revisar mi Potential Map con un especialista.';
});

/* ==========================================================================
   CONTACTO — sin envíos simulados
   ========================================================================== */
const brief = $('#brief'), status = $('#brief-status'), cal = $('#calendar-link');
if (CONFIG.calendarUrl) { cal.href = CONFIG.calendarUrl; cal.target = '_blank'; cal.rel = 'noopener'; }
else cal.addEventListener('click', e => { e.preventDefault(); status.textContent = 'La agenda en línea se habilitará pronto. Mientras tanto, completa el formulario y te contactamos para coordinar.'; });
brief.addEventListener('submit', async e => {
  e.preventDefault();
  let ok = true;
  $$('.field', brief).forEach(f => { const el = $('input,textarea', f); const bad = !el.checkValidity() || !el.value.trim(); f.classList.toggle('is-error', bad); if (bad) ok = false; });
  if (!ok) { status.textContent = 'Revisa los campos marcados: necesitamos nombre, empresa, un correo válido y una breve descripción.'; return; }
  const data = Object.fromEntries(new FormData(brief));
  if (mapText) data.potentialMap = mapText;
  const summary = [`Nombre: ${data.nombre}`, `Empresa: ${data.empresa}`, `Correo: ${data.correo}`, '', data.mensaje, mapText ? '\n' + mapText : ''].join('\n');
  if (CONFIG.formEndpoint) {
    status.textContent = 'Enviando…';
    try {
      const r = await fetch(CONFIG.formEndpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
      status.textContent = r.ok ? 'Recibimos tu solicitud. Te escribiremos al correo que indicaste.' : 'No pudimos enviar la solicitud. Intenta nuevamente en unos minutos.';
    } catch { status.textContent = 'No pudimos enviar la solicitud. Revisa tu conexión e intenta nuevamente.'; }
    return;
  }
  if (CONFIG.contactEmail) {
    location.href = `mailto:${CONFIG.contactEmail}?subject=${encodeURIComponent('Proyecto · ' + data.empresa)}&body=${encodeURIComponent(summary)}`;
    status.textContent = 'Abrimos tu correo con la solicitud lista para enviar.';
    return;
  }
  download(summary, 'Nuvanza-solicitud.txt');
  status.textContent = 'El canal de envío todavía no está configurado, así que no enviamos nada. Descargamos tu solicitud para que la compartas con Nuvanza.';
});

/* ---------- Apariciones ---------- */
const risers = $$('.lead, .statement__not, .console, .org, .shifts li, .creed__list li, .steps li, .explorer, .faq details, .brief, .close__checks, .method__note, .capm');
risers.forEach(el => el.classList.add('rise'));
if (!reduced) {
  const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }), { threshold: .12, rootMargin: '0px 0px -6% 0px' });
  risers.forEach(el => io.observe(el));
} else risers.forEach(el => el.classList.add('in'));
})();
