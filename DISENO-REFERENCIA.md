# Diseño basado en pag2.png

## Ajuste de unificación y cierre

Detalle de noticias actualizado: título, categoría y fecha preceden a la galería. La galería muestra la foto completa, miniaturas verticales en escritorio y horizontales en móvil, contador, controles de anterior/siguiente y ampliación. Debajo, el contenido y el video ocupan dos columnas; en móvil se apilan. Si no hay video, desaparece su contenedor y el texto ocupa todo el ancho. Si no hay fotos, no se genera una galería vacía. Se conservan el contenido y las imágenes publicados.

Se probaron LAMAS (seis fotos y video) y una noticia institucional con dos fotos y sin video a 1440, 768 y 375 px. Ningún caso tuvo desbordamiento horizontal. Se comprobaron selección de miniatura, siguiente foto, contador, ampliación y cierre con Escape; el reproductor de YouTube cargó su interfaz. Pasaron 34 aserciones de regresión, incluidas ocho nuevas del detalle multimedia. Evidencia: `storage/audit/noticia-galeria-video-1440.png` y `storage/audit/noticia-media-responsive.json`.

Actualización de gestión editorial: el panel ofrece tres opciones excluyentes: fuera de portada, principal (una tarjeta grande) y secundaria (hasta tres tarjetas pequeñas). Se reutiliza la columna `noticias.featured`: 0=fuera, 1=secundaria, 2=principal. No se requiere migración ni se modificaron las noticias existentes; para configurar la grande se debe editar la noticia elegida y marcar Principal. Las secundarias se ordenan por fecha. Si no hay una principal seleccionada, las secundarias conservan su formato compacto.

El servidor valida cada posición, excluye la noticia editada del límite y permite elegir un reemplazo del mismo tipo. La desactivación del reemplazo y el guardado se ejecutan en una transacción protegida por un bloqueo MySQL para evitar que dos publicaciones excedan el cupo. Un fallo revierte la desactivación. La opción fuera de portada sigue apareciendo en Noticias y no se añade automáticamente al inicio. Los lotes posteriores de fotografías conservan el identificador de la publicación.

Verificación: 26 aserciones JavaScript (incluyendo orden, cuatro tarjetas, exclusión de fuera de portada y payload de principal/secundaria/reemplazo) y 15 comprobaciones de MySQL con tablas temporales que ocultan las reales durante la prueba. Se comprobó el selector a ancho normal y 375 px, sin desbordamiento. `storage/audit/selector-portada-noticias.png` muestra una previsualización del componente extraído del panel; no se inició sesión ni se publicó contenido real durante las pruebas. La previsualización temporal se eliminó al terminar.

Actualización de altura: las nueve cabeceras interiores comparten 20 rem (320 px con tamaño de texto normal) en escritorio/tablet y 26 rem (416 px) en móvil. Las estadísticas de Nosotros, Sedes y Contacto se trasladaron a una franja independiente debajo del título. Se midieron nueve páginas a 1440, 940 y 375 px (27 combinaciones): alturas iguales por ancho, textos completos y sin desbordamiento horizontal. Evidencia: `storage/audit/cabeceras-alturas.json`, `cabeceras-altura-nosotros.png` y `cabeceras-altura-servicios.png`.

Se unificaron los encabezados HTML de las páginas públicas, conservando el enlace activo de cada página. Nosotros, sedes, contacto, servicios, ayuda y noticias usan ahora la misma cabecera con fotografía, degradado granate, título serif y colores institucionales. Se creó `public/assets/portal-icons.svg` con símbolos de documento, sobre, personas, mazo, búsqueda, documento protegido, libro y ubicación; las tarjetas del catálogo y los accesos rápidos los reutilizan.

El cierre de inicio se sustituyó por una tarjeta clara de atención con acceso a contacto y sedes. El pie común tiene menor espaciado, logo más pequeño y menos texto repetido. Se actualizaron los recursos a `20261009-unified2`.

La validación adicional recorrió siete páginas a 1440 y 375 px, sin desbordamientos horizontales; comprobó abrir/cerrar el menú móvil con Escape y buscar «expedientes» desde inicio. Pasó el auditor completo de código, estructura y API. Las capturas de esta revisión sí pudieron guardarse: `storage/audit/cierre-unificado-1440.png` y `storage/audit/cabecera-servicios-unificada.png`. Las medidas están en `storage/audit/cabeceras-unificadas.json`. Estas evidencias corresponden al ajuste más reciente.

