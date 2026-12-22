/* Presenter sync: deck or case study page <-> notes.html over BroadcastChannel.
   Part 1: slides follow each other. Part 2: the notes window shows a working copy of what the audience sees
   (the live app on a slide, or a whole case study page) and passes pointer, scroll and typing back here.
   Snapshots are sent only when the notes window asks, so they keep working if this window is in the background. */
(function(){
  var CH = 'ghanesh-present', ID = Math.random().toString(36).slice(2);
  var BASE = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/[^\/]*$/, '') : '';
  var ch = ('BroadcastChannel' in window) ? new BroadcastChannel(CH) : null;
  var getState = null, onNav = null, onGoto = null, onRestart = null, pageMode = false;
  function inUse(on){ try { if (on) sessionStorage.setItem('ghanesh.notes', '1'); return sessionStorage.getItem('ghanesh.notes') === '1'; } catch (e) { return false; } }
  function heads(){ return [].slice.call(document.querySelectorAll('h1,h2')).filter(function(h){ return h.offsetParent && h.textContent.trim(); }).slice(0, 40); }
  function pageState(){ return { page: true, title: document.title.replace(/\s*\|.*$/, '') || 'Page', heads: heads().map(function(h){ return h.textContent.trim().replace(/\s+/g, ' ').slice(0, 80); }) }; }
  function isPage(){ if (pageMode) return true; var s = getState && getState(); return !!(s && s.idle); }
  function post(claim){
    if (!ch || (!getState && !pageMode)) return;
    if (pageMode && !inUse()) return;
    var s = pageMode ? pageState() : getState(); if (!s) return;
    if (s.idle) s = pageState();
    s.type = 'state'; s.host = ID; s.claim = claim !== false; ch.postMessage(s);
  }
  function send(){ post(true); }

  /* ---------- what the audience is looking at ---------- */
  function docOf(f){ try { var d = f.contentDocument; return d && d.body && d.body.childNodes.length && d.readyState !== 'loading' ? d : null; } catch (e) { return null; } }
  function shown(el){ var r = el.getBoundingClientRect(); return r.width > 40 && r.height > 40 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight && (!el.checkVisibility || el.checkVisibility({ visibilityProperty: true, opacityProperty: true })); }
  function pick(sel){ return [].slice.call(document.querySelectorAll(sel)).filter(shown)[0] || null; }
  function target(){
    if (isPage()) return { kind: 'page', doc: document, el: null };
    var f = pick('iframe'); if (f) { var d = docOf(f); return d ? { kind: 'frame', doc: d, el: f } : { kind: 'loading' }; }
    var v = pick('video'); if (v) return { kind: 'video', video: v };
    return { kind: 'still' };
  }
  function stageRect(){ var s = pick('.stage') || pick('section[data-deck-active]') || pick('deck-stage'); return s ? s.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight }; }

  /* ---------- copy of a document, without scripts ---------- */
  var inert = document.implementation.createHTMLDocument('');
  function copy(doc){
    var frames = [], win = doc.defaultView, root = inert.importNode(doc.documentElement, true);
    (function walk(a, b){
      var i, x = a.firstChild, y = b.firstChild, nx, ny;
      while (x && y) { nx = x.nextSibling; ny = y.nextSibling; if (x.nodeType === 1) one(x, y); else if (x.nodeType === 8) y.data = ''; x = nx; y = ny; }
      function one(s, c){
        var n = s.localName;
        if (n === 'script' || n === 'noscript' || n === 'base' || n === 'meta' || s.hasAttribute('data-rc-ui') || s.id === 'me-hub') { c.replaceWith(inert.createComment('')); return; }
        for (i = c.attributes.length - 1; i >= 0; i--) if (/^on|^autofocus$/i.test(c.attributes[i].name)) c.removeAttribute(c.attributes[i].name);
        if (n === 'style') { try { if (!s.textContent.trim() && s.sheet && s.sheet.cssRules.length) c.textContent = [].map.call(s.sheet.cssRules, function(r){ return r.cssText; }).join('\n'); } catch (e) {} return; }
        if (n === 'iframe') { var d = docOf(s); ['src', 'srcdoc', 'allow', 'loading'].forEach(function(k){ c.removeAttribute(k); }); c.setAttribute('sandbox', 'allow-same-origin'); if (d) { c.setAttribute('data-rf', frames.length); frames.push(copy(d)); } return; }
        if (n === 'canvas') { try { var im = inert.createElement('img'), cs = win.getComputedStyle(s); im.src = s.toDataURL(); im.className = s.className; im.setAttribute('style', (s.getAttribute('style') || '') + ';width:' + cs.width + ';height:' + cs.height); c.replaceWith(im); } catch (e) {} return; }
        if (n === 'video') { c.removeAttribute('autoplay'); if (s.currentSrc) c.setAttribute('src', s.currentSrc); c.setAttribute('data-vt', s.currentTime.toFixed(1)); c.setAttribute('data-vp', s.paused ? 1 : 0); return; }
        if (n === 'input') { if (s.type === 'password' || s.type === 'file') c.removeAttribute('value'); else c.setAttribute('value', s.value); c.toggleAttribute('checked', s.checked); }
        else if (n === 'textarea') c.textContent = s.value;
        else if (n === 'option') c.toggleAttribute('selected', s.selected);
        if (s !== doc.body && (s.scrollTop || s.scrollLeft)) c.setAttribute('data-rs', Math.round(s.scrollLeft) + ',' + Math.round(s.scrollTop));
        if (n !== 'textarea') walk(s, c);
      }
    })(doc.documentElement, root);
    var h = root.querySelector('head'), b = inert.createElement('base'); b.href = doc.baseURI; if (h) h.insertBefore(b, h.firstChild);
    return { html: root.outerHTML, sx: Math.round(win.scrollX), sy: Math.round(win.scrollY), frames: frames };
  }
  var last = '', seen = null, dirty = true, fullAt = 0;
  function watch(doc){
    if (seen === doc) return; seen = doc; dirty = true; last = '';
    new doc.defaultView.MutationObserver(function(){ dirty = true; }).observe(doc.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    ['scroll', 'input', 'change', 'load'].forEach(function(t){ doc.addEventListener(t, function(){ dirty = true; }, true); });
  }
  function answer(m){
    var t = target(), r = { type: 'rcView', host: ID, kind: t.kind, hidden: document.hidden };
    if (t.doc) {
      var w = t.doc.defaultView; watch(t.doc); r.w = w.innerWidth; r.h = w.innerHeight; r.field = fieldInfo(t.doc); r.cur = cursor;
      if (m.fresh) last = '';
      if (dirty || !last || Date.now() - fullAt > 1000) { dirty = false; fullAt = Date.now(); var s = copy(t.doc), k = JSON.stringify(s); if (k !== last) { last = k; r.snap = s; } }
    }
    var v = t.video || (t.doc && deepVideo(t.doc)); if (v) r.video = { paused: v.paused, t: v.currentTime, d: v.duration || 0, rate: v.playbackRate, src: v.currentSrc, poster: v.poster };
    ch.postMessage(r);
  }
  function deepVideo(doc){
    var v = [].slice.call(doc.querySelectorAll('video')).filter(function(x){ var r = x.getBoundingClientRect(), h = doc.defaultView.innerHeight; return r.width > 80 && r.bottom > 0 && r.top < h; })[0]; if (v) return v;
    var f = [].slice.call(doc.querySelectorAll('iframe')); for (var i = 0; i < f.length; i++) { var d = docOf(f[i]), r = f[i].getBoundingClientRect(); if (d && r.bottom > 0 && r.top < doc.defaultView.innerHeight) { v = deepVideo(d); if (v) return v; } } return null;
  }

  /* ---------- pointer, scroll and typing from the notes window ---------- */
  var cursor = 'default', chain = [], over = null, down = null, dot = null, dotT = 0;
  function at(doc, x, y){
    var el = doc.elementFromPoint(x, y), n;
    while (el && el.shadowRoot && (n = el.shadowRoot.elementFromPoint(x, y)) && n !== el) el = n;
    if (el && el.localName === 'iframe') { var d = docOf(el); if (d) { var r = el.getBoundingClientRect(), k = r.width / (el.offsetWidth || 1); return at(d, (x - r.left) / k - el.clientLeft, (y - r.top) / k - el.clientTop); } }
    return { el: el || doc.documentElement, x: x, y: y, win: doc.defaultView, doc: doc };
  }
  function fire(p, el, type, o){
    var isP = /^pointer/.test(type), C = p.win[isP ? 'PointerEvent' : type === 'wheel' ? 'WheelEvent' : 'MouseEvent'], quiet = /enter$|leave$/.test(type);
    var i = { bubbles: !quiet, cancelable: !quiet, composed: true, view: p.win, clientX: p.x, clientY: p.y, screenX: p.x, screenY: p.y, button: 0, buttons: 0, detail: /click|mousedown|mouseup/.test(type) ? 1 : 0 };
    if (isP) { i.pointerId = 1; i.pointerType = 'mouse'; i.isPrimary = true; if (/move|over|out|enter|leave/.test(type)) i.button = -1; }
    for (var k in o || {}) i[k] = o[k];
    return el.dispatchEvent(new C(type, i));
  }
  /* :hover does not react to made-up events, so hover rules are copied to an attribute. */
  function hoverRules(doc){
    var n = doc.styleSheets.length; if (doc.__rcN === n) return; var out = '';
    var walk = function(rules, a, b){ [].forEach.call(rules, function(r){
      if (r.selectorText) { if (r.selectorText.indexOf(':hover') > -1) out += a + r.selectorText.replace(/:hover/g, '[data-rc-h]') + '{' + r.style.cssText + '}' + b + '\n'; }
      else if (r.media && r.cssRules) walk(r.cssRules, a + '@media ' + r.media.mediaText + '{', '}' + b); }); };
    [].forEach.call(doc.styleSheets, function(s){ if (s.ownerNode && s.ownerNode.id === 'rc-hover') return; try { walk(s.cssRules, '', ''); } catch (e) {} });
    var st = doc.getElementById('rc-hover'); if (!st) { st = doc.createElement('style'); st.id = 'rc-hover'; doc.head.appendChild(st); } st.textContent = out; doc.__rcN = doc.styleSheets.length;
  }
  function path(el){ var a = []; while (el && el.nodeType === 1) { a.push(el); el = el.parentElement; } return a; }
  function hover(p){
    if (over === p.el) return; var next = path(p.el), old = chain, prev = over;
    if (prev && prev.isConnected) { fire(p, prev, 'pointerout', { relatedTarget: p.el }); fire(p, prev, 'mouseout', { relatedTarget: p.el }); }
    old.forEach(function(e){ if (next.indexOf(e) < 0) { e.removeAttribute('data-rc-h'); if (e.isConnected) { fire(p, e, 'pointerleave'); fire(p, e, 'mouseleave'); } } });
    over = p.el; chain = next; hoverRules(p.doc);
    fire(p, p.el, 'pointerover'); fire(p, p.el, 'mouseover');
    next.slice().reverse().forEach(function(e){ if (old.indexOf(e) < 0) { e.setAttribute('data-rc-h', ''); fire(p, e, 'pointerenter'); fire(p, e, 'mouseenter'); } });
    cursor = p.win.getComputedStyle(p.el).cursor; if (cursor === 'auto') cursor = /^(input|textarea)$/.test(p.el.localName) ? 'text' : 'default';
  }
  function unhover(){ chain.forEach(function(e){ e.removeAttribute('data-rc-h'); }); chain = []; over = null; }
  function captured(el){ return path(el).filter(function(e){ try { return e.hasPointerCapture(1); } catch (x) { return false; } })[0]; }
  function say(t){ ch.postMessage({ type: 'rcSay', host: ID, text: t }); }
  function pointer(m, t){
    var p = at(t.doc, m.x, m.y), cap = down && captured(down.el), to = cap || p.el;
    if (m.k === 'move') { if (!down) hover(p); fire(p, to, 'pointermove', { buttons: down ? 1 : 0 }); fire(p, to, 'mousemove', { buttons: down ? 1 : 0 }); return; }
    if (m.k === 'down') {
      hover(p); down = p; fire(p, p.el, 'pointerdown', { buttons: 1 });
      if (fire(p, p.el, 'mousedown', { buttons: 1 })) { var f = p.el.closest('a[href],button,input,select,textarea,summary,[tabindex],[contenteditable=""],[contenteditable="true"]'), lb = p.el.closest('label'); if (!f && lb) f = lb.control; if (f) f.focus({ preventScroll: true }); else if (p.doc.activeElement && p.doc.activeElement !== p.doc.body) p.doc.activeElement.blur(); }
      return;
    }
    if (m.k === 'up' && down) {
      var d = down; fire(p, to, 'pointerup'); if (cap) { try { cap.releasePointerCapture(1); } catch (e) {} } fire(p, to, 'mouseup'); down = null;
      var c = path(d.el).filter(function(e){ return e.contains(p.el); })[0]; if (!c || d.doc !== p.doc) return;
      var a = c.closest('a[href]');
      if (a && a.origin && a.origin !== location.origin) { say('That link opens another site. Click it in the presentation window if you need it.'); return; }
      var tg = a && a.getAttribute('target'); if (a) a.removeAttribute('target');
      fire(p, c, 'click'); if (tg) a.setAttribute('target', tg);
    }
  }
  function roll(m, t){
    var p = at(t.doc, m.x, m.y); if (!fire(p, p.el, 'wheel', { deltaX: m.dx, deltaY: m.dy, ctrlKey: !!m.ctrl })) return; if (m.ctrl) return;
    var e = p.el, w = p.win;
    for (;;) {
      for (; e && e !== w.document.body && e !== w.document.documentElement; e = e.parentElement) {
        var cs = w.getComputedStyle(e), y = Math.abs(m.dy) >= Math.abs(m.dx);
        if (y ? /auto|scroll/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 1 && (m.dy < 0 ? e.scrollTop > 0 : e.scrollTop + e.clientHeight < e.scrollHeight - 1) : /auto|scroll/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 1) { e.scrollBy({ left: m.dx, top: m.dy, behavior: 'instant' }); return; }
      }
      var b = w.scrollY + ',' + w.scrollX; w.scrollBy({ left: m.dx, top: m.dy, behavior: 'instant' });
      if (w.scrollY + ',' + w.scrollX !== b || w.document === t.doc || !w.frameElement) return;
      e = w.frameElement; w = e.ownerDocument.defaultView;
    }
  }
  function active(doc){ var a = doc.activeElement; while (a && a.localName === 'iframe') { var d = docOf(a); if (!d) return null; a = d.activeElement; } return a; }
  function editable(a){ return a && (a.isContentEditable || a.localName === 'textarea' || a.localName === 'select' || (a.localName === 'input' && !/^(button|submit|reset|checkbox|radio|range|file|password|image|color|hidden)$/.test(a.type))) && !a.disabled && !a.readOnly; }
  function fieldInfo(doc){
    var a = active(doc); if (!editable(a)) return null;
    var l = (a.labels && a.labels[0] && a.labels[0].textContent) || a.getAttribute('aria-label') || a.placeholder || 'Text box';
    return { tag: a.localName, type: a.type || 'text', value: a.isContentEditable ? a.textContent : a.value, label: l.trim().replace(/\s+/g, ' ').slice(0, 40), options: a.localName === 'select' ? [].map.call(a.options, function(o){ return [o.value, o.text]; }) : null };
  }
  function type(m, doc){
    var a = active(doc); if (!editable(a)) return; var w = a.ownerDocument.defaultView;
    if (a.isContentEditable) a.textContent = m.v;
    else { var P = w[a.localName === 'textarea' ? 'HTMLTextAreaElement' : a.localName === 'select' ? 'HTMLSelectElement' : 'HTMLInputElement'].prototype; Object.getOwnPropertyDescriptor(P, 'value').set.call(a, m.v); }
    a.dispatchEvent(new w.InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText' })); if (a.localName === 'select' || m.done) a.dispatchEvent(new w.Event('change', { bubbles: true })); dirty = true;
  }
  function key(m, doc){
    var a = active(doc) || doc.body, w = a.ownerDocument.defaultView, o = { key: m.key, code: m.key, bubbles: true, cancelable: true, composed: true };
    var ok = a.dispatchEvent(new w.KeyboardEvent('keydown', o)); if (ok && m.key === 'Enter' && a.localName === 'input') { a.dispatchEvent(new w.Event('change', { bubbles: true })); if (a.form) a.form.requestSubmit(); } a.dispatchEvent(new w.KeyboardEvent('keyup', o));
  }
  /* The yellow ring the audience sees. */
  function ring(x, y, tap){
    if (!dot || !dot.isConnected) { dot = document.createElement('div'); dot.setAttribute('data-rc-ui', ''); dot.style.cssText = 'position:fixed;left:0;top:0;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;border:4px solid #ffb800;background:rgba(255,210,63,.28);box-shadow:0 0 0 2px rgba(20,17,12,.55),0 4px 14px rgba(0,0,0,.3);z-index:2147483600;pointer-events:none;opacity:0;transition:opacity .25s'; document.body.appendChild(dot); }
    dot.style.transform = 'translate(' + x + 'px,' + y + 'px)'; dot.style.opacity = 1;
    if (tap && dot.animate) dot.animate([{ boxShadow: '0 0 0 2px rgba(255,184,0,.9)' }, { boxShadow: '0 0 0 26px rgba(255,184,0,0)' }], { duration: 420 });
    clearTimeout(dotT); dotT = setTimeout(hideRing, 3000);
  }
  function hideRing(){ if (dot) dot.style.opacity = 0; }
  function media(m, t){ var v = t.video || (t.doc && deepVideo(t.doc)); if (!v) return; if (m.a === 'play') { if (v.paused) v.play().catch(function(e){ if (e.name !== 'NotAllowedError') { say('The video could not play: ' + e.message); return; }
      /* Chrome allows sound only after a click or key in the presentation window. Play silently, and bring the sound back on the first one. */
      v.muted = true; v.play().catch(function(){}); say('Playing without sound. Click once in the presentation window to turn the sound on.');
      ['pointerdown', 'keydown'].forEach(function(t){ v.ownerDocument.addEventListener(t, function(){ v.muted = false; }, { once: true, capture: true }); }); }); else v.pause(); } else if (m.a === 'start') v.currentTime = 0; else v.currentTime = Math.max(0, v.currentTime + m.a); }
  function remote(m){
    var t = target();
    if (m.k === 'leave') { hideRing(); unhover(); down = null; return; }
    if (m.k === 'media') return media(m, t);
    if (m.k === 'point') { var s = stageRect(); if (m.ring) ring(s.left + m.x * s.width, s.top + m.y * s.height, m.tap); return; }
    if (!t.doc) return;
    if (m.k === 'move' || m.k === 'down' || m.k === 'up') {
      if (m.ring) { var r = t.el ? t.el.getBoundingClientRect() : { left: 0, top: 0, width: 1 }, z = t.el ? r.width / t.el.offsetWidth : 1; ring(r.left + (m.x + (t.el ? t.el.clientLeft : 0)) * z, r.top + (m.y + (t.el ? t.el.clientTop : 0)) * z, m.k === 'down'); } else hideRing();
      pointer(m, t);
    }
    else if (m.k === 'wheel') roll(m, t);
    else if (m.k === 'type') type(m, t.doc);
    else if (m.k === 'key') key(m, t.doc);
    else if (m.k === 'head') { var h = heads()[m.i]; if (h) scrollTo({ top: h.getBoundingClientRect().top + scrollY - 110, behavior: 'smooth' }); }
  }

  if (ch) ch.onmessage = function(e){
    var m = e.data || {};
    if (m.type === 'hello') { post(false); return; }
    if (m.to && m.to !== ID) return;
    if (m.type === 'nav' && onNav) onNav(m.dir);
    else if (m.type === 'goto' && onGoto) onGoto(m.index);
    else if (m.type === 'restart' && onRestart) onRestart();
    else if (m.to && m.type === 'pull') answer(m);
    else if (m.to && m.type === 'rc') remote(m);
  };
  addEventListener('focus', function(){ if (inUse()) post(true); });
  window.PresentSync = {
    init: function(opts){ getState = opts.getState; onNav = opts.onNav; onGoto = opts.onGoto || null; onRestart = opts.onRestart || null; send(); },
    /* Case study pages: N opens the notes window. Loaded by me.js, only in Ghanesh's own browser. */
    page: function(){
      pageMode = true; setTimeout(send, 300); addEventListener('load', function(){ setTimeout(send, 300); });
      addEventListener('keydown', function(e){ if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || editable(e.target)) return; e.preventDefault(); window.PresentSync.openNotes(); });
    },
    send: send,
    openNotes: function(){
      inUse(true);
      var w = window.open(BASE + 'notes.html', 'ghanesh-notes', 'popup=yes,width=1280,height=820');
      setTimeout(send, 400); setTimeout(send, 1200);
      return w;
    },
    end: function(){ if (ch) ch.postMessage({ type: 'state', idle: true, host: ID }); }
  };
})();
