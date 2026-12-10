# Nuvanza — Website Refinement V4

Refinamiento de la landing V3 (producción en https://nuvanza-2.vercel.app). No es un reinicio: se conservan
la dirección de arte (Signal Orange, Geist + Instrument Serif, esculturas de vidrio, fotografía B/N) y se
corrige lo que sobraba o se repetía.

Capturas en `docs/capturas-v4/` (`antes-v3-*`, `desktop-1440`, `mobile-390`, `demos-*`).

---

## 1. Auditoría de V3

Revisamos el repositorio y la página publicada (el `index.html` desplegado era idéntico al del repositorio),
con capturas completas a 1440 px y 390 px.

| # | Sección V3 | Para qué estaba | Pregunta del cliente | ¿Aporta algo nuevo? | Veredicto |
|---|---|---|---|---|---|
| 1 | Hero + índice de capacidades | Primera impresión | ¿Qué hacen? | Sí, pero el índice anticipaba la sección 3 | **Mantener y simplificar**: sin índice, con un lede que dice qué vendemos |
| 2 | Statement (manifiesto) | Declaración de marca | Ninguna concreta | No: repetía el hero en abstracto | **Eliminar** |
| 3 | Cinco capacidades (sticky + mini-UIs) | Servicios | ¿Qué me pueden construir? | Sí, pero eran 5 (las integraciones como servicio aparte) y las mini-UIs duplicaban las demos | **Rehacer**: 4 capacidades editoriales; integraciones transversales |
| 4 | En acción (consola de nodos) | Demostrar | ¿Cómo funciona por dentro? | Parcial: era un grafo abstracto, no una interfaz creíble | **Rehacer** como demostración central con 4 sistemas |
| 5 | Transformación (antes/después de la organización) | Valor | ¿Qué cambia en mi empresa? | No: repetía capacidades y demos | **Eliminar** (su idea vive en "Qué resuelve" de cada servicio) |
| 6 | Mindset | Marca / cultura | ¿Quiénes son? | Sí | **Mantener y fortalecer** |
| 7 | Creed | Credo | ¿Quiénes son? | No: duplicaba el Mindset | **Fusionar** en el Mindset (líneas "En Nuvanza…") |
| 8 | Potential Collection (catálogo de 6 esculturas) | Mostrar activos | Ninguna | No: sección solo de esculturas | **Eliminar** y repartir las piezas en la experiencia |
| 9 | Método (4 pasos) | Confianza | ¿Cómo trabajan? | Sí | **Mantener**, con soporte posterior explícito |
| 10 | Potential Map (reglas → "resultado") | Captación | ¿Por dónde empiezo? | Riesgo: parecía un análisis personalizado | **Rehacer** como explorador honesto + solicitud |
| 11 | FAQ | Objeciones | Precio, plazos… | Sí, pero sin seguridad ni personalización | **Mantener y ampliar** |
| 12 | Contacto | Conversión | ¿Cómo empiezo? | Sí | **Mantener**, con camino alternativo al diagnóstico |

Otros hallazgos de V3: 10 CTA repartidos en 12 secciones, una navegación que funcionaba como índice de la página,
fondos rectangulares en las esculturas, una barra de navegación desconectada del hero y una página de 27.273 px en escritorio.

## 2. Inventario

- **Se mantienen:** Hero (H1 y eslogan), Método, Mindset, FAQ, Contacto, pie de página.
- **Se rehacen:** Servicios (5 → 4 capacidades), Tecnología en acción, Potential Map.
- **Se fusionan:** Creed → Mindset. Integraciones → banda transversal dentro de Soluciones.
  "Transformación" → bloque "Qué resuelve" de cada servicio.
- **Se eliminan:** Statement, Transformación, Potential Collection (como catálogo), índice del hero, consola de nodos,
  Potential Map basado en reglas, filtro SVG "glass" y punto pulsante.

## 3. Nueva arquitectura de información

Cada capítulo responde una sola pregunta del visitante:

| # | Capítulo | Ancla | Pregunta que responde | Tema |
|---|---|---|---|---|
| 1 | Hero | `#inicio` | ¿Qué hacen y para quién? | oscuro |
| 2 | Soluciones | `#soluciones` | ¿Qué me pueden construir y qué problema resuelve? | claro |
| 3 | Tecnología en acción | `#en-accion` | ¿Cómo funciona realmente? | oscuro |
| 4 | Diagnóstico (Potential Map) | `#diagnostico` | No sé qué necesito, ¿por dónde empiezo? | claro |
| 5 | Método | `#metodo` | ¿Cómo trabajan y qué pasa después? | claro |
| 6 | Nosotros · Mindset | `#nosotros` | ¿Quiénes son y por qué confiar? | oscuro → naranja |
| 7 | Preguntas frecuentes | `#preguntas` | Precio, plazos, seguridad, mantenimiento | claro |
| 8 | Hablemos | `#contacto` | ¿Cómo empiezo? | claro |

**Por qué este orden.** El diagnóstico va justo después de las demos: es el momento en que el visitante
ha visto lo posible y se pregunta "¿y en mi empresa?". El Mindset va después del Método porque la
cultura convence mejor cuando ya se sabe qué y cómo se hace; además su escena final naranja funciona como
cierre emocional antes del FAQ y del contacto.

**Navegación:** Soluciones · Nuestro método · Nosotros · **Hablemos**. El menú móvil añade "Diagnóstico".
La barra ocupa todo el ancho, se funde con el hero (sin fondo propio hasta hacer scroll) y se compacta al bajar.

**Conversión:** dos caminos, presentes en el hero, a mitad de la página y en el cierre:
(1) *Conversemos sobre tu proyecto* → `#contacto`; (2) *Descubre lo que podemos construir* → `#diagnostico`.
Hay 9 CTA en 8 capítulos, frente a 10 en 12 secciones en V3.

**Longitud:** 22.333 px en escritorio (V3: 27.273 px, un 18 % menos); 23.178 px en móvil (V3: 25.122 px).
En móvil casi un tercio corresponde al Mindset, que es una secuencia con scroll fijo.

## 4. Decisiones clave

- **H1:** se mantiene "Construimos lo que tu empresa *todavía* no puede hacer." Es más concreto y propio que
  "El futuro de tu empresa no se espera. Se construye.", que pasa a titular el cierre ("Hablemos"), donde funciona como llamada a la acción.
- **Lede del hero:** se adopta el texto propuesto ("Diseñamos agentes de IA, automatizamos procesos y desarrollamos
  software a medida…"). Responde qué vendemos sin necesidad de hacer scroll.
- **Eslogan del Brandbook** ("Inteligencia que impulsa tu potencial.") en el pie del hero, en el menú móvil y en el footer.
- **Servicios:** cuatro composiciones editoriales alternadas, sin tarjetas ni iconos. Cada servicio incluye
  *Qué construimos*, *Qué resuelve*, un ejemplo concreto y el enlace "Verlo funcionar →", que abre su demo.
- **Esculturas repartidas** (sin catálogo): Potencial → Agentes; Transformación → Automatización;
  Ingeniería → Software; Inteligencia → Inteligencia empresarial; Colaboración → Integraciones; Ambición → Método.
  Se integran con fusión *multiply* y una máscara radial, sin rectángulos.
- **Tecnología en acción:** una sola demostración con 4 pestañas (Comercial, Gestión documental, Operaciones,
  Software a medida), de 6 a 8 pasos cada una, con reproducción automática solo si es visible y no hay *reduced motion*.
  Cada sistema muestra en qué momento decide una persona. Todos los nombres son "Ejemplo" y la demo lleva el rótulo
  "Demostración conceptual con datos ficticios". En móvil los paneles se recorren con deslizamiento horizontal y
  el paso actual se muestra encima de la pantalla.
- **Potential Map:** se explora por *objetivo*, por *lo que te quita tiempo* o por *sitio web*. Ofrece 18 ideas
  generales y permite marcar las que interesan. Con eso se arma una solicitud de diagnóstico que lleva a una
  reunión. No genera puntajes, análisis ni estimaciones. Sofía aparece como "Próximamente", con texto honesto.
  La integración queda preparada mediante `CONFIG.sofiaEndpoint` y `window.NuvanzaPotentialMap.brief()`.
- **Método:** cuatro momentos (Comprendemos, Diseñamos, Construimos, Evolucionamos), cada uno con un "Recibes".
  Evolucionamos detalla soporte, mantenimiento, optimización y nuevas oportunidades.
- **Mindset:** una campaña de 8 escenas: intro en negro, 6 fotografías B/N acumulativas con barrido tipo cortina
  y una escena final en naranja. Cada idea se conecta con una práctica real ("En Nuvanza…"). No aparecen figuras públicas,
  citas ni material protegido.
- **Formularios:** si `CONFIG.formEndpoint` está vacío, el formulario usa `mailto` (con `contactEmail`); si ese dato
  también falta, descarga un resumen de la solicitud y lo explica con honestidad. Nunca simula un envío.

## 5. Codex — activos visuales

Dirección de arte: fotografía documental B/N con grano fino, luz natural lateral y personas sin rostro identificable.
Ninguna figura pública, logotipo ni marca.

| Activo | Uso | Estado |
|---|---|---|
| `assets/img/metodo-terreno.webp` (87 KB) | Método: un consultor en una bodega, cuaderno en mano | **Nuevo**, generado por Codex y aprobado tras revisión |
| `assets/img/mindset-equipo.webp` (30 KB) | Mindset, escena 05 "El trabajo que nadie ve es el que decide" | **Nuevo**, reemplaza a `mindset-manos` |
| `brand-assets/v4/mindset-manos.webp` | — | Archivado |

Los originales y los prompts están en `brand-assets/codex/` (`jobs.tsv`). Solo se generaron las dos imágenes
que la nueva estructura necesitaba.

## 6. Revisión del copy (skill `marketing:brand-review`, contra la Identidad verbal del Brandbook)

Valoración general: el texto es directo, concreto y está escrito en segunda persona, en línea con
"Decir más con menos" y "Demostrar antes de prometer". No aparecen los clichés vetados (360°, magia, sin límites,
disruptivo) ni cifras, clientes o testimonios.

| Hallazgo | Ubicación | Severidad | Acción |
|---|---|---|---|
| "Un equipo que responde…": presenta a los agentes como personas | Servicio 01 | Media | **Corregido** → "Agentes que responden, cotizan y gestionan…" |
| "entrenados con la información de tu empresa": sugiere entrenar modelos con los datos del cliente | Servicio 01 | Media | **Corregido** → "que trabajan con la información y las reglas de tu empresa" |
| "Cuatro sistemas completos": exagera, porque las demos son conceptuales | Tecnología en acción | Media | **Corregido** → "Cuatro sistemas, paso a paso." |
| "Después nos hacemos responsables de que funcione" se repite en la escena 04 del Mindset | Soluciones / Mindset | Baja | Se mantiene: es la promesa central y aparece en dos registros distintos |
| "Sin sorpresas." | Método · Diseñamos | Baja | Se mantiene: está respaldado por la propuesta con alcance e inversión |

**Riesgos legales y de cumplimiento (a validar por Nuvanza):**
- FAQ de seguridad: "permisos mínimos" y "acuerdo de confidencialidad". Confirmar que es la práctica real.
- Agentes "telefónicos": confirmar que es una capacidad que se ofrece hoy.
- Según el Brandbook, el eslogan tiene "disponibilidad comercial y registral pendiente".
- Logotipo: referencia provisional (así se declara en el footer).

## 7. Auditoría UX/UI

Las skills *Impeccable* y *UX/UI Audit* no están instaladas en este entorno, así que la auditoría es propia.
Escala de 1 a 10, con la misma vara que en V3.

| Criterio | V3 | V4 | Nota |
|---|---|---|---|
| Claridad de la oferta en el primer pantallazo | 6 | 8,5 | El lede dice qué vendemos; hay dos CTA claros |
| Redundancia | 5 | 8 | De 12 a 8 capítulos; cada uno responde una pregunta distinta |
| Credibilidad de las demos | 6 | 8 | Interfaces creíbles, con decisiones humanas y el rótulo de demo conceptual |
| Honestidad del diagnóstico | 5 | 9 | Sin análisis simulado; Sofía aparece como "próximamente" |
| Estética no genérica | 7 | 8 | Sin tarjetas, bento ni iconos; quedan algunos rótulos mono pequeños |
| Mindset como campaña | 7 | 8,5 | Fotos acumulativas, escena final de color, vínculo con la práctica |
| Móvil | 6,5 | 8 | Demo rediseñada para móvil; menú sólido; sin desbordes de 320 a 1920 px |
| Accesibilidad básica | 7 | 7,5 | Salto al contenido, foco visible, *reduced motion*; falta una auditoría con lector de pantalla |

Pendientes de diseño: el Mindset en móvil es largo (820vh) y podría acortarse a 6 escenas. Las fotos de las escenas
1 y 3 quedan detrás del encabezado en algunas proporciones de pantalla.

## 8. Pruebas funcionales (Playwright, Chromium)

| Prueba | Anchos | Resultado |
|---|---|---|
| Capturas completas de 21 posiciones | 1440, 390 | Sin errores de consola; `scrollWidth` = viewport |
| Demos: 4 sistemas × inicio/mitad/fin | 1440, 1024, 390 | Sin errores ni desbordes; paneles legibles |
| Barrido de anchos | 320, 360, 390, 430, 768, 900, 1024, 1280, 1440, 1920 | Sin desbordes horizontales; ningún texto < 11 px |
| Flujo completo (menú, servicio → demo, Potential Map, validación, envío sin endpoint, calendario, FAQ) | 320, 390, 1440 | Todo correcto; los envíos sin endpoint descargan el resumen con un mensaje honesto |
| Enlaces del menú móvil | 390 | Los 4 llegan a su sección (top 0). Se corrigió que la barra se ocultara tras un salto interno |
| *Reduced motion* | 1440 | La demo no se reproduce sola y no queda contenido invisible |

## 9. Pendientes reales

1. **Configuración** (`app.js` → `CONFIG`): `formEndpoint`, `contactEmail`, `calendarUrl` y `sofiaEndpoint` están vacíos.
2. **Sofía:** falta el endpoint real. El formulario ya envía `pmBrief()` cuando está configurado.
3. **Validar con Nuvanza:** las respuestas del FAQ sobre seguridad, precio y mantenimiento, y la capacidad de agentes telefónicos.
4. **Logo definitivo y disponibilidad del eslogan** (Brandbook).
5. **Producción:** esta versión está en una preview. No se publica en producción sin aprobación.
