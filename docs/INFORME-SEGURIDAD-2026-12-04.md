# Informe de seguridad · Portal de Servicios Judiciales (CSJ San Martín)

Fecha: 2026-12-04 · Alcance: código del repositorio, historial de git, entorno local y despliegue en Railway
(`https://pj-servicios-judiciales.up.railway.app`). Solo se revisó lo que aplica al proyecto.

## Resumen

No se encontraron secretos filtrados ni vulnerabilidades críticas abiertas. Las protecciones se probaron
con peticiones reales (no solo lectura de código). Hay 3 puntos pendientes de bajo riesgo, listados al final.

## Resultados por punto

| # | Punto | Resultado | Cómo se comprobó |
|---|-------|-----------|------------------|
| 1 | Autenticación | **OK** | Sesión en servidor, cookie `CorteSecureSession`, cambio de clave obligatorio en el primer ingreso, cierre por inactividad (30 min). |
| 2 | Claves de API en el navegador | **OK** | Búsqueda de claves/tokens en todo el JS/HTML público: 0 resultados. El "modo local" de `admin.js` está fijo en `false`. |
| 3 | Base de datos protegida | **OK** | En producción la app usa `csjsm_app` (privilegios solo sobre su base, no `root`) y el código se niega a arrancar con `root`/sin clave. MySQL no tiene proxy público. |
| 4 | HTTPS forzado | **OK** | `http://` responde 301 a `https://`; `Strict-Transport-Security: max-age=31536000`. |
| 5 | Contraseñas con hash | **OK** | Usuarios existentes con bcrypt (`$2y$`, 60 caracteres); las nuevas con Argon2. Nunca se guarda texto plano. |
| 6 | Validación en servidor | **OK** | Correo, URL `https://`, anexo numérico, longitudes y estados validados en PHP (probado con valores inválidos: rechazados). |
| 7 | XSS | **OK** | Se guardó una sede con `"><img onerror=…>` y `<script>`: se muestra como texto, no se ejecuta nada. CSP con `script-src 'self'`. |
| 8 | Registro de actividad sospechosa | **OK** | Tabla `auditoria` (pestaña Actividad), `intentos_acceso` y eventos de seguridad (`csrf_denegado`, etc.). |
| 9 | Rutas de admin blindadas | **OK** | 7 endpoints admin responden 401 sin sesión (GET y POST). Usuarios, auditoría y respaldo exigen rol admin. |
| 10 | Consultas parametrizadas | **OK** | Revisadas todas las consultas con variables interpoladas: solo contienen fragmentos internos (columnas fijas, `?` generados, identificadores de `SHOW TABLES`). Inyección en `?q=` probada sin efecto. |
| 11 | Variables de entorno | **OK** | Producción: `APP_ENV`, `APP_URL`, `DB_*`, `SESSION_TIMEOUT`, `TRUSTED_PROXIES`. Las variables temporales (`DB_ROOT_*`, `BOOTSTRAP_ADMIN_PASS`, `IMPORT_CONTENIDO`) se borraron tras usarse. `.env` nunca se versiona ni se sirve (403). |
| 12 | Límite de peticiones | **OK** | Probado: 5 peticiones/min permitidas, la 6.ª devuelve "Demasiadas solicitudes". Bloqueo de login tras 5 fallos en 10 min por IP **y** por usuario (probado con IP de documentación). |
| 13 | CORS restringido | **OK** | Sin cabeceras `Access-Control-Allow-*`; `OPTIONS` desde origen ajeno → 403. |
| 14 | Cabeceras de seguridad | **OK** | CSP, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP/CORP. Sin `X-Powered-By` en producción. |
| 15 | Cookies de sesión | **OK** | `Secure; HttpOnly; SameSite=Lax`. |
| 16 | CSRF | **OK** | Token por sesión en cabecera `X-CSRF-Token` + comprobación de origen. Probado: sin token → 403; con token y origen ajeno → "Origen no autorizado". |
| 17 | Enlaces de recuperación | **No aplica** | El portal no tiene recuperación de contraseña por enlace; las claves las restablece un administrador. |
| 18 | Subidas de archivos | **OK + mejorado** | Probado: un `.php` disfrazado de `.jpg` y un archivo de 6 MB se rechazan. Solo JPG/PNG/WebP reales ≤5 MB y ≤16 MP; se re-codifican (se pierde EXIF). `uploads/` no ejecuta scripts. **Mejora hecha hoy:** el servidor reduce a 1920 px y recomprime (JPEG 82 / WebP 80). |
| 19 | Precios y pagos | **No aplica** | El portal no procesa pagos ni precios. |
| 20 | Modo debug en producción | **OK** | `display_errors=Off`, errores devueltos como JSON genérico sin rutas ni trazas. |
| 21 | Dependencias vulnerables / sin uso | **OK** | Única dependencia: Leaflet 1.9.4 (versión estable vigente). No hay `composer.json` ni `package.json`. Imagen base `php:8.3-apache`. |
| 22 | Archivos expuestos | **OK** | 34 rutas probadas en producción (`.env`, `.git`, `config/`, `database/`, `docker/`, `*.sql`, respaldos…): todas 403/404; sin listado de directorios. |
| 23 | Secretos en el historial de git | **OK** | Escaneadas todas las ramas con 9 patrones (claves AWS/Google/Stripe/GitHub, `DB_PASS=`, claves privadas, etc.): 0 coincidencias. `.env` nunca se versionó. |
| 24 | Que no se muestren secretos | **OK** | Los mensajes de error no incluyen credenciales; el respaldo es solo para admin y exige token. |

## Correcciones hechas en esta revisión

- `APP_URL` de producción actualizado al dominio real (el login fallaba con "Origen no autorizado").
- Servidor: reducción a 1920 px y recompresión de toda imagen subida (`config/uploads.php`).
- Despliegue: usuario MySQL propio sin privilegios globales, variables temporales retiradas, regla HTTPS detrás del proxy de Railway.
- Sedes sin foto ya no muestran un recuadro vacío.

## Pendiente / recomendaciones

1. **Cambiar la contraseña inicial del administrador** (se compartió por chat; el sistema ya obliga el cambio al entrar).
2. **Confirmar la IP real de los visitantes en producción.** `TRUSTED_PROXIES=100.64.0.0/10` es una suposición sobre la red de Railway; si no coincide, el límite de intentos se aplicaría a la IP del proxy. Se comprueba mirando la IP en la pestaña Actividad tras iniciar sesión.
3. **Historial de git:** `tools/cloudflared.exe` (54 MB) se versionó una vez. No es un secreto, pero engorda el repositorio; reescribir el historial solo si el peso importa.
4. Opcional: eliminar `'unsafe-inline'` de `style-src` en la CSP (requiere mover estilos en línea a archivos) y añadir doble factor al administrador.
