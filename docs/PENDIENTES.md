# Nuvanza 2.0 · Pendientes para el lanzamiento comercial

Estado al 11-12-2026: X-Ray está publicado en https://nuvanza-2.vercel.app y probado de punta a punta en Vercel.
Esta lista reúne lo que falta antes de usarlo con clientes reales, por orden de prioridad.

| # | Pendiente | Por qué importa | Estado |
|---|---|---|---|
| 1 | **Envío del informe por correo** | Los avisos al equipo ya funcionan (ver abajo). Falta la oferta «Recibe tu informe y tu plan de acción de 30 días»: Resend ya está listo; falta generar ese plan. El plan debe seguir rigurosamente la forma real en que opera Nuvanza (el fundador enviará ese material) y su objetivo es que nos contraten: nada de promesas genéricas. Incluye la versión PDF del informe. La oferta queda oculta hasta activar `XRAY_EMAIL_DELIVERY=1`. | Pendiente: material de operación del fundador |
| 2 | **Enlace de agenda** | «Agendar sesión estratégica» lleva al formulario de contacto. Falta el enlace real de agenda en `XRAY_BOOKING_URL`. | Pendiente: falta el enlace |
| 3 | **Protección contra bots** (Cloudflare Turnstile) | Programada en el formulario de la portada y en X-Ray (commit c70f3de), con la clave pública del widget existente. Se activa cuando `TURNSTILE_SECRET_KEY` esté en Vercel (Production, Sensitive) y se vuelva a publicar. Sin ella, un bot podría agotar el cupo diario de X-Ray o llenar el formulario de spam. | Pendiente: clave secreta del widget |
| 4 | **Medición de conversión** | Los eventos se guardan (informe abierto, demo abierta, contacto, agenda), pero no hay un panel para verlos. | Pendiente |
| 5 | **Mejoras del motor** | Cortar antes cuando un sitio casi no tiene información (ahorra unos US$0,06), y seguir solo con búsqueda web cuando un sitio bloquea el acceso (como carey.cl, que respondió 429). | Pendiente |
| 6 | **Demostraciones más ricas** | Funcionan, pero son sobrias: tablas con datos marcados «simulado». | Pendiente |
| 7 | **Integración con Sofía** | La estructura de datos está preparada (vista `sofia_context`); la integración no está hecha. | Pendiente |
| 8 | **Plan de Vercel** | El dominio ya está listo: desde el 11-12-2026 www.nuvanza.cl sirve el proyecto nuvanza-2 y nuvanza.cl redirige a www (308). Falta el plan: el gratuito de Vercel es para uso personal no comercial. | Pendiente: decisión del fundador |
| 9 | **Back office** | Panel interno para ver investigaciones, contactos, costos y conversión, y gestionar el seguimiento. | Pendiente: por definir alcance |
| 10 | **Google Search Console y contenido SEO** | Lo técnico está hecho (ver abajo). El dominio ya está verificado por DNS. Falta enviar `sitemap.xml` y pedir la indexación de `/` y `/xray` en Inspección de URLs, para que Google reemplace la portada anterior. Después, para posicionar en búsquedas competitivas: páginas propias por servicio. | Pendiente: el fundador, en Search Console |
| 11 | **Constituir Nuvanza SpA y completar los datos legales** | Guía lista en `docs/CONSTITUIR-EMPRESA.md`. Las páginas legales y el pie nuevo están publicados desde el 11-12-2026 (decisión del fundador: aún no hay clientes), con marcas «Pendiente» visibles. Faltan en `lib/company.ts`: razón social, RUT, domicilio, ciudad de los tribunales; y confirmar los plazos de conservación (12 meses investigaciones, 24 meses contactos, 48 h límites de uso) y programar su borrado automático. Conviene que un abogado revise los textos. | Pendiente: datos del fundador |

## Hecho recientemente

- **Casos reales y logos de clientes** publicados el 11-12-2026 (sección `#casos` y franja de logos). Las páginas del sitio anterior redirigen con 308 a la página nueva más parecida.

- **Formulario de contacto y avisos por correo** (publicado el 11-12-2026, commit dd8d233). El formulario de la portada
  antes no enviaba nada; ahora guarda cada solicitud en Supabase (`contact_requests`) y avisa por correo con Resend a
  `NOTIFY_EMAIL_TO` (hoy el correo personal del fundador, configurado en Vercel). Los contactos de X-Ray también avisan por correo.
  Probado en producción: solicitud guardada y correo entregado.
- **SEO técnico publicado** el 11-12-2026. Falta enviar el sitemap en Google Search Console.

- **SEO técnico** (commit 821de17): título y descripción con palabras clave, URL canónica, tarjetas para redes
  sociales con imágenes 1200×630, datos estructurados (organización, sitio, preguntas frecuentes y la aplicación X-Ray),
  robots.txt, sitemap.xml, favicon.ico, manifiesto e íconos, y llms.txt. `/xray` vuelve a ser indexable; las
  investigaciones e informes siguen fuera de Google. Las copias en *.vercel.app llevan noindex. Lighthouse SEO: 100 en
  la portada y en /xray (antes 63).
- **Presentación en vivo e informe visual** (dirección «Cristal editorial»), publicados el 11-12-2026. Verificados con
  el recorrido automático en 1440 y 390 px y con una investigación real en preview (socovesa.cl: 129 s, US$0,14).
  Falta mirarlos en un celular físico para confirmar la fluidez de la escultura animada.
