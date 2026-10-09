/* Mejoras v4: menú móvil, buscador hero, contraste, sedes, faqs, contadores */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function sedeCode(name){
  var w=String(name||'').replace(/^Sede\s+/i,'').split(/\s+/)
    .filter(function(t){return /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(t)}).slice(0,2);
  if(!w.length)return 'SJ';
  return w.length>1?(w[0].charAt(0)+w[1].charAt(0)).toUpperCase():w[0].slice(0,2).toUpperCase();
}
function initials(name){return sedeCode(name)}
var ICONS={
  pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>',
  phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>'
};

/* 1. Menú móvil */
var toggle=document.querySelector('.menu-toggle'),nav=document.getElementById('main-nav');
if(toggle&&nav){
  toggle.addEventListener('click',function(){
    var open=nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded',open?'true':'false');
    toggle.textContent=open?'✕':'☰';
  });
}
/* 2. Contraste (botón flotante accesible) */
var contrastBtn=document.querySelector('.contrast-toggle');
if(!contrastBtn){
  contrastBtn=document.createElement('button');
  contrastBtn.type='button';
  contrastBtn.className='contrast-toggle';
  contrastBtn.setAttribute('aria-label','Alternar alto contraste');
  contrastBtn.setAttribute('aria-pressed','false');
  contrastBtn.innerHTML='<span aria-hidden="true">◐</span>';
}
contrastBtn.addEventListener('click',function(){
  var on=document.body.classList.toggle('high-contrast');
  contrastBtn.setAttribute('aria-pressed',on?'true':'false');
  try{localStorage.setItem('csjsm_contrast',on?'1':'0')}catch(e){}
});
if(!contrastBtn.isConnected)document.body.appendChild(contrastBtn);
try{if(localStorage.getItem('csjsm_contrast')==='1'){document.body.classList.add('high-contrast');contrastBtn.setAttribute('aria-pressed','true')}}catch(e){}
/* 3. Reveal on scroll */
var revealEls=document.querySelectorAll('.reveal,.reveal-stagger');
if(revealEls.length&&'IntersectionObserver' in window){
  var io=new IntersectionObserver(function(entries){
    entries.forEach(function(en){if(en.isIntersecting){en.target.classList.add('is-visible');io.unobserve(en.target)}});
  },{threshold:.12});
  revealEls.forEach(function(el){io.observe(el)});
}else{
  revealEls.forEach(function(el){el.classList.add('is-visible')});
}

/* 4. Sedes dinámicas: si la página trae su propio render (body[data-sedes-custom])
      solo se actualizan los contadores mediante la API. */
