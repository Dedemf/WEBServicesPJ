/* Sedes: directorio + mapa con coordenadas oficiales (api/sedes.php) */
document.body.setAttribute('data-sedes-custom','1');
(function(){
  var ICONS={
    pin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>',
    phone:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>',
    map:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 20 3 17V4l6 3 6-3 6 3v13l-6-3-6 3Z"/><path d="M9 7v13M15 4v13"/></svg>'
  };
  function sedeCode(name){
    var w=String(name||'').replace(/^Sede\s+/i,'').split(/\s+/)
      .filter(function(t){return /[A-Za-zÁÉÍÓÚÑáéíóúñ]/.test(t)}).slice(0,2);
    if(!w.length)return 'SJ';
    return w.length>1?(w[0].charAt(0)+w[1].charAt(0)).toUpperCase():w[0].slice(0,2).toUpperCase();
  }
  document.querySelectorAll('.feature-contact span,.feature-contact a').forEach(function(el){
    el.innerHTML = el.innerHTML.replace('ICONPIN',ICONS.pin).replace('ICONPHONE',ICONS.phone).replace('ICONMAP',ICONS.map);
  });

  var search=document.getElementById('sede-search');
  var chips=document.querySelector('[data-sedes-chips]');
  function provinciaActiva(){
    var a=chips?chips.querySelector('.chip[aria-pressed="true"]'):null;
    return a?a.getAttribute('data-province'):'';
  }
  var dataPromise;
  function cargar(q){
    if(!dataPromise)dataPromise=fetch('api/sedes.php',{headers:{'Accept':'application/json'}}).then(function(r){if(!r.ok)throw new Error('No disponible');return r.json()}).then(function(j){if(!j.ok||!Array.isArray(j.data))throw new Error('Respuesta no válida');return j});
    dataPromise.then(function(j){
      q=search?search.value.trim():q;
      var box=document.querySelector('[data-sedes]');
      function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
      var mapSelect=document.getElementById('sede-map-select');
      function extraerCoords(url){
        var s=String(url||'');
        var m=s.match(/daddr=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
          ||s.match(/[?&]ll=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
          ||s.match(/destination=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/)
          ||s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
        if(!m)return null;
        var lat=Number(m[1]),lon=Number(m[2]);
        if(!isFinite(lat)||!isFinite(lon)||lat<-90||lat>90||lon<-180||lon>180)return null;
        return [lat,lon];
      }
      var mapa=null,marcadores=[];
      function rutaGoogle(lat,lon){return 'https://www.google.com/maps/dir/?api=1&destination='+lat+','+lon}
      function vistaRegional(){
        var large=document.getElementById('sede-map-large');
        if(!mapa)return;
        var pts=marcadores.filter(function(m){return !!m}).map(function(m){return m.getLatLng()});
        if(pts.length)mapa.fitBounds(L.latLngBounds(pts).pad(0.15));
        else mapa.setView([-7.05,-76.725],7);
        if(large)large.href='https://www.openstreetmap.org/#map=8/-7.05/-76.725';
      }
      function enfocarSede(index){
        var large=document.getElementById('sede-map-large');
        var m=marcadores[index];
        if(!mapa||!m)return;
        mapa.setView(m.getLatLng(),15);
        m.openPopup();
        if(large){var ll=m.getLatLng();large.href=rutaGoogle(ll.lat.toFixed(6),ll.lng.toFixed(6))}
      }
      function inicializarMapa(datos){
        if(mapa)return;
        var cont=document.getElementById('sede-map');
        if(!cont)return;
        if(typeof L==='undefined'){cont.innerHTML='<p class="empty-note">Mapa no disponible sin conexión. <a class="text-link" href="https://www.openstreetmap.org/#map=8/-7.05/-76.725" target="_blank" rel="noopener">Abrir mapa ↗</a></p>';return}
        mapa=L.map('sede-map',{scrollWheelZoom:false}).setView([-7.05,-76.725],7);
        mapa.on('click',function(){mapa.scrollWheelZoom.enable()});
        mapa.on('mouseout',function(){mapa.scrollWheelZoom.disable()});
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'}).addTo(mapa);
        marcadores=datos.map(function(s,i){
          var c=extraerCoords(s.map_url);
          if(!c)return null;
          var mk=L.marker([c[0],c[1]],{title:s.name,icon:L.divIcon({className:'sede-marker-wrap',html:'<span class="sede-marker"></span>',iconSize:[20,20],iconAnchor:[10,10],popupAnchor:[0,-11]})}).addTo(mapa);
          var popup=document.createElement('div');
          var name=document.createElement('b');
          name.textContent=s.name||'';
          var directions=document.createElement('a');
          directions.href=rutaGoogle(c[0],c[1]);
          directions.target='_blank';
          directions.rel='noopener';
          directions.textContent='Cómo llegar ↗';
          popup.append(name,document.createElement('br'),document.createTextNode(s.address||''),document.createElement('br'),directions);
          mk.bindPopup(popup);
          mk.on('click',function(){
            if(mapSelect)mapSelect.value=String(i);
            var large=document.getElementById('sede-map-large');
            if(large)large.href=rutaGoogle(c[0],c[1]);
          });
          return mk;
        });
        vistaRegional();
      }
      if(mapSelect&&!mapSelect.dataset.ready){
        mapSelect.dataset.ready='1';
        mapSelect.innerHTML='<option value="">Vista regional · todas las sedes</option>'+j.data.map(function(s,index){return '<option value="'+index+'">'+esc(s.name)+'</option>'}).join('');
        inicializarMapa(j.data);
        mapSelect.addEventListener('change',function(){
          if(mapSelect.value==='')vistaRegional();
          else enfocarSede(Number(mapSelect.value));
        });
      }
      var provs=j.provincias||[];
      if(chips&&!chips.dataset.ready){
        chips.dataset.ready='1';
        chips.innerHTML=provs.map(function(p){return '<button type="button" class="chip" aria-pressed="false" data-province="'+esc(p)+'">'+esc(p)+'</button>'}).join('');
        chips.querySelectorAll('.chip').forEach(function(chip){
          chip.addEventListener('click',function(){
            var on=chip.getAttribute('aria-pressed')==='true';
            chips.querySelectorAll('.chip').forEach(function(c){c.setAttribute('aria-pressed','false')});
            chip.setAttribute('aria-pressed',on?'false':'true');
            cargar(search.value.trim());
          });
        });
      }
      var prov=provinciaActiva();
      var lista=(j.data||[]).filter(function(s){return (!prov||s.province===prov)&&[s.name,s.address,s.province_district].join(' ').toLocaleLowerCase('es').includes(q.toLocaleLowerCase('es'))});
      document.getElementById('sede-results').textContent=lista.length+' '+(lista.length===1?'sede encontrada':'sedes encontradas');
      box.innerHTML=lista.map(function(s){
        var maps=(s.map_url&&/^https:\/\//i.test(s.map_url))?s.map_url:'https://www.gob.pe/institucion/csjsanmartin/sedes';
        var imageSource=/^https:\/\//i.test(String(s.image_source||'').trim())?s.image_source:maps;
        return '<article class="sede-card'+(s.is_central?' is-central':'')+'">'
           +(s.image_url?'<figure class="sede-official-photo"><img src="'+esc(s.image_url)+'" alt="'+esc(s.image_caption||s.name)+'" loading="lazy" width="640" height="360"><figcaption><a href="'+esc(imageSource)+'" target="_blank" rel="noopener">'+esc(s.image_caption)+' ↗</a></figcaption></figure>':'<div class="sede-photo-unavailable">Fotografía oficial no localizada</div>')
          +'<div class="sede-head"><span class="sede-badge" aria-hidden="true">'+esc(sedeCode(s.name))+'</span>'
          +'<div><h3>'+esc(s.name)+'</h3>'+(s.is_central?'<span class="sede-flag">Sede Central</span>':'')+'</div></div>'
          +'<p class="sede-addr">'+esc(s.address||'')+'</p>'
          +(s.province_district?'<p class="sede-meta">'+ICONS.pin+esc(s.province_district)+'</p>':'')
          +((s.hours||s.mesa_hours)?'<div class="sede-hours">'+(s.hours?'<span><b>Atención</b>'+esc(s.hours)+'</span>':'')+(s.mesa_hours?'<span><b>Mesa de Partes</b>'+esc(s.mesa_hours)+'</span>':'')+'</div>':'')
          +'<div class="sede-foot">'+(s.phone?'<div class="sede-contact-data"><a class="sede-tel" href="tel:'+esc(s.phone_kind==='central'?'+5142582080':s.phone.replace(/[^+0-9]/g,''))+'">'+ICONS.phone+esc(s.phone)+'</a><small>'+(s.phone_kind==='central'?'Central telefónica':'Teléfono de la sede')+'</small>'+(s.phone_extension?'<div class="sede-extension"><strong>'+esc(s.phone_extension)+'</strong><span>'+esc(s.phone_office)+'</span></div>':'')+'</div>':'')
          +'<a class="sede-map" target="_blank" rel="noopener" href="'+esc(maps)+'">Abrir mapa <b aria-hidden="true">↗</b></a></div></article>';
      }).join('')||'<p class="empty-note">Sin coincidencias'+(prov?' en '+esc(prov):'')+'. Prueba con otro término o consulta el <a class="text-link" target="_blank" rel="noopener" href="https://www.gob.pe/institucion/csjsanmartin/sedes">directorio oficial ↗</a></p>';
      document.querySelectorAll('[data-sedes-count]').forEach(function(c){c.textContent=String(j.total??j.data.length)});
      document.querySelectorAll('[data-sedes-provincias]').forEach(function(el){el.textContent=String(provs.length)});
    }).catch(function(){
      dataPromise=null;
      document.querySelector('[data-sedes]').innerHTML='<p class="empty-note">Sin conexión. Consulta el <a class="text-link" target="_blank" rel="noopener" href="https://www.gob.pe/institucion/csjsanmartin/sedes">directorio oficial ↗</a></p>';
    });
  }
  if(search)search.addEventListener('input',function(){cargar(this.value.trim())});
  document.getElementById('reset-sedes').addEventListener('click',function(){search.value='';chips.querySelectorAll('.chip').forEach(function(chip){chip.setAttribute('aria-pressed','false')});cargar('');search.focus()});
  cargar('');
})();
