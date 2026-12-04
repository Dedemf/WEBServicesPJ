/* Pestaña "Sedes": crear, editar, activar/desactivar y eliminar sedes judiciales (con foto). */
(function () {
  'use strict';
  var dash = document.getElementById('dashboard');
  if (!dash) return;
  var tab = null, panel = null, rows = [], csrf = '', esAdmin = false, page = 1, PER = 6;
  var fotoRecortada = null; // File 1280×720 listo para subir (sale del recortador)

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(id) { return document.getElementById(id); }
  function getCsrf() {
    return fetch('api/csrf.php', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { csrf = j.csrf || ''; esAdmin = !j.user || j.user.role === 'admin'; }).catch(function () {});
  }
  function post(fd) {
    return fetch('api/admin/sedes.php', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf }, body: fd })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Respuesta no válida.' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Error'); return j; });
  }
  function alerta(t, m) { if (window.portalAlert) portalAlert(t, m); else alert(t + ': ' + m); }

  function build() {
    var after = $('tab-equipo');
    if (!after || tab) return;
    tab = document.createElement('button');
    tab.type = 'button'; tab.className = 'admin-tab'; tab.id = 'tab-sedes';
    tab.setAttribute('role', 'tab'); tab.setAttribute('aria-selected', 'false'); tab.textContent = 'Sedes';
    after.parentNode.insertBefore(tab, after.nextSibling);

    panel = document.createElement('div');
    panel.id = 'sedes-panel'; panel.className = 'admin-layout'; panel.hidden = true;
    panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', 'tab-sedes');
    panel.innerHTML =
      '<form id="sede-form" class="editor-card" novalidate><input type="hidden" id="sede-id">' +
      '<div class="editor-heading"><div><span class="eyebrow">SEDES JUDICIALES</span><h2 id="sede-form-title">Nueva sede</h2></div><button type="reset" class="reset-editor" id="sede-clear">Limpiar</button></div>' +
      '<label>Nombre de la sede<input id="sede-name" maxlength="120" required placeholder="Ej. Sede Lamas"></label>' +
      '<label>Dirección<input id="sede-address" maxlength="255" required placeholder="Jr. / Av. y número, referencia"></label>' +
      '<div class="form-row"><label>Distrito<input id="sede-district" maxlength="40" placeholder="Ej. Lamas"></label><label>Provincia<input id="sede-province" maxlength="40" placeholder="Ej. Lamas"></label></div>' +
      '<label>Departamento<input id="sede-department" maxlength="40" value="San Martín"></label>' +
      '<div class="form-row"><label>Horario de atención<input id="sede-hours" maxlength="255" placeholder="Lunes a viernes de 8:00 a. m. a 5:00 p. m."></label><label>Horario de Mesa de Partes<input id="sede-mesa" maxlength="255"></label></div>' +
      '<div class="form-row"><label>Teléfono<input id="sede-phone" maxlength="60" placeholder="(042) 582080"></label><label>Anexo<input id="sede-ext" maxlength="10" inputmode="numeric" placeholder="31001"></label></div>' +
      '<div class="form-row"><label>Oficina del anexo<input id="sede-office" maxlength="120" placeholder="Mesa de Partes"></label><label>Correo (opcional)<input id="sede-email" type="email" maxlength="120"></label></div>' +
      '<label>Enlace del mapa (https://)<input id="sede-map" maxlength="500" placeholder="https://maps.google.com/…"></label>' +
      '<label>Fotografía de la sede<input id="sede-photo" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG o WebP de menos de 5 MB. Podrás encuadrar la portada (16:9) antes de guardar.</small></label>' +
      '<div id="sede-photo-preview" class="image-preview" hidden><div class="photo-list"><div class="photo-preview-card"><img id="sede-photo-img" src="" alt="Vista previa de la fotografía de la sede"></div></div><button type="button" id="sede-photo-adjust">Encuadrar portada</button> <button type="button" id="sede-photo-remove">Quitar fotografía</button></div>' +
      '<label>Leyenda de la foto<input id="sede-caption" maxlength="160" placeholder="Ej. Fachada de la sede"></label>' +
      '<div class="form-row"><label>Orden<input id="sede-order" type="number" min="0" value="0"></label><label>Estado<select id="sede-status"><option value="activo">Activa (visible)</option><option value="inactivo">Inactiva (oculta)</option></select></label></div>' +
      '<button class="button button-red" type="submit">Guardar sede <span>→</span></button><p class="form-error" id="sede-error" role="alert" hidden></p></form>' +
      '<aside class="manage-card"><div class="manage-heading"><div><span class="eyebrow">DIRECTORIO</span><h2>Sedes <span id="sede-count">0</span></h2></div></div>' +
      '<p class="manage-hint">Las sedes activas aparecen en la página Sedes. Desactivar solo las oculta; eliminar las borra definitivamente.</p><div id="sede-list" class="managed-news"></div></aside>';
    dash.appendChild(panel);

    // Un solo manejador en la barra de pestañas: muestra este panel o lo oculta.
    dash.querySelector('.admin-tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.admin-tab');
      if (!b) return;
      if (b === tab) abrir(); else if (!panel.hidden) { panel.hidden = true; tab.classList.remove('active'); tab.setAttribute('aria-selected', 'false'); }
    });
    $('sede-form').addEventListener('submit', guardar);
    $('sede-clear').addEventListener('click', function (e) { e.preventDefault(); limpiar(); });
    $('sede-photo').addEventListener('change', function () {
      var f = this.files && this.files[0]; if (!f) return;
      fotoRecortada = null;
      if (f.size > 5 * 1024 * 1024) { alerta('Foto demasiado grande', 'La foto debe ocupar menos de 5 MB.'); this.value = ''; return; }
      if (!/^image\/(jpeg|png|webp)$/.test(f.type || '')) { alerta('Formato no válido', 'La foto debe ser JPG, PNG o WebP.'); this.value = ''; return; }
      abrirRecorte(f, function () { $('sede-photo').value = ''; });
    });
    $('sede-photo-adjust').addEventListener('click', reencuadrar);
    $('sede-photo-remove').addEventListener('click', function () {
      fotoRecortada = null; $('sede-photo').value = ''; $('sede-photo-img').removeAttribute('src'); $('sede-photo-preview').hidden = true; $('sede-form').dataset.removePhoto = '1';
    });
  }


  /* ---- Recortador de portada: marco 16:9 + zoom + arrastre ---- */
  function abrirRecorte(fuente, alCancelar) {
    if (document.getElementById('crop-modal')) return;
    var box = document.createElement('div');
    box.id = 'crop-modal'; box.className = 'modal-overlay';
    box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-labelledby', 'crop-title');
    box.innerHTML = '<div class="modal-card crop-card crop-card-wide" role="document"><h3 id="crop-title">Encuadrar portada de la sede</h3>' +
      '<div class="crop-view crop-wide" id="crop-view"><img id="crop-img" alt="Vista previa para encuadrar la portada" draggable="false"><div class="crop-frame"></div></div>' +
      '<div class="crop-zoom"><button type="button" data-z="menos" aria-label="Reducir zoom">−</button><input type="range" id="crop-range" min="1" max="3" step="0.05" value="1" aria-label="Nivel de zoom"><button type="button" data-z="mas" aria-label="Aumentar zoom">+</button></div>' +
      '<p class="crop-hint">Arrastra para encuadrar y usa el zoom. Se guardará en formato horizontal 16:9, tal como se ve en la página Sedes.</p>' +
      '<div class="modal-actions"><button type="button" class="button button-outline-dark" data-c="cancel">Cancelar</button><button type="button" class="button button-red" data-c="save">Guardar encuadre</button></div></div>';
    document.body.appendChild(box);
    var view = box.querySelector('#crop-view'), img = box.querySelector('#crop-img'), range = box.querySelector('#crop-range');
    var st = { z: 1, ox: 0, oy: 0, s0: 1, nw: 0, nh: 0 };
    function aplicar() { var k = st.s0 * st.z; img.style.width = st.nw * k + 'px'; img.style.height = st.nh * k + 'px'; img.style.left = st.ox + 'px'; img.style.top = st.oy + 'px'; }
    function limitar() { var k = st.s0 * st.z; st.ox = Math.max(view.clientWidth - st.nw * k, Math.min(0, st.ox)); st.oy = Math.max(view.clientHeight - st.nh * k, Math.min(0, st.oy)); }
    img.onload = function () {
      st.nw = img.naturalWidth; st.nh = img.naturalHeight;
      st.s0 = Math.max(view.clientWidth / st.nw, view.clientHeight / st.nh); st.z = 1; range.value = '1';
      st.ox = (view.clientWidth - st.nw * st.s0) / 2; st.oy = (view.clientHeight - st.nh * st.s0) / 2; aplicar();
    };
    // Orientación EXIF normalizada (fotos de celular) antes de mostrar.
    var url = URL.createObjectURL(fuente);
    if (window.createImageBitmap) {
      createImageBitmap(fuente, { imageOrientation: 'fromImage' }).then(function (bmp) {
        var c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
        if (bmp.close) bmp.close(); img.src = c.toDataURL('image/jpeg', 0.92);
      }).catch(function () { img.src = url; });
    } else { img.src = url; }
    range.addEventListener('input', function () { st.z = Number(range.value) || 1; limitar(); aplicar(); });
    box.querySelectorAll('[data-z]').forEach(function (b) {
      b.addEventListener('click', function () {
        var v = Math.max(1, Math.min(3, (Number(range.value) || 1) + (b.getAttribute('data-z') === 'mas' ? 0.2 : -0.2)));
        range.value = String(Math.round(v * 100) / 100); st.z = v; limitar(); aplicar();
      });
    });
    var drag = null;
    view.addEventListener('pointerdown', function (e) { e.preventDefault(); drag = { x: e.clientX - st.ox, y: e.clientY - st.oy }; try { view.setPointerCapture(e.pointerId); } catch (x) {} });
    view.addEventListener('pointermove', function (e) { if (!drag) return; st.ox = e.clientX - drag.x; st.oy = e.clientY - drag.y; limitar(); aplicar(); });
    ['pointerup', 'pointercancel'].forEach(function (ev) { view.addEventListener(ev, function () { drag = null; }); });
    function cerrar() { URL.revokeObjectURL(url); box.remove(); }
    function cancelar() { cerrar(); if (alCancelar) alCancelar(); }
    box.querySelector('[data-c="cancel"]').addEventListener('click', cancelar);
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') cancelar(); });
    box.querySelector('[data-c="save"]').addEventListener('click', function () {
      var btn = this; btn.disabled = true;
      var OW = 1280, OH = 720, k = st.s0 * st.z, W = view.clientWidth, H = view.clientHeight;
      var cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; var cx = cv.getContext('2d');
      var calidades = [0.88, 0.75, 0.6], qi = 0;
      (function intentar() {
        cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, OW, OH);
        cx.drawImage(img, -st.ox / k, -st.oy / k, W / k, H / k, 0, 0, OW, OH);
        cv.toBlob(function (blob) {
          if (!blob) { btn.disabled = false; alerta('No se pudo encuadrar', 'Inténtalo de nuevo.'); return; }
          if (blob.size > 600 * 1024 && qi < calidades.length - 1) { qi++; intentar(); return; }
          try { fotoRecortada = new File([blob], 'portada-sede.jpg', { type: 'image/jpeg' }); } catch (x) { fotoRecortada = blob; }
          var rd = new FileReader();
          rd.onload = function () { $('sede-photo-img').src = rd.result; $('sede-photo-preview').hidden = false; $('sede-form').dataset.removePhoto = ''; };
          rd.readAsDataURL(blob);
          cerrar();
        }, 'image/jpeg', calidades[qi]);
      })();
    });
    box.querySelector('[data-c="save"]').focus();
  }

  /* Reencuadrar: usa el recorte sin guardar o descarga la foto actual de la sede. */
  function reencuadrar() {
    if (fotoRecortada) { abrirRecorte(fotoRecortada); return; }
    var f = $('sede-photo').files[0]; if (f) { abrirRecorte(f); return; }
    var src = $('sede-photo-img').getAttribute('src'); if (!src) return;
    fetch(src, { credentials: 'same-origin' }).then(function (r) { return r.blob(); })
      .then(function (b) { abrirRecorte(b); }).catch(function () { alerta('No se pudo abrir la foto', 'Inténtalo de nuevo.'); });
  }

  function abrir() {
    document.querySelectorAll('.admin-tab').forEach(function (b) { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
    tab.classList.add('active'); tab.setAttribute('aria-selected', 'true');
    document.querySelectorAll('#dashboard > [role=tabpanel]').forEach(function (p) { if (p !== panel) p.hidden = true; });
    panel.hidden = false;
    getCsrf().then(cargar);
  }

  function cargar() {
    fetch('api/admin/sedes.php?action=listar', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Error'); rows = j.data; pintar(); })
      .catch(function () { $('sede-list').innerHTML = '<p class="manage-hint">No se pudo cargar las sedes.</p>'; });
  }

  function pintar() {
    var box = $('sede-list'); $('sede-count').textContent = rows.length;
    if (!rows.length) { box.innerHTML = '<p class="manage-hint">Aún no hay sedes.</p>'; return; }
    var view = window.AdminFiltro ? AdminFiltro.apply('sedes', 'sede-list', rows, {
      textFn: function (s) { return [s.name, s.address, s.province_district, s.phone].join(' '); },
      statusFn: function (s) { return s.status; },
      catFn: function (s) { var p = String(s.province_district || '').split('·').map(function (x) { return x.trim(); }); return p.length > 1 ? p[1] : (p[0] || ''); },
      onChange: function () { page = 1; pintar(); }
    }) : rows;
    if (!view.length) { box.innerHTML = '<p class="manage-hint">Ninguna sede coincide con la búsqueda.</p>'; return; }
    var pages = Math.max(1, Math.ceil(view.length / PER)); if (page > pages) page = pages;
    var shown = view.slice((page - 1) * PER, page * PER);
    box.innerHTML = shown.map(function (s) {
      var thumb = s.image_url ? '<img src="' + esc(s.image_url) + '" alt="">' : '<span class="managed-thumb">' + esc(String(s.name || 'S').replace(/^Sede\s+/i, '').slice(0, 2).toUpperCase()) + '</span>';
      return '<article class="managed-item"><div>' + thumb + '</div><div><h3>' + esc(s.name) + '</h3><small>' + esc(s.province_district || '') + ' · ' +
        (s.status === 'activo' ? 'Activa' : 'Inactiva') + '</small><div class="managed-actions">' +
        '<button type="button" data-sedit="' + s.id + '">Editar</button>' +
        '<button type="button" data-sstate="' + s.id + '" data-st="' + (s.status === 'activo' ? 'inactivo' : 'activo') + '">' + (s.status === 'activo' ? 'Desactivar' : 'Activar') + '</button>' +
        (esAdmin ? '<button type="button" data-sdel="' + s.id + '">Eliminar</button>' : '') + '</div></div></article>';
    }).join('') + (pages > 1 ? '<div class="pager"><button type="button" data-pg="-1"' + (page <= 1 ? ' disabled' : '') + '>← Anterior</button><span>Página ' + page + ' de ' + pages +
      '</span><button type="button" data-pg="1"' + (page >= pages ? ' disabled' : '') + '>Siguiente →</button></div>' : '');
    box.querySelectorAll('[data-pg]').forEach(function (b) { b.addEventListener('click', function () { page += Number(b.getAttribute('data-pg')); pintar(); }); });
    box.querySelectorAll('[data-sedit]').forEach(function (b) { b.addEventListener('click', function () { editar(b.getAttribute('data-sedit')); }); });
    box.querySelectorAll('[data-sstate]').forEach(function (b) {
      b.addEventListener('click', function () {
        var fd = new FormData(); fd.append('action', 'estado'); fd.append('id', b.getAttribute('data-sstate')); fd.append('status', b.getAttribute('data-st'));
        post(fd).then(cargar).catch(function (e) { alerta('No se pudo actualizar', e.message); });
      });
    });
    box.querySelectorAll('[data-sdel]').forEach(function (b) {
      b.addEventListener('click', function () {
        var ask = window.portalConfirm ? portalConfirm({ title: 'Eliminar sede', message: '¿Eliminar definitivamente esta sede? Se borrará también su foto subida. Esta acción no se puede deshacer.', okText: 'Eliminar definitivamente' }) : Promise.resolve(confirm('¿Eliminar sede?'));
        ask.then(function (ok) {
          if (!ok) return;
          var fd = new FormData(); fd.append('action', 'eliminar'); fd.append('id', b.getAttribute('data-sdel'));
          post(fd).then(cargar).catch(function (e) { alerta('No se pudo eliminar', e.message); });
        });
      });
    });
  }

  function limpiar() {
    fotoRecortada = null;
    $('sede-form').reset(); $('sede-id').value = ''; $('sede-form-title').textContent = 'Nueva sede';
    $('sede-department').value = 'San Martín'; $('sede-photo-preview').hidden = true; $('sede-photo-img').removeAttribute('src');
    $('sede-form').dataset.removePhoto = ''; $('sede-error').hidden = true;
  }

  function editar(id) {
    var s = rows.find(function (x) { return String(x.id) === String(id); }); if (!s) return;
    limpiar();
    var p = String(s.province_district || '').split('·').map(function (x) { return x.trim(); });
    $('sede-id').value = s.id; $('sede-form-title').textContent = 'Editar sede';
    $('sede-name').value = s.name || ''; $('sede-address').value = s.address || '';
    $('sede-district').value = p[0] || ''; $('sede-province').value = p.length > 1 ? p[1] : ''; $('sede-department').value = p.length > 2 ? p[2] : (p.length > 1 ? '' : 'San Martín');
    $('sede-hours').value = s.hours || ''; $('sede-mesa').value = s.mesa_hours || '';
    $('sede-phone').value = s.phone || ''; $('sede-ext').value = s.phone_extension || ''; $('sede-office').value = s.phone_office || '';
    $('sede-email').value = s.email || ''; $('sede-map').value = s.map_url || ''; $('sede-caption').value = s.image_caption || '';
    $('sede-order').value = s.sort_order || 0; $('sede-status').value = s.status || 'activo';
    if (s.image_url) { $('sede-photo-img').src = s.image_url; $('sede-photo-preview').hidden = false; }
    $('sede-form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function guardar(e) {
    e.preventDefault();
    var err = $('sede-error'); err.hidden = true;
    var fd = new FormData();
    fd.append('action', 'guardar'); fd.append('id', $('sede-id').value);
    [['name', 'sede-name'], ['address', 'sede-address'], ['district', 'sede-district'], ['province', 'sede-province'], ['department', 'sede-department'],
      ['hours', 'sede-hours'], ['mesa_hours', 'sede-mesa'], ['phone', 'sede-phone'], ['phone_extension', 'sede-ext'], ['phone_office', 'sede-office'],
      ['email', 'sede-email'], ['map_url', 'sede-map'], ['image_caption', 'sede-caption'], ['sort_order', 'sede-order'], ['status', 'sede-status']
    ].forEach(function (p) { fd.append(p[0], $(p[1]).value.trim()); });
    var f = fotoRecortada || $('sede-photo').files[0]; if (f) fd.append('photo', f, 'portada-sede.jpg');
    if ($('sede-form').dataset.removePhoto === '1') fd.append('remove_photo', '1');
    var btn = $('sede-form').querySelector('button[type=submit]'); btn.disabled = true;
    getCsrf().then(function () { return post(fd); }).then(function () { limpiar(); cargar(); if (window.portalAlert) portalAlert('Sede guardada', 'Los cambios ya se ven en la página Sedes.'); })
      .catch(function (x) { err.textContent = x.message; err.hidden = false; })
      .then(function () { btn.disabled = false; });
  }

  function intentar() { if (!dash.hidden) setTimeout(build, 300); }
  new MutationObserver(intentar).observe(dash, { attributes: true, attributeFilter: ['hidden'] });
  intentar();
})();
