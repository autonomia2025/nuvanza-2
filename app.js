const collection = [
  ['expansion', 'Potencial', 'Cinta de vidrio naranja que se expande en dos bucles'],
  ['inteligencia', 'Inteligencia', 'Esferas de vidrio conectadas por filamentos'],
  ['ambicion', 'Ambición', 'Láminas de vidrio que ascienden en una espiral'],
  ['colaboracion', 'Colaboración', 'Dos bandas de vidrio entrelazadas'],
  ['transformacion', 'Transformación', 'Un cubo de vidrio se extiende hasta formar una gota'],
  ['ingenieria', 'Ingeniería', 'Prismas de vidrio ensamblados con precisión']
];
let current = 0;
function showPiece(offset) {
  current = (current + offset + collection.length) % collection.length;
  const [file, title, description] = collection[current];
  const image = document.querySelector('#sculpture');
  image.src = 'assets/' + file + '.webp';
  image.alt = description;
  document.querySelector('#piece').textContent = title;
}
document.querySelector('#prev').addEventListener('click', () => showPiece(-1));
document.querySelector('#next').addEventListener('click', () => showPiece(1));
document.querySelector('#brief').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const fields = new FormData(form);
  const summary = ['Diagnóstico inicial · Nuvanza', fields.get('empresa'), '', 'Proceso que queremos mejorar', fields.get('proceso'), document.querySelector('#context-note').textContent].filter(Boolean).join('\n');
  const url = URL.createObjectURL(new Blob([summary], { type: 'text/plain;charset=utf-8' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'Mi-resumen-Nuvanza.txt';
  document.body.append(download);
  download.click();
  download.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  document.querySelector('#status').textContent = 'Resumen preparado. Puedes compartir el archivo con tu contacto de Nuvanza.';
});

const sequence = [
  ['Correo entrante', '«Necesitamos 40 cajas para el jueves».', 'El agente identifica el producto, la cantidad y la fecha. La consulta queda asociada a la ficha del cliente.', '40 cajas · Entrega solicitada para el jueves', 'Ver la preparación →'],
  ['Borrador preparado', 'La propuesta reúne precio y disponibilidad.', 'El flujo consulta el inventario y la lista de precios acordada. Deja el plazo de despacho pendiente de confirmación.', 'Inventario consultado · Despacho por confirmar', 'Ver la aprobación →'],
  ['Decisión del equipo', 'El vendedor confirma el plazo.', 'Revisa el borrador, acuerda la entrega y autoriza el envío. El sistema registra la decisión y prepara el seguimiento.', 'Propuesta aprobada · Seguimiento pendiente', 'Reiniciar simulación ↺']
];
const stageButtons = Array.from(document.querySelectorAll('.rail button'));
let stage = 0;
function displayStage(index) {
  stage = index;
  ['who','action','detail','receipt','advance'].forEach((id, n) => {
    document.getElementById(id).textContent = sequence[index][n];
  });
  stageButtons.forEach((btn, n) => btn.setAttribute('aria-pressed', String(index === n)));
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelector('#demo').animate?.([{opacity:.4,filter:'blur(2px)'},{opacity:1,filter:'none'}], {duration:280});
  }
}
stageButtons.forEach((btn, index) => btn.addEventListener('click', () => displayStage(index)));
document.querySelector('#advance').addEventListener('click', () => displayStage((stage + 1) % sequence.length));
const volume = document.querySelector('#volume');
const duration = document.querySelector('#duration');
const contextNote = document.querySelector('#context-note');
function updateEstimate() {
  document.querySelector('#vol').value = volume.value;
  document.querySelector('#mins').value = duration.value;
  document.querySelector('#hours').textContent = (volume.value * duration.value / 60).toLocaleString('es-CL', {maximumFractionDigits:2});
  if (!contextNote.hidden) includeEstimate();
}
function includeEstimate() {
  contextNote.textContent = processPicker.selectedOptions[0].textContent + ' · Carga estimada: ' + volume.value + ' repeticiones por semana × ' + duration.value + ' minutos = ' + document.querySelector('#hours').textContent + ' h semanales.';
  contextNote.hidden = false;
}
[volume,duration].forEach(input => input.addEventListener('input', updateEstimate));
document.querySelector('#carry').addEventListener('click', includeEstimate);
if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add('arrived');
        reveal.unobserve(entry.target);
      }
    }
  }, {threshold:.15});
  document.querySelectorAll('main section:not(.cover) h2,.console,.meter,.offer-grid article').forEach(el => reveal.observe(el));
}