Fecha: 9 de octubre de 2026.

## Implementación

La referencia visual se adaptó a las 12 páginas del portal: inicio, servicios, ficha de servicio, sedes, ayuda, noticias, detalle de noticia, nosotros, contacto, transparencia, privacidad y administración.

La portada integra la fotografía real de la sede con un degradado, buscador visible, tres acciones y cuatro accesos rápidos. Los servicios usan tarjetas uniformes, iconos SVG y enlaces a la ficha y al servicio oficial. La banda de orientación tiene cuatro rutas institucionales. Las noticias muestran una publicación destacada y tres filas complementarias, respetando el contenido publicado. La galería conserva cuatro fotografías reales. Las páginas públicas comparten un pie con información institucional, servicios y atención; administración conserva sus controles con la misma paleta y componentes.

Los estilos comunes están en `public/portal-ui.css`. Se actualizaron las versiones de recursos en las 12 páginas para evitar conservar el diseño anterior en caché. No se modificaron datos de negocio ni credenciales durante este rediseño.

## Imagen generada

Modo: herramienta integrada de generación de imágenes de Codex. Una generación nueva; no se alteraron las fotografías documentales.

Archivo usado: `public/assets/orientacion-justice-v1.webp`, 2172 × 724 px, 57 136 bytes. El PNG generado se convirtió a WebP para reducir el peso. Su función es un fondo decorativo simbólico con balanza de justicia, con espacio oscuro para el texto.

Prompt exacto:

> Use case: stylized-concept. Asset type: wide decorative background for the orientation banner of a Peruvian judicial services website. Generate a refined cinematic editorial still life, panoramic 3:1 composition. Dark burgundy and wine red monochrome palette (#641722, #4b121b), subtle warm brass highlights. On the far right, elegant antique brass scales of justice on a dark marble surface, softly lit, with a faint architectural colonnade behind them. Left two thirds must be quiet, very dark burgundy negative space for white website copy, no objects and no bright highlights there. Restrained institutional aesthetic, realistic materials, soft atmosphere, understated detail. This is symbolic artwork, not a real courthouse or documentary photograph. No people, no logos, no lettering, no text, no watermark. Save as a production website background.

## Verificación

- Se recorrieron las 12 rutas con anchos 1920, 1440, 1366, 768 y 375 px: 60 combinaciones. Se corrigió el desbordamiento de los accesos rápidos a 768 px; todas quedaron sin desbordamiento horizontal del documento.
- Se inspeccionaron visualmente portada, servicios, banda de orientación, noticias y galería en escritorio durante la implementación.
- Pasaron las comprobaciones estructurales de las 12 páginas, sintaxis de 15 archivos PHP, cuatro scripts JavaScript y dos scripts inline, y las validaciones API del auditor reutilizable.
- Tras el tratamiento de fotografías ausentes, volvió a pasar la sintaxis de `app.js` y las 15 aserciones de `tools/portal-regression.cjs`.
- Se corrigieron espacios entre las palabras de títulos con saltos de línea para su lectura accesible.

La herramienta del navegador agotó el plazo de la revisión automática de permisos al guardar la captura final; no se adjunta una captura antigua como evidencia del nuevo diseño. La comprobación DOM de la portada sí confirmó los títulos y el aviso de fotografía ausente antes de ese fallo. No se completó una nueva interacción móvil de menú/buscador al cierre; esas funciones se habían comprobado en la auditoría anterior y sus manejadores se conservaron.

## Archivo original pendiente

La noticia `n20261009190059d333e3` apunta a `public/uploads/noticias/811ef61413bbb9d46f6ae57c.jpg`, que no existe en el proyecto. Las tarjetas y la galería principal muestran «Fotografía no disponible» cuando falla una imagen y recuperan su presentación cuando carga otra fotografía. La ampliación se desactiva para una fotografía ausente. Se conserva la ruta original; recuperar la foto requiere subir nuevamente el archivo real.

El CRUD autenticado de administración no se ejercitó con datos reales. Su comprobación continúa limitada a estructura, presentación y respuestas sin autenticación.
