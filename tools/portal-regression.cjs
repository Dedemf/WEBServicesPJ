const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../public/app.js'), 'utf8');
const context = vm.createContext({URL, location: {href: 'https://portal.test/index.html'}, Intl});
vm.runInContext(source.slice(0, source.indexOf("const grid=document.querySelector")), context);
const evaluate = code => vm.runInContext(code, context);
assert.equal(evaluate("toAppNews({featured:'2'}).position"), 2);
assert.equal(evaluate("toAppNews({featured:'2'}).featured"), true);
assert.equal(evaluate("JSON.stringify(selectHomeNews([{id:'hidden',featured:0,date:'2030-01-01'},{id:'s1',featured:1,date:'2026-01-01'},{id:'main',featured:2,date:'2020-01-01'},{id:'s2',featured:1,date:'2026-02-01'},{id:'s3',featured:1,date:'2026-03-01'},{id:'s4',featured:1,date:'2026-04-01'}]).map(n=>n.id))"), '["main","s4","s3","s2"]');
assert.equal(evaluate("selectHomeNews([{featured:0}]).length"), 0);
assert.equal(evaluate("selectHomeNews([{featured:2,id:'a'},{featured:2,id:'b'}]).length"), 1);
assert.ok(evaluate("makeNewsCard({id:'main',title:'Main',position:2})").includes('news-card is-primary'));
assert.ok(!evaluate("makeNewsCard({id:'secondary',title:'Secondary',position:1})").includes('is-primary'));
const story=evaluate("renderNewsArticle({title:'Actividad',category:'Institucional',date:'2026-10-09',summary:'Resumen',body:'Primer párrafo\\n\\nSegundo párrafo',video:'https://www.youtube.com/embed/9HnFEQsdbuE'},[{src:'assets/institucional-1.jpg'},{src:'assets/institucional-2.jpg'}])");
assert.ok(story.indexOf('news-gallery')<story.indexOf('article-details'));
assert.ok(story.includes('article-details has-video'));
assert.ok(story.includes('Foto 1 de 2'));
assert.ok(story.includes('<p>Primer párrafo</p><p>Segundo párrafo</p>'));
const noVideo=evaluate("renderNewsArticle({title:'Fotos',body:'Contenido'},[{src:'photo.jpg'}])");
assert.ok(noVideo.includes('single-photo'));
assert.ok(!noVideo.includes('<iframe'));
assert.ok(!noVideo.includes('has-video'));
assert.ok(!evaluate("renderNewsArticle({title:'Solo texto',body:'Contenido'},[])").includes('news-gallery'));
const adminSource = fs.readFileSync(path.join(__dirname, '../public/admin.js'), 'utf8');
const inputs={'#edit-id':'', '#news-title':'Título', '#news-summary':'Resumen', '#news-body':'Contenido', '#news-date':'2026-10-09', '#news-category':'Institucional', '#news-video':''};
const adminContext=vm.createContext({FormData,document:{querySelector:selector=>({value:inputs[selector]??'2'})}});
vm.runInContext('const editingPhotos=[]; const primaryPhotoIndex=0;'+adminSource.slice(adminSource.indexOf('function selectedNewsPosition'),adminSource.indexOf('function buildFotosFormData')),adminContext);
for (const position of [0,1,2]) {
  assert.equal(vm.runInContext(`buildNewsFormData(${position},undefined,[]).get('featured')`,adminContext),String(position));
}
assert.equal(vm.runInContext("buildNewsFormData(2,undefined,[],'old').get('replace_featured_id')",adminContext),'old');

assert.equal(evaluate("toAppNews({featured:'0',official:'0'}).featured"), false);
assert.equal(evaluate("toAppNews({featured:'0',official:'0'}).official"), false);
assert.equal(evaluate("toAppNews({featured:'1',official:1}).featured"), true);
assert.equal(evaluate("mapApiServices([{featured:'0'}])[0].featured"), 0);
assert.equal(evaluate("safeLink('javascript:alert(1)')"), '');
assert.equal(evaluate("safeLink('data:text/html,<script>alert(1)</script>')"), '');
assert.equal(evaluate("safeLink('')"), '');
assert.equal(evaluate("safeLink('servicios.html')"), 'https://portal.test/servicios.html');
const card = evaluate(`serviceCard({name:'<img src=x onerror=alert(1)>',label:'<b>categoría</b>',description:'"contenido"',url:'javascript:alert(1)',slug:'ficha&prueba'})`);
assert.ok(card.includes('&lt;img'));
assert.ok(!card.includes('<img src=x'));
assert.ok(!card.includes('href="javascript:'));
assert.ok(card.includes('slug=ficha%26prueba'));
const news = evaluate(`makeNewsCard({id:'noticia',title:'Título',external:'https://example.test/?q=" onmouseover="alert(1)',summary:'Resumen',date:'2026-10-09'})`);
assert.ok(!news.includes('" onmouseover="'));
assert.equal(evaluate("formatDate('2026-10-09')"), '9 de octubre de 2026');
// A successful empty catalog must remain empty instead of restoring stale services.
context.fetch = async () => ({json: async () => ({ok: true, data: []})});
evaluate('apiServices()').then(rows => {
  assert.equal(rows.length, 0);
  console.log('34 regression assertions passed: article media, news placement and payload, escaping, URL schemes, flags, dates, empty catalog.');
}).catch(error => { console.error(error); process.exitCode = 1; });
