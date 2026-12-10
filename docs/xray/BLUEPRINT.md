# Nuvanza X-Ray · Blueprint técnico y funcional

Estado: **v0.2 · decisiones confirmadas con documentación oficial** (2026-12-10). Las secciones marcadas con «→ research» se confirman con
`docs/xray/research.md`, que se basa en documentación oficial consultada el 2026-12-10.


## Decisiones tomadas tras la investigación (v0.2)

| Tema | Decisión | Motivo |
|---|---|---|
| Búsqueda web | Server tool `openrouter:web_search` con `max_results:5`, `max_uses:1` y `max_tool_calls` acotado. Motor configurable (`XRAY_SEARCH_ENGINE`): `exa` en modo `fast` (US$0,007) o `parallel` en modo `fast` (US$0,001) | El costo de los server tools ya viene en `usage.cost`, así que no se suma dos veces. El plugin `web` y el sufijo `:online` están obsoletos |
| Fetch | Fetch propio seguro (§10) para el sitio y los competidores. `openrouter:web_fetch` no se usa | Controlamos SSRF, `robots.txt` y la evidencia; el costo es cero |
| Salida estructurada | `response_format: json_schema` con `strict` y `provider.require_parameters: true`, siempre revalidado con Zod | El soporte varía según el endpoint |
| Modelos iniciales | Rápido: `openai/gpt-6-luna` (US$0,10 / US$0,50 por 1M). Calidad: `openai/gpt-6.2-sol` (US$2 / US$10). Revisor: `anthropic/claude-sonnet-5`. Respaldo rápido: `deepseek/deepseek-v4.1-flash` | Estimación propia: ~US$0,30–0,45 por run. Se mide en las pruebas |
| Costo real | Se registra `usage.cost`, tokens, `server_tool_use_details.web_search_requests` e `id` de generación. Se concilia con `/api/v1/generation` | Costo exacto y auditable |
| Tope por run | Reserva previa del peor caso, `max_tokens` por etapa y tope interno `XRAY_RUN_BUDGET_USD=0.80` | Menos de US$1 garantizado por la aplicación, no por el proveedor |
| Ejecución duradera | **Vercel Workflows** (`workflow`, `'use workflow'` / `'use step'`): sin cuenta nueva, con reintentos por paso y persistencia en el mismo proyecto. Detrás de la interfaz `RunExecutor`, con un ejecutor `inline` (`after()`) para desarrollo | Es la opción más simple que sobrevive al cierre de la página y a caídas. Inngest queda como alternativa si hace falta throttling por clave |
| Estados al navegador | Polling de `GET /api/xray/runs/[slug]` (1,5–3 s, con backoff). Sin Supabase Realtime en la v1 | Evita la autenticación anónima y las políticas en `realtime.messages`. El navegador no toca Supabase |
| Supabase | Claves nuevas: `sb_secret_…` solo en el servidor. RLS activo sin políticas anónimas | Mínimo privilegio |
| Next.js | 16 (App Router) en Vercel. Landing en `public/` con reescritura exacta de `/` a `/index.html` | La landing no cambia ni un byte |

**Aviso:** el plan Hobby de Vercel es para uso personal y no comercial. X-Ray es comercial, así que conviene pasar
el proyecto a Pro antes de publicarlo (más duración por función y uso permitido).

## 0. Auditoría del repositorio (punto de partida)

| Hecho | Consecuencia |
|---|---|
| El sitio es estático sin build (`index.html`, `styles.css`, `app.js`, `assets/`) en Vercel (`nuvanza-2`) | Migramos a Next.js en la raíz y movemos la landing **sin cambios** a `public/`; `/` se reescribe a `/index.html` |
| El X-Ray actual de la landing es un flujo de 4 pasos en el cliente (fricción, costo, mapa, solicitud) | Se reemplaza por una **entrada compacta** (URL → `/xray?url=`). Se quitan los paneles del flujo y su JS/CSS |
| `CONFIG.sofiaEndpoint` y `window.NuvanzaXRay.brief()` existen como contrato provisional | El contrato pasa a ser la vista `sofia_context` y el endpoint interno de X-Ray (§12) |
| No hay backend, base de datos ni secretos | Supabase remoto + variables de entorno de Vercel (§8) |
| La identidad visual está en CSS plano (Geist, Instrument Serif, `--signal #FF5926`, carbón, marfil) | `/xray` reutiliza las mismas fuentes y tokens, en un CSS module propio, sin Tailwind |

