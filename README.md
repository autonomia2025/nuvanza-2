# Nuvanza 2.0 · Landing

Landing corporativa de Nuvanza: inteligencia artificial aplicada e ingeniería tecnológica para empresas.
Slogan: *Inteligencia que impulsa tu potencial.*

Es un sitio estático (HTML, CSS y JS), sin build ni dependencias, y se publica en Vercel.

## Estructura

- `index.html`: contenido y secciones de la landing.
- `styles.css`: tokens del Brand Book (Signal #FF5926, Carbon #171717, Ivory #F7F5F0, Mineral #D8D6D0, Geist), layout y responsive.
- `app.js`: interacciones (capacidades, demos de sistemas, transformación, mindset, colección, Potential Map y formulario).
- `assets/`: logo, favicon y fuentes autoalojadas.
- `assets/img/`: imágenes WebP optimizadas que usa el sitio.
- `brand-assets/`: originales en alta resolución y el pipeline de Codex. No se publica (`.vercelignore`).
- `vercel.json`: URLs limpias, caché y cabeceras de seguridad.

## Secciones

1. Portada con la oferta y los CTA.
2. Declaración.
3. Qué hacemos: 5 capacidades con interfaces ilustrativas.
4. Tecnología en acción: 5 sistemas en funcionamiento, marcados como demostración conceptual.
5. Transformación: hoy frente a con Nuvanza, como escenario ilustrativo.
6. Nuvanza Mindset: secuencia en blanco y negro.
7. Credo.
8. The Potential Collection.
9. Método.
10. Nuvanza Potential Map: un prototipo que no inventa cifras ni puntuaciones.
11. Preguntas frecuentes.
12. Contacto.

## Configuración pendiente (placeholders)

En la parte superior de `app.js`:

```js
const CONFIG = {
  formEndpoint: '', // URL que recibe el formulario por POST con JSON
  contactEmail: '', // alternativa: abre el correo con mailto:
  calendarUrl: ''   // enlace de agenda (por ejemplo, Cal.com o Calendly)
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
- Potential Map: queda pendiente integrarlo con Sofía (agente de diagnóstico).
- Formulario y agenda: faltan los endpoints definitivos.
