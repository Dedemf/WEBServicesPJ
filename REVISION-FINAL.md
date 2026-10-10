# Revisión final de móvil y PC

## Ajuste adicional del inicio móvil

La portada móvil integra ahora la fotografía en el fondo con degradados, conservando la composición y los colores de escritorio. Se retiró la foto separada que alargaba el primer bloque. El buscador usa una indicación corta y legible, la acción principal ocupa una fila y las dos complementarias comparten otra. Los accesos rápidos mantienen dos columnas y los ocho servicios de inicio usan una cuadrícula de dos columnas con títulos completos, resúmenes de tres líneas y acceso a las fichas y plataformas oficiales. Los cambios de disposición se limitan al inicio en pantallas pequeñas.

Se comprobaron 320, 360, 375, 430, 600, 768, 1366 y 1920 px, sin desbordamiento horizontal ni contenido de botones fuera de su ancho. Evidencias: `storage/audit/inicio-movil-redisenado.png` y `storage/audit/inicio-movil-responsive.json`.

Fecha: 9 de octubre de 2026.

Se revisaron las 12 páginas en anchos de 1920, 1366, 940, 768, 375 y 320 px: 72 combinaciones. No se detectaron desbordamientos horizontales ni contenido de cabecera fuera de su bloque. El panel contiene un título de acceso y otro de gestión, de los que solo uno es visible según la sesión. Tras los ajustes se repitieron las 24 combinaciones de 375 y 320 px: sin desbordamientos, títulos visibles únicos y cabeceras completas.

## Correcciones

- Controles de galería, filtros, acciones y enlaces del pie con áreas táctiles de 44 px en móvil. Texto de formularios a 16 px en pantallas pequeñas.
- Enlace de salto al contenido en el detalle de noticias.
- El menú no altera el bloqueo del fondo de una galería ampliada cuando se cambia de tamaño de pantalla y ya estaba cerrado.
- Enlace telefónico de Sedes corregido a `tel:+5142582080`, igual al resto del portal.
- Dos preguntas y respuestas exactamente duplicadas se muestran una sola vez en Ayuda. Se conservan registros con respuestas diferentes y no se modifica la base de datos.

## Comprobaciones funcionales

Abrir/cerrar el menú móvil con Escape; buscar expedientes desde inicio y limpiar filtros; buscar Lamas en Sedes y restaurar las 16 sedes; buscar LAMAS en Noticias; buscar expediente en Ayuda y desplegar su respuesta. Se comprobaron navegación de galería, contador, ampliación, cierre con Escape y cambio a PC con el diálogo abierto: el fondo siguió bloqueado y recuperó su desplazamiento al cerrar.

Las 34 aserciones JavaScript pasan. El auditor verifica la estructura de 12 páginas, sintaxis de PHP y JavaScript, API públicas, rechazo de parámetros inválidos y protección de administración sin sesión. Las reglas de una noticia principal y tres secundarias ya se habían comprobado con 15 pruebas en tablas temporales, sin modificar noticias reales.

La revisión visual se hizo en el navegador integrado. No se ejercitó un dispositivo físico ni una sesión autenticada del panel con publicación real; se mantuvo su validación de componentes, código y reglas de servidor. No se publicaron ni archivaron noticias durante esta revisión.

Evidencias: `storage/audit/revision-final-responsive.json`, `storage/audit/revision-final-pc.png` y `storage/audit/revision-final-movil.png`.
