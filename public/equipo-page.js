/* Equipo en Nosotros: integrantes activos agrupados por área (api/equipo.php) */
(function(){
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  var box=document.querySelector('[data-equipo-grupos]');
  var respaldo=document.querySelector('[data-equipo-respaldo]');
  if(!box)return;
  fetch('api/equipo.php',{headers:{'Accept':'application/json'}}).then(function(r){if(!r.ok)throw new Error('No disponible');return r.json()}).then(function(j){
    if(!j.ok||!Array.isArray(j.data)||!j.data.length){
      box.innerHTML='<p class="empty-note">El equipo se publicará próximamente.</p>';return;
    }
    var grupos={};
    j.data.forEach(function(m){var a=String(m.area||'Equipo').trim()||'Equipo';(grupos[a]=grupos[a]||[]).push(m)});
    var areas=Object.keys(grupos).sort(function(a,b){return a.localeCompare(b,'es')});
    box.innerHTML=areas.map(function(a){
      var cards=grupos[a].map(function(m,i){
        var foto=m.photo?'<img src="'+esc(m.photo)+'" alt="'+esc(m.name)+'" loading="lazy">':'<div class="avatar-placeholder">✳</div>';
        return '<article class="team-card"><div class="team-photo">'+foto+'</div><div class="team-info"><span>'+esc(a.toUpperCase())+'</span><h3>'+esc(m.name)+'</h3><p>'+esc(m.role)+'</p></div></article>';
      }).join('');
      return '<div class="team-group"><h3 class="team-area-title">'+esc(a)+'</h3><div class="team-grid">'+cards+'</div></div>';
    }).join('');
  }).catch(function(){
    if(respaldo)respaldo.hidden=false;
    box.innerHTML='<p class="empty-note">Sin conexión. Intenta recargar la página.</p>';
  });
})();
