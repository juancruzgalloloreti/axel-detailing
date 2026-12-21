# AXEL Detailing

Sitio estático de la tienda AXEL Detailing. El catálogo se obtiene desde la hoja pública de Google Sheets configurada en `js/store.js`.

## Desarrollo local

Serví esta carpeta desde un servidor local (por ejemplo, `npx serve .`) para que el navegador pueda cargar el CSV. Abrir `index.html` directamente como archivo bloquea la lectura del catálogo.

## Publicación

El workflow de GitHub Actions publica el sitio en GitHub Pages en cada push a `main`.

Catálogo editable: `Catalogo-AXEL-para-Sheets.xlsx` y `data/productos.csv`. Guía: `GUIA-CATALOGO.md`.
