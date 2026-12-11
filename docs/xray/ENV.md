# Variables de entorno de Nuvanza X-Ray

Usa `.env.example` como referencia y configura las credenciales en el entorno del servidor. Los valores vacíos usan el valor predeterminado cuando existe.

| Variable | Valor predeterminado | Uso |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | — | Credencial de servidor para OpenRouter. |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | — | URL del proyecto y clave secreta del servidor. Aplica en orden las migraciones `0001_xray.sql`, `0002_xray_motor.sql` y `0003_xray_experience.sql`. |
| `XRAY_MODEL_FAST` | `openai/gpt-6-luna` | Extracción, búsqueda y resumen. |
| `XRAY_MODEL_SMART` | `openai/gpt-6.2-sol` | Oportunidades y diseño de soluciones. |
| `XRAY_MODEL_REVIEW` | `openai/gpt-6.2-sol` | Revisión de evidencia. |
| `XRAY_MODEL_FALLBACK_FAST` | `deepseek/deepseek-v4.1-flash` | Respaldo de las etapas rápidas. Usa `off` para deshabilitarlo. |
| `XRAY_SEARCH_ENGINE` / `XRAY_SEARCH_MODE` | `exa` / `fast` | Motor `exa` o `parallel`, con modo `fast`. |
| `XRAY_RUN_BUDGET_USD` | `0.80` | Tope de reservas y gasto por run. Máximo configurable de US$0,99. |
| `XRAY_STAGE_BUDGETS` | `{}` | Objeto JSON para sobrescribir los topes de la tabla inferior. |
| `XRAY_STAGE_MAX_TOKENS` | `{}` | Objeto JSON para sobrescribir los tokens de salida de la tabla inferior. |
| `XRAY_DAILY_BUDGET_USD` / `XRAY_MONTHLY_BUDGET_USD` | `10` / `150` | Presupuestos globales con ventanas de calendario UTC. La admisión reserva el presupuesto de los runs activos. |
| `XRAY_MAX_SEARCH_RESULTS` | `5` | Hasta cinco resultados y una búsqueda en cada etapa habilitada. |
| `XRAY_MAX_FETCH_PAGES` | `5` | Hasta cinco páginas de la empresa. El límite de competidores se aplica por separado. |
| `XRAY_RUN_TIMEOUT_S` | `240` | Plazo máximo desde la creación del run. |
| `XRAY_CACHE_DAYS` | `14` | Vigencia de los datos públicos para reutilización y del enlace del run. |
| `XRAY_MAX_RUNS_PER_IP_DAY` | `3` | Cuota de solicitudes por IP en el día UTC. Por dominio, se permiten hasta tres investigaciones frescas y un refresco forzado por día. |
| `XRAY_STORE` | `supabase` con `SUPABASE_URL`, `memory` en los demás casos | Memory dura lo que dura el proceso. Supabase conserva el estado entre invocaciones. En Vercel, `memory` se rechaza: X-Ray no corre sin Supabase, porque los límites de gasto y por IP no se sostendrían entre instancias. |
| `XRAY_EXECUTOR` | `inline` | `inline` usa `after()`. `workflow` requiere Supabase y usa la integración de Next.js del SDK instalada en el repositorio. |
| `XRAY_IP_HASH_SALT` | aleatoria por proceso con memory | Sal secreta para el HMAC de la IP. Obligatoria para el endpoint público con Supabase. En Vercel se usa el encabezado de IP de Vercel. Con otro proxy, sanitiza `X-Forwarded-For` en el ingreso. |
| `XRAY_BOOKING_URL` | — | Destino opcional de la agenda. |
| `XRAY_LEAD_WEBHOOK_URL` | — | Destino de servidor para avisar al equipo cuando se guarda un lead. Puede incluir credenciales. |
| `XRAY_EMAIL_DELIVERY` | Desactivado | Activa con `1` el formulario de informe, PDF y plan de 30 días. Requiere la migración `0004_xray_report_email.sql` y el servicio que prepara y envía los correos. |
| `XRAY_INTERNAL_TOKEN` | — | Bearer secreto del endpoint interno. Sin este valor, el endpoint rechaza solicitudes. |
| `TURNSTILE_SECRET_KEY` | — | Credencial opcional de servidor para verificar Turnstile. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | — | Clave pública opcional de Turnstile para el cliente. |

