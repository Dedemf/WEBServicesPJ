const NEWS_KEY = 'csjsm_news_prototype_v1';
const NEWS_DB='csjsm_news_store_v1';
let newsDatabasePromise;
const officialStory = {id:'official-1415894', title:'Corte de San Martín impulsa jornada educativa sobre la ruta de la flagrancia delictiva', summary:'Estudiantes conocieron de manera vivencial el funcionamiento del sistema de justicia y reflexionaron sobre la prevención del delito.', body:'La Corte Superior de Justicia de San Martín desarrolló una jornada educativa dirigida a estudiantes de secundaria, como parte de las acciones orientadas a fortalecer la cultura de legalidad y prevenir el delito entre adolescentes.\n\nLa actividad acercó a las y los estudiantes al funcionamiento del sistema de justicia y promovió la reflexión sobre sus derechos y responsabilidades.', date:'2026-07-03', category:'Servicios judiciales', image:'assets/noticia-oficial-2026.jpg', external:'https://www.gob.pe/institucion/csjsanmartin/noticias/1415894-corte-de-san-martin-impulsa-jornada-educativa-sobre-la-ruta-de-la-flagrancia-delictiva-para-prevenir-el-delito-en-adolescentes', featured:true, official:true};
function openNewsDatabase(){if(!('indexedDB'in window))return Promise.reject(Error('IndexedDB no está disponible'));if(!newsDatabasePromise)newsDatabasePromise=new Promise((resolve,reject)=>{const request=indexedDB.open(NEWS_DB,1);request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('news'))request.result.createObjectStore('news',{keyPath:'id'})};request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error)}).catch(error=>{newsDatabasePromise=null;throw error});return newsDatabasePromise}
async function readStoredNews(){const db=await openNewsDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction('news','readonly');const request=transaction.objectStore('news').getAll();request.onsuccess=()=>resolve(request.result||[]);request.onerror=()=>reject(request.error);})}
async function writeStoredNews(news){const db=await openNewsDatabase();return new Promise((resolve,reject)=>{const transaction=db.transaction('news','readwrite');transaction.objectStore('news').put(news);transaction.oncomplete=()=>resolve();transaction.onerror=()=>reject(transaction.error);transaction.onabort=()=>reject(transaction.error)})}
async function getNews(){try{let stored=await readStoredNews();if(!stored.length){const legacy=JSON.parse(localStorage.getItem(NEWS_KEY)||'[]');if(Array.isArray(legacy)&&legacy.length){for(const item of legacy)await writeStoredNews(item);localStorage.removeItem(NEWS_KEY);stored=legacy}}return [officialStory,...stored.filter(n=>n.id!==officialStory.id)]}catch{try{const legacy=JSON.parse(localStorage.getItem(NEWS_KEY)||'[]');return [officialStory,...(Array.isArray(legacy)?legacy.filter(n=>n.id!==officialStory.id):[])]}catch{return [officialStory]}}}
function escapeHtml(value=''){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function formatDate(date){try{return new Intl.DateTimeFormat('es-PE',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(`${date}T12:00:00Z`))}catch{return date}}
const iconPaths={document:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v5h5M10 13h5M10 17h5"/>',inbox:'<path d="M4 5h16v14H4z"/><path d="M4 13h4l2 3h4l2-3h4"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',bell:'<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 22h4"/>',coins:'<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v5c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 11v5c0 1.7 3.6 3 8 3 1.4 0 2.7-.2 3.8-.5"/>',person:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21a7 7 0 0 1 14 0"/>',archive:'<path d="M4 7h16v14H4zM3 3h18v4H3zM9 11h6"/>',chat:'<path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 9 9 0 0 1-4-.9L4 20l1.4-3.5A7 7 0 0 1 4 12c0-4.2 3.6-7.5 8-7.5s8 2.8 8 7z"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>',gavel:'<path d="m14 6 4 4M8 12l4 4M5 15l4 4M16 3l5 5M3 21h18"/><path d="m6 12 7-7 6 6-7 7z"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',book:'<path d="M4 4h7a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H4zM20 4h-3a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h3z"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="1"/><path d="M8 7V4h8v3M3 12h18M10 12v2h4v-2"/>',pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',shield:'<path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',heart:'<path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z"/>',clip:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4a3 3 0 0 1 6 0M9 11h6M9 15h6"/>',map:'<path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z"/><path d="M9 4v14M15 6v14"/>',idcard:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="11" r="2"/><path d="M13 9h5M13 13h5M5.5 16.5c.6-1.5 1.7-2 3-2s2.4.5 3 2"/>',grid:'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>'};
let services=[
 {name:'Mesa de Partes',description:'Presenta documentos mediante la mesa de partes virtual del Poder Judicial.',category:'digital',label:'Servicio digital',icon:'document',url:'https://sgd.pj.gob.pe/mpea/inicio',featured:true},
 {name:'Casilla Electrónica',description:'Accede al sistema de notificaciones electrónicas del Poder Judicial.',category:'digital',label:'Servicio digital',icon:'inbox',url:'https://casillas.pj.gob.pe/sinoe/login.xhtml',featured:true},
 {name:'Consulta de Expedientes',description:'Consulta información de expedientes judiciales en los canales institucionales.',category:'digital',label:'Servicio digital',icon:'search'},
 {name:'Notificaciones Judiciales',description:'Encuentra los canales oficiales para consultar notificaciones judiciales.',category:'digital',label:'Servicio digital',icon:'bell'},
 {name:'Recaudación y Aranceles',description:'Información sobre aranceles, tasas y servicios de recaudación judicial.',category:'digital',label:'Servicio digital',icon:'coins'},
 {name:'Registro de Peritos',description:'Información para profesionales y consulta del registro de peritos judiciales.',category:'institucional',label:'Información institucional',icon:'person'},
 {name:'Archivo Central',description:'Orientación sobre los servicios y la atención del Archivo Central.',category:'atencion',label:'Atención al usuario',icon:'archive'},
 {name:'Orientación al Usuario',description:'Encuentra canales institucionales de orientación y atención.',category:'atencion',label:'Atención al usuario',icon:'chat',url:'https://www.gob.pe/institucion/csjsanmartin/contacto-y-numeros-de-emergencias',featured:true},
 {name:'Remates Judiciales',description:'Consulta y participa en procesos de remates judiciales electrónicos.',category:'digital',label:'Servicio digital',icon:'gavel',url:'https://remaju.pj.gob.pe',featured:true},
 {name:'Acceso a la Información Pública',description:'Conoce el canal oficial para solicitar información pública.',category:'institucional',label:'Información institucional',icon:'info',url:'https://www.transparencia.gob.pe/enlaces/pte_transparencia_enlaces.aspx?id_entidad=10231'},
 {name:'Libro de Reclamaciones',description:'Accede al Libro de Reclamaciones del Poder Judicial.',category:'atencion',label:'Atención al usuario',icon:'book',url:'https://www.pj.gob.pe/wps/wcm/connect/cortesuprema/s_cortes_suprema_home/as_servicios/as_enlaces_de_interes/as_libro_de_reclamaciones/libro_reclamaciones_url'},
 {name:'Convocatorias CAS',description:'Consulta oportunidades laborales en los canales institucionales.',category:'institucional',label:'Información institucional',icon:'briefcase',url:'https://www.gob.pe/institucion/csjsanmartin/tramites-y-servicios'},
 {name:'Directorio de sedes',description:'Consulta sedes, direcciones y canales de atención publicados oficialmente.',category:'atencion',label:'Atención al usuario',icon:'pin',url:'https://www.gob.pe/institucion/csjsanmartin/sedes'},
 {name:'Otros servicios',description:'Explora trámites y servicios publicados por la Corte en Gob.pe.',category:'institucional',label:'Información institucional',icon:'grid',url:'https://www.gob.pe/institucion/csjsanmartin/tramites-y-servicios'}
];
function newsPhotos(n){if(Array.isArray(n.photos)&&n.photos.length)return n.photos.map(photo=>typeof photo==='string'?{src:photo}:photo);return n.image?[{src:n.image}]:[]}
function mainNewsPhoto(n){const photos=newsPhotos(n);return photos[n.primaryPhotoIndex||0]?.src||photos[0]?.src||n.image||''}
function makeNewsCard(n){const href=safeLink(n.external)||`noticia.html?id=${encodeURIComponent(n.id)}`,target=n.external?' target="_blank" rel="noopener"':'';const cover=mainNewsPhoto(n);const media=cover?`<img src="${escapeHtml(cover)}" alt="${escapeHtml(n.title)}" loading="lazy">`:'<img src="assets/institucional-1.jpg" alt="" loading="lazy">';return `<article class="news-card${Number(n.position??n.featured)===2?' is-primary':''}"><a class="news-card-media" href="${escapeHtml(href)}"${target}>${media}<span class="news-card-tag">${escapeHtml(n.category||'Institucional')}</span>${n.video?'<span class="video-badge" aria-label="Incluye video">▶</span>':''}</a><div class="news-card-body"><span class="news-card-date">${escapeHtml(formatDate(n.date||''))}</span><h3>${escapeHtml(n.title)}</h3><p>${escapeHtml(n.summary)}</p><a class="news-read" href="${escapeHtml(href)}"${target}>${n.external?'Leer noticia oficial':'Leer noticia'} <span>→</span></a></div></article>`}
function toAppNews(n){return{id:n.id,title:n.title,summary:n.summary,body:n.body||n.summary,date:n.date||n.published_at,category:n.category,image:n.image,photos:Array.isArray(n.photos)&&n.photos.length?n.photos:(n.image?[{src:n.image}]:[]),primaryPhotoIndex:n.primaryPhotoIndex??n.primary_photo_index??0,external:n.external||'',video:n.video_url||n.video||'',featured:Number(n.featured)>0,position:Number(n.featured)||0,official:Number(n.official)===1||n.official===true}}
function dataWarning(selector){const box=document.querySelector(selector);if(!box||box.previousElementSibling?.dataset.dataWarning)return;const warning=document.createElement('p');warning.className='empty-note';warning.dataset.dataWarning='1';warning.setAttribute('role','status');warning.textContent='No se pudo cargar la información del servidor. Mostramos información de respaldo; recarga la página para volver a intentarlo.';box.before(warning)}
async function apiNews(){try{const r=await fetch('api/noticias.php',{headers:{'Accept':'application/json'}});const j=await r.json();if(j.ok&&Array.isArray(j.data))return j.data.map(toAppNews)}catch{}dataWarning('#home-news, #all-news');return null}
async function apiStory(id){try{const r=await fetch(`api/noticias.php?id=${encodeURIComponent(id)}`,{headers:{'Accept':'application/json'}});const j=await r.json();if(j.ok&&j.data)return toAppNews(j.data)}catch{}return null}
function fichaUrl(s){return s.slug?`servicio.html?slug=${encodeURIComponent(s.slug)}`:'servicios.html'}
function safeLink(value){if(!value)return '';try{const url=new URL(value,location.href);return ['https:','http:'].includes(url.protocol)?url.href:''}catch{return ''}}
function serviceIcon(s){
 const bySlug={'mesa-de-partes':'document','casilla-electronica':'envelope','orientacion-usuario':'people','remates-judiciales':'gavel','consulta-expedientes':'search','acceso-informacion-publica':'file-lock','libro-reclamaciones':'book','convocatorias-cas':'people'};
 const byIcon={document:'document',inbox:'envelope',chat:'people',person:'people',briefcase:'people',gavel:'gavel',search:'search',info:'file-lock',book:'book',pin:'pin'};
 const symbol=bySlug[s.slug]||byIcon[s.icon];
 return symbol?`<svg class="portal-symbol" viewBox="0 0 24 24"><use href="assets/portal-icons.svg#${symbol}"></use></svg>`:`<svg viewBox="0 0 24 24">${iconPaths[s.icon]||iconPaths.grid}</svg>`;
}
function serviceCard(s){const url=s.url?safeLink(s.url):'';return `<article class="service-card"><div class="card-icon" aria-hidden="true">${serviceIcon(s)}</div><div class="card-category">${escapeHtml(s.label)}</div><h3>${escapeHtml(s.name)}</h3><p>${escapeHtml(s.description)}</p>${s.slug?`<a class="card-action" href="${fichaUrl(s)}">Ver ficha <span aria-hidden="true">→</span></a>`:''}${url?`<a class="card-action external" href="${escapeHtml(url)}" target="_blank" rel="noopener">Acceder al servicio <span aria-label="Se abre en nueva pestaña">↗</span></a>`:'<span class="card-action disabled">Enlace por confirmar</span>'}</article>`}
function mapApiServices(data){return data.map(s=>({slug:s.slug||'',name:s.name,description:s.summary||'',category:s.category,label:s.label||s.category,icon:s.icon||'grid',url:s.url||'',featured:Number(s.featured)===1?1:0,order:s.sort_order??0}))}
async function apiServices(){try{const r=await fetch('api/servicios.php',{headers:{'Accept':'application/json'}});const j=await r.json();if(j.ok&&Array.isArray(j.data))return mapApiServices(j.data)}catch{}dataWarning('#service-grid, #service-preview');return null}
function renderNewsArticle(story,photos){
 const multiple=photos.length>1;
 const gallery=photos.length?`<section class="news-gallery" aria-labelledby="gallery-title">
 <div class="gallery-heading"><h2 id="gallery-title"><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="2"/><path d="m4 18 5-5 4 3 4-5 4 7"/></svg></span> Galería de fotos</h2><div class="gallery-controls"><span id="gallery-count" role="status">Foto 1 de ${photos.length}</span>${multiple?'<button class="gallery-arrow previous" type="button" aria-label="Foto anterior">‹</button><button class="gallery-arrow next" type="button" aria-label="Foto siguiente">›</button>':''}</div></div>
 <div class="gallery-layout${multiple?'':' single-photo'}"><figure class="gallery-main"><img id="gallery-main-image" src="${escapeHtml(photos[0].src)}" alt="${escapeHtml(story.title)} · foto 1 de ${photos.length}"><button class="gallery-expand" type="button">⤢ Ampliar</button></figure>${multiple?`<div class="gallery-thumbnails" role="group" aria-label="Fotos de la noticia">${photos.map((photo,index)=>`<button type="button" class="gallery-thumb ${index===0?'active':''}" data-gallery-index="${index}" aria-label="Mostrar foto ${index+1}" aria-pressed="${index===0}"><img src="${escapeHtml(photo.src)}" alt="" loading="lazy"></button>`).join('')}</div>`:''}</div></section>`:'';
 const video=safeLink(story.video);
 const videoBlock=video?`<aside class="article-video" aria-labelledby="video-title"><h2 id="video-title"><span aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="m8 4 13 8-13 8V4Z"/></svg></span> Video de la actividad</h2><div class="video-wrap"><iframe src="${escapeHtml(video)}" title="Video: ${escapeHtml(story.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></aside>`:'';
 const paragraphs=String(story.body||'').split(/\n\s*\n/).filter(p=>p.trim()).map(p=>`<p>${escapeHtml(p)}</p>`).join('');
 const official=safeLink(story.external);
 return `<header class="article-heading"><span class="article-category">${escapeHtml(story.category)}</span><h1>${escapeHtml(story.title)}</h1><div class="article-meta"><span>${escapeHtml(formatDate(story.date))}</span><span>Corte Superior de Justicia de San Martín</span></div><p class="article-lead">${escapeHtml(story.summary)}</p></header>${gallery}<div class="article-details${video?' has-video':''}"><div class="article-text"><div class="article-body">${paragraphs}</div>${official?`<p><a class="text-link" href="${escapeHtml(official)}" target="_blank" rel="noopener">Ver publicación oficial ↗</a></p>`:''}</div>${videoBlock}</div>`;
}
function selectHomeNews(list){
 const position=n=>Number(n.position??n.featured)||0;
 const sorted=list.filter(n=>[1,2].includes(position(n))).slice().sort((a,b)=>position(b)-position(a)||String(b.date||'').localeCompare(String(a.date||''))||String(b.id).localeCompare(String(a.id)));
 const main=sorted.filter(n=>position(n)===2).slice(0,1);
 const secondary=sorted.filter(n=>position(n)===1).slice(0,3);
 return [...main,...secondary];
}
const grid=document.querySelector('#service-grid');
if(grid){let category='todos';const input=document.querySelector('#service-search');input.value=new URLSearchParams(location.search).get('q')||'';function renderServices(){let found=services.filter(s=>(category==='todos'||s.category===category)&&`${s.name} ${s.description} ${s.label} ${s.slug||''}`.toLocaleLowerCase('es').includes(input.value.trim().toLocaleLowerCase('es'))).sort((a,b)=>a.name.localeCompare(b.name,'es'));grid.innerHTML=found.map(serviceCard).join('');document.querySelector('#empty-state').hidden=found.length>0;document.querySelector('#result-count').textContent=`${found.length} ${found.length===1?'servicio':'servicios'}`};document.querySelectorAll('.filter-chip').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.filter-chip').forEach(x=>{x.classList.remove('active');x.setAttribute('aria-pressed','false')});b.classList.add('active');b.setAttribute('aria-pressed','true');category=b.dataset.category;renderServices()}));input.addEventListener('input',renderServices);document.querySelector('#reset-filters')?.addEventListener('click',()=>{input.value='';category='todos';document.querySelector('[data-category="todos"]').click();input.focus()});renderServices();apiServices().then(l=>{if(l){services=l;renderServices()}})}
const preview=document.querySelector('#service-preview');
if(preview)(async()=>{const list=(await apiServices())||services.map((s,i)=>({...s,featured:0,order:i}));const top=list.slice().sort((a,b)=>(b.featured||0)-(a.featured||0)||(a.order||0)-(b.order||0)).slice(0,8);preview.innerHTML=top.map(serviceCard).join('')||'<p class="empty-note">No hay servicios publicados en este momento.</p>';const c=document.querySelector('#preview-count');if(c)c.textContent=`${list.length} ${list.length===1?'servicio disponible':'servicios disponibles'}`})();
const homeNews=document.querySelector('#home-news');if(homeNews)(async()=>{homeNews.innerHTML=selectHomeNews((await apiNews())||(await getNews())).map(makeNewsCard).join('')||'<p class="empty-note">No hay noticias seleccionadas para la portada.</p>'})();
const allNews=document.querySelector('#all-news');if(allNews){const newsInput=document.querySelector('#news-search');const filterBox=document.querySelector('#news-filters');let allNewsCache=null,newsCategory='todas';const newsRequest=apiNews().then(data=>data??getNews());function buildNewsFilters(data){if(!filterBox)return;const cats=[...new Set(data.map(n=>n.category||'Institucional'))].sort((a,b)=>a.localeCompare(b,'es'));filterBox.innerHTML=[{id:'todas',label:'Todas'},...cats.map(c=>({id:c,label:c}))].map(c=>`<button type="button" class="filter-chip${newsCategory===c.id?' active':''}" data-news-cat="${escapeHtml(c.id)}" aria-pressed="${newsCategory===c.id}">${escapeHtml(c.label)}</button>`).join('');filterBox.querySelectorAll('[data-news-cat]').forEach(b=>b.addEventListener('click',()=>{newsCategory=b.dataset.newsCat;filterBox.querySelectorAll('[data-news-cat]').forEach(button=>{const active=button.dataset.newsCat===newsCategory;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active))});renderNews()}))}async function renderNews(){if(!allNewsCache)allNewsCache=await newsRequest;if(filterBox&&!filterBox.children.length)buildNewsFilters(allNewsCache);const value=newsInput.value.trim().toLocaleLowerCase('es');const found=allNewsCache.sort((a,b)=>b.date.localeCompare(a.date)).filter(n=>(newsCategory==='todas'||(n.category||'Institucional')===newsCategory)&&`${n.title} ${n.summary} ${n.category}`.toLocaleLowerCase('es').includes(value));allNews.innerHTML=found.map(makeNewsCard).join('');document.querySelector('#news-empty').hidden=found.length>0;const count=document.querySelector('#news-count');if(count)count.textContent=found.length+' '+(found.length===1?'noticia':'noticias')}newsInput.addEventListener('input',renderNews);document.querySelector('#reset-news')?.addEventListener('click',()=>{newsInput.value='';newsCategory='todas';buildNewsFilters(allNewsCache||[]);renderNews();newsInput.focus()});renderNews()}
function openLightbox(photos,start){
  const opener=document.activeElement,previousOverflow=document.body.style.overflow;
  const box=document.createElement('div');
  box.className='lightbox';box.setAttribute('aria-modal','true');box.setAttribute('role','dialog');box.setAttribute('aria-label','Vista ampliada de fotos');
  let i=start;
  box.innerHTML=`<button class="lb-close" type="button" aria-label="Cerrar">×</button><button class="lb-prev" type="button" aria-label="Foto anterior">‹</button><figure><img alt=""><figcaption class="lb-count"></figcaption></figure><button class="lb-next" type="button" aria-label="Foto siguiente">›</button>`;
  const img=box.querySelector('img'),count=box.querySelector('.lb-count');
  function show(n){i=(n+photos.length)%photos.length;img.src=photos[i].src;img.alt=`Foto ${i+1} de ${photos.length}`;count.textContent=`${i+1} / ${photos.length}`}
  box.querySelector('.lb-prev').addEventListener('click',e=>{e.stopPropagation();show(i-1)});
  box.querySelector('.lb-next').addEventListener('click',e=>{e.stopPropagation();show(i+1)});
  function done(){box.remove();document.body.style.overflow=previousOverflow;document.removeEventListener('keydown',esc);opener?.focus()}
  function esc(e){if(e.key==='Tab'){const buttons=[...box.querySelectorAll('button')];const first=buttons[0],last=buttons[buttons.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}if(e.key==='Escape')done();if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1)}
  box.querySelector('.lb-close').addEventListener('click',done);
  box.addEventListener('click',e=>{if(e.target===box)done()});
  document.addEventListener('keydown',esc);
  let tx=0;
  box.addEventListener('touchstart',e=>{tx=e.touches[0].clientX},{passive:true});
  box.addEventListener('touchend',e=>{const dx=e.changedTouches[0].clientX-tx;if(Math.abs(dx)>45)show(i+(dx<0?1:-1))},{passive:true});
  document.body.appendChild(box);document.body.style.overflow='hidden';
  show(i);box.querySelector('.lb-close').focus();
}
const article=document.querySelector('#article-content');if(article)(async()=>{const id=new URLSearchParams(location.search).get('id');const story=(id&&(await apiStory(id)))||(await getNews()).find(n=>n.id===id);if(story){document.title=`${story.title} | CSJ San Martín`;const photos=newsPhotos(story);const primaryIndex=Math.min(story.primaryPhotoIndex||0,Math.max(0,photos.length-1));const orderedPhotos=photos.length?[photos[primaryIndex],...photos.filter((_,index)=>index!==primaryIndex)]:[];article.innerHTML=renderNewsArticle(story,orderedPhotos);if(orderedPhotos.length){let activeIndex=0;const image=document.querySelector('#gallery-main-image');const thumbs=[...document.querySelectorAll('[data-gallery-index]')];const showPhoto=index=>{activeIndex=(index+orderedPhotos.length)%orderedPhotos.length;image.src=orderedPhotos[activeIndex].src;image.alt=`${story.title} · foto ${activeIndex+1} de ${orderedPhotos.length}`;const count=document.querySelector('#gallery-count');if(count)count.textContent=`Foto ${activeIndex+1} de ${orderedPhotos.length}`;thumbs.forEach((button,i)=>{button.classList.toggle('active',i===activeIndex);button.setAttribute('aria-pressed',String(i===activeIndex))})};thumbs.forEach(button=>button.addEventListener('click',()=>showPhoto(Number(button.dataset.galleryIndex))));document.querySelector('.gallery-arrow.previous')?.addEventListener('click',()=>showPhoto(activeIndex-1));document.querySelector('.gallery-arrow.next')?.addEventListener('click',()=>showPhoto(activeIndex+1));image.style.cursor='zoom-in';image.addEventListener('click',()=>openLightbox(orderedPhotos,activeIndex));document.querySelector('.gallery-expand')?.addEventListener('click',()=>openLightbox(orderedPhotos,activeIndex))}}else article.innerHTML='<h1>Esta noticia no está disponible</h1><p><a class="text-link" href="noticias.html">Volver a noticias →</a></p>'})();(function(){
const button=document.querySelector('.menu-toggle'),nav=document.querySelector('#main-nav');
if(!button||!nav)return;
let previousOverflow='';
function setOpen(open,restoreFocus=false){
  if(open===(button.getAttribute('aria-expanded')==='true')){if(restoreFocus)button.focus();return}
  if(open)previousOverflow=document.body.style.overflow;
  button.setAttribute('aria-expanded',String(open));button.setAttribute('aria-label',open?'Cerrar menú':'Abrir menú');button.textContent=open?'×':'☰';
  nav.classList.toggle('open',open);document.body.style.overflow=open?'hidden':previousOverflow;
  if(!open&&restoreFocus)button.focus();
}
button.addEventListener('click',()=>setOpen(button.getAttribute('aria-expanded')!=='true'));
nav.querySelectorAll('a').forEach(link=>link.addEventListener('click',()=>setOpen(false)));
document.addEventListener('keydown',event=>{
  if(button.getAttribute('aria-expanded')!=='true')return;
  if(event.key==='Escape')setOpen(false,true);
  if(event.key==='Tab'){
    const controls=[button,...nav.querySelectorAll('a[href]')];
    const first=controls[0],last=controls[controls.length-1];
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }
});
window.matchMedia('(min-width:1101px)').addEventListener('change',event=>{if(event.matches)setOpen(false)});
})();
const heroSearch=document.querySelector('[data-hero-search]');
if(heroSearch)heroSearch.addEventListener('submit',event=>{event.preventDefault();const q=heroSearch.elements.q.value.trim();location.href='servicios.html'+(q?'?q='+encodeURIComponent(q):'')});
/* Mejoras v2: header con sombra, reveal on scroll, año automático, debounce de búsqueda */
(function(){const header=document.querySelector('.header')||document.querySelector('#site-header');if(header){const onScroll=()=>header.classList.toggle('scrolled',window.scrollY>8);onScroll();window.addEventListener('scroll',onScroll,{passive:true})}const y=document.querySelector('#year');if(y)y.textContent=new Date().getFullYear();})();
/* Volver arriba: un único listener sin transformar el contenido al desplazarse. */
(function(){
  const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const top=document.createElement('button');top.className='to-top';top.type='button';
  top.setAttribute('aria-label','Volver arriba');top.textContent='↑';document.body.appendChild(top);
  top.addEventListener('click',()=>window.scrollTo({top:0,behavior:reduce?'auto':'smooth'}));
  const update=()=>top.classList.toggle('show',window.scrollY>600);
  window.addEventListener('scroll',update,{passive:true});update();
})();

// Preserve the original source and make unavailable uploaded photographs explicit.
document.addEventListener('error',event=>{
 const image=event.target;
 if(!(image instanceof HTMLImageElement)||!image.closest('.news-card-media, .gallery-main'))return;
 image.hidden=true;
 const media=image.closest('.news-card-media, .gallery-main');
 const expand=media.querySelector('.gallery-expand');if(expand)expand.disabled=true;
 if(media.querySelector('.news-image-unavailable'))return;
 const label=document.createElement('span');label.className='news-image-unavailable';
 label.textContent='Fotografía no disponible';media.appendChild(label);
},true);
document.addEventListener('load',event=>{
 const image=event.target;
 if(!(image instanceof HTMLImageElement))return;
 const media=image.closest('.news-card-media, .gallery-main');if(!media)return;
 image.hidden=false;media.querySelector('.news-image-unavailable')?.remove();
 const expand=media.querySelector('.gallery-expand');if(expand)expand.disabled=false;
},true);
