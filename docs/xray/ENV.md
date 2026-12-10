# Variables de entorno de Nuvanza X-Ray

`.env.example` enumera las variables con valores vacíos. Configura las credenciales en el entorno del servidor. La clave pública de Turnstile se incorpora al cliente cuando el control está habilitado.

| Variable | Secreta | Solo servidor | Uso |
| --- | --- | --- | --- |
| `OPENROUTER_API_KEY` | Sí | Sí | Autenticación de las llamadas a OpenRouter. |
| `SUPABASE_URL` | No | Sí | URL del proyecto Supabase. |
| `SUPABASE_SECRET_KEY` | Sí | Sí | Clave de Supabase para acceder a las tablas de X-Ray desde el servidor. |
| `XRAY_RUN_BUDGET_USD` | No | Sí | Tope duro de gasto por investigación. |
| `XRAY_STAGE_BUDGETS` | No | Sí | Objeto JSON con los topes de gasto por etapa. |
| `XRAY_MAX_SEARCH_RESULTS` | No | Sí | Límite de resultados por etapa con búsqueda. |
| `XRAY_MAX_FETCH_PAGES` | No | Sí | Límite de páginas del sitio investigado por run. Los competidores tienen su propio límite en el blueprint. |
| `XRAY_RUN_TIMEOUT_S` | No | Sí | Tiempo máximo de ejecución de una investigación, en segundos. |
| `XRAY_DAILY_BUDGET_USD` | No | Sí | Tope global de gasto diario. |
| `XRAY_MONTHLY_BUDGET_USD` | No | Sí | Tope global de gasto mensual. |
| `XRAY_MODEL_FAST` | No | Sí | Identificador del modelo rápido en OpenRouter. |
| `XRAY_MODEL_SMART` | No | Sí | Identificador del modelo de calidad en OpenRouter. |
| `XRAY_CACHE_DAYS` | No | Sí | Vigencia en días de la investigación pública reutilizable por dominio. |
| `XRAY_BOOKING_URL` | No | Sí | Destino opcional de la agenda. El servidor puede exponer el destino como enlace. |
| `XRAY_LEAD_WEBHOOK_URL` | Sí | Sí | Destino opcional para notificar al equipo. Puede contener credenciales. |
| `XRAY_INTERNAL_TOKEN` | Sí | Sí | Token Bearer del endpoint interno para Nuvanza y Sofía. |
| `XRAY_IP_HASH_SALT` | Sí | Sí | Sal para el hash de IP usado en los límites de uso. |
| `TURNSTILE_SECRET_KEY` | Sí | Sí | Clave opcional para verificar respuestas de Turnstile en el servidor. |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | No | No | Clave pública opcional del componente de Turnstile. |
