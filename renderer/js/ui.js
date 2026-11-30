// ============================================================
//  Общие UI-компоненты: модалки, тосты, меню, графики, конфетти
// ============================================================
'use strict';

const UI = (() => {
  // ---------- модалки ----------
  let modalStack = [];

  function modal(opts) {
    // opts: { title, body (html|node), actions: [{label, cls, onClick(close), primary}], onClose, wide }
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.className = 'modal-overlay';
      const box = document.createElement('div');
      box.className = 'modal' + (opts.wide ? ' modal-wide' : '');

      let html = '';
      if (opts.title) html += '<div class="modal-header"><div class="modal-title">' + U.escapeHtml(opts.title) + '</div><button class="icon-btn modal-x" title="Закрыть">✕</button></div>';
      html += '<div class="modal-body"></div>';
      if (opts.actions && opts.actions.length) {
        html += '<div class="modal-footer"></div>';
      }
      box.innerHTML = html;
      overlay.appendChild(box);
      document.getElementById('modal-root').appendChild(overlay);

      const bodyEl = box.querySelector('.modal-body');
      if (typeof opts.body === 'string') bodyEl.innerHTML = opts.body;
      else if (opts.body) bodyEl.appendChild(opts.body);

      function close(result) {
        overlay.classList.remove('open');
        setTimeout(() => overlay.remove(), 160);
        modalStack = modalStack.filter(m => m !== close);
        if (opts.onClose) opts.onClose(result);
        resolve(result);
      }
      modalStack.push(close);

      box.querySelector('.modal-x') && box.querySelector('.modal-x').addEventListener('click', () => close(null));
      overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(null); });

      const footer = box.querySelector('.modal-footer');
      (opts.actions || []).forEach(a => {
        const btn = document.createElement('button');
        btn.className = 'btn ' + (a.cls || 'btn-ghost') + (a.primary ? ' btn-primary' : '');
        btn.textContent = a.label;
        btn.addEventListener('click', () => a.onClick ? a.onClick(close) : close(a.value));
        footer.appendChild(btn);
      });

      requestAnimationFrame(() => overlay.classList.add('open'));
      // фокус на первый input
      requestAnimationFrame(() => {
        const first = box.querySelector('input, textarea, select');
        if (first) first.focus();
      });
    });
  }
  function closeModalTop(result) {
    if (modalStack.length) modalStack[modalStack.length - 1](result);
  }

  // ---------- confirm ----------
  function confirmDialog(title, text, confirmLabel) {
    return modal({
      title,
      body: '<p class="confirm-text">' + U.escapeHtml(text) + '</p>',
      actions: [
        { label: 'Отмена', cls: 'btn-ghost' },
        { label: confirmLabel || 'Удалить', cls: 'btn-danger', value: true, primary: true }
      ]
    });
  }

  // ---------- prompt ----------
  function promptDialog(title, placeholder, value) {
    return new Promise(resolve => {
      const wrap = document.createElement('div');
      wrap.innerHTML = '<input class="input" id="prompt-input" type="text" />';
      const input = wrap.querySelector('input');
      input.value = value || '';
      input.placeholder = placeholder || '';
      modal({
        title,
        body: wrap,
        onClose: () => resolve(input.value.trim() || null),
        actions: [
          { label: 'Отмена', cls: 'btn-ghost' },
          { label: 'ОК', cls: 'btn-primary', primary: true, onClick: (close) => { if (input.value.trim()) close(input.value.trim()); } }
        ]
      });
      input.addEventListener('keydown', e => {
        if (e.key === 'Enter' && input.value.trim()) closeModalTop(input.value.trim());
      });
    });
  }

  // ---------- тосты ----------
  function toast(text, opts) {
    opts = opts || {};
    const root = document.getElementById('toast-root');
    const el = document.createElement('div');
    el.className = 'toast' + (opts.type ? ' toast-' + opts.type : '');
    el.innerHTML = '<span class="toast-text">' + U.escapeHtml(text) + '</span>';
    if (opts.action) {
      const btn = document.createElement('button');
      btn.className = 'toast-action';
      btn.textContent = opts.action;
      btn.addEventListener('click', () => { opts.onAction && opts.onAction(); el.remove(); });
      el.appendChild(btn);
    }
    root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('show'));
    const ttl = opts.ttl || (opts.action ? 6000 : 2600);
    setTimeout(() => {
      el.classList.remove('show');
      setTimeout(() => el.remove(), 250);
    }, ttl);
  }

  function undoToast(label, onUndo) {
    toast(label, { action: 'Отменить', onAction: onUndo, ttl: 6000 });
  }

  // ---------- контекстное меню ----------
  function contextMenu(x, y, items) {
    // items: [{label, icon, danger, onClick}] | 'sep'
    const root = document.getElementById('ctxmenu-root');
    root.innerHTML = '';
    const menu = document.createElement('div');
    menu.className = 'ctxmenu';
    items.forEach(it => {
      if (it === 'sep') {
        const sep = document.createElement('div');
        sep.className = 'ctxmenu-sep';
        menu.appendChild(sep);
        return;
      }
      const el = document.createElement('button');
      el.className = 'ctxmenu-item' + (it.danger ? ' danger' : '');
      el.innerHTML = (it.icon ? '<span class="ctxmenu-icon">' + it.icon + '</span>' : '') + '<span>' + U.escapeHtml(it.label) + '</span>';
      el.addEventListener('click', () => { closeContextMenu(); it.onClick && it.onClick(); });
      menu.appendChild(el);
    });
    root.appendChild(menu);
    // позиционирование
    const rect = menu.getBoundingClientRect();
    let px = x, py = y;
    if (px + rect.width > window.innerWidth - 8) px = window.innerWidth - rect.width - 8;
    if (py + rect.height > window.innerHeight - 8) py = window.innerHeight - rect.height - 8;
    menu.style.left = px + 'px';
    menu.style.top = py + 'px';
    setTimeout(() => {
      document.addEventListener('mousedown', closeOnOutside);
      document.addEventListener('keydown', closeOnEsc);
    }, 0);
    function closeOnOutside(e) { if (!menu.contains(e.target)) closeContextMenu(); }
    function closeOnEsc(e) { if (e.key === 'Escape') closeContextMenu(); }
    function cleanup() {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEsc);
    }
    function closeContextMenu() {
      menu.remove();
      cleanup();
    }
  }

  // ---------- графики ----------
  // Вертикальный бар-чарт: values = [{label, value, cls}]
  function barChart(canvas, values, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const styles = getComputedStyle(document.documentElement);
    const colorMuted = styles.getPropertyValue('--text-3').trim() || '#999';
    const colorBar = styles.getPropertyValue('--accent').trim() || '#4d6bfe';
    const colorGrid = styles.getPropertyValue('--border').trim() || '#eee';

    const max = Math.max(1, ...values.map(v => v.value));
    const pad = { l: 8, r: 8, t: 10, b: 22 };
    const chartH = H - pad.t - pad.b;
    const n = values.length || 1;
    const slot = (W - pad.l - pad.r) / n;
    const barW = Math.min(slot * 0.62, 26);

    // сетка: 0, 50%, 100%
    ctx.strokeStyle = colorGrid;
    ctx.lineWidth = 1;
    [0, 0.5, 1].forEach(f => {
      const y = pad.t + chartH * (1 - f);
      ctx.beginPath();
      ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y);
      ctx.stroke();
    });

    values.forEach((v, i) => {
      const x = pad.l + slot * i + (slot - barW) / 2;
      const h = chartH * (v.value / max);
      const y = pad.t + chartH - h;
      ctx.fillStyle = v.cls || colorBar;
      if (v.value > 0) {
        const r = Math.min(4, barW / 2);
        ctx.beginPath();
        ctx.moveTo(x, y + r);
        ctx.arcTo(x, y, x + r, y, r);
        ctx.arcTo(x + barW, y, x + barW, y + h, r);
        ctx.lineTo(x + barW, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
        ctx.fill();
      }
      // подпись X
      ctx.fillStyle = colorMuted;
      ctx.font = '10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      if (v.label) ctx.fillText(v.label, x + barW / 2, H - 6);
    });
  }

  // Радар (колесо баланса): values = [{label, value 0..1}]
  function radarChart(canvas, values, opts) {
    opts = opts || {};
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const styles = getComputedStyle(document.documentElement);
    const colorGrid = styles.getPropertyValue('--border').trim() || '#e5e5e5';
    const colorText = styles.getPropertyValue('--text-2').trim() || '#666';
    const accent = styles.getPropertyValue('--accent').trim() || '#4d6bfe';

    const n = Math.max(values.length, 3);
    const cx = W / 2, cy = H / 2 + 4;
    const R = Math.min(W, H) / 2 - 34;

    // сетка: 4 кольца
    ctx.strokeStyle = colorGrid;
    for (let ring = 1; ring <= 4; ring++) {
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (2 * Math.PI * i) / n - Math.PI / 2;
        const x = cx + R * (ring / 4) * Math.cos(a);
        const y = cy + R * (ring / 4) * Math.sin(a);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // лучи
    for (let i = 0; i < n; i++) {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a));
      ctx.stroke();
    }

    // полигон значений
    ctx.beginPath();
    values.forEach((v, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      const x = cx + R * U.clamp(v.value, 0, 1) * Math.cos(a);
      const y = cy + R * U.clamp(v.value, 0, 1) * Math.sin(a);
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = accent + '33';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    // точки
    values.forEach((v, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      const x = cx + R * U.clamp(v.value, 0, 1) * Math.cos(a);
      const y = cy + R * U.clamp(v.value, 0, 1) * Math.sin(a);
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, 2 * Math.PI);
      ctx.fillStyle = accent;
      ctx.fill();
    });

    // подписи
    ctx.fillStyle = colorText;
    ctx.font = '11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    values.forEach((v, i) => {
      const a = (2 * Math.PI * i) / n - Math.PI / 2;
      const x = cx + (R + 20) * Math.cos(a);
      const y = cy + (R + 18) * Math.sin(a);
      // перенос длинных подписей
      const words = v.label.split(' ');
      if (words.length > 1 && v.label.length > 12) {
        const half = Math.ceil(words.length / 2);
        ctx.fillText(words.slice(0, half).join(' '), x, y - 6);
        ctx.fillText(words.slice(half).join(' '), x, y + 7);
      } else {
        ctx.fillText(v.label, x, y);
      }
    });
  }

  // ---------- конфетти ----------
  function confetti() {
    const settings = Store.settings;
    if (settings && settings.confetti === false) return;
    const root = document.getElementById('confetti-root');
    const canvas = document.getElementById('confetti-canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    root.classList.add('active');

    const colors = ['#0a84ff', '#30d158', '#ffd60a', '#ff6482', '#bf5af2', '#64d2ff'];
    const parts = [];
    for (let i = 0; i < 90; i++) {
      parts.push({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * canvas.height * 0.3,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        vy: 2 + Math.random() * 3.5,
        vx: -1.5 + Math.random() * 3,
        rot: Math.random() * Math.PI,
        vr: -0.15 + Math.random() * 0.3,
        color: colors[i % colors.length]
      });
    }
    const t0 = performance.now();
    function frame(t) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      parts.forEach(p => {
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        if (p.y < canvas.height + 20) alive = true;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      if (alive && t - t0 < 3500) requestAnimationFrame(frame);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); root.classList.remove('active'); }
    }
    requestAnimationFrame(frame);
  }

  // ---------- звук (WebAudio, без файлов) ----------
  function beep(freq, dur) {
    try {
      const settings = Store.settings;
      if (settings && settings.sound === false) return;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.frequency.value = freq || 880;
      osc.type = 'sine';
      gain.gain.setValueAtTime(0.001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (dur || 0.2));
      osc.start();
      osc.stop(ctx.currentTime + (dur || 0.2) + 0.05);
    } catch (e) {}
  }

  // ---------- выбор эмодзи ----------
  function emojiPicker(current, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'emoji-picker';
    EMOJI_SET.forEach(em => {
      const b = document.createElement('button');
      b.className = 'emoji-pick' + (em === current ? ' active' : '');
      b.textContent = em;
      b.addEventListener('click', () => { onPick(em); wrap.querySelectorAll('.emoji-pick').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      wrap.appendChild(b);
    });
    return wrap;
  }

  // ---------- выбор цвета ----------
  function colorPicker(current, onPick) {
    const wrap = document.createElement('div');
    wrap.className = 'color-picker';
    PALETTE.forEach(c => {
      const b = document.createElement('button');
      b.className = 'color-pick' + (c === current ? ' active' : '');
      b.style.background = c;
      b.addEventListener('click', () => { onPick(c); wrap.querySelectorAll('.color-pick').forEach(x => x.classList.remove('active')); b.classList.add('active'); });
      wrap.appendChild(b);
    });
    return wrap;
  }

  return { modal, closeModalTop, confirmDialog, promptDialog, toast, undoToast, contextMenu, barChart, radarChart, confetti, beep, emojiPicker, colorPicker };
})();