## 1. Objetivo y principios

El usuario introduce la URL de su empresa y recibe una investigación empresarial personalizada, basada en fuentes
públicas verificables, que termina en una sesión estratégica con Nuvanza.

1. **Valor antes que datos de contacto.** Los primeros hallazgos se ven sin correo. El informe completo se guarda y
   se desbloquea con un correo profesional.
2. **Sin teatro.** Cada estado de la interfaz sale de un estado real del pipeline guardado en la base de datos.
3. **Cada afirmación lleva su etiqueta epistémica** (§4.2) y, cuando corresponde, su fuente.
4. **Presupuesto medido, no supuesto.** El costo real reportado por OpenRouter se registra por llamada.
5. **El modelo nunca ejecuta código ni herramientas sin límite.** Solo produce JSON validado por esquemas.

## 2. Flujo de usuario → estados reales

| # | Paso del usuario | Estado del run / etapa | Qué ve |
|---|---|---|---|
| 1 | Escribe la URL en la landing o en `/xray` | — | Campo único |
| 2 | Validación y normalización | `POST /api/xray/runs` → `validate` (síncrono) | Error claro si la URL es inválida, privada o no responde |
| 3 | ¿Investigación reciente? | Búsqueda en `companies`/`research_runs` por dominio y vigencia | «Ya investigamos este dominio hace N días»: abre esa investigación o pide una nueva (si la cuota lo permite) |
| 4 | Inicio | run `queued` → `running` | Lista de etapas en `pending` |
| 5 | Progreso | Cada etapa pasa por `pending · running · done · failed · skipped` | Lista con estados, tiempos y fuentes leídas. Sin barras inventadas |
| 6 | Primeros hallazgos | Al terminar `business` | Identidad, oferta, mercado y tecnología observada, con etiquetas y fuentes |
| 7 | Preguntas consultivas (opcionales) | `run.user_context` | 3 preguntas generadas por `business`. Si se responden antes de `opportunities`, entran al análisis como «dato del usuario» |
| 8 | Correo profesional | `leads` + `run.unlocked_at` | Desbloquea el informe y lo guarda |
| 9 | Informe ejecutivo | run `completed` | Resumen · Competencia · Industria · Oportunidades · Soluciones · Roadmap · Fuentes |
| 10 | Demostración conceptual | `prototype_configs` | Demo interactiva con datos simulados rotulados |
| 11 | Sesión estratégica | `conversion_events` | CTA a la agenda configurable (`XRAY_BOOKING_URL`). Si falta, se muestra la solicitud de contacto, sin confirmaciones falsas |
| 12 | Registro para Sofía | vista `sofia_context` | — |

La interfaz consulta `GET /api/xray/runs/:id` cada 1,5–3 s con backoff y ETag («→ research» sobre Realtime, §8.3).
Funciona aunque el usuario cierre la pestaña: el run sigue en el servidor y el enlace privado lo retoma.

## 3. Pipeline de investigación

```
validate ─► fetch_site ─► business ─┬─► competitive ─┐
                                    ├─► industry ────┼─► opportunities ─► solutions(+prototype) ─► quality ─► compose
                                    └─► technology ──┘
```

| Etapa | Tipo | Modelo | Herramientas | Salida (Zod) |
|---|---|---|---|---|
| `validate` | Determinista | — | DNS + política de URL | `NormalizedTarget` |
| `fetch_site` | Determinista | — | Fetch seguro: home + hasta 4 páginas internas (nosotros, servicios, contacto), `robots.txt` | `SitePages` (texto limpio, metadatos, headers) |
| `business` · Business Research | LLM | rápido | Sin búsqueda: solo el contenido del sitio | `BusinessProfile` + `questions[3]` |
| `competitive` · Competitive Intelligence | LLM + determinista | rápido | Búsqueda web acotada (≤5 resultados); fetch seguro de ≤3 home de competidores | `Competitor[]` + matriz de capacidades observables |
| `industry` · Industry Research | LLM | rápido | Búsqueda web acotada (≤5) | `IndustryFinding[]` (tendencias, casos documentados, automatizaciones del sector) |
| `technology` · Technology Research | Determinista + LLM corto | rápido | Firmas en HTML y headers | `TechSignal[]` con evidencia del patrón encontrado |
| `opportunities` · Opportunity Analyst | LLM | calidad | — | `Opportunity[]` (problema, hipótesis, impacto, evidencia) |
| `solutions` · Solution Architect | LLM | calidad | — | `SolutionConcept[]`, `Roadmap`, `PrototypeConfig` |
| `quality` · Quality Reviewer | LLM + validador determinista | calidad | — | Correcciones, rebajas de etiqueta y preguntas a validar |
| `compose` · Report Composer | Determinista + LLM corto | rápido | — | `Report` (resumen ejecutivo ≤120 palabras) |

