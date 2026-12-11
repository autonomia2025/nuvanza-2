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
6. **Oportunidades.** Todos los problemas quedaban en «desconocido». Ahora se plantean como hipótesis de IA, con el
   fundamento público citado (verificado con socovesa.cl: 4 hipótesis con fundamento).
7. **Preguntas por validar.** El validador envolvía cada afirmación desconocida en una pregunta genérica, a veces con
   otra pregunta dentro. Ahora se respetan las preguntas tal cual, el resto se presenta como «Por confirmar con el
   equipo», y la lista tiene un máximo de 12.

## 5. Límites de estas pruebas

- Este entorno de pruebas solo permite salir a hosts autorizados. Las páginas de los **competidores no se pudieron
  leer**, así que la matriz de capacidades de competidores quedó en «sin dato». En Vercel no existe esa restricción.
- El fetch usó un modo de desarrollo que pasa por el proxy del entorno. Ese modo está bloqueado en Vercel y en
  producción.
- **No se ha medido todavía:** la conversión.

## 5a. Prueba de punta a punta en Vercel (preview)

Despliegue de preview protegido (sin sesión de Vercel responde 302 al login), con Vercel Workflows, Supabase
«Nuvanza 2.0» y la clave de OpenRouter configurada en Vercel. Investigación de cintac.cl el 11-12-2026:

| Estado | Tiempo | Costo real | Llamadas al modelo | Fuentes | Competidores | Oportunidades |
|---|---|---|---|---|---|---|
| completed | 140 s | US$0,155 | 7 | 17 | 3 (Villalba, Indama, MultiAceros) | 5 |

- Las 10 etapas avanzaron en la interfaz de estado según la ejecución real.
- A diferencia del entorno de pruebas, en Vercel sí se leyeron las páginas de los competidores: 39 capacidades
  evaluadas (5 observadas, 34 no observadas, ninguna «sin dato»).
- Las 5 oportunidades quedaron como hipótesis de IA con fundamento, y hay 12 preguntas por validar.
- El costo quedó guardado en `usage_events` y coincide con el del run (US$0,1551).
- El informe privado responde con `X-Robots-Tag: noindex, nofollow`, y la API no entrega el informe sin la credencial
  de quien lo creó.

## 5b. Interfaz (verificada en navegador)

Recorrido automatizado con Playwright (`scripts/xray-screenshots.cjs`) en 1440 px y 390 px, sobre el informe real de
nuvanza.cl servido en modo fixture (solo desarrollo):

- Entrada compacta en la landing → `/xray` con la URL precargada; también `/?xray=dominio`.
- Las 7 secciones del informe, una cita `[1]` hasta su fuente y la demostración conceptual (pasos 1 y 2, enlace a la
  oportunidad).
- **Resultado:** sin errores de consola ni de hidratación y sin desborde horizontal en ningún ancho. Capturas en
  `docs/capturas-xray/`.
- Ajuste tras revisar las capturas: en móvil la matriz de competencia mostraba una sola columna de competidor; ahora
  muestra tres y deja ver la siguiente, lo que indica que se puede desplazar.
- En `next start` (producción) `/xray/r/demo` responde 404, la landing sigue idéntica byte a byte y los informes llevan
  `X-Robots-Tag: noindex, nofollow`.
- Migraciones 0001–0003 aplicadas dos veces seguidas en Postgres local sin errores (0003 se hizo idempotente). En las
  14 tablas está activo RLS. `xray_save_followup` guarda una vez, rechaza el duplicado y registra un solo evento.
- La demostración conceptual es funcional pero sobria: tablas con datos marcados «simulado». Puede ganar riqueza
  visual en una siguiente iteración.

## 6. Próximos ajustes recomendados

- Si el negocio queda casi todo en «desconocido», detener el análisis después de la etapa de negocio y pedir datos al
  usuario. Ahorra unos US$0,06 por investigación de baja información.
- Si el sitio bloquea el acceso (429 o `robots.txt` en la portada), seguir con una investigación solo por búsqueda
  web, marcada como tal.
- Con el margen de costo disponible, evaluar 2 búsquedas por etapa de investigación o un revisor de otra familia de
  modelos.

## 5c. Presentación en vivo en Vercel (preview)

Investigación real de socovesa.cl el 11-12-2026 en un preview, tras la migración 0004: completada en 129 s por
US$0,1412. La API de estado entregó los hallazgos en vivo en orden: perfil del negocio, luego 2 competidores y
3 tendencias, luego 4 oportunidades y por último 3 soluciones, cada uno al terminar su etapa. La presentación se
verificó en navegador con el modo de reproducción (solo desarrollo) sobre el mismo formato de datos.
