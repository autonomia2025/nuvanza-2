# Nuvanza 2.0 · Pendientes para el lanzamiento comercial

Estado al 11-12-2026: X-Ray está publicado en https://nuvanza-2.vercel.app y probado de punta a punta en Vercel.
Esta lista reúne lo que falta antes de usarlo con clientes reales, por orden de prioridad.

| # | Pendiente | Por qué importa | Estado |
|---|---|---|---|
| 1 | **Avisos de contacto y envío por correo** | Cuando alguien pide una sesión, el dato queda en Supabase pero nadie recibe aviso. Además, la oferta «Recibe tu informe y tu plan de acción de 30 días» necesita un servicio de correo (por ejemplo Resend) y generar ese plan. El plan debe seguir rigurosamente la forma real en que opera Nuvanza (el fundador enviará ese material) y su objetivo es que nos contraten: nada de promesas genéricas. Incluye la versión PDF del informe. La oferta queda oculta hasta activar `XRAY_EMAIL_DELIVERY=1`. | Pendiente: material de operación del fundador y servicio de correo |
| 2 | **Enlace de agenda** | «Agendar sesión estratégica» lleva al formulario de contacto. Falta el enlace real de agenda en `XRAY_BOOKING_URL`. | Pendiente: falta el enlace |
| 3 | **Protección contra bots** (Cloudflare Turnstile, gratis) | Sin ella, un bot puede agotar el cupo diario de US$2 y dejar sin servicio a los visitantes reales ese día. | Pendiente |
| 4 | **Medición de conversión** | Los eventos se guardan (informe abierto, demo abierta, contacto, agenda), pero no hay un panel para verlos. | Pendiente |
| 5 | **Mejoras del motor** | Cortar antes cuando un sitio casi no tiene información (ahorra unos US$0,06), y seguir solo con búsqueda web cuando un sitio bloquea el acceso (como carey.cl, que respondió 429). | Pendiente |
| 6 | **Demostraciones más ricas** | Funcionan, pero son sobrias: tablas con datos marcados «simulado». | Pendiente |
| 7 | **Integración con Sofía** | La estructura de datos está preparada (vista `sofia_context`); la integración no está hecha. | Pendiente |
| 8 | **Dominio y plan de Vercel** | Hoy está en nuvanza-2.vercel.app, no en nuvanza.cl. El plan gratuito de Vercel es para uso personal no comercial. | Pendiente: decisión del fundador |
| 9 | **Back office** | Panel interno para ver investigaciones, contactos, costos y conversión, y gestionar el seguimiento. | Pendiente: por definir alcance |

## En curso

- **Rediseño de la experiencia de carga** como una presentación dinámica que muestra los hallazgos reales a medida
  que aparecen, con estética líquida y de vidrio, más el informe rediseñado y el cierre con sesión y correo. Dirección
  elegida: «Cristal editorial». Lo construye Codex con las skills Impeccable y Wondel.ai.