Reglas:

- **Ejecutar en paralelo** `competitive`, `industry` y `technology`.
- **Una llamada por etapa más un reintento máximo** (solo ante error transitorio o JSON inválido). Sin bucles de agentes.
- **Etapa no crítica que falla** (competitive, industry, technology): queda `failed` o `skipped` y el informe lo dice.
- **Etapa crítica que falla** (business, opportunities): el run queda `failed` y el usuario puede reintentar.
- **Cada salida pasa por `safeParse`.** Con salida inválida hay un reintento con el error de validación; después, `failed`.

## 4. Contenido y veracidad

### 4.1 Informe

Identidad y modelo de negocio; productos, servicios y posicionamiento; mercado y ubicación; competidores directos;
comparación de capacidades digitales observables; tendencias de IA del sector; casos internacionales documentados;
automatizaciones habituales en el sector; problemas y cuellos de botella posibles; oportunidades; soluciones que Nuvanza
podría construir; flujos propuestos; integraciones potenciales; roadmap preliminar; preguntas por validar; fuentes.

### 4.2 Etiquetas epistémicas (obligatorias en cada hallazgo)

| Etiqueta | Significado | Requisito |
|---|---|---|
| `observed` | Hecho observado en el sitio o en una fuente | ≥1 `sourceId` válido |
| `user_provided` | Lo dijo el usuario | Sale de `user_context` |
| `documented_trend` | Tendencia o caso documentado | ≥1 `sourceId` externo válido |
| `ai_hypothesis` | Inferencia de la IA | Debe decir qué la sustenta |
| `unknown` | No se pudo determinar | Se convierte en pregunta por validar |

**Validador determinista (después de `quality`):**

1. Todo `sourceId` debe existir en `sources`, que solo contiene URLs leídas por el fetch seguro o citadas por la
   búsqueda de OpenRouter. Las URLs que el modelo escribe sin cita se descartan.
2. Un `observed` o `documented_trend` sin fuente válida baja a `ai_hypothesis`.
3. Un competidor sin URL citada se elimina.
4. Las tecnologías solo se afirman con evidencia de firma (`TechSignal.evidence`). El LLM no puede añadirlas.
5. Ninguna cifra interna de la empresa (ventas, empleados, costos) puede ser `observed` si no aparece textual en una
   fuente.

## 5. Informe ejecutivo (UI)

- Ruta privada `/xray/r/[slug]`. El slug es aleatorio de 128 bits, con `noindex`, `Referrer-Policy: no-referrer` y sin
  enlaces desde el sitemap.
- Pestañas en escritorio y navegación por secciones fija en móvil: Resumen · Competencia · Industria · Oportunidades ·
  Soluciones · Roadmap · Fuentes.
- Visualizaciones:
  - matriz de capacidades (empresa frente a competidores; ✓ observado, — no observado, ? sin dato);
  - mapa impacto × esfuerzo de oportunidades;
  - roadmap en 3 horizontes;
  - diagrama de flujo de cada solución.
- Cada tarjeta muestra su etiqueta epistémica y sus fuentes numeradas.
- «Guardar y compartir»: copia el enlace privado. Quien tenga el enlace ve el informe; no hay listados públicos.

## 6. Prototype Engine

- Componentes React controlados en `components/prototype/`, uno o más por arquetipo:
  1. Gestión comercial (`pipeline`, `contacts`)
  2. Gestión documental (`doc_inbox`, `extraction`)
  3. Operaciones y logística (`ops_board`, `tracking`)
  4. Inteligencia empresarial (`kpi_dashboard`, `alerts`)
  5. Agentes de IA (`agent_chat`)
  6. Automatización (`automation_flow`, `integrations_map`)
