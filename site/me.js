/* Owner-only "Hub" pill. Shows on browsers where Ghanesh has opened the presenter hub (or ?me=1). ?me=0 hides it. */
(function(){
  var K='ghanesh.me';
  try{
    var q=new URLSearchParams(location.search).get('me');
    if(q==='1')localStorage.setItem(K,'1');
    if(q==='0')localStorage.removeItem(K);
    if(localStorage.getItem(K)!=='1')return;
  }catch(e){return;}
  /* N opens the presenter notes on any case study page. The notes window can then drive this page. */
  if(window.top===window&&!window.PresentSync&&!document.querySelector('script[src*="present-sync"]')){var s=document.createElement('script');s.src='/present-sync.js?v=23dec3';s.onload=function(){if(window.PresentSync)PresentSync.page()};document.head.appendChild(s);}
  function add(){
    if(document.getElementById('me-hub'))return;
    var a=document.createElement('a');
    a.id='me-hub';a.href='/present.html';a.title='Case study hub (only you see this)';
    a.textContent='▶ Hub';
    a.setAttribute('style','display:none;position:fixed;left:14px;bottom:14px;z-index:2147483000;background:#211d17;color:#faf8f4;font:600 13px/1 Inter,system-ui,sans-serif;padding:10px 14px;border-radius:999px;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:.92');
    document.body.appendChild(a);
  }
  if(document.body)add();else document.addEventListener('DOMContentLoaded',add);
  /* 29 Dec: the pill stays hidden so visitors and audiences never see it. C shows or hides it. */
  addEventListener('keydown',function(e){if(e.key.toLowerCase()!=='c'||e.metaKey||e.ctrlKey||e.altKey)return;var t=e.target;if(t&&(t.isContentEditable||/^(input|textarea|select)$/i.test(t.tagName)))return;var a=document.getElementById('me-hub');if(a)a.style.display=a.style.display==='none'?'':'none';});
})();
