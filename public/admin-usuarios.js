/* Edición de usuarios: botón "Editar" en la lista (nombre, usuario, rol, estado y clave opcional). */
(function () {
  'use strict';
  var list = document.getElementById('users-list');
  var form = document.getElementById('user-form');
  if (!list || !form) return;
  var cache = [], csrf = '';

  function $(id) { return document.getElementById(id); }
  function alerta(t, m) { if (window.portalAlert) portalAlert(t, m); else alert(t + ': ' + m); }
  function getCsrf() {
    return fetch('api/csrf.php', { credentials: 'same-origin' }).then(function (r) { return r.json(); }).then(function (j) { csrf = j.csrf || ''; });
  }
  function post(fd) {
    return fetch('api/admin/usuarios.php', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf }, body: fd })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Respuesta no válida.' }; }); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'Error'); return j; });
  }
  function recargarLista() {
    // renderUsers es interna de admin.js: se vuelve a pedir con un clic en la pestaña.
    var t = $('tab-users'); if (t) t.click();
  }

  // Campo "Estado" (solo visible al editar) y ayuda de la contraseña.
  var estadoLabel = document.createElement('label');
  estadoLabel.id = 'user-status-wrap'; estadoLabel.hidden = true;
  estadoLabel.innerHTML = 'Estado<select id="user-status"><option value="activo">Activo</option><option value="inactivo">Desactivado</option></select>';
  $('user-role').parentNode.insertAdjacentElement('afterend', estadoLabel);
  var passInput = $('new-user-password'), passLabel = passInput.closest('label');
  var passHint = passLabel.querySelector('small');
  var passText = passLabel.firstChild;

  function modoEdicion(on) {
    $('user-form-title').textContent = on ? 'Editar usuario' : 'Crear usuario';
    $('save-user-button').firstChild.textContent = on ? 'Guardar cambios ' : 'Crear usuario ';
    estadoLabel.hidden = !on;
    passInput.required = !on;
    passInput.placeholder = on ? 'Déjala vacía para no cambiarla' : 'Al menos 10 caracteres';
    if (passText && passText.nodeType === 3) passText.nodeValue = on ? 'Nueva contraseña (opcional)' : 'Contraseña inicial';
    if (passHint) passHint.hidden = on;
    if (!on) { $('user-edit-id').value = ''; $('user-status').value = 'activo'; }
  }

  function editar(id) {
    var u = cache.find(function (x) { return String(x.id) === String(id); });
    if (!u) return;
    form.reset();
    $('user-edit-id').value = u.id;
    $('user-name').value = u.display_name || '';
    $('new-username').value = u.username || '';
    $('user-role').value = u.role;
    modoEdicion(true);
    $('user-status').value = u.status;
    $('user-error').hidden = true;
    form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // En modo edición se intercepta el envío (antes que el manejador que crea usuarios).
  form.addEventListener('submit', function (e) {
    var id = $('user-edit-id').value;
    if (!id) return;
    e.preventDefault(); e.stopImmediatePropagation();
    var err = $('user-error'); err.hidden = true;
    var pass = passInput.value;
    if (pass && pass.length < 10) { err.textContent = 'La contraseña debe tener al menos 10 caracteres.'; err.hidden = false; return; }
    var fd = new FormData();
    fd.append('action', 'actualizar'); fd.append('id', id);
    fd.append('name', $('user-name').value.trim()); fd.append('username', $('new-username').value.trim().toLowerCase());
    fd.append('role', $('user-role').value); fd.append('status', $('user-status').value);
    var btn = $('save-user-button'); btn.disabled = true;
    getCsrf().then(function () { return post(fd); }).then(function () {
      if (!pass) return null;
      var f2 = new FormData(); f2.append('action', 'clave'); f2.append('id', id); f2.append('password', pass);
      return post(f2);
    }).then(function () {
      form.reset(); modoEdicion(false); recargarLista();
      alerta('Usuario actualizado', pass ? 'Se guardaron los cambios y la nueva contraseña.' : 'Se guardaron los cambios.');
    }).catch(function (x) { err.textContent = x.message; err.hidden = false; })
      .then(function () { btn.disabled = false; });
  }, true);

  $('clear-user-form').addEventListener('click', function () { modoEdicion(false); });

  // Agrega "Editar" a cada usuario cada vez que se vuelve a dibujar la lista.
  function inyectar() {
    list.querySelectorAll('.user-item').forEach(function (it, i) {
      var acciones = it.querySelector('.managed-actions');
      if (!acciones || acciones.querySelector('[data-edit-user]') || !cache[i]) return;
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = 'Editar'; b.setAttribute('data-edit-user', cache[i].id);
      b.addEventListener('click', function () { editar(cache[i].id); });
      acciones.insertBefore(b, acciones.firstChild);
    });
  }
  function refrescar() {
    fetch('api/admin/usuarios.php?action=listar', { credentials: 'same-origin' }).then(function (r) { return r.json(); })
      .then(function (j) { if (j.ok) { cache = j.data; inyectar(); } }).catch(function () {});
  }
  var busy = false;
  new MutationObserver(function () {
    if (busy) return; busy = true;
    // Los usuarios se listan en el mismo orden que devuelve la API.
    refrescar(); setTimeout(function () { busy = false; }, 300);
  }).observe(list, { childList: true });
  refrescar();
})();
