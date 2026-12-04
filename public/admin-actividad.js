/* Pestaña "Actividad" (solo administradores): registro de movimientos y respaldo de la base de datos. */
(function () {
  'use strict';
  var dash = document.getElementById('dashboard');
  if (!dash) return;
  var tab = null, panel = null, pagina = 1, timer = null, filtros = { q: '', entidad: '', accion: '' };

  var ACCION = { login: 'Inició sesión', logout: 'Cerró sesión', crear: 'Creó', actualizar: 'Actualizó', guardar: 'Guardó', eliminar: 'Eliminó',
    estado: 'Cambió estado de', clave: 'Cambió la clave de', desactivar: 'Desactivó', 'agregar-fotos': 'Agregó fotos a', 'quitar-destacado': 'Quitó de portada', respaldo: 'Descargó respaldo' };
  var ENTIDAD = { noticias: 'noticia', servicios: 'servicio', equipo: 'integrante del equipo', usuarios: 'usuario', sistema: 'la base de datos' };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fecha(s) {
    var m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(s || '');
    return m ? m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4] + ':' + m[5] : (s || '');
  }
  function detalle(raw) {
    if (!raw) return '';
    var d; try { d = typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return ''; }
    if (!d || typeof d !== 'object') return '';
    var out = [];
    Object.keys(d).slice(0, 4).forEach(function (k) {
      var v = d[k];
      if (v == null || typeof v === 'object') return;
      var t = String(v); out.push(k + ': ' + (t.length > 40 ? t.slice(0, 40) + '…' : t));
    });
    return out.join(' · ');
  }

  function build() {
    var users = document.getElementById('tab-users');
    if (!users || users.hidden) return false;
    if (tab) return true;
    tab = document.createElement('button');
    tab.type = 'button'; tab.className = 'admin-tab'; tab.id = 'tab-actividad';
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.textContent = 'Actividad';
    users.parentNode.insertBefore(tab, users.nextSibling);

    panel = document.createElement('div');
    panel.id = 'actividad-panel'; panel.className = 'act-panel'; panel.hidden = true;
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'tab-actividad');
    panel.innerHTML =
      '<section class="manage-card act-backup"><div class="manage-heading"><div><span class="eyebrow">SEGURIDAD</span><h2>Respaldo de la base de datos</h2></div></div>' +
      '<p class="manage-hint">Descarga un archivo <b>.sql</b> con el contenido del portal. Las cuentas y los registros de seguridad se excluyen del respaldo web.</p>' +
      '<div class="act-backup-row"><button type="button" class="button button-red" id="act-backup-btn">Descargar respaldo</button><span id="act-backup-msg" class="act-msg" role="status"></span></div></section>' +
      '<section class="manage-card"><div class="manage-heading"><div><span class="eyebrow">REGISTRO</span><h2>Actividad reciente <span id="act-total">0</span></h2></div></div>' +
      '<p id="act-security" class="manage-hint" role="status"></p>' +
      '<div class="filter-bar"><input type="search" id="act-q" class="filter-q" placeholder="Buscar usuario, acción o IP…" aria-label="Buscar en la actividad" autocomplete="off">' +
      '<select id="act-entidad" aria-label="Filtrar por sección"><option value="">Todas las secciones</option></select>' +
      '<select id="act-accion" aria-label="Filtrar por acción"><option value="">Todas las acciones</option></select></div>' +
      '<div id="act-list" class="act-list" aria-live="polite"></div></section>';
    dash.appendChild(panel);

    dash.querySelector('.admin-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.admin-tab');
      if (!b) return;
      if (b === tab) abrir(); else if (!panel.hidden) { panel.hidden = true; tab.classList.remove('active'); tab.setAttribute('aria-selected', 'false'); }
    });
    panel.querySelector('#act-q').addEventListener('input', function (e) {
      filtros.q = e.target.value; clearTimeout(timer); timer = setTimeout(function () { pagina = 1; cargar(); }, 250);
    });
    panel.querySelector('#act-entidad').addEventListener('change', function (e) { filtros.entidad = e.target.value; pagina = 1; cargar(); });
    panel.querySelector('#act-accion').addEventListener('change', function (e) { filtros.accion = e.target.value; pagina = 1; cargar(); });
    panel.querySelector('#act-backup-btn').addEventListener('click', respaldar);
    setInterval(function () {
      if (!panel.hidden && !document.hidden) cargar();
    }, 60000);
    return true;
  }

  function abrir() {
    document.querySelectorAll('.admin-tab').forEach(function (b) { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active'); tab.setAttribute('aria-selected', 'true');
    document.querySelectorAll('#dashboard > [role=tabpanel]').forEach(function (p) { if (p !== panel) p.hidden = true; });
    panel.hidden = false;
    cargar();
  }

  function fillSelect(sel, values, labels) {
    var cur = sel.value, first = sel.options[0].outerHTML;
    sel.innerHTML = first + values.map(function (v) { return '<option value="' + esc(v) + '">' + esc(labels[v] ? labels[v].replace(/^./, function (c) { return c.toUpperCase(); }) : v) + '</option>'; }).join('');
    sel.value = values.indexOf(cur) >= 0 ? cur : '';
  }

  function cargar() {
    var box = panel.querySelector('#act-list');
    var u = 'api/admin/auditoria.php?action=listar&pagina=' + pagina + '&q=' + encodeURIComponent(filtros.q) +
      '&entidad=' + encodeURIComponent(filtros.entidad) + '&accion=' + encodeURIComponent(filtros.accion);
    fetch(u, { credentials: 'same-origin' }).then(function (r) { return r.json().catch(function () { return null; }); }).then(function (d) {
      if (!d || d.ok === false) { box.innerHTML = '<p class="manage-hint">No se pudo cargar la actividad.</p>'; return; }
      panel.querySelector('#act-total').textContent = d.total;
      var security = panel.querySelector('#act-security');
      security.textContent = d.seguridad
        ? 'Últimos 15 minutos: ' + Number(d.seguridad.fallos) + ' accesos fallidos. Orígenes con ' + Number(d.seguridad.umbral) + ' o más fallos: ' + Number(d.seguridad.origenes) + '.'
        : '';
      fillSelect(panel.querySelector('#act-entidad'), d.entidades || [], ENTIDAD);
      fillSelect(panel.querySelector('#act-accion'), d.acciones || [], ACCION);
      if (!d.data.length) { box.innerHTML = '<p class="manage-hint">No hay movimientos que coincidan.</p>'; return; }
      box.innerHTML = d.data.map(function (a) {
        var quien = a.display_name || a.username || 'Sistema';
        var que = (ACCION[a.action] || a.action) + (ENTIDAD[a.entity] && a.action !== 'login' && a.action !== 'logout' && a.action !== 'respaldo' ? ' ' + ENTIDAD[a.entity] + (a.entity_id ? ' #' + a.entity_id : '') : (a.action === 'respaldo' ? '' : ''));
        var det = detalle(a.details);
        return '<article class="act-item"><span class="act-dot" aria-hidden="true"></span><div><p><b>' + esc(quien) + '</b> ' + esc(que) + '</p>' +
          '<small>' + esc(fecha(a.created_at)) + (a.ip ? ' · ' + esc(a.ip) : '') + (det ? ' · ' + esc(det) : '') + '</small></div></article>';
      }).join('') + (d.paginas > 1 ?
        '<div class="pager"><button type="button" data-pg="-1"' + (pagina <= 1 ? ' disabled' : '') + '>← Anterior</button><span>Página ' + pagina + ' de ' + d.paginas +
        '</span><button type="button" data-pg="1"' + (pagina >= d.paginas ? ' disabled' : '') + '>Siguiente →</button></div>' : '');
      box.querySelectorAll('[data-pg]').forEach(function (b) {
        b.addEventListener('click', function () { pagina += Number(b.getAttribute('data-pg')); cargar(); });
      });
    }).catch(function () { box.innerHTML = '<p class="manage-hint">Sin conexión con el servidor.</p>'; });
  }

  function respaldar() {
    var btn = panel.querySelector('#act-backup-btn'), msg = panel.querySelector('#act-backup-msg');
    btn.disabled = true; msg.textContent = 'Generando respaldo…';
    fetch('api/csrf.php', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) {
      var fd = new FormData(); fd.append('action', 'descargar');
      return fetch('api/admin/respaldo.php', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': j.csrf || '' }, body: fd });
    }).then(function (r) {
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (e) { throw new Error(e.error || 'Error ' + r.status); });
      var cd = r.headers.get('Content-Disposition') || '', m = /filename="([^"]+)"/.exec(cd);
      return r.blob().then(function (b) { return { b: b, name: m ? m[1] : 'respaldo-csjsm.sql' }; });
    }).then(function (x) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(x.b); a.download = x.name;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      msg.textContent = 'Listo: ' + x.name + ' (' + Math.max(1, Math.round(x.b.size / 1024)) + ' KB)';
      pagina = 1; cargar();
    }).catch(function (e) { msg.textContent = 'No se pudo generar el respaldo: ' + e.message; })
      .then(function () { btn.disabled = false; });
  }

  function intentar() { if (!dash.hidden) setTimeout(build, 400); }
  new MutationObserver(intentar).observe(dash, { attributes: true, attributeFilter: ['hidden'] });
  intentar();
  // El botón de usuarios puede mostrarse un instante después del login.
  var u = document.getElementById('tab-users');
  if (u) new MutationObserver(build).observe(u, { attributes: true, attributeFilter: ['hidden'] });
})();
