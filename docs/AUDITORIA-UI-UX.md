# Auditoría e implementación UI/UX del portal

Fecha: 9 de octubre de 2026. Alcance: las 12 páginas públicas y administrativas, sus cuatro scripts JavaScript, estilos compartidos y APIs PHP relacionadas.

El proyecto es PHP 8/MySQL con HTML y JavaScript; no contiene Laravel, Blade ni un gestor de dependencias frontend. Se conservaron los cambios locales que ya existían al comenzar. No se editaron credenciales ni `.env`, no se ejecutaron migraciones y no se modificaron estructuras ni datos de negocio.

## 1. Problemas encontrados

| Prioridad | Hallazgo confirmado | Causa |
| --- | --- | --- |
| Alta | Menú móvil que no permanece abierto | Dos listeners alternaban el estado durante el mismo clic. |
| Alta | Ficha de servicio sin renderizar | Expresión regular partida por un salto de línea real, inválida en JavaScript. |
| Alta | Búsqueda de inicio inoperativa | Formulario sin controlador de navegación; el catálogo tampoco leía `q`. |
| Alta | Contenido de servicios interpolado como HTML | Nombre, categoría, descripción y URL sin escape en tarjetas. |
| Alta | Edición de servicios podía cambiar la URL de su ficha | El formulario enviaba el slug vacío y el servidor lo regeneraba a partir del nombre. |
| Alta | JSON escalar o inválido y parámetros tipo array podían provocar errores PHP | Ausencia de validación del cuerpo y del parámetro `action`. |
| Media | Búsquedas de ayuda/sedes con peticiones por pulsación y respuestas fuera de orden | Render ligado a múltiples respuestas independientes. |
| Media | Indicadores recibidos como cadena `"0"` tratados como verdaderos | Conversión con `!!` o comprobación de truthiness. |
| Media | Catálogo vacío reemplazado por servicios de respaldo | La respuesta válida necesitaba al menos un registro. |
| Media | Desbordamiento móvil en Contacto | Márgenes negativos en una fotografía situada fuera del contenedor. |
| Media | Pérdida de foco en filtros de noticias y galerías | Reconstrucción de botones y ausencia de restauración de foco. |
| Media | Fallos individuales de compresión podían detener la carga de fotos | Objetos de error procesados como fotografías. |
| Baja | Enlaces duplicados, referencias ARIA inexistentes y encabezados demasiado altos | Marcado repetido y reglas visuales inconsistentes. |

Los logs disponibles contenían errores simulados de pruebas anteriores y bloqueos de rate limit. No se interpretaron como excepciones funcionales nuevas ni se desactivaron esas protecciones.

## 2. Errores corregidos

Se corrigieron los hallazgos anteriores. El menú tiene un único controlador, cierre con Escape y contención de foco. El buscador lleva el término al catálogo; hay limpieza de filtros en servicios, noticias y sedes. Las fichas vuelven a mostrar requisitos, pasos y contacto. Los enlaces existentes de servicios se conservan al editar; las colisiones se responden como conflicto.

La entrada JSON inválida devuelve 400; los filtros de destacados admiten únicamente 0/1. La fecha de publicación se valida como fecha real, y la fecha inicial del editor usa el calendario local del navegador. Los envíos de servicios, inicio de sesión y creación de usuarios se bloquean durante la petición; noticias ya contaba con ese bloqueo. Las fotos que no pueden procesarse se identifican sin detener las válidas.

## 3. Mejoras visuales

Se incorporó `public/portal-ui.css` a las 12 páginas: ancho útil coherente, encabezados compactos, tarjetas y controles consistentes, contraste de texto, filtros reorganizados, estados vacíos y disposición adaptable. En inicio, los servicios aparecen antes de la galería institucional. El panel comparte el sistema de controles y tarjetas. Se respetan las preferencias de movimiento reducido y el contenido permanece visible si fallan JavaScript o los observadores.

No hay gráficos financieros ni fórmulas de cálculo en estas páginas. Se conservaron los indicadores institucionales existentes.

