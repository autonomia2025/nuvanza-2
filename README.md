# Nuvanza 2.0 · Landing

Landing corporativa de Nuvanza: inteligencia artificial aplicada e ingeniería tecnológica para empresas.
Slogan: *Inteligencia que impulsa tu potencial.*

Es un sitio estático (HTML, CSS y JS), sin build ni dependencias, y se publica en Vercel.

## Estructura

- `index.html`: contenido y secciones de la landing.
- `styles.css`: tokens del Brand Book (Signal #FF5926, Carbon #171717, Ivory #F7F5F0, Mineral #D8D6D0, Geist), layout y responsive.
- `app.js`: interacciones (navegación, capacidades con demos, Nuvanza X-Ray, mindset y formularios).
- `assets/`: logo, favicon y fuentes autoalojadas.
- `assets/img/`: imágenes WebP optimizadas que usa el sitio.
- `brand-assets/`: originales en alta resolución y el pipeline de Codex. No se publica (`.vercelignore`).
- `vercel.json`: URLs limpias, caché y cabeceras de seguridad.
- `docs/`: decisiones, auditorías y capturas de cada versión. No se publica (`.vercelignore`).

## Secciones (V5 · The Competitive Edge)

1. Portada (`#inicio`): qué vendemos y dos caminos: conversar o hacer el X-Ray.
2. La ventaja competitiva (`#ventaja`): la brecha que se acumula (ilustración conceptual, sin datos) y siete preguntas de negocio.
3. Qué construimos (`#construimos`): 5 capacidades (agentes de IA, automatización, software a medida, integraciones e inteligencia empresarial), cada una con su demostración conceptual.
4. Nuvanza X-Ray (`#x-ray`): diagnóstico empresarial en cuatro pasos (fricción, costo de lo manual con datos del visitante, radiografía preliminar y reunión). No inventa análisis.
5. Método (`#metodo`): Comprendemos, Diseñamos, Construimos y Evolucionamos.
6. Nuvanza Mindset (`#mindset`): manifiesto cinematográfico de fundadores, inventores, ingeniería y deporte.
7. Contacto y preguntas frecuentes (`#contacto`).

Las decisiones, el inventario de cambios y las pruebas están en `docs/website-v5.md`. Lo de V4 sigue en `docs/refinamiento-v4.md`.

## Configuración pendiente (placeholders)

En la parte superior de `app.js`:

```js
const CONFIG = {
  formEndpoint: '', // URL que recibe el formulario por POST con JSON
  contactEmail: '', // alternativa: abre el correo con mailto:
  calendarUrl: '',  // enlace de agenda (por ejemplo, Cal.com o Calendly)
  sofiaEndpoint: '' // opcional: recibe por POST el brief del X-Ray y puede responder { oportunidades, preguntas }
};
```

Mientras estén vacíos, el formulario **no envía nada**: lo indica con claridad y ofrece descargar la solicitud. El botón de agenda, por su parte, avisa que todavía no está disponible.

## Ver en local

```bash
python3 -m http.server 8000
```

Luego abre http://localhost:8000.

## Pendientes conocidos

- Logo: es una referencia provisional en raster, no se redibujó el definitivo.
- X-Ray: falta el motor de Sofía. El brief ya está disponible en `window.NuvanzaXRay.brief()`, y `?xray=tuempresa.cl` precarga el campo.
- Formulario y agenda: faltan los endpoints definitivos.
