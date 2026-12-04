/* Vista "listado + Añadir": cada sección muestra su lista y el editor se abre en un panel lateral. */
(function () {
  'use strict';
  var dash = document.getElementById('dashboard');
  if (!dash) return;

  var SECCIONES = [
    { panel: 'news-panel', form: 'news-form', clear: 'clear-form', add: 'Añadir noticia', list: 'managed-news', edit: '[data-edit]' },
    { panel: 'services-panel', form: 'service-form', clear: 'svc-clear', add: 'Añadir servicio', list: 'services-list', edit: '[data-sedit]' },
    { panel: 'equipo-panel', form: 'team-form', clear: 'team-clear', add: 'Añadir integrante', list: 'team-list', edit: '[data-tedit]' },
    { panel: 'sedes-panel', form: 'sede-form', clear: 'sede-clear', add: 'Añadir sede', list: 'sede-list', edit: '[data-sedit]' },
    { panel: 'users-panel', form: 'user-form', clear: 'clear-user-form', add: 'Añadir usuario', list: 'users-list', edit: '[data-edit-user]' }
  ];
  var backdrop = null, abierto = null, limpiando = false, tsEditar = 0;

  function getBackdrop() {
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.className = 'editor-backdrop'; backdrop.hidden = true;
    backdrop.addEventListener('click', cerrar);
    document.body.appendChild(backdrop);
    return backdrop;
  }
  function abrir(sec) {
    var panel = document.getElementById(sec.panel), form = document.getElementById(sec.form);
    if (!panel || !form) return;
    if (abierto && abierto !== sec) cerrar();
    abierto = sec; panel.classList.add('editor-open'); getBackdrop().hidden = false;
    document.body.classList.add('editor-lock');
    form.scrollTop = 0;
    var first = form.querySelector('input:not([type=hidden]):not([type=file]):not([type=radio]):not([type=checkbox]),textarea,select');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) {} }, 120);
  }
  function cerrar() {
    if (!abierto) return;
    var panel = document.getElementById(abierto.panel);
    if (panel) panel.classList.remove('editor-open');
    abierto = null; if (backdrop) backdrop.hidden = true;
    document.body.classList.remove('editor-lock');
  }

  function preparar(sec) {
    var panel = document.getElementById(sec.panel), form = document.getElementById(sec.form);
    if (!panel || !form || panel.dataset.listado) return;
    panel.dataset.listado = '1'; panel.classList.add('listado');

    // Botón "Añadir" junto al título de la lista
    var head = panel.querySelector('.manage-heading');
    if (head) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'button button-red btn-add'; b.innerHTML = '<span aria-hidden="true">+</span> ' + sec.add;
      b.addEventListener('click', function () {
        var c = document.getElementById(sec.clear);
        limpiando = true; if (c) c.click(); setTimeout(function () { limpiando = false; }, 80);
        abrir(sec);
      });
      head.appendChild(b);
    }
    // Botón de cierre dentro del editor
    var eh = form.querySelector('.editor-heading');
    if (eh && !eh.querySelector('.editor-close')) {
      var x = document.createElement('button');
      x.type = 'button'; x.className = 'editor-close'; x.setAttribute('aria-label', 'Cerrar editor'); x.innerHTML = '&times;';
      x.addEventListener('click', cerrar);
      eh.appendChild(x);
    }
    // "Editar" en la lista abre el editor (el módulo ya llenó el formulario)
    var list = document.getElementById(sec.list);
    if (list) {
      // En captura (antes que el módulo): "Editar" suele reiniciar el formulario antes de llenarlo.
      list.addEventListener('click', function (e) { if (e.target.closest(sec.edit)) tsEditar = Date.now(); }, true);
      list.addEventListener('click', function (e) {
        if (e.target.closest(sec.edit)) setTimeout(function () { abrir(sec); }, 30);
      });
    }
    // Tras guardar, los módulos reinician el formulario: se cierra el panel (salvo "Limpiar").
    form.addEventListener('reset', function () {
      if (limpiando || Date.now() - tsEditar < 800) return;
      setTimeout(function () { if (abierto === sec && !document.activeElement.classList.contains('reset-editor')) cerrar(); }, 50);
    });
    var clearBtn = document.getElementById(sec.clear);
    if (clearBtn) clearBtn.addEventListener('click', function () { limpiando = true; setTimeout(function () { limpiando = false; }, 120); }, true);
  }

  function todo() { SECCIONES.forEach(preparar); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && abierto && !document.getElementById('crop-modal')) cerrar(); });
  new MutationObserver(todo).observe(dash, { childList: true });
  new MutationObserver(function () { if (!dash.hidden) setTimeout(todo, 400); }).observe(dash, { attributes: true, attributeFilter: ['hidden'] });
  // Cambiar de sección cierra el editor abierto
  dash.addEventListener('click', function (e) { if (e.target.closest('.admin-tab')) cerrar(); });
  todo();
})();
