/* Resumen del panel: tarjetas con totales (noticias, servicios, equipo, usuarios). Solo lectura. */
(function () {
  'use strict';
  var dash = document.getElementById('dashboard');
  if (!dash) return;
  var box = null;

  // Mueve el usuario y "Cerrar sesión" a la cabecera del panel (arriba a la derecha).
  function moverUsuario() {
    var u = dash.querySelector('.dashboard-user');
    var inner = document.querySelector('.admin-header-inner');
    var back = inner && inner.querySelector('.admin-back');
    if (u && inner && back) { inner.insertBefore(u, back); inner.classList.add('has-user'); }
  }

  function get(url) {
    return fetch(url, { credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return null; }); })
      .then(function (d) { return d && d.ok !== false && Array.isArray(d.data) ? d.data : null; })
      .catch(function () { return null; });
  }
  function count(list, fn) { return list.filter(fn).length; }
  function activo(x) { return !x.status || x.status === 'activo'; }

  function card(title, big, lines, tabId) {
    var a = document.createElement('button');
    a.type = 'button';
    a.className = 'sum-card';
    a.setAttribute('data-go', tabId);
    a.innerHTML = '<span class="sum-title"></span><b class="sum-big"></b><span class="sum-lines"></span>';
    a.querySelector('.sum-title').textContent = title;
    a.querySelector('.sum-big').textContent = big;
    a.querySelector('.sum-lines').textContent = lines;
    return a;
  }

  function ensureBox() {
    if (box) return box;
    var tabs = dash.querySelector('.admin-tabs');
    if (!tabs) return null;
    box = document.createElement('section');
    box.className = 'sum-grid';
    box.setAttribute('aria-label', 'Resumen del contenido');
    box.addEventListener('click', function (e) {
      var c = e.target.closest('[data-go]');
      if (!c) return;
      var t = document.getElementById(c.getAttribute('data-go'));
      if (t) t.click();
    });
    tabs.parentNode.insertBefore(box, tabs);
    return box;
  }

  function load() {
    if (dash.hidden) return;
    moverUsuario();
    var b = ensureBox();
    if (!b) return;
    var isAdmin = !!document.getElementById('tab-users') && !document.getElementById('tab-users').hidden;
    Promise.all([
      get('api/admin/noticias.php?action=listar'),
      get('api/admin/servicios.php?action=listar'),
      get('api/admin/equipo.php?action=listar'),
      isAdmin ? get('api/admin/usuarios.php?action=listar') : Promise.resolve(null),
      get('api/admin/sedes.php?action=listar')
    ]).then(function (r) {
      var n = r[0], s = r[1], e = r[2], u = r[3], sd = r[4];
      function badge(id, v) { var t = document.getElementById(id); if (t) t.setAttribute('data-count', String(v)); }
      b.textContent = '';
      if (n) {
        var act = n.filter(activo);
        badge('tab-news', act.length);
        b.appendChild(card('Noticias', String(act.length), count(n, function (x) { return Number(x.featured) > 0 && activo(x); }) + ' en portada · ' + count(n, function (x) { return !activo(x); }) + ' archivadas', 'tab-news'));
      }
      if (s) {
        badge('tab-services', count(s, activo));
        b.appendChild(card('Servicios', String(count(s, activo)), 'de ' + s.length + ' en el catálogo · ' + count(s, function (x) { return !x.url || x.url === ''; }) + ' sin URL', 'tab-services'));
      }
      if (e) {
        badge('tab-equipo', count(e, activo));
        b.appendChild(card('Equipo', String(count(e, activo)), 'integrantes visibles en Nosotros', 'tab-equipo'));
      }
      if (sd) {
        badge('tab-sedes', count(sd, activo));
        b.appendChild(card('Sedes', String(count(sd, activo)), 'de ' + sd.length + ' registradas · ' + count(sd, function (x) { return !x.image_url; }) + ' sin foto', 'tab-sedes'));
      }
      if (u) {
        badge('tab-users', count(u, activo));
        b.appendChild(card('Usuarios', String(count(u, activo)), count(u, function (x) { return x.role === 'admin' && activo(x); }) + ' administradores activos', 'tab-users'));
      }
    });
  }

  // Cargar al mostrarse el panel y refrescar al volver a las pestañas o a la ventana.
  new MutationObserver(function(){moverUsuario();setTimeout(load,1500)}).observe(dash, { attributes: true, attributeFilter: ['hidden'] });
  dash.addEventListener('click', function (e) {
    if (e.target.closest('.admin-tab')) setTimeout(load, 600);
  });
  window.addEventListener('focus', load);
  moverUsuario();
  setTimeout(load, 1500);
})();