- `PrototypeConfig` (Zod, `schemaVersion: 1`):
  - empresa y acento: solo de una paleta permitida, nunca colores libres;
  - navegación y terminología;
  - módulos: unión discriminada por `type`, con límites de longitud y cantidad;
  - datos de ejemplo, que el esquema marca siempre `simulated: true`;
  - escenarios guiados y `opportunityIds` (obligatorios).
- El Solution Architect elige módulos y completa la configuración. Si no pasa la validación, se usa una
  configuración base del arquetipo con la terminología de la empresa.
- Sin HTML, sin URLs, sin código y sin imágenes generadas por prospecto. Los recursos gráficos son fijos.
- Cinta permanente: «Demostración conceptual · datos simulados · no es un producto terminado ni una solución validada».

## 7. Presupuesto de IA

| Parámetro (env) | Valor inicial | Nota |
|---|---|---|
| `XRAY_RUN_BUDGET_USD` | 0.80 | Tope duro interno (< US$1). Objetivo: 0,35–0,50 |
| `XRAY_STAGE_BUDGETS` | JSON por etapa | Tope por etapa |
| `XRAY_MAX_SEARCH_RESULTS` | 5 | Por etapa con búsqueda |
| `XRAY_MAX_FETCH_PAGES` | 5 sitio + 3 competidores | |
| `XRAY_RUN_TIMEOUT_S` | 240 | |
| `XRAY_DAILY_BUDGET_USD` / `XRAY_MONTHLY_BUDGET_USD` | 10 / 150 | Global |
| `XRAY_MODEL_FAST` / `XRAY_MODEL_SMART` | → research | Configurables, con modelo de respaldo |

Mecánica:

1. **Precios.** Se leen de `GET /api/v1/models` (caché de 1 h).
2. **Reserva.** Antes de cada llamada se reserva el peor caso: tokens de entrada estimados × precio de entrada, más
   `max_tokens` × precio de salida, más el costo de búsqueda. Si la reserva supera lo que queda del run, la etapa queda
   `skipped_budget` y el run continúa con lo que tenga, o se detiene de forma segura.
3. **Liquidación.** Después de la llamada se registra `usage.cost` real («→ research»: si incluye la búsqueda, no se
   suma otra vez).
4. **Tope global.** Al crear el run se comprueba el consumo diario y mensual en `usage_events`. Si no alcanza, se ofrece
   dejar el correo para recibir la investigación después. No se promete nada.

## 8. Infraestructura

- Next.js (App Router, TypeScript) en Vercel, Zod, Supabase remoto y OpenRouter. Sin Tailwind ni servicios locales
  pesados.

### 8.1 Rutas

| Ruta | Uso |
|---|---|
| `/` | Landing estática (`public/index.html`) |
| `/xray` | Experiencia |
| `/xray/r/[slug]` | Informe privado |
| `POST /api/xray/runs` | Crear run |
| `GET /api/xray/runs/[slug]` | Estado o informe |
| `POST /api/xray/runs/[slug]/answers` | Respuestas consultivas |
| `POST /api/xray/runs/[slug]/lead` | Correo profesional |
| `POST /api/xray/events` | Conversión |
| `POST /api/xray/internal/runs` | Outbound para Nuvanza o Sofía, con token interno |

### 8.2 Ejecución duradera

→ research. El runner es una interfaz (`RunExecutor`) con dos implementaciones:

- **`inline`:** función de Vercel con `after()`/`waitUntil`. Sirve para desarrollo y previews.
- **Duradera:** la opción elegida en research. Cada etapa es un paso con reintento y las tres etapas paralelas son pasos
  paralelos.

### 8.3 Estados al navegador

Polling autenticado por slug. Supabase Realtime solo si research confirma un patrón privado simple para visitantes
anónimos.

## 9. Datos (Supabase, `supabase/migrations/`)

Tablas:

- `companies`: dominio único, perfil público cacheado y `public_expires_at`.
- `research_runs`: slug, estado, presupuesto, costo, `ip_hash`, `user_context` privado, lead, `reused_from`,
  `expires_at`.
- `research_stages`: modelo, proveedor, tokens, costo, herramientas, duración, intentos y error.
- `sources`, `competitors`, `industry_findings`, `opportunities`, `solution_concepts`, `prototype_configs`.
- `leads`, `usage_events`, `conversion_events`, `rate_limits`.
- Vista `sofia_context`.

