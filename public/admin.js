function localDate(){const now=new Date();return [now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')}
const NEWS_KEY='csjsm_news_prototype_v1';
const NEWS_DB='csjsm_news_store_v1';
const USERS_KEY='csjsm_local_users_v1';
const LEGACY_AUTH_KEY='csjsm_local_editor_v1';
const SESSION_KEY='csjsm_editor_session_v1';
let editingPhotos=[];
let primaryPhotoIndex=0;
let compressionPromise=null;
let currentUser=null;
let newsDatabasePromise;
let isSetup=false;
let API_MODE=false;
let CSRF='';
// El modo local (validación en el navegador) solo se permite en desarrollo (Fase 2, S4).
let LOCAL_MODE=false;
let comprobandoSesion=false;
// Si el servidor ya cerró la sesión (inactividad), vuelve al login en vez de dejar el panel vacío.
async function comprobarSesion(){
  if(comprobandoSesion)return;comprobandoSesion=true;
  try{await new Promise(z=>setTimeout(z,900));const r=await fetch('api/auth.php?action=status',{credentials:'same-origin'});const d=await r.json().catch(()=>null);
    if(d&&d.ok&&!d.user&&currentUser)showLoginView('Tu sesión expiró por inactividad. Inicia sesión de nuevo.');
  }catch(e){}finally{comprobandoSesion=false}
}
async function api(path,options={}){
  const init={credentials:'same-origin',headers:{},...options};
  if(CSRF&&(init.method||'GET').toUpperCase()!=='GET')init.headers['X-CSRF-Token']=CSRF;
  const res=await fetch(path,init);
  const data=await res.json().catch(()=>null);
  if(res.status===401&&currentUser&&!/auth\.php|csrf\.php/.test(path))comprobarSesion();
  if(!res.ok||!data||data.ok===false){const err=Error((data&&data.error)||`Error ${res.status}`);err.status=res.status;err.data=data;throw err}
  return data;
}
function setBackendStatus(mode){
  const el=document.querySelector('#backend-status');
  if(!el)return;
  el.classList.remove('checking','online','local','offline');
  if(mode==='offline'){
    el.classList.add('offline');
    el.textContent='Sin conexión con el servidor. Vuelve a intentarlo en unos minutos.';
    return;
  }
  el.classList.add(mode);
  el.textContent=mode==='online'
    ?'Conectado a la base de datos'
    :mode==='local'
    ?'Modo local de desarrollo: los datos no se publican'
    :'Verificando conexión…';
  const foot=document.querySelector('#admin-footer-note');
  if(foot)foot.textContent=mode==='online'?'CSJ San Martín · Panel de noticias':'CSJ San Martín · Panel de noticias · Modo local';
}
function setLoginMode(){isSetup=false;const t=document.querySelector('#auth-title');if(t)t.textContent='Panel de noticias';const u=document.querySelector('#username');if(u){u.value='';u.readOnly=false}}
async function detectBackend(){
  try{
    const r=await api('api/auth.php?action=status');
    API_MODE=true;CSRF=(await api('api/csrf.php')).csrf||'';
    setBackendStatus('online');
    if(isSetup)setLoginMode();
    return r.user||null;
  }catch{
    API_MODE=false;
    setBackendStatus('offline');
    const form=document.querySelector('#auth-form');
    if(form)form.querySelectorAll('button,input').forEach(el=>{el.disabled=true});
    return null;
  }
}
function openFeaturedModal(destacadas,onResolve,position=1){
  const old=document.querySelector('#featured-modal');
  if(old)old.remove();
  const box=document.createElement('div');
  const previousFocus=document.activeElement,previousOverflow=document.body.style.overflow;
  box.id='featured-modal';box.className='modal-overlay';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','featured-modal-title');
  box.innerHTML=`<div class="modal-card" role="document">
    <h3 id="featured-modal-title">${position===2?"El espacio principal está ocupado":"Ya hay tres noticias secundarias"}</h3>
    <p>${position===2?"Elige reemplazar la noticia principal":"Elige cuál de las tres tarjetas pequeñas reemplazar"}. La noticia reemplazada seguirá disponible en Noticias.</p>
    <div class="modal-list">${destacadas.map((d,i)=>`<label><input type="radio" name="replace-featured" value="${escapeHtml(d.id)}" ${i===0?'checked':''}><span><b>${escapeHtml(d.title)}</b><small>${escapeHtml((d.published_at||'').slice(0,10))}</small></span></label>`).join('')}</div>
    <div class="modal-actions">
      <button type="button" class="button button-outline-dark" data-m="cancel">Cancelar</button>
      <button type="button" class="button button-outline-dark" data-m="plain">Publicar fuera de portada</button>
      <button type="button" class="button button-red" data-m="replace">Reemplazar y publicar</button>
    </div></div>`;
  document.body.appendChild(box);
  document.body.style.overflow='hidden';
  function close(){document.removeEventListener('keydown',onKeyDown);box.remove();document.body.style.overflow=previousOverflow;previousFocus?.focus()}
  box.addEventListener('click',e=>{if(e.target===box){close();onResolve('cancel')}});
  function onKeyDown(e){
    if(e.key==='Escape'){close();onResolve('cancel')}
    if(e.key==='Tab'){
      const controls=[...box.querySelectorAll('input,button')],first=controls[0],last=controls[controls.length-1];
      if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}
      else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}
    }
  }
  document.addEventListener('keydown',onKeyDown);
  box.querySelector('[data-m="cancel"]').addEventListener('click',()=>{close();onResolve('cancel')});
  box.querySelector('[data-m="plain"]').addEventListener('click',()=>{close();onResolve('plain')});
  box.querySelector('[data-m="replace"]').addEventListener('click',()=>{
    const sel=box.querySelector('input[name="replace-featured"]:checked');
    close();onResolve('replace',sel?sel.value:null);
  });
  box.querySelector('[data-m="replace"]').focus();
}
function selectedNewsPosition(){return Number(document.querySelector('input[name="news-position"]:checked')?.value||0)}
function buildNewsFormData(featured,id,fotos,replaceId=''){
  const fd=new FormData();
  const editId=id!==undefined?id:(document.querySelector('#edit-id').value||'');
  if(editId)fd.append('id',editId);
  fd.append('action','guardar');
  fd.append('title',document.querySelector('#news-title').value.trim());
  fd.append('summary',document.querySelector('#news-summary').value.trim());
  fd.append('body',document.querySelector('#news-body').value.trim());
  fd.append('published_at',document.querySelector('#news-date').value);
  fd.append('category',document.querySelector('#news-category').value);
  fd.append('featured',String(featured));
  if(replaceId)fd.append('replace_featured_id',replaceId);
  fd.append('video',document.querySelector('#news-video').value.trim());
  fd.append('status','activo');
  fd.append('primary_photo_index',String(Math.max(0,Math.min(primaryPhotoIndex,editingPhotos.length-1))));
  fd.append('keep_photos',JSON.stringify(editingPhotos.filter(p=>p.serverIndex>=0&&!p.file).map(p=>p.serverIndex)));
  (fotos||editingPhotos.filter(p=>p.file).map(p=>p.file)).forEach(f=>fd.append('photos[]',f));
  return fd;
}
function buildFotosFormData(id,fotos,primaryIdx){
  const fd=new FormData();
  fd.append('id',id);
  fd.append('action','agregar_fotos');
  const pi=primaryIdx!==undefined?primaryIdx:String(Math.max(0,Math.min(primaryPhotoIndex,editingPhotos.length-1)));
  fd.append('primary_photo_index',pi);
  fotos.forEach(f=>fd.append('photos[]',f));
  return fd;
}
/* ---- Toasts lado derecho + subida en segundo plano ---- */
let activeUploadToastId=null;
let uploadsActivas=0;
let navegacionPendiente=null;
let salidaPermitida=false;
function terminarSubida(){
  uploadsActivas=Math.max(0,uploadsActivas-1);
  if(uploadsActivas===0){cerrarAlertaCarga();}
}
function mostrarAlertaCarga(destino){
  navegacionPendiente=destino||null;
  if(document.querySelector('#upload-guard-modal'))return;
  const box=document.createElement('div');
  box.id='upload-guard-modal';box.className='modal-overlay';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','upload-guard-title');
  box.innerHTML=`<div class="modal-card" role="document">
    <h3 id="upload-guard-title">Se está cargando tu publicación…</h3>
    <p>Espera a que termine la subida antes de salir, o la carga se cancelará y tendrás que volver a publicarla.</p>
    <div class="modal-actions">
      <button type="button" class="button button-red" data-g="esperar">Esperar a que termine</button>
      <button type="button" class="button button-outline-dark" data-g="salir">Salir de todos modos</button>
    </div></div>`;
  document.body.appendChild(box);
  box.querySelector('[data-g="esperar"]').addEventListener('click',()=>cerrarAlertaCarga(true));
  box.querySelector('[data-g="salir"]').addEventListener('click',()=>{
    const destino=navegacionPendiente;navegacionPendiente=null;
    cerrarAlertaCarga(false);
    salidaPermitida=true;
    if(typeof destino==='function'){destino();}
    else if(destino){location.href=destino;}
  });
  box.querySelector('[data-g="esperar"]').focus();
}
function cerrarAlertaCarga(soloModal){
  const box=document.querySelector('#upload-guard-modal');
  if(box)box.remove();
  if(soloModal!==true)navegacionPendiente=null;
}
// Aviso del navegador al recargar/cerrar con subida en curso.
window.addEventListener('beforeunload',function(e){
  if(uploadsActivas>0&&!salidaPermitida){e.preventDefault();e.returnValue='';}
});
// Intercepta clics en enlaces mientras hay subida en curso (fase de captura,
// para frenar la navegación antes que cualquier otro manejador).
document.addEventListener('click',function(e){
  if(uploadsActivas===0)return;
  const link=e.target&&e.target.closest?e.target.closest('a[href]'):null;
  if(!link||link.target==='_blank'||(link.href&&link.href.startsWith('javascript:')))return;
  const url=link.getAttribute('href')||'';
  if(url.startsWith('#'))return;
  e.preventDefault();
  e.stopPropagation();
  mostrarAlertaCarga(link.href);
},true);
function toastStack(){let s=document.querySelector('#toast-stack');if(!s){s=document.createElement('div');s.id='toast-stack';s.className='toast-stack';s.setAttribute('aria-live','polite');document.body.appendChild(s)}return s}
function showToast(kind,title,msg,opts={}){
  const stack=toastStack();
  const id='t'+Date.now().toString(36)+Math.floor(Math.random()*1e4).toString(36);
  const el=document.createElement('div');
  el.className='toast is-'+kind;el.id=id;el.setAttribute('role','status');
  const icon=kind==='success'?'✓':kind==='error'?'!':kind==='uploading'?'↻':'i';
  el.innerHTML=`<span class="toast-icon" aria-hidden="true">${icon}</span><div class="toast-body"><p class="toast-title">${escapeHtml(title)}</p><p class="toast-msg">${escapeHtml(msg)}</p>${opts.progress?'<div class="toast-bar"><i></i></div>':''}</div><button type="button" class="toast-close" aria-label="Cerrar aviso">×</button>`;
  el.querySelector('.toast-close').addEventListener('click',()=>dismissToast(id));
  stack.appendChild(el);
  while(stack.children.length>4)stack.firstChild.remove();
  if(kind==='success'||(opts.auto!==false&&kind!=='uploading'))setTimeout(()=>dismissToast(id),opts.ms||6000);
  return id;
}
function updateToast(id,msg,pct){
  const el=id&&document.getElementById(id);
  if(!el)return;
  if(msg!==undefined&&msg!==null){const m=el.querySelector('.toast-msg');if(m)m.textContent=msg}
  if(pct!==undefined&&pct!==null){const b=el.querySelector('.toast-bar>i');if(b)b.style.width=Math.max(0,Math.min(100,pct))+'%'}
}
function resolveToast(id,kind,title,msg,ms){
  const el=id&&document.getElementById(id);
  if(!el)return showToast(kind,title,msg,{ms});
  el.className='toast is-'+kind;
  const icons={success:'✓',error:'!',info:'i',uploading:'↻'};
  const ic=el.querySelector('.toast-icon');if(ic)ic.textContent=icons[kind]||'i';
  const t=el.querySelector('.toast-title');if(t)t.textContent=title;
  const m=el.querySelector('.toast-msg');if(m)m.textContent=msg;
  const bar=el.querySelector('.toast-bar');if(kind==='success'&&bar){const i=bar.querySelector('i');if(i)i.style.width='100%'}
  if(kind!=='uploading')setTimeout(()=>dismissToast(id),ms||6000);
}
function dismissToast(id){const el=id&&document.getElementById(id);if(!el)return;el.classList.add('out');setTimeout(()=>el.remove(),320)}
function snapshotNewsForm(featured){
  return {
    editId:document.querySelector('#edit-id').value||'',
    title:document.querySelector('#news-title').value.trim(),
    summary:document.querySelector('#news-summary').value.trim(),
    body:document.querySelector('#news-body').value.trim(),
    published_at:document.querySelector('#news-date').value,
    category:document.querySelector('#news-category').value,
    video:document.querySelector('#news-video').value.trim(),
    featured:featured,
    primaryPhotoIndex:primaryPhotoIndex,
    keep:editingPhotos.filter(p=>p.serverIndex>=0&&!p.file).map(p=>p.serverIndex),
    nuevas:editingPhotos.filter(p=>p.file).map(p=>p.file),
    totalPhotos:editingPhotos.length
  };
}
function buildNewsFormDataFromSnapshot(snap,fotos,featured,replaceId=''){
  const fd=new FormData();
  if(snap.editId)fd.append('id',snap.editId);
  fd.append('action','guardar');
  fd.append('title',snap.title);
  fd.append('summary',snap.summary);
  fd.append('body',snap.body);
  fd.append('published_at',snap.published_at);
  fd.append('category',snap.category);
  fd.append('featured',String(featured));
  if(replaceId)fd.append('replace_featured_id',replaceId);
  fd.append('video',snap.video);
  fd.append('status','activo');
  fd.append('primary_photo_index',String(Math.max(0,Math.min(snap.primaryPhotoIndex,Math.max(0,snap.totalPhotos-1)))));
  fd.append('keep_photos',JSON.stringify(snap.keep));
  (fotos||snap.nuevas).forEach(f=>fd.append('photos[]',f));
  return fd;
}
function progresoSubida(texto){
  const info=document.querySelector('#image-optimization-info');
  if(info)info.textContent=texto;
  if(activeUploadToastId)updateToast(activeUploadToastId,texto,null);
}
function restoreNewsDraft(backup){
  // Restaura el borrador solo si el usuario no empezó otro texto mientras subía.
  const curTitle=document.querySelector('#news-title').value.trim();
  const curSummary=document.querySelector('#news-summary').value.trim();
  const curBody=document.querySelector('#news-body').value.trim();
  if(curTitle||curSummary||curBody)return false;
  document.querySelector('#edit-id').value=backup.editId||'';
  document.querySelector('#news-title').value=backup.title||'';
  document.querySelector('#news-summary').value=backup.summary||'';
  document.querySelector('#news-body').value=backup.body||'';
  document.querySelector('#news-date').value=backup.published_at||localDate();
  document.querySelector('#news-category').value=backup.category||'Institucional';
  document.querySelector('#news-video').value=backup.video||'';
  const pos=String(backup.featured||0);
  const radio=document.querySelector('input[name="news-position"][value="'+pos+'"]');
  if(radio)radio.checked=true;
  document.querySelector('#form-title').textContent=backup.editId?'Editar noticia':'Nueva noticia';
  editingPhotos=Array.isArray(backup.photos)?backup.photos:[];
  primaryPhotoIndex=Math.max(0,Math.min(backup.primaryPhotoIndex||0,Math.max(0,editingPhotos.length-1)));
  renderPhotoPreview();updatePhotoSummary();
  return true;
}
/* Sube la noticia sin bloquear el panel: el formulario se libera de inmediato
   y el avance + resultado se muestran en un toast al lado derecho. */
