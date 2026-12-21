# Catálogo AXEL Detailing

La web consume un único catálogo CSV. La plantilla inicial ya incluye **222 productos**: 152 de Toxic, extraídos de `PRECIOS SIN IVA`, y 70 de Vonix/Laffitte/Fullcar. Las filas originales de ambas marcas quedan juntas y el campo `origen` permite reconocer la lista de procedencia.

## Cómo editarlo

En Google Sheets, cada fila es un producto visible. Para agregar uno, agregá una fila; para quitarlo de la web, borrá su fila. Editá título, categoría, precio, descuento, descripción e imagen en esa misma fila. No hay activación mayorista ni otra lista de publicación.

Columnas: `id`, `categoria`, `titulo`, `marca`, `precio`, `precio_anterior`, `descuento`, `descripcion`, `imagen`, `activo`, `origen`, `formato`, `precio_alternativo`, `detalle_alternativo`.

- `precio` es el precio publicado de la lista y se carga como número, sin `$` ni separadores.
- `precio_anterior` y `descuento` son opcionales; `precio` sigue siendo el valor final a mostrar.
- Las tres filas de Vonix/Laffitte/Fullcar que traían precio alternativo en columna C mantienen el precio principal de pack y el precio por unidad en `precio_alternativo`.
- Las filas actuales de proveedores no tienen foto asignada. La tienda muestra una placa neutral hasta que se agregue una URL pública en `imagen`. Las fotos de `AXE/fotos` se usan en la presentación del negocio, no como fotos de producto.
- En Toxic, `origen` deja claro que la pestaña fuente se llama `PRECIOS SIN IVA`.

## Conectar la hoja

1. Importá `data/productos.csv` en Google Sheets.
2. Publicá esa hoja como CSV desde **Archivo → Compartir → Publicar en la web**.
3. Pegá el enlace CSV en `DATA_URL`, al inicio de `js/store.js`.

La página agrupa los productos por categoría. La conexión actual es de lectura pública: los cambios del Sheet se reflejan en la web al recargarla.

## Datos del negocio

- Eduardo Muñiz 874, Ituzaingó.
- Lun–sáb 09:00–13:00 y 15:00–19:00; dom 09:00–13:00.
- Pagos informados: efectivo y transferencia.
- Carpeta compartida de fotos: https://drive.google.com/drive/folders/10DJ6OMA_kMLTevxN_owluiyMKN-KuhvG