## 4. Optimizaciones

- Sedes y preguntas frecuentes cargan una vez y filtran localmente; las provincias proceden del conjunto completo de sedes.
- Se eliminó la petición duplicada de contadores de sedes y el listener duplicado del menú.
- Noticias comparte una única promesa de carga durante la búsqueda inicial.
- Se retiraron el falso debounce del catálogo, un clon de input sin uso y el parallax que transformaba contenido durante el scroll.
- Los errores de conexión de servicios/noticias muestran un aviso cuando se usa el respaldo existente.

## 5. Archivos intervenidos en esta auditoría

- Páginas: `public/index.html`, `servicios.html`, `servicio.html`, `sedes.html`, `ayuda.html`, `noticias.html`, `noticia.html`, `nosotros.html`, `contacto.html`, `transparencia.html`, `privacidad.html`, `admin.html`.
- Scripts: `public/app.js`, `public/mejoras.js`, `public/admin.js`, `public/admin-servicios.js`.
- Nuevo sistema visual: `public/portal-ui.css`. Se mantuvo el archivo de estilos previo y sus cambios locales.
- Backend: `config/config.php`, `public/api/auth.php`, `public/api/servicios.php`, `public/api/admin/servicios.php`, `public/api/admin/noticias.php`, `public/api/admin/usuarios.php`.
- Verificación: `tools/audit_checks.py`, `tools/portal-regression.cjs`.
- Evidencias locales, fuera del control de versiones: `storage/audit/inicio-1440.jpg`, `storage/audit/servicios-375.jpg`, `storage/audit/responsive.json`.

## 6. Pruebas y resultados

- Sintaxis: 15 archivos PHP, cuatro scripts JavaScript y dos scripts inline, sin errores.
- Estructura: 12 páginas sin IDs duplicados, referencias `aria-labelledby` ausentes ni recursos locales de marcado inexistentes.
- Regresión: 15 aserciones sobre escape HTML, esquemas de URL, indicadores 0/1, formato de fecha y catálogo vacío; exitosas.
- APIs: siete consultas válidas respondieron 200. Cuatro parámetros inválidos respondieron 400/422. Las tres rutas administrativas consultadas sin sesión respondieron 401. Dos cuerpos JSON inválidos respondieron 400.
- Responsive: 60 comprobaciones de las 12 páginas a 1920, 1440, 1366, 768 y 375 px, sin desbordamiento horizontal del documento y con título principal presente. Se inspeccionaron capturas de escritorio y móvil.
- Interacción real: búsqueda de inicio por casilla, resultado del catálogo y limpieza; menú móvil con Escape; 16 sedes, búsqueda Moyobamba y filtro Rioja; 14 preguntas frecuentes, búsqueda vacía y expansión; ocho noticias y limpieza; apertura/cierre de galería con restauración del foco.
- `git diff --check`: sin errores de whitespace; Git emitió advertencias normales sobre conversión LF/CRLF.

Ejecutar: `python tools/audit_checks.py` y `node tools/portal-regression.cjs`. El primer comando necesita acceso HTTP al servidor local; no ejecuta migraciones ni operaciones administrativas de escritura.

## 7. Pendientes y límites

- No se probó crear, editar o archivar datos reales desde una sesión administrativa, ni cambiar contraseñas o subir fotografías al servidor. Los cambios de esos flujos se verificaron por inspección y sintaxis; requieren una cuenta de pruebas y registros desechables para una validación completa sin afectar información real.
- La ausencia de desbordamiento no equivale a una certificación completa de accesibilidad; no se ejecutó un lector de pantalla ni una auditoría automatizada de contraste de todos los componentes.
- No se verificó la disponibilidad ni vigencia de plataformas externas o información institucional publicada. No se cambiaron sus datos.
- No existe una suite automatizada previa ni un proceso de compilación en este proyecto. Las verificaciones añadidas cubren el alcance indicado; no se afirma que el sistema completo esté libre de errores.
