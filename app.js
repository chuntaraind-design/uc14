/* ===== UC-14 Block Atlas — app logic ===== */
(() => {
  'use strict';

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];

  const COLORS = { '01': 'var(--c01)', '02': 'var(--c02)', '06': 'var(--c06)', '07': 'var(--c07)' };
  const CNAMES = { '01': 'سرکل 01', '02': 'سرکل 02', '06': 'سرکل 06', '07': 'سرکل 07' };

  let DATA = null;
  let selected = null;
  let filterText = '';
  let filterCircle = '';

  // ---------- boot ----------
  fetch('blocks.json')
    .then(r => r.json())
    .then(d => { DATA = d; init(); })
    .catch(err => {
      console.error(err);
      toast('ڈیٹا لوڈ نہیں ہو سکا');
    });

  function init() {
    renderPins();
    renderList();
    renderChips();
    renderReportSelect();
    bindTabs();
    bindSearch();
    bindSheet();
    bindReport();
    updateNetPill();
    window.addEventListener('online', updateNetPill);
    window.addEventListener('offline', updateNetPill);

    // deep link  #map / #list
    const h = location.hash.replace('#', '');
    if (['map', 'list', 'report', 'about'].includes(h)) switchView(h);

    let rt = null;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(relaxPins, 120); });
    window.addEventListener('orientationchange', () => setTimeout(relaxPins, 260));

    // register service worker
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  // ---------- geo helpers ----------
  function lonToPx(lon, m) { return (lon + 180) / 360 * Math.pow(2, m.z) * 256 - m.x0 * 256; }
  function latToPx(lat, m) {
    const r = lat * Math.PI / 180;
    return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * Math.pow(2, m.z) * 256 - m.y0 * 256;
  }
  function pct(b) {
    const m = DATA.meta;
    return { x: lonToPx(b.lon, m) / m.w * 100, y: latToPx(b.lat, m) / m.h * 100 };
  }

  // ---------- map pins ----------
  // Pins are relaxed away from collisions while a dashed leader line keeps the
  // true geographic point visible. Keeps every pin tappable on small screens.
  const pinEls = new Map();

  function renderPins() {
    const wrap = $('#pins');
    const leaders = $('#leaders');
    wrap.innerHTML = '';
    leaders.innerHTML = '';
    DATA.blocks.forEach(b => {
      const p = pct(b);
      const el = document.createElement('button');
      el.className = 'pin c' + b.circle;
      el.style.left = p.x + '%';
      el.style.top = p.y + '%';
      el.dataset.code = b.code;
      el.dataset.tx = p.x;   // true position (percent)
      el.dataset.ty = p.y;
      el.dataset.x = p.x;    // drawn position
      el.dataset.y = p.y;
      el.setAttribute('aria-label', b.code + ' ' + b.en);
      el.innerHTML = '<span>' + b.n + '</span>';
      el.addEventListener('click', () => openSheet(b.code));
      wrap.appendChild(el);
      pinEls.set(b.code, el);

      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('stroke-linecap', 'round');
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dot.setAttribute('r', '2.6');
      leaders.appendChild(line);
      leaders.appendChild(dot);
      el._line = line; el._dot = dot;
    });
    relaxPins();
  }

  function relaxPins() {
    const stage = $('#stage');
    if (!stage) return;
    const W = stage.clientWidth, H = stage.clientHeight;
    if (!W || !H) return;                     // hidden view — will re-run on show
    const D = 25;                              // min centre distance in px
    const A = 0.05;                            // pull back toward true position
    const nodes = DATA.blocks.map(b => {
      const el = pinEls.get(b.code);
      return { code: b.code,
               tx: parseFloat(el.dataset.tx) / 100 * W,
               ty: parseFloat(el.dataset.ty) / 100 * H,
               x:  parseFloat(el.dataset.x)  / 100 * W,
               y:  parseFloat(el.dataset.y)  / 100 * H };
    });
    for (let iter = 0; iter < 180; iter++) {
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i], b = nodes[j];
          let dx = b.x - a.x, dy = b.y - a.y;
          let dist = Math.hypot(dx, dy);
          if (dist < 0.001) { dx = (Math.random() - .5); dy = (Math.random() - .5); dist = Math.hypot(dx, dy) || 1; }
          if (dist < D) {
            const push = (D - dist) / dist * 0.5;
            a.x -= dx * push; a.y -= dy * push;
            b.x += dx * push; b.y += dy * push;
          }
        }
      }
      nodes.forEach(n => { n.x += (n.tx - n.x) * A; n.y += (n.ty - n.y) * A; });
    }
    const pad = 15;
    nodes.forEach(n => {
      n.x = Math.min(Math.max(n.x, pad), W - pad);
      n.y = Math.min(Math.max(n.y, pad), H - pad);
      const el = pinEls.get(n.code);
      const px = n.x / W * 100, py = n.y / H * 100;
      el.dataset.x = px; el.dataset.y = py;
      el.style.left = px + '%';
      el.style.top = py + '%';
      // leader line from true point to drawn pin
      if (el._line) {
        const tx = n.tx / W * 100, ty = n.ty / H * 100;
        el._line.setAttribute('x1', tx + '%'); el._line.setAttribute('y1', ty + '%');
        el._line.setAttribute('x2', px + '%'); el._line.setAttribute('y2', py + '%');
        el._dot.setAttribute('cx', tx + '%'); el._dot.setAttribute('cy', ty + '%');
      }
    });
  }

  function applyFilter() {
    const t = filterText.trim().toLowerCase();
    // allow searching codes without spaces / with dashes
    const tNorm = t.replace(/[\s\-–]/g, '');
    DATA.blocks.forEach(b => {
      const hay = (b.en + ' ' + b.ur + ' ' + b.pop).toLowerCase();
      const codeNorm = b.code.replace(/\s/g, '');
      const okT = !t || hay.includes(t) || codeNorm.includes(tNorm);
      const okC = !filterCircle || b.circle === filterCircle;
      const show = okT && okC;
      const pin = $('.pin[data-code="' + b.code + '"]');
      if (pin) pin.style.display = show ? '' : 'none';
      const card = $('#card-' + b.code);
      if (card) card.style.display = show ? '' : 'none';
    });
    const visCount = DATA.blocks.filter(b =>
      (!filterCircle || b.circle === filterCircle) &&
      (!t || (b.en + ' ' + b.ur).toLowerCase().includes(t) || b.code.includes(tNorm))
    ).length;
    const lc = $('#listcount');
    if (lc) lc.textContent = visCount + ' / ' + DATA.blocks.length + ' بلاکس';
  }

  // ---------- list ----------
  function renderList() {
    const ul = $('#list');
    ul.innerHTML = '';
    DATA.blocks.forEach(b => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'bcard';
      btn.id = 'card-' + b.code;
      btn.innerHTML =
        '<span class="badge" style="background:' + COLORS[b.circle] + '">' + b.n + '</span>' +
        '<span class="bmeta"><span class="code">' + b.code + '</span><span class="nm">' + b.ur + '</span></span>' +
        '<span class="bpop">' + b.pop.toLocaleString('en-US') + '<small>آبادی</small></span>';
      btn.addEventListener('click', () => openSheet(b.code));
      li.appendChild(btn);
      ul.appendChild(li);
    });
    $('#listcount').textContent = DATA.blocks.length + ' / ' + DATA.blocks.length + ' بلاکس';
    $('#sum').textContent = DATA.uc.total_pop.toLocaleString('en-US');
  }

  // ---------- circles chip row ----------
  function renderChips() {
    const box = $('#chips');
    const opts = [['', 'تمام 19'], ['01', '01 · 1'], ['02', '02 · 7'], ['06', '06 · 6'], ['07', '07 · 5']];
    box.innerHTML = '';
    opts.forEach(([v, label]) => {
      const b = document.createElement('button');
      b.className = 'chipf' + (filterCircle === v ? ' on' : '');
      b.textContent = label;
      if (v) b.style.borderColor = COLORS[v];
      b.addEventListener('click', () => {
        filterCircle = v;
        $('#fc').value = v;
        renderChips();
        applyFilter();
      });
      box.appendChild(b);
    });
  }

  // ---------- search ----------
  function bindSearch() {
    const q = $('#q');
    const fc = $('#fc');
    let t = null;
    q.addEventListener('input', () => {
      clearTimeout(t);
      t = setTimeout(() => { filterText = q.value; applyFilter(); }, 120);
    });
    fc.addEventListener('change', () => { filterCircle = fc.value; renderChips(); applyFilter(); });
  }

  // ---------- sheet ----------
  function bindSheet() {
    const sheet = $('#sheet');
    // tap on scrim area: close when clicking outside body
    document.addEventListener('click', (e) => {
      if (sheet.classList.contains('on') && !sheet.contains(e.target) && !e.target.closest('.pin') && !e.target.closest('.bcard')) {
        sheet.classList.remove('on');
      }
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') sheet.classList.remove('on'); });

    $('#sh-close').addEventListener('click', () => sheet.classList.remove('on'));
    $('#sh-copy').addEventListener('click', () => {
      const b = DATA.blocks.find(x => x.code === selected);
      if (!b) return;
      copyText(b.code + ' — ' + b.ur + ' ("' + b.pop + '" آبادی)');
    });
    $('#sh-report').addEventListener('click', () => {
      $('#rep-block').value = selected;
      $('#sheet').classList.remove('on');
      switchView('report');
    });
  }

  function openSheet(code) {
    const b = DATA.blocks.find(x => x.code === code);
    if (!b) return;
    selected = code;
    $$('.pin').forEach(p => p.classList.toggle('sel', p.dataset.code === code));
    $$('.bcard').forEach(c => c.classList.toggle('sel', c.id === 'card-' + code));

    $('#sh-code').textContent = b.code;
    $('#sh-circle').textContent = CNAMES[b.circle] || '';
    $('#sh-circle').style.color = COLORS[b.circle];
    $('#sh-name').textContent = b.ur;
    $('#sh-en').textContent = b.en;
    $('#sh-pop').textContent = b.pop.toLocaleString('en-US');
    $('#sh-charge').textContent = b.charge;
    $('#sh-c').textContent = b.circle;
    const gmap = 'https://www.google.com/maps/search/?api=1&query=' + b.lat.toFixed(6) + ',' + b.lon.toFixed(6);
    const earth = 'https://earth.google.com/web/search/' + b.lat.toFixed(6) + ',' + b.lon.toFixed(6);
    $('#sh-gmaps').href = gmap;
    $('#sh-gearth').href = earth;
    $('#sh-coords').textContent = b.lat.toFixed(5) + ', ' + b.lon.toFixed(5);
    $('#sheet').classList.add('on');
  }

  // ---------- report ----------
  function renderReportSelect() {
    const sel = $('#rep-block');
    sel.innerHTML = '<option value="">— بلاک منتخب کریں —</option>' +
      DATA.blocks.map(b => `<option value="${b.code}">${b.code} — ${b.ur} (${b.pop})</option>`).join('');
  }

  function bindReport() {
    $('#rep-gen').addEventListener('click', buildReport);
    $('#rep-copy').addEventListener('click', () => {
      const txt = $('#rep-out').textContent;
      if (!txt) { toast('پہلے رپورٹ بنائیں'); return; }
      copyText(txt);
    });
    $('#rep-share').addEventListener('click', async () => {
      const txt = $('#rep-out').textContent;
      if (!txt) { toast('پہلے رپورٹ بنائیں'); return; }
      if (navigator.share) {
        try { await navigator.share({ title: 'UC-14 Block Report', text: txt }); } catch (e) {}
      } else {
        copyText(txt, 'شیئرنگ دستیاب نہیں — متن کاپی ہو گیا');
      }
    });
  }

  function buildReport() {
    const code = $('#rep-block').value;
    if (!code) { toast('پہلے بلاک منتخب کریں'); return; }
    const b = DATA.blocks.find(x => x.code === code);
    const who = $('#rep-who').value.trim();
    const note = $('#rep-note').value.trim();
    const now = new Date();
    const lines = [
      'UC-14 MIANA PURA — BLOCK REPORT',
      '--------------------------------',
      'Block code : ' + b.code,
      'Charge     : ' + b.charge,
      'Circle     : ' + b.circle,
      'Block      : ' + b.block,
      'Population : ' + b.pop.toLocaleString('en-US'),
      'Area (EN)  : ' + b.en,
      'Area (UR)  : ' + b.ur,
      'Coords     : ' + b.lat.toFixed(5) + ', ' + b.lon.toFixed(5),
      ''
    ];
    if (who) lines.push('Reported by: ' + who);
    lines.push('Date/time  : ' + now.toLocaleString('en-GB'));
    if (note) { lines.push(''); lines.push('Notes:'); lines.push(note); }
    lines.push('');
    lines.push('(Indicative location — verify boundaries with ECP/DEC Sialkot)');

    const out = $('#rep-out');
    out.textContent = lines.join('\n');
    out.classList.add('on');
    out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  // ---------- tabs ----------
  function bindTabs() {
    $$('.tabbar button').forEach(btn => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });
  }
  function switchView(name) {
    const sheet = $('#sheet');
    if (sheet) sheet.classList.remove('on');           // never carry the sheet across tabs
    $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + name));
    $$('.tabbar button').forEach(b => b.classList.toggle('on', b.dataset.view === name));
    history.replaceState(null, '', '#' + name);
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    if (name === 'map') requestAnimationFrame(relaxPins);
  }

  // ---------- utils ----------
  function copyText(txt, okMsg) {
    const done = () => toast(okMsg || 'کاپی ہو گیا ✓');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(done).catch(() => fallbackCopy(txt, done));
    } else fallbackCopy(txt, done);
  }
  function fallbackCopy(txt, done) {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { toast('کاپی نہیں ہو سکا'); }
    document.body.removeChild(ta);
  }
  let toastT = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.remove('on'), 2200);
  }
  function updateNetPill() {
    const p = $('#netpill');
    p.textContent = navigator.onLine ? 'online' : 'offline';
    p.style.color = navigator.onLine ? '#b8f5c8' : '#ffd9a0';
  }
})();
