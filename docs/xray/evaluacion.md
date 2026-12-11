# Nuvanza X-Ray · Evaluación de costo y calidad

Pruebas reales ejecutadas el **2026-12-10/11** con OpenRouter y sitios públicos, usando `scripts/xray-run.ts` con el store
en memoria. Todos los costos son los que reporta OpenRouter en `usage.cost` (incluye la búsqueda web). No hay resultados
simulados.

**Configuración:**

| Uso | Modelo |
|---|---|
| Rápido | `openai/gpt-6-luna` |
| Análisis y revisión | `openai/gpt-6.2-sol` |
| Búsqueda | `openrouter:web_search` (Exa, modo `fast`, 5 resultados, 1 uso por etapa) |

Tope interno por investigación: US$0,80.

## 1. Empresas reales

| Caso | Sitio | Estado | Tiempo | Costo real | Fuentes | Competidores | Notas |
|---|---|---|---:|---:|---:|---:|---|
| Producto SaaS | nuvanza.cl | completado | 123 s | **US$0,129** | 11 | 4 | |
| E-commerce | dbs.cl | completado | 119 s | **US$0,125** | 12 | 3 | `robots.txt` bloqueó una página interna y se respetó |
| Inmobiliaria | socovesa.cl | completado | 130–135 s | **US$0,137–0,143** | 12 | 3 | 2 corridas, antes y después del ajuste de prompts |
| Logística | blue.cl | completado | 112 s | **US$0,121** | 12 | 2–3 | Composición reintentada una vez por límite de tokens (ya corregido) |
| Industrial | cintac.cl | completado | 127 s | **US$0,134** | 14 | 1 | Solo 1 competidor con URL citada: los demás se descartaron |
| Poca información | example.com | completado | 93 s | **US$0,104** | 11 | 0 | Todo marcado «desconocido» y 20 preguntas por validar. No inventó |
| Servicios profesionales | carey.cl | fallido | 0,6 s | US$0 | 0 | — | El sitio respondió HTTP 429 (protección anti-bots). Falla segura, sin costo |
| Sitio inexistente | sitio-inexistente-nuvanza-xray.cl | fallido | 0,2 s | US$0 | 0 | — | Falla segura, sin costo |

**Costo medio de una investigación completa: US$0,13.** Está por debajo del objetivo de US$0,35–0,50 y muy lejos
del tope de US$1. Tiempo medio: unos 2 minutos.

Distribución típica del costo:

| Etapa | Modelo | Costo |
|---|---|---:|
| Negocio | luna | US$0,001 |
| Competencia | luna + búsqueda | US$0,008 |
| Industria | luna + búsqueda | US$0,008 |
| Oportunidades | sol | US$0,03 |
| Soluciones | sol | US$0,04 |
| Revisión de calidad | sol | US$0,03–0,04 |
| Composición | luna | US$0,001 |

El 85 % del costo está en las tres etapas de razonamiento. Hay margen para subir la profundidad (más búsquedas o un
revisor más fuerte) sin salir del objetivo.

## 2. Calidad observada

- **Especificidad.** Las oportunidades nombran procesos concretos de cada empresa:
  - Socovesa: «validar el precio *desde* antes de publicar cada proyecto», «derivar consultas de financiamiento y
    subsidio con el proyecto identificado»;
  - Cintac: «derivación de consultas comerciales por línea de producto», «priorización de reposición para tubulares y
    perfiles abiertos».
- **Veracidad.**
  - Los competidores sin URL citada se eliminan.
  - La tecnología sale solo de firmas encontradas en el HTML. Ejemplos: WordPress, GA4, Meta Pixel, Hotjar y WhatsApp
    en Socovesa; Webpay/Transbank en Cintac.
  - Los casos internacionales citan su fuente (Club Med, KIA Italia).
- **Etiquetas.** Tras el ajuste, los problemas internos salen como «Hipótesis IA», con una justificación que nombra la
  evidencia pública de origen. Antes salían todos como «Desconocido», lo que restaba fuerza comercial.
- **Sitio con poca información.** No inventa: declara la falta de información y convierte las dudas en preguntas.

## 3. Seguridad y robustez

| Prueba | Resultado |
|---|---|
| 25 URLs maliciosas: localhost, IPs privadas, metadatos 169.254.169.254, IPs en hex/decimal/octal, `::ffff:127.0.0.1`, credenciales en la URL, `file:`, `javascript:`, `data:`, `ftp:`, puerto 22, `.local`, `.lan`, `.internal`, hosts sin TLD | **25/25 bloqueadas** |
| DNS que resuelve a IP privada (`*.nip.io`, `localtest.me`) | Cubierto por pruebas unitarias con DNS simulado. En este entorno no hay DNS público para verificarlo en vivo |
| `robots.txt` | Respetado (dbs.cl) |
| Sitio con protección anti-bots (429) | Falla segura, US$0 |
| Presupuesto agotado (tope forzado de US$0,05) | `budget_exhausted` tras gastar US$0,016: se detuvo antes del análisis porque la reserva del peor caso no cabía |
| Falla del proveedor | Reintento único en 429/5xx y JSON inválido; respaldos solo con modelos que aceptan todos los parámetros. Cubierto por pruebas con LLM simulado |
| Investigaciones duplicadas | Pendiente: probar contra la API con Supabase (requiere el proyecto `nuvanza-xray`) |

## 4. Problemas encontrados y corregidos durante las pruebas

1. **Temperatura.** Los modelos de OpenAI rechazan `temperature` con `require_parameters`. Ahora solo se envía a
   modelos que la admiten.
2. **Esquema con búsqueda.** El campo `format: "uri"` del esquema estricto hacía fallar las llamadas con búsqueda web.
   Se quita del esquema del modelo; Zod sigue validando.
3. **Revisor.** Claude Sonnet 5 agotaba su salida razonando y devolvía el contenido vacío. El revisor por defecto pasa
   a `gpt-6.2-sol`, configurable.
4. **Composición.** Su límite de salida subió de 650 a 1.200 tokens.
5. **Nombre de la empresa.** Venía con comentarios añadidos. Ahora es solo el nombre.

## 5. Límites de estas pruebas

- Este entorno de pruebas solo permite salir a hosts autorizados. Las páginas de los **competidores no se pudieron
  leer**, así que la matriz de capacidades de competidores quedó en «sin dato». En Vercel no existe esa restricción.
- El fetch usó un modo de desarrollo que pasa por el proxy del entorno. Ese modo está bloqueado en Vercel y en
  producción.
- **No se han medido todavía:** calidad visual en escritorio y móvil, conversión, la ejecución duradera con Vercel
  Workflows ni la persistencia en Supabase. Faltan el proyecto `nuvanza-xray` y un despliegue de preview.

## 6. Próximos ajustes recomendados

- Si el negocio queda casi todo en «desconocido», detener el análisis después de la etapa de negocio y pedir datos al
  usuario. Ahorra unos US$0,06 por investigación de baja información.
- Si el sitio bloquea el acceso (429 o `robots.txt` en la portada), seguir con una investigación solo por búsqueda
  web, marcada como tal.
- Con el margen de costo disponible, evaluar 2 búsquedas por etapa de investigación o un revisor de otra familia de
  modelos.
