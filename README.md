# Portal de Servicios Judiciales · CSJ San Martín

Portal institucional con frontend HTML/CSS/JS y backend PHP 8 + MySQL
(`public/` raíz web con `api/`; `config/`, `database/` y `.env` privados).

## Estructura

```
WEBServicesPJ/
├── public/            # RAÍZ WEB: páginas, assets, api/, uploads/
│   ├── api/           # Endpoints públicos (noticias, servicios, sedes, faqs, equipo, ajustes, auth, csrf)
│   ├── api/admin/     # Endpoints de gestión (noticias, servicios, usuarios, equipo)
│   └── uploads/       # Fotos subidas (noticias/, equipo/) + .htaccess que bloquea scripts
├── config/            # SIEMPRE fuera del alcance web en producción
├── database/          # migrate.php + migraciones/*.sql + crear-admin.php (borrar tras instalar)
├── docs/              # Documentación de trabajo (diseño, auditorías, prompt original)
├── tools/             # Verificaciones (audit_checks.py, regresiones) + túnel local
├── .env               # Credenciales locales (NUNCA al repo ni a public_html)
├── DEPLOY-cpanel.md   # Guía de despliegue
└── docs/SEGURIDAD.md  # Modelo de seguridad y respuesta a incidentes
```

## Desarrollo local con Laragon

1. Inicia Laragon (Apache + MySQL).
2. Crea y actualiza la BD siempre con el migrador (vale para BD nueva o existente):
   `php database/migrate.php`
   Tablas en español: `usuarios`, `categorias`, `servicios`, `noticias`,
   `sedes`, `preguntas_frecuentes`, `ajustes_sitio`, `auditoria`, `equipo`, etc.
   Cada cambio versionado va en `database/migraciones/` y se aplica una vez.
3. Copia `.env.example` a `.env` (nunca se sube al repo).
4. Crea el admin inicial: `php database/crear-admin.php`.

## Trabajo en equipo con Git

1. `git pull` → `php database/migrate.php` → trabajar → commit → `git push`.
2. La estructura de BD viaja con el código (migraciones).

## Panel de gestión (`admin.html`)

Pestañas (requieren login; **Usuarios** solo admin):

- **Noticias:** crear/editar/archivar, fotos por lotes (JPG/PNG/WebP ≤5 MB c/u),
  video YouTube, posición en portada. La subida corre en **segundo plano** con
  toast de progreso; si sales a mitad, el panel pide confirmación.
- **Servicios:** catálogo (nombre, resumen, URL oficial https, categoría, estado).
- **Equipo:** integrantes de Nosotros con **foto recortable 3:4** (zoom + arrastre,
  compresión a ~500 KB), nombre, cargo y área. Se agrupan por área en Nosotros.
  *Archivar* oculta; *Eliminar* borra registro + foto definitivamente.
- **Usuarios:** crear/desactivar cuentas de editor o administrador.

## Páginas

- `index.html`: portada + accesos rápidos a plataformas oficiales del PJ.
- `servicios.html` / `servicio.html`: catálogo y ficha por servicio.
- `sedes.html`: directorio + mapa OpenStreetMap con coordenadas oficiales.
- `nosotros.html`: reseña, Presidencia y equipo dinámico por áreas.
- `noticias.html` / `noticia.html`: archivo y ficha con galería + video.
- `ayuda.html`, `contacto.html`, `transparencia.html`, `privacidad.html`.

## Verificaciones

- `python tools/audit_checks.py` — páginas, sintaxis PHP/JS, endpoints (debe dar `errors: []`).
- `php tools/origin-regression.php` — control de orígenes permitidos.
- `php tools/news-placement-regression.php` — portada de noticias.

## Despliegue y seguridad

Ver `DEPLOY-cpanel.md` (qué subir y qué NO) y `docs/SEGURIDAD.md`
(modelo anti-jaqueo, cabeceras, checklist y qué hacer si hay incidente).

## Enlaces oficiales

- [Portal de la Corte](https://www.gob.pe/es/csjsanmartin)
- [Funcionarios](https://www.gob.pe/institucion/csjsanmartin/funcionarios)
- [Sedes](https://www.gob.pe/institucion/csjsanmartin/sedes)
- [Noticias](https://www.gob.pe/institucion/csjsanmartin/noticias)
- Mesa de Partes: `https://sgd.pj.gob.pe/mpea/inicio` ·
  Casilla: `https://casillas.pj.gob.pe/sinoe/login.xhtml` ·
  CEJ: `https://cej.pj.gob.pe/cej/forms/busquedaform.html` ·
  Remates: `https://remaju.pj.gob.pe`