function actualizarContadores(j){
  var total=(j.data||[]).length;
  document.querySelectorAll('[data-sedes-count]').forEach(function(c){
    if(!c.textContent.trim())c.textContent=total+(total===1?' sede':' sedes');
  });
  document.querySelectorAll('[data-sedes-provincias]').forEach(function(c){
    if(!c.textContent.trim())c.textContent=String((j.provincias||[]).length);
  });
}
function contarSedes(){
  fetch('api/sedes.php',{headers:{'Accept':'application/json'}}).then(function(r){return r.json()})
    .then(function(j){actualizarContadores(j)}).catch(function(){});
}
if(document.body.hasAttribute('data-sedes-custom')){
  contarSedes();
}else{
function sedeCard(s){
  var central=!!s.is_central;
  var maps=s.map_url?'https://maps.google.com/maps?daddr='+s.map_url.split('daddr=')[1]:'https://www.gob.pe/institucion/csjsanmartin/sedes';
  return '<article class="sede-card'+(central?' is-central':'')+'" data-province="'+esc(s.province||'')+'">'
    +'<div class="sede-head"><span class="sede-badge" aria-hidden="true">'+esc(initials(s.name))+'</span>'
    +'<div><h3>'+esc(s.name)+'</h3>'
    +(central?'<span class="sede-flag">Sede Central</span>':'')
    +'</div></div>'
    +'<p class="sede-addr">'+esc(s.address||'')+'</p>'
    +(s.province_district?'<p class="sede-meta">'+ICONS.pin+esc(s.province_district)+'</p>':'')
    +((s.hours||s.mesa_hours)?'<div class="sede-hours">'
        +(s.hours?'<span><b>Atención</b>'+esc(s.hours)+'</span>':'')
        +(s.mesa_hours?'<span><b>Mesa de Partes</b>'+esc(s.mesa_hours)+'</span>':'')
      +'</div>':'')
    +'<div class="sede-foot">'
      +(s.phone?'<span class="sede-tel">'+ICONS.phone+esc(s.phone)+'</span>':'')
      +'<a class="sede-map" target="_blank" rel="noopener" href="'+esc(maps)+'">Abrir mapa <b aria-hidden="true">↗</b></a>'
    +'</div></article>';
}
  document.querySelectorAll('[data-sedes]').forEach(function(box){
    fetch('api/sedes.php',{headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){
      if(!j.ok||!j.data||!j.data.length){box.innerHTML='<p class="empty-note">Directorio en actualización. Consulta el <a class="text-link" target="_blank" rel="noopener" href="https://www.gob.pe/institucion/csjsanmartin/sedes">directorio oficial ↗</a></p>';return}
      box.innerHTML=j.data.map(sedeCard).join('');
      actualizarContadores(j);
      var chips=document.querySelector('[data-sedes-chips]');
      if(chips&&(j.provincias||[]).length&&!chips.dataset.ready){
        chips.dataset.ready='1';
        chips.innerHTML=j.provincias.map(function(pr){
          return '<button type="button" class="chip" aria-pressed="false" data-province="'+esc(pr)+'">'+esc(pr)+'</button>';
        }).join('');
        chips.querySelectorAll('.chip').forEach(function(chip){
          chip.addEventListener('click',function(){
            var on=chip.getAttribute('aria-pressed')==='true';
            chips.querySelectorAll('.chip').forEach(function(c){c.setAttribute('aria-pressed','false')});
            chip.setAttribute('aria-pressed',on?'false':'true');
            filterSedes();
          });
        });
        filterSedes();
      }
    }).catch(function(){box.innerHTML='<p class="empty-note">Sin conexión a la base de datos. Ver <a class="text-link" target="_blank" rel="noopener" href="https://www.gob.pe/institucion/csjsanmartin/sedes">directorio oficial ↗</a></p>'});
  });
}

function filterSedes(){
  var active=document.querySelector('[data-sedes-chips] .chip[aria-pressed="true"]');
  var prov=active?active.getAttribute('data-province'):'';
  document.querySelectorAll('[data-sedes] .sede-card').forEach(function(card){
    card.style.display=(!prov||card.getAttribute('data-province')===prov)?'':'none';
  });
}

/* 5. FAQs dinámicas */
document.querySelectorAll('[data-faqs]').forEach(function(box){
  var q=box.getAttribute('data-faqs-q')||'';
  fetch('api/faqs.php'+(q?'?q='+encodeURIComponent(q):''),{headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){
    if(!j.ok||!j.data||!j.data.length){box.innerHTML='<p class="empty-note">Preguntas en actualización.</p>';return}
    box.innerHTML=j.data.map(function(f){
      return '<details class="faq-item"><summary>'+esc(f.question)+'</summary><p class="faq-body">'+esc(f.answer)+'</p></details>';
    }).join('');
  }).catch(function(){box.innerHTML='<p class="empty-note">Sin conexión a la base de datos.</p>'});
});
var faqSearch=document.querySelector('[data-faq-search]');
if(faqSearch){
  faqSearch.addEventListener('input',function(){
    var box=document.querySelector('[data-faqs]');if(!box)return;
    var q=faqSearch.value.trim();
    fetch('api/faqs.php'+(q?'?q='+encodeURIComponent(q):''),{headers:{'Accept':'application/json'}}).then(function(r){return r.json()}).then(function(j){
      box.innerHTML=(j.data||[]).map(function(f){
        return '<details class="faq-item"><summary>'+esc(f.question)+'</summary><p class="faq-body">'+esc(f.answer)+'</p></details>';
      }).join('')||'<p class="empty-note">Sin resultados para tu búsqueda.</p>';
    }).catch(function(){});
  });
}
})();