const pilots = [
  ['Revisa las últimas 10 cotizaciones junto al vendedor. Prepara un seguimiento solo para las que siguen abiertas.', 'Correo enviado, ficha de cliente y estado del CRM.', 'El vendedor valida el precio y autoriza el mensaje.', 'Tiempo hasta el seguimiento y mensajes que el vendedor tuvo que corregir.'],
  ['Contrasta 10 facturas con sus órdenes de compra. Incluye una con diferencias de cantidad o precio.', 'Factura, orden de compra y tolerancias acordadas.', 'Compras resuelve diferencias antes de autorizar el pago.', 'Minutos por factura y diferencias correctamente detectadas.'],
  ['Toma 10 pedidos con fecha comprometida. Comprueba cuáles habrían dado una alerta útil antes del atraso.', 'Estado de bodega, fecha prometida y responsable.', 'Despacho decide si cambia la ruta o informa un nuevo plazo.', 'Horas de anticipación de la alerta y falsas alarmas.'],
  ['Revisa 10 consultas sobre despachos. Prueba respuestas sobre pedidos en tránsito, entregados y extraviados.', 'Consulta, pedido de Shopify y estado del transportista.', 'Atención resuelve reclamos y decide sobre compensaciones.', 'Respuestas correctas y casos derivados a tiempo.'],
  ['Reconstruye un reporte semanal con pedidos, pagos y devoluciones. Contrasta el total con el cierre aprobado.', 'Pedidos, pagos, devoluciones y definición acordada de venta.', 'Finanzas revisa diferencias y aprueba el cierre.', 'Tiempo de preparación y diferencias pendientes de conciliación.']
];
const processPicker = document.querySelector('#process');
const headings = ['Datos necesarios','Quién decide','Qué medir'];
function updatePilot() {
  const [trial,...fields] = pilots[processPicker.selectedIndex];
  document.querySelector('#trial').textContent = trial;
  const rows = fields.map((value,index) => {
    const row = document.createElement('div');
    const title = document.createElement('dt');
    title.textContent = headings[index];
    const detail = document.createElement('dd');
    detail.textContent = value;
    row.append(title,detail);
    return row;
  });
  document.querySelector('#plan-fields').replaceChildren(...rows);
  if (!contextNote.hidden) includeEstimate();
  document.querySelector('#saved-map').textContent = '';
}
processPicker.addEventListener('change',updatePilot);
document.querySelectorAll('[data-process]').forEach(link => link.addEventListener('click',() => {
  processPicker.selectedIndex = Number(link.dataset.process);
  updatePilot();
}));
document.querySelector('#save-map').addEventListener('click',() => {
  const [trial,...fields] = pilots[processPicker.selectedIndex];
  const text = ['# Mi mapa de piloto · Nuvanza', processPicker.selectedOptions[0].textContent,
    'Carga actual estimada: '+volume.value+' repeticiones × '+duration.value+' min = '+document.querySelector('#hours').textContent+' h/semana.',
    'Primera prueba: '+trial,...fields.map((v,i)=>headings[i]+': '+v),'Responsable del piloto: __________','Fecha de revisión: __________'].join('\n\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  link.download = 'Nuvanza-mi-mapa-de-piloto.txt';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  document.querySelector('#saved-map').textContent = 'Mapa preparado. Puedes editarlo y compartirlo con tu equipo.';
});
function styleHeader(){document.body.classList.toggle('scrolled',window.scrollY>60)}
window.addEventListener('scroll',styleHeader,{passive:true});
styleHeader();
updatePilot();
