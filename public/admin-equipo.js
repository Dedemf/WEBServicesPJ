/* Admin Equipo v1: CRUD integrantes (usa api/admin/equipo.php, requiere admin o editor) */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var csrf='';
var esAdmin=true; // se confirma con la sesión; por defecto se muestra y el servidor manda
function headers(){var h={'Accept':'application/json'};if(csrf)h['X-CSRF-Token']=csrf;return h}
function getCsrf(){return fetch('api/csrf.php',{credentials:'same-origin',headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){csrf=j.csrf||'';esAdmin=!j.user||j.user.role==='admin'}).catch(function(){})}
var rows=[];
var fotoRecortada=null; // File cuadrado (600px) listo para subir, sale del recortador
var ultimoBlob=null; // Último recorte (para reajustar sin pasar por el servidor)
function panels(){return ['news-panel','services-panel','users-panel','equipo-panel']}
function showPanel(id,tab){
  document.querySelectorAll('.admin-tab').forEach(function(b){b.classList.remove('active');b.setAttribute('aria-selected','false')});
  tab.classList.add('active');tab.setAttribute('aria-selected','true');
  panels().forEach(function(p){document.getElementById(p).hidden=(p!==id)});
}
function fotoActual(){return document.getElementById('team-photo-img').getAttribute('data-src')||''}
function pintarPreview(src){
  var box=document.getElementById('team-photo-preview'),img=document.getElementById('team-photo-img');
  if(src){img.src=src;img.setAttribute('data-src',src);box.hidden=false}
  else{img.removeAttribute('src');img.setAttribute('data-src','');box.hidden=true}
}
function render(){
  var box=document.getElementById('team-list'); if(!box)return;
  document.getElementById('team-count').textContent=rows.length;
  if(!rows.length){box.innerHTML='<p class="manage-hint">Aún no hay integrantes. Agrega el primero desde el formulario.</p>';return}
  var view=rows;
  if(window.AdminFiltro)view=AdminFiltro.apply('team','team-list',rows,{textFn:function(m){return [m.name,m.role,m.area].join(' ')},statusFn:function(m){return m.status},catFn:function(m){return m.area||''},onChange:render});
  if(!view.length){box.innerHTML='<p class="manage-hint">Ningún integrante coincide con la búsqueda.</p>';return}
  box.innerHTML=view.map(function(m){
    var thumb=m.photo?'<img src="'+esc(m.photo)+'" alt="">':'<span class="managed-thumb">'+esc((m.name||'CSJ').slice(0,1).toUpperCase())+'</span>';
    return '<article class="managed-item"><div>'+thumb+'</div>'
    +'<div><h3>'+esc(m.name)+'</h3><small>'+esc(m.role)+' · '+esc(m.area)+' · '+(m.status==='activo'?'Activo':'Inactivo')+'</small>'
    +'<div class="managed-actions"><button type="button" data-tedit="'+m.id+'">Editar</button>'
    +'<button type="button" data-tarch="'+m.id+'">Archivar</button>'
    +(esAdmin?'<button type="button" data-tdel="'+m.id+'">Eliminar</button>':'')+'</div></div></article>';
  }).join('');
  box.querySelectorAll('[data-tedit]').forEach(function(b){b.addEventListener('click',function(){editMember(b.getAttribute('data-tedit'))})});
  box.querySelectorAll('[data-tdel]').forEach(function(b){b.addEventListener('click',function(){
    portalConfirm({title:'Eliminar integrante',message:'¿Eliminar definitivamente a este integrante? Se borrará su foto de todos los registros. Esta acción no se puede deshacer.',okText:'Eliminar definitivamente'}).then(function(ok){
      if(!ok)return;
      var fd=new FormData();fd.append('action','eliminar');fd.append('id',b.getAttribute('data-tdel'));
      fetch('api/admin/equipo.php',{method:'POST',credentials:'same-origin',headers:headers(),body:fd}).then(function(r){return r.json()}).then(function(j){
        if(!j.ok)throw new Error(j.error||'Error');load();
      }).catch(function(e){portalAlert('No se pudo eliminar',e.message)});
    });
  })});
  box.querySelectorAll('[data-tarch]').forEach(function(b){b.addEventListener('click',function(){
    portalConfirm({title:'Archivar integrante',message:'¿Archivar a este integrante? Dejará de verse en Nosotros.',okText:'Archivar'}).then(function(ok){
      if(!ok)return;
      var fd=new FormData();fd.append('action','archivar');fd.append('id',b.getAttribute('data-tarch'));
      fetch('api/admin/equipo.php',{method:'POST',credentials:'same-origin',headers:headers(),body:fd}).then(function(r){return r.json()}).then(function(j){
        if(!j.ok)throw new Error(j.error||'Error');load();
      }).catch(function(e){portalAlert('No se pudo archivar',e.message)});
    });
  })});
}
function load(){
  return fetch('api/admin/equipo.php?action=listar',{credentials:'same-origin',headers:headers()}).then(function(r){return r.json()}).then(function(j){
    if(!j.ok)throw new Error(j.error||'Error');
    rows=j.data||[];
    var dl=document.getElementById('team-areas');
    var areas=j.areas&&j.areas.length?j.areas:[...new Set(rows.map(function(m){return m.area}).filter(Boolean))];
    dl.innerHTML=areas.map(function(a){return '<option value="'+esc(a)+'">'}).join('');
    render();
  }).catch(function(e){
    if(e&&e.status===401&&typeof showLoginView==='function'){showLoginView('Tu sesión expiró o se cerró. Inicia sesión de nuevo.');return}
    var box=document.getElementById('team-list');if(box)box.innerHTML='<p class="form-error">'+esc(e.message)+'</p>'});
}
function editMember(id){
  var m=rows.find(function(x){return String(x.id)===String(id)}); if(!m)return;
  document.getElementById('team-id').value=m.id;
  document.getElementById('team-name').value=m.name||'';
  document.getElementById('team-role').value=m.role||'';
  document.getElementById('team-area').value=m.area||'';
  document.getElementById('team-order').value=m.sort_order||0;
  document.getElementById('team-status').value=m.status||'activo';
  document.getElementById('team-photo').value='';
  document.getElementById('team-photo-remove').dataset.keep=m.photo||'';
  document.getElementById('team-photo-adjust').dataset.src=m.photo||'';
  document.getElementById('team-photo-adjust').hidden=!m.photo;
  pintarPreview(m.photo||'');
  document.getElementById('team-form-title').textContent='Editar integrante';
  document.getElementById('team-form').scrollIntoView({behavior:'smooth'});
}
function limpiar(){
  document.getElementById('team-form').reset();
  document.getElementById('team-id').value='';
  document.getElementById('team-photo-remove').dataset.keep='';
  document.getElementById('team-photo-adjust').dataset.src='';
  document.getElementById('team-photo-adjust').hidden=true;
  document.getElementById('team-form-title').textContent='Nuevo integrante';
  fotoRecortada=null;
  ultimoBlob=null;
  pintarPreview('');
  document.getElementById('team-error').hidden=true;
}
/* ---- Recortador de foto de perfil: círculo + zoom + arrastre ---- */
function abrirRecorte(file){
  if(document.querySelector('#crop-modal'))return;
  var url=URL.createObjectURL(file);
  var box=document.createElement('div');
  box.id='crop-modal';box.className='modal-overlay';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','crop-title');
  box.innerHTML='<div class="modal-card crop-card" role="document">'
    +'<h3 id="crop-title">Elegir foto de perfil</h3>'
    +'<div class="crop-view" id="crop-view"><img id="crop-img" alt="Vista previa para centrar la foto" draggable="false"><div class="crop-frame"></div></div>'
    +'<div class="crop-zoom"><button type="button" data-z="menos" aria-label="Reducir zoom">−</button>'
    +'<input type="range" id="crop-range" min="1" max="3" step="0.05" value="1" aria-label="Nivel de zoom">'
    +'<button type="button" data-z="mas" aria-label="Aumentar zoom">+</button></div>'
    +'<p class="crop-hint">Arrastra para centrar la imagen a tu gusto. Se guardará en formato retrato 3:4.</p>'
    +'<div class="modal-actions"><button type="button" class="button button-outline-dark" data-c="cancel">Cancelar</button>'
    +'<button type="button" class="button button-red" data-c="save">Guardar</button></div></div>';
  document.body.appendChild(box);
  var view=box.querySelector('#crop-view'),img=box.querySelector('#crop-img'),range=box.querySelector('#crop-range');
  var st={z:1,ox:0,oy:0,s0:1,nw:0,nh:0};
  function vw(){return view.clientWidth}
  function vh(){return view.clientHeight}
  function aplicar(){
    var s=st.s0*st.z;
    img.style.width=(st.nw*s)+'px';
    img.style.height=(st.nh*s)+'px';
    img.style.left=st.ox+'px';
    img.style.top=st.oy+'px';
  }
  function limitar(){
    var s=st.s0*st.z,W=vw(),H=vh();
    st.ox=Math.max(W-st.nw*s,Math.min(0,st.ox));
    st.oy=Math.max(H-st.nh*s,Math.min(0,st.oy));
  }
  img.onload=function(){
    st.nw=img.naturalWidth;st.nh=img.naturalHeight;
    st.s0=Math.max(vw()/st.nw,vh()/st.nh);
    st.z=1;range.value='1';
    st.ox=(vw()-st.nw*st.s0)/2;st.oy=(vh()-st.nh*st.s0)/2;
    aplicar();
  };
  // Normaliza la orientación EXIF (fotos de celular): dibuja el bitmap ya
  // orientado para que el recorte coincida con lo que ves en pantalla.
  if(window.createImageBitmap){
    createImageBitmap(file,{imageOrientation:'fromImage'}).then(function(bmp){
      var c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;
      c.getContext('2d').drawImage(bmp,0,0);
      if(bmp.close)bmp.close();
      img.src=c.toDataURL('image/jpeg',0.92);
    }).catch(function(){img.src=url});
  }else{img.src=url}
  range.addEventListener('input',function(){st.z=Number(range.value)||1;limitar();aplicar()});
  box.querySelectorAll('[data-z]').forEach(function(b){b.addEventListener('click',function(){
    var v=Math.max(1,Math.min(3,(Number(range.value)||1)+(b.getAttribute('data-z')==='mas'?0.2:-0.2)));
    range.value=String(Math.round(v*100)/100);st.z=v;limitar();aplicar();
  })});
  var drag=null;
  view.addEventListener('pointerdown',function(e){e.preventDefault();drag={x:e.clientX-st.ox,y:e.clientY-st.oy};try{view.setPointerCapture(e.pointerId)}catch(err){}});
  view.addEventListener('pointermove',function(e){if(!drag)return;st.ox=e.clientX-drag.x;st.oy=e.clientY-drag.y;limitar();aplicar()});
  ['pointerup','pointercancel'].forEach(function(ev){view.addEventListener(ev,function(){drag=null})});
  function cerrar(){URL.revokeObjectURL(url);box.remove()}
  box.querySelector('[data-c="cancel"]').addEventListener('click',function(){
    document.getElementById('team-photo').value='';
    cerrar();
  });
  box.addEventListener('keydown',function(e){if(e.key==='Escape'){document.getElementById('team-photo').value='';cerrar()}});
  box.querySelector('[data-c="save"]').addEventListener('click',function(){
    var btn=this;btn.disabled=true;
    var OW=600,OH=800,W=vw(),H=vh(),s=st.s0*st.z;
    var cv=document.createElement('canvas');cv.width=OW;cv.height=OH;
    var cx=cv.getContext('2d');
    // Compresión progresiva: 600x800 JPEG, tope ~500 KB.
    var calidades=[0.88,0.75,0.6],qi=0;
    function intentar(){
      cx.fillStyle='#ffffff';cx.fillRect(0,0,OW,OH);
      cx.drawImage(img,-st.ox/s,-st.oy/s,W/s,H/s,0,0,OW,OH);
    cv.toBlob(function(blob){
      if(!blob){btn.disabled=false;portalAlert('No se pudo recortar','No se pudo recortar la foto. Inténtalo de nuevo.');return}
        if(blob.size>500*1024&&qi<calidades.length-1){qi++;intentar();return}
        var nombre=(file.name||'perfil').replace(/\.[^.]*$/,'')+'.jpg';
        try{fotoRecortada=new File([blob],nombre,{type:'image/jpeg'})}
        catch(e){fotoRecortada=blob}
        ultimoBlob=blob;
        var rd=new FileReader();
        rd.onload=function(){pintarPreview(rd.result);document.getElementById('team-photo-remove').dataset.keep='';document.getElementById('team-photo-adjust').hidden=false};
        rd.readAsDataURL(blob);
        cerrar();
      },'image/jpeg',calidades[qi]);
    }
    intentar();
  });
  box.querySelector('[data-c="save"]').focus();
}
function init(){
  var tab=document.getElementById('tab-equipo'); if(!tab)return;
  tab.addEventListener('click',function(){showPanel('equipo-panel',tab);getCsrf().then(load)});
  document.getElementById('team-clear').addEventListener('click',function(e){e.preventDefault();limpiar()});
  document.getElementById('team-photo').addEventListener('change',function(e){
    var f=e.target.files&&e.target.files[0];
    if(!f){return}
    if(f.size>5*1024*1024){var m=document.getElementById('team-error');m.textContent='La foto debe ocupar menos de 5 MB.';m.hidden=false;e.target.value='';return}
    if(!/^image\/(jpeg|png|webp)$/.test(f.type||'')){var m2=document.getElementById('team-error');m2.textContent='La foto debe ser JPG, PNG o WebP.';m2.hidden=false;e.target.value='';return}
    fotoRecortada=null;
    ultimoBlob=null;
    document.getElementById('team-photo-adjust').hidden=true;
    abrirRecorte(f);
  });
  document.getElementById('team-photo-remove').addEventListener('click',function(){
    document.getElementById('team-photo').value='';
    fotoRecortada=null;
    ultimoBlob=null;
    this.dataset.keep='__remove__';
    document.getElementById('team-photo-adjust').hidden=true;
    pintarPreview('');
  });
  // Re-encuadrar: primero el recorte sin guardar (si hay), si no la foto del servidor.
  document.getElementById('team-photo-adjust').addEventListener('click',function(){
    if(ultimoBlob){
      var g;
      try{g=new File([ultimoBlob],'ajuste.jpg',{type:'image/jpeg'})}
      catch(e){g=ultimoBlob}
      abrirRecorte(g);
      return;
    }
    var src=this.dataset.src||fotoActual();
    if(!src){portalAlert('Sin foto','No hay foto guardada para ajustar. Elige una nueva.');return}
    var btn=this;btn.disabled=true;
    fetch(src,{headers:{'Accept':'image/*'}}).then(function(r){if(!r.ok)throw new Error('No se pudo descargar la foto.');return r.blob()}).then(function(blob){
      btn.disabled=false;
      var f;
      try{f=new File([blob],'foto-actual.jpg',{type:blob.type||'image/jpeg'})}
      catch(e){f=blob}
      fotoRecortada=null;
      abrirRecorte(f);
    }).catch(function(){btn.disabled=false;portalAlert('Sin conexión','No se pudo descargar la foto actual. Revisa tu conexión.')});
  });
  document.getElementById('team-form').addEventListener('submit',function(e){
    e.preventDefault();
    var button=e.currentTarget.querySelector('button[type="submit"]');
    if(button.disabled)return;
    button.disabled=true;
    var err=document.getElementById('team-error');err.hidden=true;
    try{
      var name=document.getElementById('team-name').value.trim();
      var role=document.getElementById('team-role').value.trim();
      if(name.length<3){err.textContent='Indica el nombre del integrante.';err.hidden=false;return}
      if(role.length<3){err.textContent='Indica el cargo del integrante.';err.hidden=false;return}
      var fd=new FormData();
      fd.append('action','guardar');
      fd.append('id',document.getElementById('team-id').value);
      fd.append('name',name);
      fd.append('role',role);
      fd.append('area',document.getElementById('team-area').value.trim());
      fd.append('sort_order',document.getElementById('team-order').value);
      fd.append('status',document.getElementById('team-status').value);
      var file=fotoRecortada||document.getElementById('team-photo').files[0];
      if(file)fd.append('photo',file);
      var keep=document.getElementById('team-photo-remove').dataset.keep;
      if(keep==='__remove__')fd.append('remove_photo','1');
      fetch('api/admin/equipo.php',{method:'POST',credentials:'same-origin',headers:headers(),body:fd}).then(function(r){return r.json()}).then(function(j){
        if(!j.ok)throw new Error(j.error||'Error');
        limpiar();load();
      }).catch(function(ex){err.textContent=ex.message;err.hidden=false}).finally(function(){button.disabled=false});
    }catch(ex){err.textContent=ex.message||'No se pudo guardar.';err.hidden=false;button.disabled=false}
  });
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
