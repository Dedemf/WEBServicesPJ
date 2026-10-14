/* Admin Modal v1: confirmaciones y avisos con el estilo del portal.
   Reemplazo de confirm()/alert() nativos (feos y con el dominio a la vista).
   portalConfirm({title, message, okText, cancelText}) -> Promise<boolean>
   portalAlert(title, message) -> Promise<void> */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function base(title,message,buttons,onEscape){
  var old=document.querySelector('#portal-modal');
  if(old)old.remove();
  var box=document.createElement('div');
  var prev=document.activeElement;
  box.id='portal-modal';box.className='modal-overlay';
  box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','portal-modal-title');
  box.innerHTML='<div class="modal-card" role="document"><h3 id="portal-modal-title">'+esc(title)+'</h3><p>'+esc(message)+'</p><div class="modal-actions">'+buttons+'</div></div>';
  document.body.appendChild(box);
  function close(){document.removeEventListener('keydown',onKey);box.remove();if(prev&&prev.focus)prev.focus()}
  function onKey(e){if(e.key==='Escape'){if(onEscape)onEscape();else close()}}
  return {box:box,close:close,onKey:onKey};
}
window.portalConfirm=function(opts){
  opts=opts||{};
  var title=opts.title||'Confirmar acción';
  var message=opts.message||'¿Deseas continuar?';
  var okText=opts.okText||'Aceptar';
  var cancelText=opts.cancelText||'Cancelar';
  return new Promise(function(resolve){
    var done=false;
    function fin(v){if(done)return;done=true;m.close();resolve(v)}
    var m=base(title,message,
      '<button type="button" class="button button-outline-dark" data-p="cancel">'+esc(cancelText)+'</button>'
      +'<button type="button" class="button button-red" data-p="ok">'+esc(okText)+'</button>',
      function(){fin(false)});
    m.box.querySelector('[data-p="cancel"]').addEventListener('click',function(){fin(false)});
    m.box.querySelector('[data-p="ok"]').addEventListener('click',function(){fin(true)});
    m.box.addEventListener('click',function(e){if(e.target===m.box)fin(false)});
    document.addEventListener('keydown',m.onKey);
    var cancelBtn=m.box.querySelector('[data-p="cancel"]');
    if(cancelBtn)cancelBtn.focus();
  });
};
window.portalAlert=function(title,message){
  return new Promise(function(resolve){
    var m=base(title||'Aviso',message||'', '<button type="button" class="button button-red" data-p="ok">Entendido</button>',fin);
    function fin(){m.close();resolve()}
    m.box.querySelector('[data-p="ok"]').addEventListener('click',fin);
    m.box.addEventListener('click',function(e){if(e.target===m.box)fin()});
    document.addEventListener('keydown',m.onKey);
    var ok=m.box.querySelector('[data-p="ok"]');
    if(ok)ok.focus();
  });
};
})();
