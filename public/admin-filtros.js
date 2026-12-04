/* Buscador y filtros (texto, estado, categoría) para las listas del panel. */
(function () {
  'use strict';
  var state = {};

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function mount(key, boxId, onChange) {
    var box = document.getElementById(boxId);
    if (!box) return null;
    var st = state[key] = { q: '', estado: '', cat: '', bar: null, catSel: null, info: null, onChange: onChange };
    var bar = document.createElement('div');
    bar.className = 'filter-bar';
    bar.setAttribute('role', 'search');
    bar.innerHTML =
      '<input type="search" class="filter-q" placeholder="Buscar…" aria-label="Buscar" autocomplete="off">' +
      '<select class="filter-estado" aria-label="Filtrar por estado">' +
      '<option value="">Todos los estados</option><option value="activo">Solo activos</option><option value="otros">Inactivos / archivados</option></select>' +
      '<select class="filter-cat" aria-label="Filtrar por categoría" hidden><option value="">Todas las categorías</option></select>' +
      '<button type="button" class="filter-clear" hidden>Limpiar</button>' +
      '<span class="filter-info" aria-live="polite"></span>';
    box.parentNode.insertBefore(bar, box);
    st.bar = bar;
    st.catSel = bar.querySelector('.filter-cat');
    st.info = bar.querySelector('.filter-info');
    var timer = null;
    function fire() { st.onChange && st.onChange(); }
    bar.querySelector('.filter-q').addEventListener('input', function (e) {
      st.q = e.target.value;
      clearTimeout(timer); timer = setTimeout(fire, 200);
    });
    bar.querySelector('.filter-estado').addEventListener('change', function (e) { st.estado = e.target.value; fire(); });
    st.catSel.addEventListener('change', function (e) { st.cat = e.target.value; fire(); });
    bar.querySelector('.filter-clear').addEventListener('click', function () {
      st.q = ''; st.estado = ''; st.cat = '';
      bar.querySelector('.filter-q').value = '';
      bar.querySelector('.filter-estado').value = '';
      st.catSel.value = '';
      fire();
    });
    return st;
  }

  /* opts: {textFn(item)->string, statusFn(item)->string, catFn(item)->string, onChange} */
  function apply(key, boxId, list, opts) {
    var st = state[key] || mount(key, boxId, opts.onChange);
    if (!st) return list;
    st.onChange = opts.onChange;

    if (opts.catFn) {
      var cats = [];
      list.forEach(function (x) { var c = opts.catFn(x); if (c && cats.indexOf(c) < 0) cats.push(c); });
      cats.sort();
      var cur = st.cat;
      st.catSel.innerHTML = '<option value="">Todas las categorías</option>' +
        cats.map(function (c) { return '<option>' + c.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>'; }).join('');
      st.catSel.value = cats.indexOf(cur) >= 0 ? cur : '';
      st.cat = st.catSel.value;
      st.catSel.hidden = cats.length < 2;
    }

    var q = norm(st.q).trim();
    var out = list.filter(function (x) {
      if (q && norm(opts.textFn(x)).indexOf(q) < 0) return false;
      if (st.estado) {
        var activo = (opts.statusFn ? opts.statusFn(x) : 'activo') === 'activo';
        if (st.estado === 'activo' && !activo) return false;
        if (st.estado === 'otros' && activo) return false;
      }
      if (st.cat && opts.catFn && opts.catFn(x) !== st.cat) return false;
      return true;
    });
    var filtrando = !!(q || st.estado || st.cat);
    st.bar.querySelector('.filter-clear').hidden = !filtrando;
    st.info.textContent = filtrando ? out.length + ' de ' + list.length : '';
    return out;
  }

  function empty(filtered, total) { return total > 0 && filtered === 0; }

  window.AdminFiltro = { apply: apply, empty: empty };
})();
