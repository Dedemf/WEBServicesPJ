# Seguridad del portal · CSJ San Martín

Documento vivo del modelo anti-jaqueo: qué protege, cómo y qué hacer si algo falla.
Última revisión: 2026-10-14.

## 1. Superficie expuesta

| Zona | Acceso | Protección |
|---|---|---|
| Páginas y APIs públicas (`api/*.php` GET) | Abierto, solo lectura | Prepared statements, validación de parámetros, rate-limit 60/min |
| Panel (`admin.html` + `api/admin/*`) | Login + rol | Sesión HttpOnly/SameSite, CSRF, origen exacto, rate-limit 30/min |
| Login (`api/auth.php`) | Abierto | 10 intentos/5 min + bloqueo 5 fallos/10 min (IP y usuario), respuesta genérica + tiempo constante |
| Subidas (`uploads/`) | Solo editores vía API | MIME real + imagen válida + re-encode GD + EXIF enderezado + nombres aleatorios + `.htaccess` anti-scripts |
| Archivos privados (`config/`, `.env`, `database/`) | Nunca web | Fuera de `public_html` + `.htaccess` + `FilesMatch` denegado |

## 2. Capas activas

1. **HTTPS + HSTS** (AutoSSL en producción, redirect 301 en `.htaccess`).
2. **CSP**: `script-src 'self'` (cero inline JS), `frame-src` solo YouTube +
   OpenStreetMap + Google Embed (mapas), `object-src 'none'`,
   `frame-ancestors 'self'`, `upgrade-insecure-requests`.
3. **Cabeceras**: `X-Content-Type-Options`, `X-Frame-Options SAMEORIGIN`,
   `Referrer-Policy`, `Permissions-Policy`, `COOP/CORP same-origin`.
4. **Sesiones**: `use_strict_mode`, solo cookies, `HttpOnly`, `SameSite=Lax`,
   `Secure` con HTTPS, inactividad 30 min, tope absoluto 12 h, regeneración cada
   15 min, cierre si cambia el User-Agent.
5. **CSRF**: token por sesión en `X-CSRF-Token` + verificación de `Origin` exacta
   (también en logout); diálogos del panel son modales propios, nunca nativos.
6. **Rate-limit en MySQL** (tabla `rate_limit`, contador INT, atómico) con `429 + Retry-After`.
7. **BD**: usuario web con solo `SELECT, INSERT, UPDATE, DELETE`; migraciones con
   usuario deploy separado; sin acceso remoto (solo `localhost`).
8. **Subidas**: re-encode con GD (mata EXIF/scripts), cuota de disco,
   `is_uploaded_file`, tope anti image-bomb 40 MP, `chmod 644`.
   El borrado definitivo de equipo (registro + foto) es solo admin.
9. **XSS**: todo el frontend escapa (`escapeHtml`/`esc`) + `safeLink` (solo http/https);
   backend solo acepta YouTube embed y URLs `https://`.
10. **Errores**: en producción nunca se exponen detalles (500 genérico + log privado).
11. **Auditoría**: tabla `auditoria` (quién/qué/cuándo/IP) + `intentos_acceso`.
12. **Claves temporales**: las que crea un admin exigen cambio en el siguiente
    login (bandera `must_change_password` + aviso bloqueante en el panel).

## 3. Lo que NO protege (límites honestos)

- Phishing o PC infectado de un editor (usar 2FA cuando exista + claves de 16+).
- Contraseñas débiles compartidas por chat (entregarlas en persona o gestor).
- El túnel temporal `trycloudflare` (rota URL y expone Laragon: no usar para público).
- Borrado/daño por un editor legítimo (lo cubren backups + auditoría).

## 4. Checklist antes de publicar

- [ ] `config/`, `database/`, `.env`, `.git/`, `tools/`, `storage/` fuera de `public_html` (probar 403/404)
- [ ] `.env` con `APP_ENV=production`, `APP_URL` definitiva, permisos 440
- [ ] SSL activo + HSTS + CSP verificados (securityheaders.com ≥ A)
- [ ] Usuario MySQL web mínimo + backups diarios probados (restaurar 1 vez)
- [ ] Login: 5 fallos bloquean 10 min; CSRF sin token da 403; `crear-admin.php` borrado
- [ ] Subir `shell.php.jpg` es rechazado; fotos >5 MB rechazadas
- [ ] `audit_checks.py` en verde

## 5. Si sospechas hackeo

1. **Congela**: cambia claves de admin, pon `APP_ENV=production`, revisa `auditoria`
   (acciones raras) e `intentos_acceso` (oleadas de fallos).
2. **Revisa archivos**: `uploads/` (archivos no-imagen), últimas modificaciones,
   usuarios nuevos en `usuarios`, contenido cambiado.
3. **Restaura**: BD + `uploads/` del backup anterior al incidente; rota `DB_PASS`.
4. **Registra**: guarda logs (`storage/logs/`) y anota hora, síntomas y acciones.
5. **Avisa**: al área de informática institucional antes de volver a publicar.

## 6. Rutina mensual (30 min)

- Revisar `auditoria` e `intentos_acceso` (picos).
- Probar 1 restauración de backup.
- Rotar claves si hubo rotación de personal.
- Correr `audit_checks.py` + revisar este documento.
