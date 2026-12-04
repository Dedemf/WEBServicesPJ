/* Ficha de servicio: carga el detalle desde api/servicios.php?slug= */
(function(){
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var slug=new URLSearchParams(location.search).get('slug')||'';
if(!slug){document.getElementById('ficha-title').textContent='Selecciona un servicio';document.getElementById('ficha-box').innerHTML='<p class="empty-note">Falta el servicio. <a class="text-link" href="servicios.html">Ver catálogo</a></p>';return}
fetch('api/servicios.php?slug='+encodeURIComponent(slug),{headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){
if(!j.ok){throw new Error(j.error||'No disponible')}
var s=j.data;
var acceso=String(s.url||'').trim();
if(!/^https:\/\//i.test(acceso)) acceso='';
document.title=s.name+' | CSJ San Martín';
document.getElementById('ficha-title').textContent=s.name;
document.getElementById('crumb-name').textContent=s.name;
document.getElementById('ficha-summary').textContent=s.summary||'';
function block(t,v){return v?'<div class="side-box"><b>'+t+'</b><div>'+esc(v).replace(/\r?\n/g,'<br>')+'</div></div>':''}
document.getElementById('ficha-box').innerHTML=
'<div class="ficha-grid"><article class="ficha-card"><div class="card-badges"><span class="badge">'+esc(s.label||s.category||'')+'</span>'
+(acceso?'<span class="badge ok">Enlace verificado</span>':'<span class="badge warn">Enlace por confirmar</span>')+'</div>'
+'<h2>¿Qué es este servicio?</h2><p>'+esc(s.description||s.summary||'')+'</p>'
+(s.requisitos?'<h2>Requisitos</h2><div class="ficha-steps">'+esc(s.requisitos)+'</div>':'')
+(s.pasos?'<h2>Pasos para acceder</h2><div class="ficha-steps">'+esc(s.pasos)+'</div>':'')
+'</article><aside class="ficha-side">'
+block('Horario',s.horario)+block('Contacto',s.contacto)
+'<div class="side-box"><b>Acceso oficial</b>'+(acceso?'<a class="button button-red" target="_blank" rel="noopener" href="'+esc(acceso)+'">Acceder al servicio <span>↗</span></a><p style="font-size:12px;color:var(--muted)">Se abre en la plataforma oficial externa.</p>':'<p>Enlace por confirmar. Consulta en sede o en Gob.pe mientras se valida.</p>')+'</div>'
+'</aside></div>';
}).catch(function(e){document.getElementById('ficha-title').textContent='Servicio no disponible';document.getElementById('ficha-box').innerHTML='<p class="empty-note">'+esc(e.message)+' <a class="text-link" href="servicios.html">Volver al catálogo</a></p>'});
})();