Reglas:

- **Público y privado separados.** Lo público (perfil, competidores, industria y tecnología) se reutiliza por dominio
  durante `XRAY_CACHE_DAYS` (14). Lo privado (respuestas del usuario, correo e IP en hash) pertenece al run y nunca se
  reutiliza entre visitantes.
- **RLS activado en todas las tablas, sin políticas para `anon`.** Solo el servidor escribe y lee, con la clave
  secreta.

## 10. Seguridad

| Amenaza | Control |
|---|---|
| SSRF, IPs privadas o locales | Solo `http(s)` y puertos 80/443. DNS resuelto en servidor; se bloquean rangos privados, loopback, link-local, CGNAT, multicast y metadatos (169.254.169.254), en IPv4 e IPv6 mapeado |
| DNS rebinding | La conexión se fija a la IP ya validada (lookup propio de undici) |
| Redirecciones | Manuales, máximo 3, revalidando cada salto |
| Respuestas abusivas | Timeout de 8 s, 1,5 MB máximo, solo `text/html`. Se extrae texto y se descartan scripts |
| `robots.txt` | Se respeta para nuestro user-agent; las páginas bloqueadas no se leen |
| Prompt injection | El contenido web va delimitado como datos no confiables, sin herramientas ejecutables, con salida validada por Zod y fuentes contrastadas con la lista real (§4.2) |
| Abuso y automatización | Límite por IP en hash (por defecto 3 runs al día), por dominio y global; Turnstile configurable; topes de presupuesto |
| Acceso a informes | Slug de 128 bits, `noindex`, RLS sin acceso anónimo |
| Credenciales | Solo en variables de servidor; nunca en el cliente ni en logs (los logs redactan headers) |
| Código generado por IA | No se ejecuta: el prototipo es una configuración JSON para componentes fijos |

## 11. Conversión

- **Incentivos visibles:** investigación gratuita, inteligencia competitiva, demostración conceptual, sesión
  estratégica sin costo, diagnóstico de procesos y propuesta personalizada.
- **First 30:** primeros 30 días sin mensualidad de mantenimiento después de una implementación pagada, según
  condiciones comerciales.
- **No se promete:** implementación gratuita, consumos externos gratuitos ni cambios ilimitados.
- **Agenda y correo configurables:**
  - `XRAY_BOOKING_URL` para la agenda;
  - `XRAY_LEAD_WEBHOOK_URL` para avisar al equipo; mientras no exista, el lead solo queda en la base de datos;
  - no se envían correos ni se confirman envíos inexistentes.

## 12. Sofía

- **Vista `sofia_context`:** contexto empresarial, competidores, oportunidades (con su etiqueta: confirmadas o
  hipotéticas), interacciones autorizadas (respuestas y eventos con consentimiento), soluciones, estado comercial,
  reuniones e historial de runs.
- **Endpoint interno outbound:** `POST /api/xray/internal/runs` con `Authorization: Bearer XRAY_INTERNAL_TOKEN`.

## 13. Pruebas

- **Matriz:**
  - empresas reales: e-commerce, inmobiliaria, logística, servicios profesionales, industrial y sitio con poca
    información;
  - casos de error: sitio caído, URLs maliciosas (IPs privadas, `localhost`, redirección a metadatos), falla del
    proveedor, presupuesto agotado y run duplicado.
- **Métricas por run:** costo real, tiempo, número y validez de fuentes, personalización (rúbrica 1–5 revisada por una
  persona), calidad en escritorio y móvil.
- **Informe:** `docs/xray/evaluacion.md`. Solo con pruebas ejecutadas; nada simulado.

## 14. Entregables por fase

1. **Fundación:**
   - Next.js con la landing intacta;
   - esquemas Zod;
   - fetch seguro con pruebas;
   - cliente OpenRouter con presupuesto;
   - migración SQL.
2. **Motor:** etapas, runner, persistencia y endpoint. Prueba real con 1 empresa.
3. **Experiencia:** `/xray`, progreso real, hallazgos, preguntas, correo, informe y entrada compacta en la landing.
4. **Prototype Engine:** 6 arquetipos y configuración por IA.
5. **Evaluación:** matriz de pruebas, informe de costos y calidad, y ajuste de modelos.
6. **Producción:** variables en Vercel, límites activos y despliegue con aprobación.
