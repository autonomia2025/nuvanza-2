# Brand assets · Nuvanza

Originales de alta resolución. **No se publican** (ver `.vercelignore`): el sitio usa las versiones WebP optimizadas de `assets/img/`.

## codex/ — Generado con Codex (OpenAI, generación de imágenes integrada)

Generado en diciembre de 2026 con `codex exec`, iniciando sesión con la cuenta ChatGPT de Nuvanza. Los encargos están en `jobs.tsv` y el script en `run.sh`; los estilos comunes (SERIES y COLLECTION) se definen dentro del script.

| Archivo | Uso en el sitio | Serie |
|---|---|---|
| hero-desktop.png | Portada (escritorio, 21:9) | Escultura en espacio brutalista |
| hero-mobile.png | Portada (móvil, 9:16) | Escultura en espacio brutalista |
| cierre-horizonte.png | Cierre / contacto | Escultura en salar al amanecer |
| mindset-ingeniero.png | Mindset V5 · tiempo 2 (corte) | Fotografía B/N 35 mm |
| mindset-cancha.png | Mindset V5 · tiempo 3 | Fotografía B/N 35 mm |
| mindset-escala.png | (archivada en V5) | Fotografía B/N 35 mm |
| mindset-salida.png | Mindset V5 · tiempo 3 (corte) | Fotografía B/N 35 mm |
| mindset-manos.png | (archivada en V4) | Fotografía B/N 35 mm |
| mindset-equipo.png | Mindset V5 · tiempo 4 (corte) | Fotografía B/N 35 mm |
| mindset-taller.png | (archivada en V5) | Fotografía B/N 35 mm |
| metodo-terreno.png | Método (nueva en V4) | Fotografía B/N documental |
| mx-inventor-d/m.png | Mindset V5 · tiempo 0 (escritorio / móvil) | Laboratorio de inventor, estética de placa seca |
| mx-codice-d/m.png | Mindset V5 · tiempo 1 | Taller renacentista con prototipo de ala |
| mx-garaje-d/m.png | Mindset V5 · tiempo 2 | Garaje de fundadores, años 70 |
| mx-silicio-d/m.png | Mindset V5 · tiempo 4 | Sala limpia de semiconductores |
| pieza-potencial.png | (archivada en V5) | Vidrio naranja sobre marfil, 4:5 |
| pieza-inteligencia.png | Nuvanza X-Ray (escultura escaneada) | Vidrio naranja sobre marfil, 4:5 |
| pieza-ambicion.png | (archivada en V5) | Vidrio naranja sobre marfil, 4:5 |
| pieza-colaboracion.png | (archivada en V5) | Vidrio naranja sobre marfil, 4:5 |
| pieza-transformacion.png | (archivada en V5) | Vidrio naranja sobre marfil, 4:5 |
| pieza-ingenieria.png | (archivada en V5) | Vidrio naranja sobre marfil, 4:5 |

`hero-desktop.png` se generó antes como prueba suelta, con el mismo encargo que `hero-mobile` pero en formato 21:9.

### Reglas de los encargos

- Personas siempre anónimas: de espaldas, en sombra o sin rostro visible. Sin parecido con figuras públicas.
- Sin texto, letras, logos, marcas ni números de camiseta.
- Paleta de las esculturas: Signal Orange #FF5926 sobre Ivory #F7F5F0 o Carbon #171717.

### Optimización para el sitio

- Conversión a WebP (calidad aproximada de 80) con el ancho máximo de uso (960–1915 px).
- Exportación HD: `python3 brand-assets/codex/export.py` genera `assets/img/` desde los PNG. Escritorio a 2560 px, móvil a 1080 × 1920 y WebP calidad 86, con Lanczos y enfoque suave. A `mx-inventor` se le recorta un 4,5 % por lado para quitar el borde de placa antigua.
- Generación: `brand-assets/codex/run.sh` lee `jobs.tsv`. Cada generación es una sola fotografía a sangre, sin cuadrícula, collage ni paneles, y Codex entrega como máximo 1672 × 941.
- En las piezas de la colección, el fondo se igualó al Ivory oficial con una ganancia por canal.

## v4/ — Imágenes retiradas del sitio

Ya no las referencia el sitio y se conservan como archivo. Incluye `mindset-manos.webp` (reemplazada en V4) y, desde V5, `mindset-escala`, `mindset-taller` y las esculturas `pieza-ambicion`, `pieza-colaboracion`, `pieza-ingenieria`, `pieza-potencial` y `pieza-transformacion`. En V5, la colección vive en el hero, en el X-Ray (`pieza-inteligencia`) y en el cierre.
