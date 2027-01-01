/* DavionXi · 读书笔记 v2 —— 交互增强 + 质检（?qc=1） */
(function () {
  var html = document.documentElement;
  html.classList.add('js');
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var bar = document.getElementById('progress');

  /* 悬浮：回到顶部 */
  var toTop = document.createElement('button');
  toTop.id = 'toTop'; toTop.type = 'button'; toTop.setAttribute('aria-label', '回到顶部'); toTop.textContent = '↑';
  document.body.appendChild(toTop);
  toTop.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); });

  /* 阅读进度条 */
  function onScroll() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var y = window.scrollY || window.pageYOffset || 0;
    if (bar) bar.style.width = (h > 0 ? Math.min(100, y / h * 100) : 0) + '%';
    toTop.classList.toggle('show', y > 640);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* 表格加横向滚动壳（窄屏不撑破版面） */
  [].slice.call(document.querySelectorAll('main table')).forEach(function (t) {
    if (t.parentElement && t.parentElement.classList.contains('tscroll')) return;
    var w = document.createElement('div');
    w.className = 'tscroll';
    t.parentNode.insertBefore(w, t);
    w.appendChild(t);
  });

  /* 估算阅读时长，追加到元信息行 */
  var main = document.querySelector('main');
  var metaRow = document.querySelector('.meta');
  if (main && metaRow && !metaRow.querySelector('.rt')) {
    var chars = (main.innerText || '').replace(/\s+/g, '').length;
    var mins = Math.max(1, Math.round(chars / 420));
    var chip = document.createElement('span');
    chip.className = 'rt';
    chip.innerHTML = '约 <b>' + mins + '</b> 分钟读完';
    metaRow.appendChild(chip);
  }

  /* 章节滚动进入动画 */
  var secs = [].slice.call(document.querySelectorAll('main section'));
  if (!reduce && 'IntersectionObserver' in window) {
    secs.forEach(function (s) { s.classList.add('rv'); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.03 });
    secs.forEach(function (s) { io.observe(s); });
  }

  /* 目录随滚动高亮 */
  var links = [].slice.call(document.querySelectorAll('nav a[href^="#"]'));
  var byId = {};
  links.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    if (document.getElementById(id)) byId[id] = a;
  });
  function activate(id) {
    links.forEach(function (l) { l.classList.remove('on'); });
    var a = byId[id];
    if (!a) return;
    a.classList.add('on');
    var row = a.parentElement;
    if (row && row.scrollWidth > row.clientWidth) {
      var left = a.offsetLeft - row.clientWidth / 2 + a.offsetWidth / 2;
      if (row.scrollTo) row.scrollTo({ left: left, behavior: reduce ? 'auto' : 'smooth' });
    }
  }
  if ('IntersectionObserver' in window && links.length) {
    var spy = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) activate(e.target.id); });
    }, { rootMargin: '-18% 0px -70% 0px' });
    secs.forEach(function (s) { spy.observe(s); });
  }

  /* 质检模式：?qc=1 时把文本重叠 / 空值 / SVG 文字越界输出到 #qcbox */
  if (new URLSearchParams(location.search).get('qc') !== '1') return;
  var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  var leaves = [];
  while (walker.nextNode()) {
    var n = walker.currentNode, pe = n.parentElement;
    if (!n.nodeValue.trim() || !pe || pe.closest('svg') || ['SCRIPT', 'STYLE', 'PRE'].indexOf(pe.tagName) >= 0) continue;
    if (pe.id === 'toTop' || pe.closest('#toTop')) continue;
    leaves.push(n);
  }
  var boxes = [];
  leaves.forEach(function (n) {
    var rg = document.createRange(); rg.selectNodeContents(n);
    var rects = rg.getClientRects();
    for (var k = 0; k < rects.length; k++) {
      var r = rects[k];
      boxes.push({ t: n.parentElement.tagName, txt: n.nodeValue.trim().slice(0, 28), x: r.left, y: r.top, w: r.width, h: r.height });
    }
  });
  var hits = [];
  for (var i = 0; i < boxes.length; i++) for (var j = i + 1; j < boxes.length; j++) {
    var a = boxes[i], b = boxes[j];
    var ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    var oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 2 && oy > 2) hits.push(a.t + ':' + a.txt + ' <> ' + b.t + ':' + b.txt + ' overlap ' + ox.toFixed(1) + 'x' + oy.toFixed(1));
  }
  var text = document.body.innerText;
  var bad = ['>null<', 'null /', 'undefined', 'NaN'].filter(function (s) { return text.indexOf(s) >= 0; });
  var svgBad = 0;
  [].slice.call(document.querySelectorAll('svg text')).forEach(function (t) {
    var x = parseFloat(t.getAttribute('x') || '0'), w = (t.textContent || '').length * parseFloat(t.getAttribute('font-size') || '13');
    var vb = t.ownerSVGElement.viewBox.baseVal;
    if (x - w / 2 < -1 || x + w / 2 > vb.width + 1) svgBad++;
  });
  var box = document.getElementById('qcbox');
  box.style.display = 'block';
  box.textContent = 'QC leaves=' + leaves.length + '\nQC overlap=' + hits.length + '\n' + hits.slice(0, 30).join('\n') +
    '\nQC nullTokens=' + bad.length + ' ' + bad.join(',') + '\nQC svgTextOverflow=' + svgBad +
    '\nQC docHeight=' + document.documentElement.scrollHeight;
})();
