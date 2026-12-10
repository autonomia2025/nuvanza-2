# Nuvanza 2.0 · Landing

Landing corporativa de Nuvanza: inteligencia artificial aplicada e ingeniería tecnológica para empresas.
Slogan: *Inteligencia que impulsa tu potencial.*

Es un sitio estático (HTML, CSS y JS), sin build ni dependencias, y se publica en Vercel.

## Estructura

- `index.html`: contenido y secciones de la landing.
- `styles.css`: tokens del Brand Book (Signal #FF5926, Carbon #171717, Ivory #F7F5F0, Mineral #D8D6D0, Geist), layout y responsive.
- `app.js`: interacciones (navegación, demos de sistemas, Potential Map, método, mindset y formularios).
- `assets/`: logo, favicon y fuentes autoalojadas.
- `assets/img/`: imágenes WebP optimizadas que usa el sitio.
- `brand-assets/`: originales en alta resolución y el pipeline de Codex. No se publica (`.vercelignore`).
- `vercel.json`: URLs limpias, caché y cabeceras de seguridad.
- `docs/`: decisiones y auditoría del refinamiento V4, con capturas. No se publica (`.vercelignore`).

## Secciones (V4)

1. Portada (`#inicio`): qué hacemos, con dos caminos: conversar o explorar el diagnóstico.
2. Soluciones (`#soluciones`): 4 capacidades (agentes de IA, automatización, software a medida e inteligencia empresarial), con integraciones como banda transversal.
3. Tecnología en acción (`#en-accion`): una demostración conceptual con 4 sistemas paso a paso.
4. Diagnóstico · Nuvanza Potential Map (`#diagnostico`): explorador de ideas y solicitud de diagnóstico. No inventa análisis ni cifras.
5. Método (`#metodo`): Comprendemos, Diseñamos, Construimos y Evolucionamos.
6. Nosotros · Nuvanza Mindset (`#nosotros`): campaña editorial en blanco y negro.
7. Preguntas frecuentes (`#preguntas`).
8. Hablemos (`#contacto`).

El detalle de las decisiones y la auditoría está en `docs/refinamiento-v4.md`.

## Configuración pendiente (placeholders)

En la parte superior de `app.js`:

```js
const CONFIG = {
  formEndpoint: '', // URL que recibe el formulario por POST con JSON
  contactEmail: '', // alternativa: abre el correo con mailto:
  calendarUrl: '',  // enlace de agenda (por ejemplo, Cal.com o Calendly)
  sofiaEndpoint: '' // opcional: recibe por POST el resumen del Potential Map (integración futura con Sofía)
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
- Potential Map: queda pendiente integrarlo con Sofía (agente de diagnóstico). El resumen ya está disponible en `window.NuvanzaPotentialMap.brief()`.
- Formulario y agenda: faltan los endpoints definitivos.