async function uploadNewsBackground(snap,featured,toastId,backup,replaceId=''){
  activeUploadToastId=toastId;
  const nuevas=snap.nuevas||[];
  let id=null,totalFotos=0,rechazadas=0;
  try{
    const lotes=[];
    for(let i=0;i<nuevas.length;i+=LOTE_FOTOS)lotes.push(nuevas.slice(i,i+LOTE_FOTOS));
    for(let l=0;l<lotes.length;l++){
      const ini=l*LOTE_FOTOS+1,fin=Math.min((l+1)*LOTE_FOTOS,nuevas.length);
      const texto=`Subiendo fotos ${ini}–${fin} de ${nuevas.length}…`;
      progresoSubida(texto);
      updateToast(toastId,texto,Math.round((l/lotes.length)*90));
      const cuerpo=l===0
        ? buildNewsFormDataFromSnapshot(snap,lotes[l],featured,replaceId)
        : buildFotosFormData(id,lotes[l],String(snap.primaryPhotoIndex));
      const r=await api('api/admin/noticias.php',{method:'POST',body:cuerpo});
      id=r.id;totalFotos=r.fotos||totalFotos+lotes[l].length;rechazadas+=r.rechazadas||0;
    }
    if(!lotes.length){
      progresoSubida('Guardando publicación…');
      updateToast(toastId,'Guardando publicación…',60);
      const r=await api('api/admin/noticias.php',{method:'POST',body:buildNewsFormDataFromSnapshot(snap,undefined,featured,replaceId)});
      id=r.id;totalFotos=r.fotos||0;rechazadas=r.rechazadas||0;
    }
    updateToast(toastId,'Actualizando listado…',95);
    newsPage=1;await renderManaged();
    activeUploadToastId=null;
    terminarSubida();
    if(rechazadas){
      resolveToast(toastId,'error','Publicación cargada con observaciones',`Se guardó “${snap.title||'la noticia'}” con ${totalFotos} foto(s). ${rechazadas} archivo(s) fueron rechazados (JPG/PNG/WebP de menos de 5 MB).`,9000);
    }else{
      const detalle=totalFotos?` con ${totalFotos} foto(s)`:'';
      resolveToast(toastId,'success','Publicación cargada',`“${snap.title||'La noticia'}” ya está publicada${detalle} y visible en el portal.`,6500);
    }
  }catch(e){
    if(e.status===409&&e.data&&Array.isArray(e.data.destacadas)&&featured){
      activeUploadToastId=null;
      updateToast(toastId,'Espacio de portada ocupado: elige qué hacer…',null);
      const decision=await new Promise(resolve=>openFeaturedModal(e.data.destacadas,(choice,selId)=>resolve({choice,id:selId}),featured));
      if(decision.choice==='cancel'){resolveToast(toastId,'info','Subida en pausa','Elegiste no publicar por ahora. El borrador se limpió; vuelve a redactar si lo necesitas.',7000);terminarSubida();return}
      activeUploadToastId=toastId;
      if(decision.choice==='plain'){await uploadNewsBackground(snap,0,toastId,backup);return}
      await uploadNewsBackground({...snap,editId:id||snap.editId},featured,toastId,backup,decision.id);
      return;
    }
    activeUploadToastId=null;
    // Si nada se guardó en el servidor, el borrador se puede restaurar sin duplicar.
    const nadaGuardado=!id;
    const esValidacion=e.status===400||e.status===422;
    const sesionPerdida=e.status===401;
    const restaurado=nadaGuardado&&backup?restoreNewsDraft(backup):false;
    terminarSubida();
    const msgBase=e.message||'Error de conexión. Revisa tu internet e inténtalo de nuevo.';
    const msgFinal=sesionPerdida
      ?'Tu sesión expiró o se cerró. Inicia sesión de nuevo y vuelve a publicarla.'+(restaurado?' Tu borrador se restauró en el editor.':'')
      :(esValidacion||nadaGuardado)?msgBase+(restaurado?' Tu borrador se restauró en el editor para corregirlo.':'')
      :msgBase+' Revisa el listado: pudo guardarse parcialmente, edítala en vez de duplicarla.';
    resolveToast(toastId,'error','No se pudo cargar la publicación',msgFinal,9000);
    if(sesionPerdida)showLoginView('Tu sesión expiró o se cerró. Inicia sesión de nuevo: tu borrador sigue en el editor.');
  }
}
async function submitNewsToApi(featured,replaceId=''){
  // Compatibilidad: si se llama sin snapshot (reintento del modal), usa el formulario actual.
  const snap=snapshotNewsForm(featured);
  // Validación previa local (mismas reglas del servidor): evita borrar el
  // borrador por un error evitable y avisa al instante en el editor + toast.
  const preverror=snap.title.length<5?'El título es muy corto (mínimo 5 caracteres).'
    :snap.summary.length<10?'Agrega un resumen (mínimo 10 caracteres).'
    :!snap.body?'El contenido está vacío. Escribe el cuerpo de la noticia.':'';
  if(preverror){
    const m=document.querySelector('#form-error');
    m.textContent=preverror;m.hidden=false;
    showToast('error','Revisa tu publicación',preverror,{ms:8000});
    return;
  }
  if(snap.nuevas.length>MAX_FOTOS){
    const m=document.querySelector('#form-error');
    m.textContent=`Seleccionaste ${snap.nuevas.length} fotos y el máximo es ${MAX_FOTOS} por noticia. Quita ${snap.nuevas.length-MAX_FOTOS} y vuelve a intentarlo.`;
    m.hidden=false;
    showToast('error','Demasiadas fotos',m.textContent,{ms:8000});
    return;
  }
  const toastId=showToast('uploading','Subiendo publicación…',snap.nuevas.length?`Preparando ${snap.nuevas.length} foto(s) de “${snap.title||'tu noticia'}”…`:'Guardando tu publicación…',{progress:true});
  // Respaldo por si la validación del servidor rechaza: se restaura en el editor.
  const backup={editId:snap.editId,title:snap.title,summary:snap.summary,body:snap.body,published_at:snap.published_at,category:snap.category,video:snap.video,featured:featured,photos:[...editingPhotos],primaryPhotoIndex:primaryPhotoIndex};
  uploadsActivas++;
  salidaPermitida=false;
  // Libera el formulario de inmediato para seguir trabajando.
  clearEditor();
  uploadNewsBackground(snap,featured,toastId,backup,replaceId);
}
  function parsePhotos(value){
if(!value)return [];
  if(Array.isArray(value))return value.map(p=>typeof p==='string'?{src:p}:p);
  try{const arr=JSON.parse(value);return Array.isArray(arr)?arr:[]}catch{return []}
}
const defaultStory={id:'official-1415894',title:'Corte de San Martín impulsa jornada educativa sobre la ruta de la flagrancia delictiva',summary:'Estudiantes conocieron de manera vivencial el funcionamiento del sistema de justicia y reflexionaron sobre la prevención del delito.',body:'La Corte Superior de Justicia de San Martín desarrolló una jornada educativa dirigida a estudiantes de secundaria, como parte de las acciones orientadas a fortalecer la cultura de legalidad y prevenir el delito entre adolescentes.\n\nLa actividad acercó a las y los estudiantes al funcionamiento del sistema de justicia y promovió la reflexión sobre sus derechos y responsabilidades.',date:'2026-07-03',category:'Servicios judiciales',image:'assets/noticia-oficial-2026.jpg',external:'https://www.gob.pe/institucion/csjsanmartin/noticias/1415894-corte-de-san-martin-impulsa-jornada-educativa-sobre-la-ruta-de-la-flagrancia-delictiva-para-prevenir-el-delito-en-adolescentes',featured:true,official:true};
function openNewsDatabase(){if(!('indexedDB'in window))return Promise.reject(Error('IndexedDB no está disponible'));if(!newsDatabasePromise)newsDatabasePromise=new Promise((resolve,reject)=>{const request=indexedDB.open(NEWS_DB,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('news'))request.result.createObjectStore('news',{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)}).catch(error=>{newsDatabasePromise=null;throw error});return newsDatabasePromise}
async function savedNews(){try{const db=await openNewsDatabase();const rows=await new Promise((resolve,reject)=>{const transaction=db.transaction('news','readonly');const request=transaction.objectStore('news').getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error);});if(rows.length)return rows;const old=JSON.parse(localStorage.getItem(NEWS_KEY)||'[]');if(Array.isArray(old)&&old.length){for(const news of old)await writeNews(news);localStorage.removeItem(NEWS_KEY);return old}return []}catch{try{const old=JSON.parse(localStorage.getItem(NEWS_KEY)||'[]');return Array.isArray(old)?old:[]}catch{return []}}}
async function writeNews(news){const db=await openNewsDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction('news','readwrite');transaction.objectStore('news').put(news);transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error)})}
async function deleteNews(id){const db=await openNewsDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction('news','readwrite');transaction.objectStore('news').delete(id);transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error)})}
async function allNews(){return [defaultStory,...(await savedNews()).filter(n=>n.id!==defaultStory.id)]}
function localBloqueado(mensaje){
  if(LOCAL_MODE)return false;
  const msg=mensaje||'Sin conexión con el servidor. El panel no está disponible en este momento.';
  const e=document.querySelector('#auth-error');if(e){e.textContent=msg;e.hidden=false}
  const f=document.querySelector('#form-error');if(f){f.textContent=msg;f.hidden=false}
  return true;
}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function oldAccount(){try{return JSON.parse(localStorage.getItem(LEGACY_AUTH_KEY))}catch{return null}}
function saveUsers(users){localStorage.setItem(USERS_KEY,JSON.stringify(users))}
function getUsers(){try{const list=JSON.parse(localStorage.getItem(USERS_KEY));if(Array.isArray(list))return list}catch{}const legacy=oldAccount();if(legacy){const admin={id:'admin-main',name:'Administrador principal',username:'admin',role:'admin',active:true,salt:legacy.salt,hash:legacy.hash,algorithm:'legacy-sha256'};saveUsers([admin]);return [admin]}return []}
function randomSalt(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')}
// Convierte el data URL ya comprimido en un File listo para subir (Fase: bug de fotos múltiples).
// Se sube la versión comprimida, no el archivo original: es más liviana, con formato válido
// para el servidor y no depende del <input> (que se limpia tras seleccionar).
function photoFileFromDataUrl(dataUrl,originalName){
  try{
    const parts=String(dataUrl||'').split(',');
    const mime=/data:([^;]+);/.exec(parts[0]||'');
    const binary=atob(parts[1]||'');
    const bytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
    const ext=(mime&&mime[1].includes('webp'))?'webp':(mime&&mime[1].includes('png'))?'png':'jpg';
    const base=String(originalName||'foto').replace(/\.[^.]+$/,'').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,40)||'foto';
    return new File([bytes],`${base}.${ext}`,{type:(mime&&mime[1])||'image/jpeg',lastModified:Date.now()});
  }catch{return null}
}
async function hashPassword(password,salt){const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveBits']);const saltBytes=new Uint8Array(salt.match(/.{2}/g).map(byte=>parseInt(byte,16)));const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:saltBytes,iterations:150000,hash:'SHA-256'},material,256);return Array.from(new Uint8Array(bits),b=>b.toString(16).padStart(2,'0')).join('')}
async function legacyHash(password,salt){const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`${salt}:${password}`));return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')}
function showLoginView(mensaje){
  // Vuelve al login sin recargar (conserva el borrador restaurado en el editor).
  currentUser=null;
  document.querySelector('#dashboard').hidden=true;
  document.querySelector('#auth-view').hidden=false;
  setLoginMode();
  if(mensaje){const e=document.querySelector('#auth-error');if(e){e.textContent=mensaje;e.hidden=false}}
  detectBackend().then(u=>{if(u)showDashboard({id:u.id,name:u.name,username:u.username,role:u.role})});
}
function showError(message){const error=document.querySelector('#auth-error');error.textContent=message;error.hidden=false}
function showDashboard(user){currentUser=user;document.querySelector('#auth-view').hidden=true;document.querySelector('#dashboard').hidden=false;document.querySelector('#signed-user').textContent=(()=>{const rol=user.role==='admin'?'Administrador':'Editor';return String(user.name||'').trim().toLowerCase()===rol.toLowerCase()?rol:`${user.name} · ${rol}`})();document.querySelector('#tab-users').hidden=user.role!=='admin';document.querySelector('#tab-news').click();renderManaged();if(user.role==='admin')renderUsers()}
let apiNewsCache=[];let newsPage=1;const NEWS_PER_PAGE=6;
const MAX_FOTOS=100;      // tope por noticia (el servidor lo confirma en cada respuesta)
const LOTE_FOTOS=10;      // fotos por petición, para no depender de los límites del servidor
async function renderManaged(){
let entries;let totalNews;
if(API_MODE){
  try{
    let r;
    try{r=await api('api/admin/noticias.php?action=listar')}catch(e0){if(e0&&e0.status===401){await new Promise(z=>setTimeout(z,700));r=await api('api/admin/noticias.php?action=listar')}else throw e0}
    apiNewsCache=r.data.map(n=>({id:n.id,title:n.title,summary:n.summary,body:n.body,date:(n.published_at||'').slice(0,10),category:n.category,featured:Number(n.featured)>0,position:Number(n.featured)||0,photos:parsePhotos(n.photos),primaryPhotoIndex:n.primary_photo_index||0,image:n.image,official:Number(n.official)===1||n.official===true,status:n.status,video_url:n.video_url||''}));
  }catch(e){if(e&&e.status===401){showLoginView('Tu sesión expiró o se cerró. Inicia sesión de nuevo.');return}apiNewsCache=[]}
  entries=apiNewsCache.slice();totalNews=entries.length;if(window.AdminFiltro&&API_MODE){entries=AdminFiltro.apply('news','managed-news',entries,{textFn:n=>[n.title,n.summary,n.category,n.date].join(' '),statusFn:n=>n.status||'activo',catFn:n=>n.category,onChange:()=>{newsPage=1;renderManaged()}})}
}else entries=await allNews();
if(!API_MODE&&!LOCAL_MODE){const box6=document.querySelector('#managed-news');if(box6)box6.innerHTML='<p class="manage-hint">Sin conexión con el servidor.</p>';return}
document.querySelector('#published-count').textContent=(typeof totalNews==='number'?totalNews:entries.length);const box=document.querySelector('#managed-news');const newsPages=Math.max(1,Math.ceil(entries.length/NEWS_PER_PAGE));if(newsPage>newsPages)newsPage=newsPages;const shownNews=entries.slice((newsPage-1)*NEWS_PER_PAGE,newsPage*NEWS_PER_PAGE);box.innerHTML=entries.length?shownNews.map(n=>`<article class="managed-item"><div>${n.image?`<img src="${escapeHtml(n.image)}" alt="">`:'<span class="managed-thumb">CSJ</span>'}</div><div><h3>${escapeHtml(n.title)}</h3><small>${escapeHtml(n.date)} · ${escapeHtml(n.category)}${n.official?' · <b class="off-badge">Oficial</b>':''}${Number(n.position??n.featured)===2?' · Principal':Number(n.position??n.featured)===1?' · Secundaria':''}${n.status&&n.status!=='activo'?' · '+escapeHtml(n.status):''}</small><div class="managed-actions"><button type="button" data-edit="${escapeHtml(n.id)}">Editar</button><button type="button" data-delete="${escapeHtml(n.id)}">Eliminar</button></div></div></article>`).join('')+(newsPages>1?`<div class="pager"><button type="button" data-pg="prev" ${newsPage<=1?'disabled':''}>← Anterior</button><span>Página ${newsPage} de ${newsPages}</span><button type="button" data-pg="next" ${newsPage>=newsPages?'disabled':''}>Siguiente →</button></div>`:''):(typeof totalNews==='number'&&totalNews>0?'<p class="manage-hint">Ninguna noticia coincide con la búsqueda.</p>':'<p class="manage-hint">Aún no hay noticias publicadas.</p>');box.querySelectorAll('[data-pg]').forEach(b=>b.addEventListener('click',()=>{newsPage+=b.dataset.pg==='next'?1:-1;renderManaged()}));box.querySelectorAll('[data-edit]').forEach(button=>button.addEventListener('click',()=>editNews(button.dataset.edit)));box.querySelectorAll('[data-delete]').forEach(button=>button.addEventListener('click',async()=>{if(!await portalConfirm({title:'Archivar noticia',message:'¿Archivar esta noticia? Dejará de verse en el portal.',okText:'Archivar'}))return;try{if(API_MODE){const fd=new FormData();fd.append('action','archivar');fd.append('id',button.dataset.delete);await api('api/admin/noticias.php',{method:'POST',body:fd})}else await deleteNews(button.dataset.delete);renderManaged()}catch(e){portalAlert('No se pudo archivar',e.message)}}))}
async function renderUsers(){if(!currentUser||currentUser.role!=='admin')return;
let list;
if(API_MODE){
  try{
    const r=await api('api/admin/usuarios.php?action=listar');
    list=r.data.map(u=>({id:u.id,name:u.display_name,username:u.username,role:u.role,active:u.status==='activo',remote:true}));
  }catch{list=[]}
}else list=getUsers();
document.querySelector('#user-count').textContent=list.length;const box=document.querySelector('#users-list');box.innerHTML=list.map(user=>`<article class="managed-item user-item"><div class="user-avatar">${escapeHtml((user.name||user.username).slice(0,1).toUpperCase())}</div><div><h3>${escapeHtml(user.name||user.username)}</h3><small>@${escapeHtml(user.username)} · ${user.role==='admin'?'Administrador':'Editor de contenidos'} · ${user.active?'Activo':'Desactivado'}</small><div class="managed-actions">${(user.id==='admin-main'||(API_MODE&&user.username==='admin'))&&list.length<=1&&!API_MODE?'<span class="protected-user">Cuenta principal</span>':`<button type="button" data-toggle-user="${escapeHtml(String(user.id))}">${user.active?'Desactivar':'Activar'}</button><button type="button" data-delete-user="${escapeHtml(String(user.id))}">Eliminar</button>`}</div></div></article>`).join('');box.querySelectorAll('[data-toggle-user]').forEach(button=>button.addEventListener('click',async()=>{try{if(API_MODE){const fd=new FormData();fd.append('action','actualizar');fd.append('id',button.dataset.toggleUser);const target=list.find(u=>String(u.id)===button.dataset.toggleUser);fd.append('name',target.name);fd.append('role',target.role);fd.append('status',target.active?'inactivo':'activo');await api('api/admin/usuarios.php',{method:'POST',body:fd})}else{const users=getUsers();const user=users.find(item=>item.id===button.dataset.toggleUser);if(!user)return;user.active=!user.active;saveUsers(users)}renderUsers()}catch(e){portalAlert('No se pudo actualizar',e.message)}}));box.querySelectorAll('[data-delete-user]').forEach(button=>button.addEventListener('click',async()=>{if(API_MODE){if(!await portalConfirm({title:'Desactivar acceso',message:'¿Desactivar este acceso? El usuario perderá el acceso al panel.',okText:'Desactivar'}))return;try{const fd=new FormData();fd.append('action','desactivar');fd.append('id',button.dataset.deleteUser);await api('api/admin/usuarios.php',{method:'POST',body:fd});renderUsers()}catch(e){portalAlert('No se pudo desactivar',e.message)}return}if(!await portalConfirm({title:'Eliminar acceso',message:'¿Eliminar este acceso local? El usuario perderá acceso en este navegador.',okText:'Eliminar'}))return;saveUsers(getUsers().filter(user=>user.id!==button.dataset.deleteUser));renderUsers()}))}
function renderPhotoPreview(){const panel=document.querySelector('#image-preview');const list=document.querySelector('#photo-list');panel.hidden=editingPhotos.length===0;list.innerHTML=editingPhotos.map((photo,index)=>`<div class="photo-preview-card ${index===primaryPhotoIndex?'is-primary':''}"><img src="${photo.src}" alt="Vista previa de la foto ${index+1}"><label><input type="radio" name="primary-photo" value="${index}" ${index===primaryPhotoIndex?'checked':''}> Principal</label><small>${formatBytes(photo.processedBytes||estimateDataUrlBytes(photo.src))}</small><button type="button" data-remove-photo="${index}" aria-label="Quitar foto ${index+1}">×</button></div>`).join('');list.querySelectorAll('[name="primary-photo"]').forEach(radio=>radio.addEventListener('change',()=>{primaryPhotoIndex=Number(radio.value);renderPhotoPreview()}));list.querySelectorAll('[data-remove-photo]').forEach(button=>button.addEventListener('click',()=>{const index=Number(button.dataset.removePhoto);editingPhotos.splice(index,1);if(index===primaryPhotoIndex)primaryPhotoIndex=0;else if(index<primaryPhotoIndex)primaryPhotoIndex--;renderPhotoPreview();updatePhotoSummary()}))}
function updatePhotoSummary(){const info=document.querySelector('#image-optimization-info');if(!editingPhotos.length){info.textContent='';return}const original=editingPhotos.reduce((sum,photo)=>sum+(photo.originalBytes||photo.processedBytes||estimateDataUrlBytes(photo.src)),0);const processed=editingPhotos.reduce((sum,photo)=>sum+(photo.processedBytes||estimateDataUrlBytes(photo.src)),0);info.textContent=`${editingPhotos.length} ${editingPhotos.length===1?'foto procesada':'fotos procesadas'} · ${formatBytes(original)} → ${formatBytes(processed)} · marca una como principal`}
function clearEditor(){document.querySelector('#news-form').reset();document.querySelector('#edit-id').value='';document.querySelector('#form-title').textContent='Nueva noticia';document.querySelector('#image-optimization-info').textContent='';document.querySelector('#news-date').value=localDate();document.querySelector('#form-error').hidden=true;editingPhotos=[];primaryPhotoIndex=0;compressionPromise=null;renderPhotoPreview()}
async function editNews(id){const news=API_MODE?apiNewsCache.find(n=>n.id===id):(await savedNews()).find(n=>n.id===id);if(!news)return;document.querySelector('#edit-id').value=news.id;document.querySelector('#news-title').value=news.title;document.querySelector('#news-summary').value=news.summary;document.querySelector('#news-body').value=news.body;document.querySelector('#news-date').value=news.date;document.querySelector('#news-category').value=news.category;const position=Number(news.position??news.featured)||0;document.querySelector('input[name="news-position"][value="'+position+'"]').checked=true;document.querySelector('#news-video').value=news.video_url||news.video||'';editingPhotos=Array.isArray(news.photos)&&news.photos.length?news.photos.map((photo,index)=>typeof photo==='string'?{src:photo,processedBytes:estimateDataUrlBytes(photo),serverIndex:index}:{src:photo.src,processedBytes:estimateDataUrlBytes(photo.src||''),serverIndex:index}):news.image?[{src:news.image,processedBytes:estimateDataUrlBytes(news.image),serverIndex:-1}]:[];primaryPhotoIndex=Math.min(news.primaryPhotoIndex||0,Math.max(0,editingPhotos.length-1));compressionPromise=null;renderPhotoPreview();updatePhotoSummary();document.querySelector('#form-title').textContent='Editar noticia';document.querySelector('#news-form').scrollIntoView({behavior:'smooth',block:'start'})}
function estimateDataUrlBytes(dataUrl){const payload=dataUrl.split(',')[1]||'';return Math.round(payload.length*.75)}
function formatBytes(bytes){if(bytes<1024)return `${bytes} B`;if(bytes<1024*1024)return `${(bytes/1024).toFixed(0)} KB`;return `${(bytes/(1024*1024)).toFixed(1)} MB`}
function optimizeImage(file){return new Promise((resolve,reject)=>{if(!file)return resolve(null);const reader=new FileReader();reader.onerror=()=>reject(Error(`No se pudo leer “${file.name}”.`));reader.onload=()=>{const image=new Image();image.onerror=()=>reject(Error(`No se pudo procesar “${file.name}”. El formato o las dimensiones podrían no ser compatibles con este navegador.`));image.onload=()=>{const scale=Math.min(1,1600/image.width,1200/image.height);const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const context=canvas.getContext('2d');if(!context)return reject(Error('El navegador no pudo iniciar la compresión de imagen.'));context.drawImage(image,0,0,canvas.width,canvas.height);let output=canvas.toDataURL('image/webp',.76);if(!output.startsWith('data:image/webp')){context.fillStyle='#fff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);output=canvas.toDataURL('image/jpeg',.76)}resolve({src:output,originalBytes:file.size,processedBytes:estimateDataUrlBytes(output),width:canvas.width,height:canvas.height,format:output.startsWith('data:image/webp')?'WebP':'JPEG',name:file.name})};image.src=reader.result};reader.readAsDataURL(file)})}
async function compressFiles(files,onProgreso){
  const total=files.length;
  let hechas=0,siguiente=0;
  const resultados=new Array(total);
  const info=document.querySelector('#image-optimization-info');
  const trabajador=async()=>{
    while(true){
      const i=siguiente++;if(i>=total)return;
      try{resultados[i]=await optimizeImage(files[i])}catch(e){resultados[i]={error:e}}
      hechas++;
      if(info)info.textContent=`Procesando foto ${hechas} de ${total}…`;
      if(onProgreso)onProgreso(hechas,total);
    }
  };
  const paralelos=Math.min(4,total);
  await Promise.all(Array.from({length:paralelos},trabajador));
  return resultados;
}
function clearUserForm(){document.querySelector('#user-form').reset();document.querySelector('#user-edit-id').value='';document.querySelector('#user-form-title').textContent='Crear usuario';document.querySelector('#save-user-button').innerHTML='Crear usuario <span>→</span>';document.querySelector('#user-error').hidden=true}
function mostrarAvisoCambioClave(){
  if(document.querySelector('#must-change'))return;
  const bar=document.createElement('div');
  bar.id='must-change';bar.className='must-change-banner';bar.setAttribute('role','alert');
  bar.innerHTML='<b>Cambia tu contraseña temporal ahora.</b><span>Por seguridad, define tu propia clave en “Mi cuenta · cambiar contraseña” antes de seguir publicando.</span>';
  const dash=document.querySelector('#dashboard');
  dash.insertBefore(bar,dash.firstChild);
  const acc=document.querySelector('.account-card');
  if(acc)acc.open=true;
}

const authForm=document.querySelector('#auth-form');
authForm.addEventListener('submit',async event=>{event.preventDefault();const submit=event.currentTarget.querySelector('button[type="submit"]');if(submit.disabled)return;submit.disabled=true;try{const password=document.querySelector('#password').value;try{
if(API_MODE){
  const fd=new FormData();fd.append('action','login');
  fd.append('username',document.querySelector('#username').value.trim());
  fd.append('password',password);
  const r=await api('api/auth.php',{method:'POST',body:fd});
  CSRF=r.csrf||CSRF;
  sessionStorage.removeItem(SESSION_KEY);
  showDashboard({id:r.user.id,name:r.user.name,username:r.user.username,role:r.user.role});
  if(r.user.mustChange)mostrarAvisoCambioClave();
  return;
}
if(localBloqueado('Sin conexión con el servidor. No se puede iniciar sesión en este momento.'))return;
const username=document.querySelector('#username').value.trim().toLocaleLowerCase('es');const user=getUsers().find(item=>item.username.toLocaleLowerCase('es')===username);if(!user||!user.active)return showError('Usuario o contraseña incorrectos, o cuenta desactivada.');const hash=user.algorithm==='legacy-sha256'?await legacyHash(password,user.salt):await hashPassword(password,user.salt);if(hash!==user.hash)return showError('Usuario o contraseña incorrectos.');sessionStorage.setItem(SESSION_KEY,JSON.stringify({id:user.id}));showDashboard(user)}catch(e){showError(e.message||'No se pudo validar el acceso. Prueba en un navegador actualizado.')}}finally{submit.disabled=false}});
(async()=>{const remote=await detectBackend();if(remote){showDashboard({id:remote.id,name:remote.name,username:remote.username,role:remote.role});if(remote.mustChange)mostrarAvisoCambioClave();return}if(LOCAL_MODE){try{const session=JSON.parse(sessionStorage.getItem(SESSION_KEY)||'null');const user=session&&getUsers().find(item=>item.id===session.id&&item.active);if(user)showDashboard(user)}catch{}}})();
async function hacerLogout(){
  if(API_MODE){
    try{
      const fd=new FormData();fd.append('action','logout');
      await api('api/auth.php',{method:'POST',body:fd});
    }catch{
      const msg='No se pudo cerrar la sesión en el servidor. Vuelve a intentarlo.';
      if(window.portalAlert)portalAlert('Cierre de sesión',msg);
      else window.alert(msg);
      return;
    }
  }
  sessionStorage.removeItem(SESSION_KEY);
  location.reload();
}
document.querySelector('#logout-button').addEventListener('click',async()=>{
  // Con subida en curso, pedir confirmación en el centro en vez del aviso del navegador.
  if(uploadsActivas>0){mostrarAlertaCarga(hacerLogout);return}
  hacerLogout();
});
document.querySelector('#tab-news').addEventListener('click',()=>{document.querySelector('#tab-news').classList.add('active');document.querySelector('#tab-news').setAttribute('aria-selected','true');document.querySelector('#tab-users').classList.remove('active');document.querySelector('#tab-users').setAttribute('aria-selected','false');document.querySelector('#news-panel').hidden=false;document.querySelector('#users-panel').hidden=true;var sp=document.querySelector('#services-panel');if(sp)sp.hidden=true;var ts=document.querySelector('#tab-services');if(ts){ts.classList.remove('active');ts.setAttribute('aria-selected','false')}var ep=document.querySelector('#equipo-panel');if(ep)ep.hidden=true;var te=document.querySelector('#tab-equipo');if(te){te.classList.remove('active');te.setAttribute('aria-selected','false')}});
document.querySelector('#tab-users').addEventListener('click',()=>{if(!currentUser||currentUser.role!=='admin')return;document.querySelector('#tab-users').classList.add('active');document.querySelector('#tab-users').setAttribute('aria-selected','true');document.querySelector('#tab-news').classList.remove('active');document.querySelector('#tab-news').setAttribute('aria-selected','false');document.querySelector('#users-panel').hidden=false;document.querySelector('#news-panel').hidden=true;var sp2=document.querySelector('#services-panel');if(sp2)sp2.hidden=true;var ts2=document.querySelector('#tab-services');if(ts2){ts2.classList.remove('active');ts2.setAttribute('aria-selected','false')};var ep2=document.querySelector('#equipo-panel');if(ep2)ep2.hidden=true;var te2=document.querySelector('#tab-equipo');if(te2){te2.classList.remove('active');te2.setAttribute('aria-selected','false')};renderUsers()});
document.querySelector('#news-image').addEventListener('change',async event=>{const files=Array.from(event.target.files||[]);event.target.value='';if(!files.length)return;document.querySelector('#image-preview').hidden=false;const preceding=compressionPromise;const task=(async()=>{if(preceding)await preceding.catch(()=>{});const results=await compressFiles(files);const rejected=results.filter(p=>p?.error);const added=results.map((p,i)=>{if(!p||p.error)return null;const file=photoFileFromDataUrl(p.src,files[i]?.name);return {...p,file:file||files[i]||null,serverIndex:-1}}).filter(p=>p?.file);if(rejected.length){const message=document.querySelector('#form-error');message.textContent=rejected.map(p=>p.error.message).join(' ');message.hidden=false}if(editingPhotos.length===0)primaryPhotoIndex=0;if(primaryPhotoIndex>=editingPhotos.length+added.length)primaryPhotoIndex=0;editingPhotos=[...editingPhotos,...added];renderPhotoPreview();updatePhotoSummary()})();compressionPromise=task;document.querySelector('#clear-form').disabled=true;document.querySelector('#remove-all-photos').disabled=true;try{await task}catch(error){const message=document.querySelector('#form-error');message.textContent=error.message;message.hidden=false}finally{if(compressionPromise===task){compressionPromise=null;document.querySelector('#clear-form').disabled=false;document.querySelector('#remove-all-photos').disabled=false}}});
document.querySelector('#remove-all-photos').addEventListener('click',()=>{editingPhotos=[];primaryPhotoIndex=0;compressionPromise=null;document.querySelector('#news-image').value='';renderPhotoPreview();updatePhotoSummary()});
document.querySelector('#clear-form').addEventListener('click',event=>{event.preventDefault();clearEditor()});
document.querySelector('#news-form').addEventListener('submit',async event=>{event.preventDefault();const button=event.currentTarget.querySelector('button[type="submit"]');if(button.disabled)return;button.disabled=true;const error=document.querySelector('#form-error');error.hidden=true;try{
if(compressionPromise){progresoSubida('Terminando de procesar fotos…');await compressionPromise}
if(API_MODE){
  // Segundo plano: no se espera a la subida; el toast avisa al terminar.
  // Antidoble-clic: ignora reenvíos accidentales en 2 segundos.
  const ahora=Date.now();
  if(submitNewsToApi._ultimo&&ahora-submitNewsToApi._ultimo<2000)return;
  submitNewsToApi._ultimo=ahora;
  submitNewsToApi(selectedNewsPosition());
  return;
}
if(localBloqueado())return;
const editId=document.querySelector('#edit-id').value;const photos=editingPhotos;const primaryPhoto=photos[primaryPhotoIndex]||photos[0]||null;const next={id:editId||`news-${Date.now()}`,title:document.querySelector('#news-title').value.trim(),summary:document.querySelector('#news-summary').value.trim(),body:document.querySelector('#news-body').value.trim(),date:document.querySelector('#news-date').value,category:document.querySelector('#news-category').value,photos,primaryPhotoIndex:Math.max(0,primaryPhoto?photos.indexOf(primaryPhoto):0),image:primaryPhoto?.src||'',featured:selectedNewsPosition()};await writeNews(next);clearEditor();renderManaged()}catch(err){error.textContent=err.name==='QuotaExceededError'?'El navegador no tiene espacio suficiente para esta galería. Reduce la cantidad o resolución de fotos e inténtalo de nuevo.':err.message||'No se pudo guardar la noticia.';error.hidden=false}finally{button.disabled=false}});
document.querySelector('#user-form').addEventListener('submit',async event=>{event.preventDefault();const submit=event.currentTarget.querySelector('button[type="submit"]');if(submit.disabled)return;submit.disabled=true;try{const error=document.querySelector('#user-error');error.hidden=true;const name=document.querySelector('#user-name').value.trim();const username=document.querySelector('#new-username').value.trim().toLocaleLowerCase('es');const password=document.querySelector('#new-user-password').value;const role=document.querySelector('#user-role').value;if(!/^[a-z0-9._-]{3,40}$/.test(username)){error.textContent='Usa de 3 a 40 caracteres: letras, números, punto, guion o guion bajo.';error.hidden=false;return}if(password.length<10){error.textContent='La contraseña inicial debe tener al menos 10 caracteres.';error.hidden=false;return}
if(API_MODE){
  try{
    const fd=new FormData();fd.append('action','crear');
    fd.append('name',name);fd.append('username',username);fd.append('password',password);fd.append('role',role);
    await api('api/admin/usuarios.php',{method:'POST',body:fd});
    clearUserForm();renderUsers();
  }catch(e){error.textContent=e.message;error.hidden=false}
  return;
}
if(localBloqueado())return;
const users=getUsers();if(users.some(user=>user.username.toLocaleLowerCase('es')===username)){error.textContent='Ese nombre de usuario ya existe.';error.hidden=false;return}try{const salt=randomSalt();users.push({id:`user-${Date.now()}`,name,username,role,active:true,salt,hash:await hashPassword(password,salt),algorithm:'pbkdf2'});saveUsers(users);clearUserForm();renderUsers()}catch{error.textContent='No se pudo guardar el usuario en este navegador.';error.hidden=false}}finally{submit.disabled=false}});
document.querySelector('#clear-user-form').addEventListener('click',event=>{event.preventDefault();clearUserForm()});
document.querySelector('#acc-save').addEventListener('click',async()=>{
  const err=document.querySelector('#acc-error'),ok=document.querySelector('#acc-ok');
  err.hidden=true;ok.hidden=true;
  const current=document.querySelector('#acc-current').value;
  const next=document.querySelector('#acc-new').value;
  if(next.length<10){err.textContent='La nueva clave debe tener al menos 10 caracteres.';err.hidden=false;return}
  try{
    if(API_MODE){
      const fd=new FormData();fd.append('action','password');fd.append('current',current);fd.append('new',next);
      const result=await api('api/auth.php',{method:'POST',body:fd});
      CSRF=result.csrf||CSRF;
      renderManaged();
      if(currentUser?.role==='admin')renderUsers();
    }else{
      if(localBloqueado())return;
      if(!currentUser)throw Error('Sin sesión.');
      const users=getUsers();const u=users.find(x=>x.id===currentUser.id);
      const hash=u.algorithm==='legacy-sha256'?await legacyHash(current,u.salt):await hashPassword(current,u.salt);
      if(hash!==u.hash)throw Error('La clave actual no es correcta.');
      u.salt=randomSalt();u.hash=await hashPassword(next,u.salt);u.algorithm='pbkdf2';saveUsers(users);
    }
    document.querySelector('#acc-current').value='';document.querySelector('#acc-new').value='';
    document.querySelector('#must-change')?.remove();ok.hidden=false;
  }catch(e){err.textContent=e.message;err.hidden=false}
});
document.querySelector('#news-date').value=localDate();
