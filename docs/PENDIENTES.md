# Nuvanza 2.0 · Pendientes para el lanzamiento comercial

Estado al 11-12-2026: X-Ray está publicado en https://nuvanza-2.vercel.app y probado de punta a punta en Vercel.
Esta lista reúne lo que falta antes de usarlo con clientes reales, por orden de prioridad.

| # | Pendiente | Por qué importa | Estado |
|---|---|---|---|
| 1 | **Envío del plan por correo** | Probado en producción el 11-12-2026: el correo llegó con el PDF adjunto, quedó como enviado y el consentimiento de marketing se guardó aparte. | Hecho |
| 2 | **Enlace de agenda** | Listo: `XRAY_BOOKING_URL` y la portada usan la página de reservas de Google Calendar. | Hecho |
| 3 | **Protección contra bots** (Cloudflare Turnstile) | Activa en producción desde el 11-12-2026: el widget autoriza nuvanza.cl y el servidor rechaza envíos sin verificación. | Hecho |
| 4 | **Medición de conversión** | Los eventos se guardan (informe abierto, demo abierta, contacto, agenda), pero no hay un panel para verlos. | Pendiente |
| 5 | **Mejoras del motor** | Cortar antes cuando un sitio casi no tiene información (ahorra unos US$0,06), y seguir solo con búsqueda web cuando un sitio bloquea el acceso (como carey.cl, que respondió 429). | Pendiente |
| 6 | **Demostraciones más ricas** | Funcionan, pero son sobrias: tablas con datos marcados «simulado». | Pendiente |
| 7 | **Integración con Sofía** | La estructura de datos está preparada (vista `sofia_context`); la integración no está hecha. | Pendiente |
| 8 | **Plan de Vercel** | El dominio ya está listo: desde el 11-12-2026 www.nuvanza.cl sirve el proyecto nuvanza-2 y nuvanza.cl redirige a www (308). Falta el plan: el gratuito de Vercel es para uso personal no comercial. | Pendiente: decisión del fundador |
| 9 | **Back office** | Panel interno para ver investigaciones, contactos, costos y conversión, y gestionar el seguimiento. | Pendiente: por definir alcance |
| 10 | **Contenido SEO** | Search Console listo: sitemap enviado e indexación pedida para `/` y `/xray` (11-12-2026). Siguiente paso para posicionar en búsquedas competitivas: páginas propias por servicio. | Pendiente |
| 11 | **Constituir Nuvanza SpA y completar los datos legales** | Guía lista en `docs/CONSTITUIR-EMPRESA.md`. Las páginas legales y el pie nuevo están publicados desde el 11-12-2026 (decisión del fundador: aún no hay clientes), con marcas «Pendiente» visibles. Faltan en `lib/company.ts`: razón social, RUT, domicilio, ciudad de los tribunales; y confirmar los plazos de conservación (12 meses investigaciones, 24 meses contactos, 48 h límites de uso) y programar su borrado automático. Conviene que un abogado revise los textos. | Pendiente: datos del fundador |

## Hecho recientemente

- **Cierre con dos opciones** (publicado el 11-12-2026, commit 4b7191e). El informe y la última pantalla de la
  presentación terminan solo con «Recibir mi informe y plan gratuito» y «Agendar mi sesión estratégica». Pedir el plan
  por correo también desbloquea el informe, para que la persona deje su correo una sola vez.
- **Cierre de X-Ray con dos opciones y plan «30 días» en PDF** (publicado el 11-12-2026, commits 8d2ac1d y 3593a5a).
  Opción 1: el informe completo y un PDF de 15 a 17 páginas, con un 80 % de texto del fundador
  (`lib/xray/plan/contenido-fundador.md`) y un 20 % de datos del X-Ray, sin llamadas nuevas a IA. Opción 2: sesión
  estratégica con Nuvanza First 30. Las solicitudes guardan el consentimiento del informe y, por separado, el de
  marketing (migración 0006, vista `xray_prospects` solo para service_role). Probado en producción: descarga del PDF
  con `noindex` y `no-store`, y rechazo de solicitudes sin Turnstile. El texto del fundador estaba en `docs/`, que
  `.vercelignore` excluye, y la primera publicación respondía 503; corregido.
- **Casos reales y logos de clientes** publicados el 11-12-2026 (sección `#casos` y franja de logos). Las páginas del sitio anterior redirigen con 308 a la página nueva más parecida.

- **Formulario de contacto y avisos por correo** (publicado el 11-12-2026, commit dd8d233). El formulario de la portada
  antes no enviaba nada; ahora guarda cada solicitud en Supabase (`contact_requests`) y avisa por correo con Resend a
  `NOTIFY_EMAIL_TO` (hoy el correo personal del fundador, configurado en Vercel). Los contactos de X-Ray también avisan por correo.
  Probado en producción: solicitud guardada y correo entregado.
- **SEO técnico publicado** el 11-12-2026. Sitemap enviado en Google Search Console.

- **SEO técnico** (commit 821de17): título y descripción con palabras clave, URL canónica, tarjetas para redes
  sociales con imágenes 1200×630, datos estructurados (organización, sitio, preguntas frecuentes y la aplicación X-Ray),
  robots.txt, sitemap.xml, favicon.ico, manifiesto e íconos, y llms.txt. `/xray` vuelve a ser indexable; las
  investigaciones e informes siguen fuera de Google. Las copias en *.vercel.app llevan noindex. Lighthouse SEO: 100 en
  la portada y en /xray (antes 63).
- **Presentación en vivo e informe visual** (dirección «Cristal editorial»), publicados el 11-12-2026. Verificados con
  el recorrido automático en 1440 y 390 px y con una investigación real en preview (socovesa.cl: 129 s, US$0,14).
  Falta mirarlos en un celular físico para confirmar la fluidez de la escultura animada.