| Etapa | Tope en USD | Tokens de salida |
| --- | ---: | ---: |
| `business` | 0,04 | 2.600 |
| `competitive` | 0,06 | 2.000 |
| `industry` | 0,06 | 2.600 |
| `opportunities` | 0,23 | 4.000 |
| `solutions` | 0,28 | 5.000 |
| `quality` | 0,24 | 3.600 |
| `compose` | 0,04 | 650 |

El endpoint de inicio responde con `202 {slug}` para un run nuevo. Si hay una investigación reciente del dominio, devuelve `200 {reuse, ageDays, canForce}`. El enlace de reutilización identifica un nuevo run que parte de las salidas públicas cacheadas y conserva sus propias respuestas, lead e informe. `force:true` solicita investigación nueva y consume la cuota de refresco cuando hay caché disponible.

El build de producción usa Webpack con `withWorkflow` para generar las rutas del SDK. La ejecución con Workflow usa un paso por etapa y conserva los checkpoints en Supabase. El SDK puede reintentar fallas de persistencia. El ledger admite hasta dos intentos de OpenRouter por etapa incluso tras reanudarla. Si falta el costo de una llamada que pudo facturarse, la reserva sigue contando para admisión. El costo facturado informado se conserva con el identificador de generación para conciliación.

La prueba local con credenciales disponibles se ejecuta con `npx tsx scripts/xray-run.ts <url> [--store memory]`. Imprime el resumen y guarda `{ report, prototype }` en `tmp/xray/` al completar el run.

Para revisar la interfaz localmente, ejecuta `XRAY_FIXTURE=1 npm run dev -- --webpack` y abre `/xray?replay=demo` o `/xray/r/demo`. Agrega `&scene=1` a la URL del replay, cambiando el número del 1 al 8, para abrir una escena fija. El fixture requiere desarrollo local fuera de Vercel. Los registros de contacto, espera por capacidad e informe por correo se guardan en `xray_followups`. Los envíos del fixture son de revisión local.

Para generar las capturas JPEG y comprobar errores de consola y desbordamiento horizontal a 390 y 1440 px, inicia el servidor de revisión con `--port 3100` y ejecuta `NODE_PATH="$(npm root -g)" node scripts/xray-screenshots.cjs` con Playwright y Chromium disponibles. Las capturas se guardan en `docs/capturas-xray/`.

## Configuración actual en Vercel (Production y Preview)

| Variable | Valor |
|---|---|
| `XRAY_EXECUTOR` | `workflow` |
| `XRAY_RUN_BUDGET_USD` | `0.40` (las corridas reales costaron entre US$0,10 y US$0,14) |
| `XRAY_DAILY_BUDGET_USD` | `2` |
| `XRAY_MONTHLY_BUDGET_USD` | `15` |
| `XRAY_MAX_RUNS_PER_IP_DAY` | `2` |
| `XRAY_INTERNAL_TOKEN`, `XRAY_IP_HASH_SALT` | generados al azar, marcados como sensibles |

| `SUPABASE_URL` | `https://jisxahylvpdmviltbagr.supabase.co` |
| `SUPABASE_SECRET_KEY` | clave `sb_secret_…` del proyecto, marcada como sensible |

Falta `OPENROUTER_API_KEY`: la ingresa el fundador en Vercel.

## Proyecto Supabase

- Proyecto oficial: **Nuvanza 2.0** (`jisxahylvpdmviltbagr`, East US), creado por el fundador para X-Ray.
- Migraciones 0001–0003 aplicadas el 11-12-2026 con `supabase db query --remote -f`. El historial de migraciones del
  CLI no las registra; las migraciones son idempotentes y se pueden volver a aplicar sin riesgo.
- Verificado tras aplicar: 14 tablas, RLS activo en todas, sin políticas y sin permisos para `anon` ni
  `authenticated`.
