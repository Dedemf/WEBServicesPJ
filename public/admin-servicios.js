/* Admin Servicios v1: CRUD catálogo (usa api/admin/servicios.php, requiere admin o editor) */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var csrf='';
function headers(){var h={'Accept':'application/json'};if(csrf)h['X-CSRF-Token']=csrf;return h}
function getCsrf(){return fetch('api/csrf.php',{credentials:'same-origin',headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){csrf=j.csrf||''}).catch(function(){})}
var cats=[], rows=[], svcPage=1;var SVC_PER_PAGE=6;
function catName(id){var c=cats.find(function(x){return String(x.id)===String(id)});return c?c.name:'—'}
function render(){
  var box=document.getElementById('services-list'); if(!box)return;
  document.getElementById('service-count').textContent=rows.length;
  if(!rows.length){box.innerHTML='<p class="manage-hint">Sin servicios.</p>';return}
  var all=rows,view=all;
  if(window.AdminFiltro)view=AdminFiltro.apply('svc','services-list',all,{textFn:function(s){return [s.name,s.summary,s.category_name,s.status].join(' ')},statusFn:function(s){return s.status},catFn:function(s){return s.category_name||''},onChange:function(){svcPage=1;render()}});
  if(!view.length){box.innerHTML='<p class="manage-hint">Ningún servicio coincide con la búsqueda.</p>';return}
  var pages=Math.max(1,Math.ceil(view.length/SVC_PER_PAGE));
  if(svcPage>pages)svcPage=pages;
  var shown=view.slice((svcPage-1)*SVC_PER_PAGE,svcPage*SVC_PER_PAGE);
  box.innerHTML=shown.map(function(s){
    return '<article class="managed-item svc-item"><div><span class="managed-thumb">'+esc((s.icon||'CSJ').slice(0,3).toUpperCase())+'</span></div>'
    +'<div><h3>'+esc(s.name)+'</h3><small>'+esc(s.category_name||'')+' · '+esc(s.status)+' · orden '+esc(s.sort_order)+'</small>'
    +'<div class="managed-actions"><button type="button" data-sedit="'+s.id+'">Editar</button>'
    +'<button type="button" data-sstate="'+s.id+'" data-st="'+(s.status==='activo'?'inactivo':'activo')+'">'+(s.status==='activo'?'Despublicar':'Publicar')+'</button></div></div></article>';
  }).join('')
  +(pages>1?'<div class="pager"><button type="button" data-spg="prev"'+(svcPage<=1?' disabled':'')+'>← Anterior</button><span>Página '+svcPage+' de '+pages+'</span><button type="button" data-spg="next"'+(svcPage>=pages?' disabled':'')+'>Siguiente →</button></div>':'');
  box.querySelectorAll('[data-spg]').forEach(function(b){b.addEventListener('click',function(){svcPage+=b.getAttribute('data-spg')==='next'?1:-1;render()})});
  box.querySelectorAll('[data-sedit]').forEach(function(b){b.addEventListener('click',function(){editSvc(b.getAttribute('data-sedit'))})});
  box.querySelectorAll('[data-sstate]').forEach(function(b){b.addEventListener('click',function(){setState(b.getAttribute('data-sstate'),b.getAttribute('data-st'))})});
}
function load(){
  return fetch('api/admin/servicios.php?action=listar',{credentials:'same-origin',headers:headers()}).then(function(r){return r.json()}).then(function(j){
    if(!j.ok)throw new Error(j.error||'Error');
    rows=j.data||[]; cats=j.categorias||[];svcPage=1;
    var sel=document.getElementById('svc-category');
    sel.innerHTML=cats.map(function(c){return '<option value="'+c.id+'">'+esc(c.name)+'</option>'}).join('');
    render();
  }).catch(function(e){
    if(e&&e.status===401&&typeof showLoginView==='function'){showLoginView('Tu sesión expiró o se cerró. Inicia sesión de nuevo.');return}
    var box=document.getElementById('services-list');if(box)box.innerHTML='<p class="form-error">'+esc(e.message)+'</p>'});
}
function editSvc(id){
  var s=rows.find(function(x){return String(x.id)===String(id)}); if(!s)return;
  document.getElementById('svc-id').value=s.id;
  document.getElementById('svc-name').value=s.name||'';
  document.getElementById('svc-summary').value=s.summary||'';
  document.getElementById('svc-desc').value=s.description||'';
  document.getElementById('svc-category').value=s.category_id;
  document.getElementById('svc-url').value=s.url||'';
  document.getElementById('svc-icon').value=s.icon||'grid';
  document.getElementById('svc-order').value=s.sort_order||0;
  document.getElementById('svc-featured').checked=!!+s.featured;
  document.getElementById('svc-status').value=s.status||'inactivo';
  document.getElementById('svc-req').value=s.requisitos||'';
  document.getElementById('svc-steps').value=s.pasos||'';
  document.getElementById('svc-hours').value=s.horario||'';
  document.getElementById('svc-contact').value=s.contacto||'';
  document.getElementById('svc-form-title').textContent='Editar servicio';
  document.getElementById('service-form').scrollIntoView({behavior:'smooth'});
}
function setState(id,st){
  var fd=new FormData();fd.append('action','estado');fd.append('id',id);fd.append('status',st);
  fetch('api/admin/servicios.php',{method:'POST',credentials:'same-origin',headers:headers(),body:fd}).then(function(r){return r.json()}).then(function(j){
    if(!j.ok)throw new Error(j.error||'Error');load();
  }).catch(function(e){portalAlert('No se pudo actualizar',e.message)});
}
function init(){
  var tab=document.getElementById('tab-services'); if(!tab)return;
  tab.addEventListener('click',function(){
    document.querySelectorAll('.admin-tab').forEach(function(b){b.classList.remove('active');b.setAttribute('aria-selected','false')});
    tab.classList.add('active');tab.setAttribute('aria-selected','true');
    document.getElementById('news-panel').hidden=true;
    document.getElementById('users-panel').hidden=true;
    var eqp=document.getElementById('equipo-panel');if(eqp)eqp.hidden=true;
    var teq=document.getElementById('tab-equipo');if(teq){teq.classList.remove('active');teq.setAttribute('aria-selected','false')}
    document.getElementById('services-panel').hidden=false;
    getCsrf().then(load);
  });
  document.getElementById('svc-clear').addEventListener('click',function(e){e.preventDefault();
    document.getElementById('service-form').reset();document.getElementById('svc-id').value='';
    document.getElementById('svc-form-title').textContent='Nuevo servicio';});
  document.getElementById('service-form').addEventListener('submit',function(e){
    e.preventDefault();
    var button=e.currentTarget.querySelector('button[type="submit"]');
    if(button.disabled)return;
    button.disabled=true;
    var err=document.getElementById('svc-error');err.hidden=true;
    var fd=new FormData();
    fd.append('action','guardar');
    ['id','name','summary','description','category_id','url','icon','sort_order','status','requisitos','pasos','horario','contacto'].forEach(function(k){
      var map={id:'svc-id',name:'svc-name',summary:'svc-summary',description:'svc-desc',category_id:'svc-category',url:'svc-url',icon:'svc-icon',sort_order:'svc-order',status:'svc-status',requisitos:'svc-req',pasos:'svc-steps',horario:'svc-hours',contacto:'svc-contact'};
      fd.append(k==='category_id'?'category_id':k, document.getElementById(map[k]).value);
    });
    var current=rows.find(function(s){return String(s.id)===document.getElementById('svc-id').value});
    fd.append('link_type',current?current.link_type:'externo');
    fd.append('featured',document.getElementById('svc-featured').checked?'1':'0');
    fd.append('slug',current?current.slug:'');
    fetch('api/admin/servicios.php',{method:'POST',credentials:'same-origin',headers:headers(),body:fd}).then(function(r){return r.json()}).then(function(j){
      if(!j.ok)throw new Error(j.error||'Error');
      document.getElementById('service-form').reset();document.getElementById('svc-id').value='';
      document.getElementById('svc-form-title').textContent='Nuevo servicio';load();
    }).catch(function(ex){err.textContent=ex.message;err.hidden=false}).finally(function(){button.disabled=false});
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
