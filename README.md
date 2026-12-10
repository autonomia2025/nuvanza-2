# Nuvanza 2.0 · Landing

Landing corporativa de Nuvanza: IA aplicada e ingeniería tecnológica para empresas.

Sitio estático (HTML + CSS + JS, sin build). Se publica en Vercel.

## Estructura

- `index.html` — contenido de la landing
- `styles.css` — estilos
- `app.js` — interacciones (simulación, mapa de piloto, galería, resumen descargable)
- `assets/` — imágenes originales en WebP
- `vercel.json` — caché de imágenes y cabeceras

## Ver en local

```bash
python3 -m http.server 8000
```

Luego abre http://localhost:8000.

## Notas

- El mapa de piloto genera una ficha editable en el dispositivo. Los cinco escenarios son ilustrativos.
- El contacto está marcado como pendiente de conexión (agenda comercial próximamente).
- Las fuentes usan Google Fonts con alternativas locales.
