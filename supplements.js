// Wayon Supplements Library · Embedded in「资料 › 补充」.
// Ultra-lightweight structured dictation/cloze worksheets (~2-5 KB JSON each) + optional lightweight PDF/image attachments (<= 5 MB).
// Owner-only private table public.wayon_supplements & private Storage bucket wayon-supplements.
(() => {
  if (globalThis.wayonSupplements || typeof document === 'undefined') return;

  const ASSET_VER = '20261231-03';
  const STORAGE_BUCKET = 'wayon-supplements';
  const CLOUD_TIMEOUT_MS = 25000;
  const AUTO_SYNC_TAB_TTL_MS = 15000;
  const AUTO_SYNC_VISIBILITY_TTL_MS = 30000;
  const RECENT_STUDENTS_KEY = 'wayon-sp-recent-students-v1';
  const CHECK_LOG_LOCAL_KEY = 'wayon-sp-checks-log-v1';
  const CHECK_LOG_DOC_SLUG = 'supplement-checks-log-v1';
  const CHECK_LOG_MAX = 500;
  const hasOpenSupplementDialog = () => Boolean(document.querySelector?.('.sp-dialog[open]'));

  /* Fluent 2 Duotone Office SVG Icons */
  const SVG = {
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V4h12v5" fill="#0F6CBD" fill-opacity="0.14"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="6" rx="1" fill="#FFFFFF" stroke="#0F6CBD"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" fill="#0F6CBD" fill-opacity="0.12"/><circle cx="12" cy="12" r="3" fill="#0F6CBD" fill-opacity="0.28" stroke="#0F6CBD"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="15.5" width="16" height="4.5" rx="1.5" fill="#0F6CBD" fill-opacity="0.15" stroke="none"/><path d="M12 15V4" stroke="#0F6CBD"/><path d="M7.5 8.5L12 4l4.5 4.5" stroke="#0F6CBD"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="15.5" width="16" height="4.5" rx="1.5" fill="#0F6CBD" fill-opacity="0.15" stroke="none"/><path d="M12 4v11" stroke="#0F6CBD"/><path d="M7.5 10.5L12 15l4.5-4.5" stroke="#0F6CBD"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="#0F6CBD" fill-opacity="0.1" stroke="none"/><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6" stroke="#0F6CBD"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5" stroke="#0F6CBD"/><path d="M4 20L21 3" stroke="#0F6CBD"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2" fill="#0F6CBD" fill-opacity="0.14"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z" fill="#0F6CBD" fill-opacity="0.16"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6h12l-1 14H7L6 6z" fill="#C42B1C" fill-opacity="0.14"/><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M10 11v5M14 11v5" stroke="#C42B1C"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    checkSq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3.5" fill="#107C41" fill-opacity="0.14"/><path d="M8 12.4l2.7 2.7 5.5-5.8" stroke="#107C41"/></svg>',
    clipboardCheck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 5H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" fill="#0F6CBD" fill-opacity="0.1"/><path d="M9 4h6a1 1 0 0 1 1 1v2H8V5a1 1 0 0 1 1-1z" fill="#0F6CBD" fill-opacity="0.24"/><path d="M9 14l2 2 4-4" stroke="#107C41"/></svg>',
    image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="#2B7CD3" fill-opacity="0.12"/><circle cx="8.5" cy="9.5" r="1.5" fill="#0F6CBD" stroke="none"/><path d="M21 15l-5-5L5 20" stroke="#0F6CBD"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="#0F6CBD" fill-opacity="0.18"/><path d="M15.5 8.5a5 5 0 0 1 0 7" stroke="#0F6CBD"/></svg>',
    pin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 3h6l-1 6 3 3v2H7v-2l3-3-1-6z" fill="#0F6CBD" fill-opacity="0.18"/><path d="M12 14v8" stroke="#0F6CBD"/></svg>',
  };

  let corePromise = null;
  let coreMod = null;
  function loadCore() {
    if (coreMod) return Promise.resolve(coreMod);
    if (!corePromise) {
      corePromise = import(`./supplements-core.mjs?v=${ASSET_VER}`)
        .catch(() => import('./supplements-core.mjs'))
        .then((m) => { coreMod = m; return m; });
    }
    return corePromise;
  }

  function ensureStyles() {
    if (document.getElementById('wayon-supplements-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-supplements-css';
    link.rel = 'stylesheet';
    link.href = `./supplements.css?v=${ASSET_VER}`;
    document.head.appendChild(link);
  }

  function make(tag, cls = '', text = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function makeBtn(cls, label, onClick, { svg = '', tip = '', type = 'button' } = {}) {
    const b = make('button', cls);
    b.type = type;
    if (svg) b.insertAdjacentHTML('beforeend', svg);
    if (label) b.append(make('span', '', label));
    if (tip) {
      b.title = tip;
      b.dataset.tip = tip;
    }
    if (!label && tip) b.setAttribute('aria-label', tip);
    if (typeof onClick === 'function') b.addEventListener('click', onClick);
    return b;
  }

  let toastTimer = null;
  function showToast(msg, isErr = false) {
    document.querySelectorAll('.sp-toast').forEach((n) => n.remove());
    const t = make('div', `sp-toast${isErr ? ' err' : ''}`, msg);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), isErr ? 4200 : 2600);
  }

  async function withTimeout(promise, ms = CLOUD_TIMEOUT_MS, label = '云端请求超时') {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), ms); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback light-dismiss for browsers without native <dialog closedby="any"> (Safari)
  function attachLightDismiss(dialog) {
    dialog.setAttribute('closedby', 'any');
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    });
  }

  // Hidden iframe printer: prints ONLY the clean A4 worksheet without any workbench chrome
  function printHtmlInHiddenFrame(htmlDoc) {
    return new Promise((resolve) => {
      const old = document.getElementById('wayon-sp-print-frame');
      if (old) old.remove();
      const frame = document.createElement('iframe');
      frame.id = 'wayon-sp-print-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(frame);
      let printed = false;
      const cleanup = () => {
        setTimeout(() => { try { frame.remove(); } catch {} }, 800);
      };
      const trigger = () => {
        if (printed) return;
        printed = true;
        try {
          const w = frame.contentWindow;
          w.addEventListener('afterprint', cleanup, { once: true });
          w.focus();
          w.print();
          resolve(true);
        } catch {
          // Fallback: open clean print tab if iframe print is blocked
          const win = window.open('', '_blank', 'noopener');
          if (win) {
            win.document.open();
            win.document.write(htmlDoc);
            win.document.close();
            setTimeout(() => { try { win.print(); } catch {} }, 250);
          }
          cleanup();
          resolve(false);
        }
      };
      frame.addEventListener('load', () => setTimeout(trigger, 60), { once: true });
      frame.srcdoc = htmlDoc;
    });
  }

  async function printStoredFile(client, path, title) {
    if (!path) {
      showToast('未绑定可打印文件', true);
      return;
    }
    showToast('正在准备打印文件…');
    const { data, error } = await withTimeout(
      client.storage.from(STORAGE_BUCKET).download(path),
      CLOUD_TIMEOUT_MS,
      '下载打印文件超时'
    );
    if (error || !data) {
      showToast(`读取文件失败：${error?.message || '未知错误'}`, true);
      return;
    }
    const lower = path.toLowerCase();
    const url = URL.createObjectURL(data);
    if (/\.(png|jpe?g|webp)$/.test(lower)) {
      const esc = coreMod?.escapeHtml || ((s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'));
      const safeTitle = esc(title || '打印补充练习');
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${safeTitle}</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;justify-content:center;align-items:flex-start}img{max-width:100%;max-height:278mm;object-fit:contain}</style></head><body><img src="${url}"></body></html>`;
      await printHtmlInHiddenFrame(html);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return;
    }
    if (lower.endsWith('.pdf')) {
      const old = document.getElementById('wayon-sp-print-frame');
      if (old) old.remove();
      const frame = document.createElement('iframe');
      frame.id = 'wayon-sp-print-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      frame.src = url;
      frame.addEventListener('load', () => {
        setTimeout(() => {
          try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
          } catch {
            window.open(url, '_blank', 'noopener');
          }
        }, 250);
      }, { once: true });
      document.body.appendChild(frame);
      setTimeout(() => URL.revokeObjectURL(url), 120000);
      return;
    }
    // Word docx: trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'supplement'}.docx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function downloadStoredFile(client, path, filename) {
    const { data, error } = await withTimeout(
      client.storage.from(STORAGE_BUCKET).download(path),
      CLOUD_TIMEOUT_MS,
      '下载文件超时'
    );
    if (error || !data) {
      showToast(`下载失败：${error?.message || '未知错误'}`, true);
      return;
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function copyPlain(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  function readRecentStudents() {
    try {
      const raw = JSON.parse(localStorage.getItem(RECENT_STUDENTS_KEY) || '[]');
      return Array.isArray(raw) ? raw.map((s) => String(s || '').trim()).filter(Boolean) : [];
    } catch {
      return [];
    }
  }

  function rememberRecentStudent(name) {
    const clean = String(name || '').trim();
    if (!clean) return;
    const prev = readRecentStudents().filter((s) => s !== clean);
    const next = [clean, ...prev].slice(0, 24);
    try { localStorage.setItem(RECENT_STUDENTS_KEY, JSON.stringify(next)); } catch {}
  }

  // Pure Canvas 2D renderer for lightweight, crisp 2x Retina PNG check reports (zero external deps, zero Safari taint)
  const REPORT_FONT = '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif';

  function wrapCanvasText(ctx, text, maxWidth) {
    const raw = String(text || '');
    if (!raw) return [''];
    if (ctx.measureText(raw).width <= maxWidth) return [raw];
    const lines = [];
    let cur = '';
    for (const ch of raw) {
      if (ch === '\n') {
        lines.push(cur);
        cur = '';
        continue;
      }
      const next = cur + ch;
      if (cur && ctx.measureText(next).width > maxWidth) {
        // Break neatly at the last space for English runs when reasonable
        const lastSpace = cur.lastIndexOf(' ');
        if (lastSpace > 4 && /[A-Za-z0-9]/.test(ch)) {
          lines.push(cur.slice(0, lastSpace));
          cur = cur.slice(lastSpace + 1) + ch;
        } else {
          lines.push(cur);
          cur = ch;
        }
      } else {
        cur = next;
      }
    }
    if (cur) lines.push(cur);
    return lines.length ? lines : [''];
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function renderCheckReportCanvas(model) {
    const W = 760;
    const PAD_X = 32;
    const PAD_TOP = 28;
    const PAD_BOT = 26;
    const INNER_W = W - PAD_X * 2;
    const DPR = 2;

    const measureCanvas = document.createElement('canvas');
    const mctx = measureCanvas.getContext('2d');
    const setFont = (ctx, weight, size, italic = false) => {
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${size}px ${REPORT_FONT}`;
    };

    const { summary } = model;
    const isChoice = model.kind === 'choice_sheet';
    const unitWord = model.kind === 'cloze_sheet' ? '空' : (isChoice ? '题' : '词');
    const scoreDenom = summary.pendingCount > 0 ? summary.checkedCount : summary.total;
    const stuDisplay = model.studentName || '未填写姓名';
    const scoreSub = summary.pendingCount > 0
      ? `已检 ${summary.checkedCount}/${summary.total} ${unitWord} · 错 ${summary.wrongCount}`
      : (summary.wrongCount > 0 ? `正确率 ${summary.accuracyText} · 错 ${summary.wrongCount} ${unitWord}` : `正确率 ${summary.accuracyText} · 全对`);
    const accColor = summary.accuracyPct >= 90 ? '#16a34a' : summary.accuracyPct >= 75 ? '#d97706' : '#dc2626';

    // --- Pass 1: Measure layout ---
    let y = PAD_TOP;

    // Header
    const headLeftW = INNER_W - 186;
    setFont(mctx, '700', 19);
    const titleLines = wrapCanvasText(mctx, model.unitTitle || model.title, headLeftW);
    const headLeftH = 18 + titleLines.length * 25 + 6 + 18;
    const headH = Math.max(headLeftH, 68);
    const headerBottomY = y + headH + 14;
    y = headerBottomY + 16;

    // Focus block (wrong items or perfect badge)
    let focusLayout = null;
    if (model.layout !== 'table_only') {
      if (model.wrongItems.length > 0) {
        const singleCol = model.wrongItems.length <= 3 || model.kind === 'cloze_sheet';
        const boxPadX = 16;
        const boxPadY = 13;
        const colGap = 20;
        const colW = singleCol ? (INNER_W - boxPadX * 2) : (INNER_W - boxPadX * 2 - colGap) / 2;
        const measureWrongItem = (it) => {
          const ansDisplay = isChoice
            ? (it.answer ? `${it.answer}) ${it.en}` : it.en)
            : (it.abbr ? `${it.en} (${it.abbr})` : it.en);
          setFont(mctx, '700', 13.5);
          const ansW = mctx.measureText(ansDisplay).width;
          const wrongText = it.studentInput || '';
          let wrongW = 0;
          if (wrongText) {
            setFont(mctx, '400', 11.5);
            wrongW = mctx.measureText(wrongText).width;
          }
          const stackWrong = wrongText ? ((26 + ansW + 12 + wrongW) > colW) : false;
          const ansLines = wrapCanvasText(mctx, ansDisplay, colW - 26);
          setFont(mctx, '400', 11.5);
          const zhText = isChoice ? (it.zh || '') : `${it.pos ? `${it.pos} ` : ''}${it.zh}`;
          const zhLines = wrapCanvasText(mctx, zhText, colW - 26);
          const topH = Math.max(1, ansLines.length) * 18 + (stackWrong ? 16 : 0);
          const h = 8 + topH + zhLines.length * 15.5 + 8;
          return { it, ansDisplay, ansLines, wrongText, stackWrong, zhLines, h };
        };
        const measured = model.wrongItems.map(measureWrongItem);
        const wHalf = singleCol ? measured.length : Math.ceil(measured.length / 2);
        const leftCol = measured.slice(0, wHalf);
        const rightCol = singleCol ? [] : measured.slice(wHalf);
        const leftH = leftCol.reduce((s, r) => s + r.h, 0);
        const rightH = rightCol.reduce((s, r) => s + r.h, 0);
        const bodyH = Math.max(leftH, rightH);
        const boxH = boxPadY + 22 + bodyH + 6;
        focusLayout = { kind: 'wrong', y, boxH, boxPadX, boxPadY, colGap, colW, singleCol, leftCol, rightCol };
        y += boxH + 16;
      } else if (summary.pendingCount === 0 && summary.total > 0) {
        const boxH = 40;
        focusLayout = { kind: 'perfect', y, boxH };
        y += boxH + 16;
      }
    }

    // Detail section
    let detailLayout = null;
    if (model.layout !== 'wrong_only') {
      const secStartY = y;
      y += 24; // section heading
      if (model.kind === 'cloze_sheet') {
        const blocks = [];
        for (const blk of model.clozeBlocks) {
          const bPadX = 14;
          const bW = INNER_W - bPadX * 2;
          const lines = [];
          for (const ln of blk.lines) {
            const parts = [];
            if (ln.label) parts.push(`【${ln.label}】`);
            for (const seg of ln.segments) {
              if (seg.type === 'text') parts.push(seg.text);
              else if (seg.status === 'wrong') {
                parts.push(seg.studentInput ? `[#${seg.num} ${seg.studentInput} → ${seg.en}]` : `[#${seg.num} ${seg.en} ✗]`);
              } else {
                parts.push(`[#${seg.num} ${seg.en} ✓]`);
              }
            }
            if (ln.tip) parts.push(` ${ln.tip}`);
            setFont(mctx, '400', 12);
            const wrapped = wrapCanvasText(mctx, parts.join(''), bW);
            const hasWrong = ln.segments.some((s) => s.type === 'blank' && s.status === 'wrong');
            lines.push({ wrapped, hasWrong, h: wrapped.length * 18 + 12 });
          }
          const titleH = blk.title ? 28 : 0;
          const bodyH = lines.reduce((s, l) => s + l.h, 0);
          const totalH = titleH + bodyH;
          blocks.push({ title: blk.title, titleH, lines, y, totalH, bPadX });
          y += totalH + 10;
        }
        detailLayout = { kind: 'cloze', secStartY, blocks };
      } else if (isChoice) {
        const items = model.items;
        const singleCol = items.length < 10;
        const half = singleCol ? items.length : Math.ceil(items.length / 2);
        const colGap = 18;
        const tblW = singleCol ? INNER_W : (INNER_W - colGap) / 2;
        const cNum = 24;
        const cMark = 18;
        const cAns = Math.round((tblW - cNum - cMark) * 0.56);
        const cZh = tblW - cNum - cMark - cAns;

        const measureChoiceRow = (it) => {
          if (!it) return null;
          setFont(mctx, '400', 11);
          const zhLines = wrapCanvasText(mctx, it.zh || '', cZh - 8);
          const ansText = it.answer ? `${it.answer}) ${it.en}` : it.en;
          let inlineWrong = false;
          let wrongW = 0;
          let pillW = 0;
          let wrongLines = [];
          let ansLines = [];
          if (it.status === 'wrong') {
            setFont(mctx, '700', 10.6);
            pillW = mctx.measureText(ansText).width + 12;
            if (it.studentInput) {
              setFont(mctx, '400', 10.4);
              wrongW = mctx.measureText(it.studentInput).width;
              inlineWrong = (wrongW + 6 + pillW) <= (cAns - 8);
              if (!inlineWrong) wrongLines = wrapCanvasText(mctx, it.studentInput, cAns - 8);
            }
            ansLines = [ansText];
          } else {
            setFont(mctx, '600', 11.2);
            ansLines = wrapCanvasText(mctx, ansText, cAns - 8);
          }
          const zhH = zhLines.length * 14.5;
          const ansH = it.status === 'wrong'
            ? (inlineWrong ? 19 : (wrongLines.length * 13.5 + 20))
            : (ansLines.length * 14.5);
          const h = Math.max(27, Math.ceil(Math.max(zhH, ansH)) + 10);
          return { it, zhLines, ansText, ansLines, wrongLines, inlineWrong, wrongW, pillW, h };
        };

        const leftRows = items.slice(0, half).map(measureChoiceRow);
        const rightRows = singleCol ? [] : items.slice(half).map(measureChoiceRow);
        const rowHeights = [];
        for (let i = 0; i < half; i++) {
          const lh = leftRows[i]?.h || 27;
          const rh = rightRows[i]?.h || 27;
          rowHeights.push(Math.max(lh, rh));
        }
        const thH = 24;
        const tableStartY = y;
        const totalRowsH = rowHeights.reduce((s, h) => s + h, 0);
        y += thH + totalRowsH;
        detailLayout = {
          kind: 'choice',
          secStartY,
          tableStartY,
          thH,
          singleCol,
          colGap,
          tblW,
          cols: { cNum, cAns, cZh, cMark },
          leftRows,
          rightRows,
          rowHeights,
        };
      } else {
        const items = model.items;
        const singleCol = items.length < 10;
        const half = singleCol ? items.length : Math.ceil(items.length / 2);
        const colGap = 18;
        const tblW = singleCol ? INNER_W : (INNER_W - colGap) / 2;
        const cNum = 22;
        const cPos = 32;
        const cMark = 18;
        const cZh = Math.round((tblW - cNum - cPos - cMark) * 0.46);
        const cAns = tblW - cNum - cPos - cMark - cZh;

        const measureRow = (it) => {
          if (!it) return null;
          setFont(mctx, '400', 11.2);
          const zhLines = wrapCanvasText(mctx, it.zh, cZh - 8);
          const ansText = it.abbr ? `${it.en} (${it.abbr})` : it.en;
          let ansLines = [];
          let wrongLines = [];
          if (it.status === 'wrong') {
            if (it.studentInput) {
              setFont(mctx, '400', 10.2);
              wrongLines = wrapCanvasText(mctx, it.studentInput, cAns - 8);
            }
            setFont(mctx, '700', 11.2);
            ansLines = wrapCanvasText(mctx, ansText, cAns - 8);
          } else {
            setFont(mctx, '600', 11.2);
            ansLines = wrapCanvasText(mctx, ansText, cAns - 8);
          }
          const zhH = zhLines.length * 14.5;
          const ansH = ansLines.length * 14.5 + wrongLines.length * 13.5;
          const h = Math.max(25, Math.ceil(Math.max(zhH, ansH)) + 10);
          return { it, zhLines, ansLines, wrongLines, h };
        };

        const leftRows = items.slice(0, half).map(measureRow);
        const rightRows = singleCol ? [] : items.slice(half).map(measureRow);
        const rowHeights = [];
        for (let i = 0; i < half; i++) {
          const lh = leftRows[i]?.h || 25;
          const rh = rightRows[i]?.h || 25;
          rowHeights.push(Math.max(lh, rh));
        }
        const thH = 24;
        const tableStartY = y;
        const totalRowsH = rowHeights.reduce((s, h) => s + h, 0);
        y += thH + totalRowsH;
        detailLayout = {
          kind: 'vocab',
          secStartY,
          tableStartY,
          thH,
          singleCol,
          colGap,
          tblW,
          cols: { cNum, cPos, cZh, cAns, cMark },
          leftRows,
          rightRows,
          rowHeights,
        };
      }
    }

    const totalH = Math.ceil(y + PAD_BOT);

    // --- Pass 2: Paint crisp 2x Retina Canvas ---
    const canvas = document.createElement('canvas');
    canvas.width = W * DPR;
    canvas.height = totalH * DPR;
    const ctx = canvas.getContext('2d');
    ctx.scale(DPR, DPR);
    ctx.textBaseline = 'top';

    // Crisp white paper background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, totalH);

    // Header Left
    let cy = PAD_TOP;
    const eyebrow = [model.series, model.checkModeLabel].filter(Boolean).join(' / ');
    setFont(ctx, '500', 11.5);
    ctx.fillStyle = '#71717a';
    ctx.fillText(eyebrow, PAD_X, cy);
    cy += 18;

    setFont(ctx, '700', 19);
    ctx.fillStyle = '#18181b';
    for (const ln of titleLines) {
      ctx.fillText(ln, PAD_X, cy);
      cy += 25;
    }
    cy += 4;
    setFont(ctx, '400', 12.5);
    ctx.fillStyle = '#71717a';
    ctx.fillText('学员 ', PAD_X, cy);
    const lblW = ctx.measureText('学员 ').width;
    setFont(ctx, '600', 12.5);
    ctx.fillStyle = '#18181b';
    ctx.fillText(stuDisplay, PAD_X + lblW, cy);
    const stuW = ctx.measureText(stuDisplay).width;
    setFont(ctx, '400', 12.5);
    ctx.fillStyle = '#71717a';
    ctx.fillText(`   ·   ${model.dateStr}`, PAD_X + lblW + stuW, cy);

    // Header Right (Score)
    const rightX = W - PAD_X;
    const scoreDenText = `/ ${scoreDenom}`;
    setFont(ctx, '500', 13.5);
    const denW = ctx.measureText(scoreDenText).width;
    ctx.fillStyle = '#a1a1aa';
    ctx.fillText(scoreDenText, rightX - denW, PAD_TOP + 12);

    const scoreNumText = String(summary.correctCount);
    setFont(ctx, '700', 27);
    const numW = ctx.measureText(scoreNumText).width;
    ctx.fillStyle = '#18181b';
    ctx.fillText(scoreNumText, rightX - denW - 5 - numW, PAD_TOP + 2);

    setFont(ctx, '400', 11.5);
    const subW = ctx.measureText(scoreSub).width;
    ctx.fillStyle = '#71717a';
    ctx.fillText(scoreSub, rightX - subW, PAD_TOP + 34);

    const barW = 152;
    const barX = rightX - barW;
    const barY = PAD_TOP + 54;
    drawRoundedRect(ctx, barX, barY, barW, 4, 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();
    const fillW = Math.max(0, Math.min(barW, (barW * summary.accuracyPct) / 100));
    if (fillW > 0) {
      drawRoundedRect(ctx, barX, barY, Math.max(4, fillW), 4, 2);
      ctx.fillStyle = accColor;
      ctx.fill();
    }

    // Header divider
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(PAD_X, headerBottomY);
    ctx.lineTo(W - PAD_X, headerBottomY);
    ctx.stroke();

    // Focus block
    if (focusLayout) {
      if (focusLayout.kind === 'perfect') {
        drawRoundedRect(ctx, PAD_X, focusLayout.y, INNER_W, focusLayout.boxH, 10);
        ctx.fillStyle = '#f0fdf4';
        ctx.fill();
        ctx.strokeStyle = '#dcfce7';
        ctx.lineWidth = 1;
        ctx.stroke();
        setFont(ctx, '600', 12.5);
        ctx.fillStyle = '#15803d';
        ctx.fillText(`✓  本次全部掌握，零错${unitWord}（${summary.correctCount} / ${summary.total}）`, PAD_X + 14, focusLayout.y + 13);
      } else {
        const fl = focusLayout;
        drawRoundedRect(ctx, PAD_X, fl.y, INNER_W, fl.boxH, 12);
        ctx.fillStyle = '#fff8f8';
        ctx.fill();
        ctx.strokeStyle = '#ffe4e6';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Section heading inside focus card
        const hx = PAD_X + fl.boxPadX;
        const hy = fl.y + fl.boxPadY;
        ctx.beginPath();
        ctx.arc(hx + 3, hy + 7, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#e11d48';
        ctx.fill();
        setFont(ctx, '600', 12);
        ctx.fillStyle = '#52525b';
        ctx.fillText(`待巩固错${unitWord}`, hx + 11, hy);
        const tW = ctx.measureText(`待巩固错${unitWord}`).width;
        setFont(ctx, '400', 11.5);
        ctx.fillStyle = '#a1a1aa';
        ctx.fillText(`${model.wrongItems.length} ${unitWord}`, hx + 18 + tW, hy + 0.5);

        const drawWrongCol = (colItems, startX) => {
          let iy = hy + 22;
          colItems.forEach((entry, idx) => {
            const { it, ansLines, wrongText, stackWrong, zhLines, h } = entry;
            // Number
            setFont(ctx, '600', 11.5);
            ctx.fillStyle = '#e11d48';
            ctx.fillText(isChoice ? `${String(it.num).padStart(2, '0')}.` : `${it.num}.`, startX, iy + 7);

            // Word (wrapped safely if very long)
            setFont(ctx, '700', 13.5);
            ctx.fillStyle = '#18181b';
            ansLines.forEach((aln, aIdx) => {
              ctx.fillText(aln, startX + 26, iy + 5.5 + aIdx * 18);
            });

            // Wrong spelling (only drawn when explicit studentInput exists; right-aligned if fits, else stacked below)
            if (it.studentInput && wrongText) {
              const colRightX = startX + fl.colW;
              const wrongY = stackWrong ? (iy + 5.5 + ansLines.length * 18) : (iy + 7);
              setFont(ctx, '400', 11.5);
              const ww = ctx.measureText(wrongText).width;
              const wx = stackWrong ? (startX + 26) : (colRightX - ww);
              ctx.fillStyle = '#be123c';
              ctx.fillText(wrongText, wx, wrongY);
              ctx.strokeStyle = '#be123c';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(wx - 1, wrongY + 6);
              ctx.lineTo(wx + ww + 1, wrongY + 6);
              ctx.stroke();
            }

            // Meaning lines
            const zhY = iy + 7 + ansLines.length * 18 + (stackWrong ? 16 : 0);
            setFont(ctx, '400', 11.5);
            ctx.fillStyle = '#52525b';
            zhLines.forEach((zln, zIdx) => {
              ctx.fillText(zln, startX + 26, zhY + zIdx * 15.5);
            });

            if (idx < colItems.length - 1) {
              ctx.strokeStyle = '#ffe4e6';
              ctx.lineWidth = 1;
              ctx.beginPath();
              ctx.moveTo(startX, iy + h);
              ctx.lineTo(startX + fl.colW, iy + h);
              ctx.stroke();
            }
            iy += h;
          });
        };

        drawWrongCol(fl.leftCol, hx);
        if (!fl.singleCol && fl.rightCol.length) {
          drawWrongCol(fl.rightCol, hx + fl.colW + fl.colGap);
        }
      }
    }

    // Detail section
    if (detailLayout) {
      const sy = detailLayout.secStartY;
      ctx.beginPath();
      ctx.arc(PAD_X + 3, sy + 7, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#a1a1aa';
      ctx.fill();
      setFont(ctx, '600', 12);
      ctx.fillStyle = '#52525b';
      ctx.fillText('核对明细', PAD_X + 11, sy);
      const dTW = ctx.measureText('核对明细').width;
      setFont(ctx, '400', 11.5);
      ctx.fillStyle = '#a1a1aa';
      ctx.fillText(`共 ${summary.total} ${unitWord}`, PAD_X + 18 + dTW, sy + 0.5);

      if (detailLayout.kind === 'cloze') {
        for (const blk of detailLayout.blocks) {
          drawRoundedRect(ctx, PAD_X, blk.y, INNER_W, blk.totalH, 10);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = '#e4e4e7';
          ctx.lineWidth = 1;
          ctx.stroke();

          let by = blk.y;
          if (blk.title) {
            ctx.fillStyle = '#fafafa';
            ctx.fillRect(PAD_X + 1, by + 1, INNER_W - 2, blk.titleH - 1);
            setFont(ctx, '600', 12);
            ctx.fillStyle = '#27272a';
            ctx.fillText(blk.title, PAD_X + blk.bPadX, by + 7);
            by += blk.titleH;
            ctx.strokeStyle = '#e4e4e7';
            ctx.beginPath();
            ctx.moveTo(PAD_X, by);
            ctx.lineTo(PAD_X + INNER_W, by);
            ctx.stroke();
          }
          blk.lines.forEach((ln, idx) => {
            if (ln.hasWrong) {
              ctx.fillStyle = '#fff5f5';
              ctx.fillRect(PAD_X + 1, by, INNER_W - 2, ln.h);
            }
            setFont(ctx, '400', 12);
            ctx.fillStyle = ln.hasWrong ? '#9f1239' : '#27272a';
            ln.wrapped.forEach((wln, wIdx) => {
              ctx.fillText(wln, PAD_X + blk.bPadX, by + 6 + wIdx * 18);
            });
            if (idx < blk.lines.length - 1) {
              ctx.strokeStyle = '#f4f4f5';
              ctx.beginPath();
              ctx.moveTo(PAD_X + 8, by + ln.h);
              ctx.lineTo(PAD_X + INNER_W - 8, by + ln.h);
              ctx.stroke();
            }
            by += ln.h;
          });
        }
      } else if (detailLayout.kind === 'choice') {
        const dl = detailLayout;
        const { cNum, cAns, cZh, cMark } = dl.cols;

        const drawChoiceTable = (rows, startX) => {
          let ty = dl.tableStartY;
          setFont(ctx, '600', 10.5);
          ctx.fillStyle = '#71717a';
          ctx.fillText('#', startX + 6, ty + 4);
          ctx.fillText('作答与订正', startX + cNum + 4, ty + 4);
          ctx.fillText('正解词义', startX + cNum + cAns + 4, ty + 4);
          ctx.fillText('批', startX + cNum + cAns + cZh + 4, ty + 4);
          ctx.strokeStyle = '#e4e4e7';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(startX, ty + dl.thH);
          ctx.lineTo(startX + dl.tblW, ty + dl.thH);
          ctx.stroke();
          ty += dl.thH;

          rows.forEach((entry, idx) => {
            const rh = dl.rowHeights[idx];
            if (!entry) {
              ty += rh;
              return;
            }
            const { it, zhLines, ansText, ansLines, wrongLines, inlineWrong, wrongW, pillW } = entry;
            const isWrong = it.status === 'wrong';
            const isPend = it.status === 'pending';

            if (isWrong) {
              drawRoundedRect(ctx, startX, ty + 1, dl.tblW, rh - 2, 4);
              ctx.fillStyle = '#fff5f5';
              ctx.fill();
            }

            // Num
            setFont(ctx, isWrong ? '600' : '500', 10.4);
            ctx.fillStyle = isWrong ? '#e11d48' : '#a1a1aa';
            const nStr = String(it.num).padStart(2, '0');
            const nw = ctx.measureText(nStr).width;
            const metaY = ty + Math.max(5, (rh - 12.5) / 2);
            ctx.fillText(nStr, startX + cNum - 4 - nw, metaY);

            // Answer & correction cell
            const ansX = startX + cNum + 4;
            if (isWrong) {
              const pillH = 18;
              if (inlineWrong && it.studentInput) {
                const rowMidY = ty + (rh - pillH) / 2;
                setFont(ctx, '400', 10.4);
                ctx.fillStyle = '#be123c';
                ctx.fillText(it.studentInput, ansX, rowMidY + 3.5);
                ctx.strokeStyle = 'rgba(190, 18, 60, 0.8)';
                ctx.lineWidth = 0.9;
                ctx.beginPath();
                ctx.moveTo(ansX, rowMidY + 9);
                ctx.lineTo(ansX + wrongW, rowMidY + 9);
                ctx.stroke();

                const px = ansX + wrongW + 6;
                drawRoundedRect(ctx, px, rowMidY, pillW, pillH, 4);
                ctx.fillStyle = '#dc2626';
                ctx.fill();
                setFont(ctx, '700', 10.6);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(ansText, px + 6, rowMidY + 3);
              } else {
                const totalH2 = wrongLines.length * 13.5 + pillH + (wrongLines.length ? 2 : 0);
                let ay = ty + Math.max(4, (rh - totalH2) / 2);
                if (wrongLines.length) {
                  setFont(ctx, '400', 10.2);
                  ctx.fillStyle = 'rgba(190, 18, 60, 0.85)';
                  for (const wln of wrongLines) {
                    ctx.fillText(wln, ansX, ay);
                    const ww = ctx.measureText(wln).width;
                    ctx.strokeStyle = 'rgba(190, 18, 60, 0.8)';
                    ctx.lineWidth = 0.9;
                    ctx.beginPath();
                    ctx.moveTo(ansX, ay + 5.5);
                    ctx.lineTo(ansX + ww, ay + 5.5);
                    ctx.stroke();
                    ay += 13.5;
                  }
                  ay += 2;
                }
                const maxPillW = Math.min(pillW, cAns - 8);
                drawRoundedRect(ctx, ansX, ay, maxPillW, pillH, 4);
                ctx.fillStyle = '#dc2626';
                ctx.fill();
                setFont(ctx, '700', 10.6);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(ansText, ansX + 6, ay + 3);
              }
            } else {
              setFont(ctx, isPend ? '400' : '600', 11.2);
              ctx.fillStyle = isPend ? '#a1a1aa' : '#18181b';
              const aBlockH = ansLines.length * 14.5;
              const aStartY = ty + Math.max(5, (rh - aBlockH) / 2);
              ansLines.forEach((aln, aIdx) => {
                ctx.fillText(aln, ansX, aStartY + aIdx * 14.5);
              });
            }

            // Chinese meaning
            setFont(ctx, '400', 11);
            ctx.fillStyle = isPend ? '#a1a1aa' : '#52525b';
            const zhBlockH = zhLines.length * 14.5;
            const zhStartY = ty + Math.max(5, (rh - zhBlockH) / 2);
            zhLines.forEach((zln, zIdx) => {
              ctx.fillText(zln, startX + cNum + cAns + 4, zhStartY + zIdx * 14.5);
            });

            // Mark
            const markX = startX + cNum + cAns + cZh + 4;
            setFont(ctx, '700', 11.5);
            if (it.status === 'correct') {
              ctx.fillStyle = '#16a34a';
              ctx.fillText('✓', markX, ty + (rh - 13) / 2);
            } else if (isWrong) {
              ctx.fillStyle = '#e11d48';
              ctx.fillText('✗', markX, ty + (rh - 13) / 2);
            } else {
              ctx.fillStyle = '#d4d4d8';
              ctx.fillText('—', markX, ty + (rh - 13) / 2);
            }

            ctx.strokeStyle = isWrong ? '#ffe4e6' : '#f4f4f5';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(startX, ty + rh);
            ctx.lineTo(startX + dl.tblW, ty + rh);
            ctx.stroke();

            ty += rh;
          });
        };

        drawChoiceTable(dl.leftRows, PAD_X);
        if (!dl.singleCol && dl.rightRows.length) {
          drawChoiceTable(dl.rightRows, PAD_X + dl.tblW + dl.colGap);
        }
      } else {
        const dl = detailLayout;
        const { cNum, cPos, cZh, cAns, cMark } = dl.cols;

        const drawVocabTable = (rows, startX) => {
          let ty = dl.tableStartY;
          // Table header
          setFont(ctx, '600', 10.5);
          ctx.fillStyle = '#71717a';
          ctx.fillText('#', startX + 6, ty + 4);
          ctx.fillText('词性', startX + cNum + 3, ty + 4);
          ctx.fillText('释义', startX + cNum + cPos + 4, ty + 4);
          ctx.fillText('结果', startX + cNum + cPos + cZh + 4, ty + 4);
          ctx.strokeStyle = '#e4e4e7';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(startX, ty + dl.thH);
          ctx.lineTo(startX + dl.tblW, ty + dl.thH);
          ctx.stroke();
          ty += dl.thH;

          rows.forEach((entry, idx) => {
            const rh = dl.rowHeights[idx];
            if (!entry) {
              ty += rh;
              return;
            }
            const { it, zhLines, ansLines, wrongLines } = entry;
            const isWrong = it.status === 'wrong';
            const isPend = it.status === 'pending';

            if (isWrong) {
              drawRoundedRect(ctx, startX, ty + 1, dl.tblW, rh - 2, 4);
              ctx.fillStyle = '#fff5f5';
              ctx.fill();
            }

            // Num (vertically centered cleanly with single/multi-line row)
            setFont(ctx, '500', 10.2);
            ctx.fillStyle = isWrong ? '#e11d48' : '#a1a1aa';
            const nStr = String(it.num);
            const nw = ctx.measureText(nStr).width;
            const metaY = ty + Math.max(5, (rh - 12.5) / 2);
            ctx.fillText(nStr, startX + cNum - 4 - nw, metaY);

            // POS
            if (it.pos) {
              setFont(ctx, '400', 10, true);
              ctx.fillStyle = '#a1a1aa';
              ctx.fillText(it.pos.slice(0, 8), startX + cNum + 3, metaY);
            }

            // Chinese meaning
            setFont(ctx, '400', 11.2);
            ctx.fillStyle = isPend ? '#a1a1aa' : '#52525b';
            const zhBlockH = zhLines.length * 14.5;
            const zhStartY = ty + Math.max(5, (rh - zhBlockH) / 2);
            zhLines.forEach((zln, zIdx) => {
              ctx.fillText(zln, startX + cNum + cPos + 4, zhStartY + zIdx * 14.5);
            });

            // Result cell
            const ansX = startX + cNum + cPos + cZh + 4;
            if (isWrong) {
              const totalAnsH = ansLines.length * 14.5 + wrongLines.length * 13.5;
              let ay = ty + Math.max(4, (rh - totalAnsH) / 2);
              setFont(ctx, '400', 10.2);
              ctx.fillStyle = 'rgba(190, 18, 60, 0.8)';
              for (const wln of wrongLines) {
                ctx.fillText(wln, ansX, ay);
                if (it.studentInput) {
                  const ww = ctx.measureText(wln).width;
                  ctx.strokeStyle = 'rgba(190, 18, 60, 0.75)';
                  ctx.lineWidth = 0.9;
                  ctx.beginPath();
                  ctx.moveTo(ansX, ay + 5.5);
                  ctx.lineTo(ansX + ww, ay + 5.5);
                  ctx.stroke();
                }
                ay += 13.5;
              }
              setFont(ctx, '700', 11.2);
              ctx.fillStyle = '#be123c';
              ansLines.forEach((aln, aIdx) => {
                ctx.fillText(aln, ansX, ay + aIdx * 14.5);
              });
            } else {
              setFont(ctx, isPend ? '400' : '600', 11.2);
              ctx.fillStyle = isPend ? '#a1a1aa' : '#18181b';
              const aBlockH = ansLines.length * 14.5;
              const aStartY = ty + Math.max(5, (rh - aBlockH) / 2);
              ansLines.forEach((aln, aIdx) => {
                ctx.fillText(aln, ansX, aStartY + aIdx * 14.5);
              });
            }

            // Mark
            const markX = startX + cNum + cPos + cZh + cAns + 4;
            setFont(ctx, '700', 11.5);
            if (it.status === 'correct') {
              ctx.fillStyle = '#16a34a';
              ctx.fillText('✓', markX, ty + (rh - 13) / 2);
            } else if (isWrong) {
              ctx.fillStyle = '#e11d48';
              ctx.fillText('✗', markX, ty + (rh - 13) / 2);
            } else {
              ctx.fillStyle = '#d4d4d8';
              ctx.fillText('—', markX, ty + (rh - 13) / 2);
            }

            // Subtle row hairline
            ctx.strokeStyle = isWrong ? '#ffe4e6' : '#f4f4f5';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(startX, ty + rh);
            ctx.lineTo(startX + dl.tblW, ty + rh);
            ctx.stroke();

            ty += rh;
          });
        };

        drawVocabTable(dl.leftRows, PAD_X);
        if (!dl.singleCol && dl.rightRows.length) {
          drawVocabTable(dl.rightRows, PAD_X + dl.tblW + dl.colGap);
        }
      }
    }

    return canvas;
  }

  function canvasToPngBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('导出 PNG 失败'));
      }, 'image/png');
    });
  }

  const sharedState = {
    sheets: [],
    loaded: false,
    loading: false,
    error: '',
    category: '全部',
    series: '全部',
    query: '',
    batchMode: false,
    selectedIds: new Set(),
    ownerId: '',
    studentNames: null,
    checkRecords: null,
    checkDocId: '',
    checkLoaded: false,
    syncing: false,
    lastLoadedAt: 0,
    activeCtrl: null,
    activeContainer: null,
  };

  function createController({ container, topbarRight }) {
    const getClient = () => globalThis.wayonSupabaseClient?.client || null;

    async function ensureOwner(client) {
      if (sharedState.ownerId) return sharedState.ownerId;
      const { data } = await client.auth.getSession();
      const uid = data?.session?.user?.id || '';
      if (uid) sharedState.ownerId = uid;
      return uid;
    }

    const readLocalChecks = () => {
      try {
        const parsed = JSON.parse(localStorage.getItem(CHECK_LOG_LOCAL_KEY) || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch { return []; }
    };
    const writeLocalChecks = (records) => {
      try { localStorage.setItem(CHECK_LOG_LOCAL_KEY, JSON.stringify((records || []).slice(0, CHECK_LOG_MAX))); } catch {}
    };
    const loadCheckRecords = async (force = false) => {
      if (!force && sharedState.checkLoaded && Array.isArray(sharedState.checkRecords)) return sharedState.checkRecords;
      let records = readLocalChecks();
      const client = getClient();
      if (client) {
        try {
          const ownerId = await ensureOwner(client);
          if (ownerId) {
            const { data, error } = await withTimeout(
              client.from('wayon_reference_docs').select('id,body_md').eq('owner_id', ownerId).eq('slug', CHECK_LOG_DOC_SLUG).maybeSingle(),
              8000,
              '读取抽查汇总超时'
            );
            if (!error && data) {
              sharedState.checkDocId = data.id || '';
              const body = JSON.parse(data.body_md || '{}');
              if (Array.isArray(body?.records)) {
                const byKey = new Map();
                for (const r of [...body.records, ...records]) {
                  if (!r || !r.key) continue;
                  const prev = byKey.get(r.key);
                  if (!prev || String(r.updated_at || '') >= String(prev.updated_at || '')) byKey.set(r.key, r);
                }
                records = [...byKey.values()].sort((a, b) => String(b.date_str || '').localeCompare(String(a.date_str || '')) || String(b.updated_at || '').localeCompare(String(a.updated_at || ''))).slice(0, CHECK_LOG_MAX);
                writeLocalChecks(records);
              }
            }
          }
        } catch {}
      }
      sharedState.checkRecords = records;
      sharedState.checkLoaded = true;
      return records;
    };
    const saveCheckRecordsToCloud = async (records) => {
      const trimmed = (Array.isArray(records) ? records : []).slice(0, CHECK_LOG_MAX);
      sharedState.checkRecords = trimmed;
      sharedState.checkLoaded = true;
      writeLocalChecks(trimmed);
      const client = getClient();
      if (!client) return true;
      try {
        const ownerId = await ensureOwner(client);
        if (!ownerId) return true;
        const payload = {
          owner_id: ownerId,
          slug: CHECK_LOG_DOC_SLUG,
          title: '补充任务抽查汇总记录',
          category: 'system',
          body_md: JSON.stringify({ schema: 1, records: trimmed }),
          updated_at: new Date().toISOString(),
        };
        const { data, error } = await withTimeout(
          sharedState.checkDocId
            ? client.from('wayon_reference_docs').update({ body_md: payload.body_md, category: 'system', updated_at: payload.updated_at }).eq('id', sharedState.checkDocId).select('id').single()
            : client.from('wayon_reference_docs').upsert(payload, { onConflict: 'owner_id,slug' }).select('id').single(),
          8000,
          '保存抽查汇总超时'
        );
        if (!error && data?.id) sharedState.checkDocId = data.id;
        return !error;
      } catch {
        return true;
      }
    };
    const persistCheckRecord = async (sheet, model) => {
      const student = String(model?.studentName || '').trim();
      if (!student || !sheet) return false;
      const records = [...await loadCheckRecords(false)];
      const dateStr = String(model.dateStr || (coreMod ? coreMod.formatLocalDateISO() : new Date().toISOString().slice(0, 10)));
      const checkMode = String(model.checkMode || 'dictation');
      const sheetKey = String(sheet.id || sheet.slug || sheet.title || '');
      const key = `${student.toLowerCase()}|${sheetKey}|${dateStr}|${checkMode}`;
      const sum = model.summary || {};
      const wrongWords = (Array.isArray(sum.wrongItems) ? sum.wrongItems : [])
        .map((it) => String(it.en || it.word || it.prompt || it.answer || '').trim())
        .filter(Boolean)
        .slice(0, 40);
      const rec = {
        key,
        sheet_id: String(sheet.id || ''),
        sheet_title: String(sheet.title || ''),
        series: String(sheet.series || sheet.category || ''),
        student_name: student,
        date_str: dateStr,
        check_mode: checkMode,
        total: Number(sum.total) || 0,
        checked_count: Number(sum.checkedCount) || 0,
        correct_count: Number(sum.correctCount) || 0,
        wrong_count: Number(sum.wrongCount) || 0,
        accuracy_pct: Number(sum.accuracyPct) || 0,
        wrong_words: wrongWords,
        updated_at: new Date().toISOString(),
      };
      const next = [rec, ...records.filter((r) => r && r.key !== key)]
        .sort((a, b) => String(b.date_str || '').localeCompare(String(a.date_str || '')) || String(b.updated_at || '').localeCompare(String(a.updated_at || '')))
        .slice(0, CHECK_LOG_MAX);
      return saveCheckRecordsToCloud(next);
    };

    function reconcileFilterAndSelection() {
      const validIds = new Set(sharedState.sheets.map((s) => s.id));
      for (const id of Array.from(sharedState.selectedIds)) {
        if (!validIds.has(id)) sharedState.selectedIds.delete(id);
      }
      if (sharedState.category !== '全部' && !sharedState.sheets.some((s) => s.category === sharedState.category)) {
        sharedState.category = '全部';
      }
      if (sharedState.series !== '全部') {
        const pool = sharedState.category === '全部'
          ? sharedState.sheets
          : sharedState.sheets.filter((s) => s.category === sharedState.category);
        if (!pool.some((s) => (s.series || '') === sharedState.series)) {
          sharedState.series = '全部';
        }
      }
    }

    async function loadAll(force = false, { silent = false } = {}) {
      await loadCore();
      if (sharedState.syncing) return;
      if (sharedState.loaded && !force) {
        render();
        return;
      }
      const client = getClient();
      if (!client) {
        if (!silent || !sharedState.loaded) {
          sharedState.error = '请先登录工作台后查看补充抽查库';
          render();
        }
        return;
      }
      const isSilentRefresh = Boolean(silent && sharedState.loaded);
      sharedState.syncing = true;
      if (!isSilentRefresh) {
        sharedState.loading = true;
        sharedState.error = '';
        render();
      }
      try {
        const uid = await ensureOwner(client);
        if (!uid) {
          if (!isSilentRefresh) {
            sharedState.error = '请先登录管理员账号后访问私有补充资料库';
            sharedState.loading = false;
            render();
          }
          return;
        }
        const res = await withTimeout(
          client
            .from('wayon_supplements')
            .select('id,slug,title,category,series,kind,item_count,subtitle,payload,student_file_path,answer_file_path,docx_file_path,byte_size,sort_order,updated_at')
            .order('sort_order', { ascending: true })
            .order('updated_at', { ascending: false }),
          CLOUD_TIMEOUT_MS,
          '读取补充抽查库超时'
        );
        if (res.error) throw new Error(res.error.message || '读取失败');
        sharedState.sheets = Array.isArray(res.data) ? res.data : [];
        sharedState.loaded = true;
        sharedState.lastLoadedAt = Date.now();
        sharedState.error = '';
        reconcileFilterAndSelection();
      } catch (err) {
        if (!isSilentRefresh) {
          sharedState.error = err?.message || '读取补充抽查库失败';
        }
      } finally {
        sharedState.syncing = false;
        sharedState.loading = false;
        if (!isSilentRefresh || (container.isConnected && !hasOpenSupplementDialog())) {
          render();
        }
      }
    }

    async function printSheet(sheet, { mode = 'student', shuffle = false } = {}) {
      const core = await loadCore();
      if (sheet.kind === 'file_sheet') {
        const client = getClient();
        if (!client) return;
        const target = mode === 'answer' ? (sheet.answer_file_path || sheet.student_file_path) : sheet.student_file_path;
        await printStoredFile(client, target, sheet.title);
        return;
      }
      const html = core.buildSupplementPrintHtml([sheet], { mode, shuffle });
      await printHtmlInHiddenFrame(html);
    }

    async function batchPrintSelected({ shuffle = false } = {}) {
      const core = await loadCore();
      const chosen = sharedState.sheets.filter((s) => sharedState.selectedIds.has(s.id));
      if (!chosen.length) {
        showToast('请先勾选至少 1 份抽查卷', true);
        return;
      }
      const structured = chosen.filter((s) => s.kind !== 'file_sheet');
      const fileOnes = chosen.filter((s) => s.kind === 'file_sheet');
      if (structured.length) {
        const html = core.buildSupplementPrintHtml(structured, { mode: 'student', shuffle });
        await printHtmlInHiddenFrame(html);
      }
      if (fileOnes.length) {
        showToast(`已发送 ${structured.length} 份结构化卷打印；${fileOnes.length} 份 PDF 附件请单点卡片打印`, false);
      }
    }

    async function deleteSheet(sheet) {
      if (!window.confirm(`确定删除「${sheet.title}」吗？此操作无法撤销。`)) return;
      const client = getClient();
      if (!client) return;
      try {
        const paths = [sheet.student_file_path, sheet.answer_file_path, sheet.docx_file_path].filter(Boolean);
        if (paths.length) {
          await client.storage.from(STORAGE_BUCKET).remove(paths).catch(() => {});
        }
        const { error } = await withTimeout(
          client.from('wayon_supplements').delete().eq('id', sheet.id),
          CLOUD_TIMEOUT_MS,
          '删除超时'
        );
        if (error) throw new Error(error.message);
        sharedState.sheets = sharedState.sheets.filter((s) => s.id !== sheet.id);
        sharedState.selectedIds.delete(sheet.id);
        showToast(`已删除「${sheet.title}」`);
        render();
      } catch (err) {
        showToast(`删除失败：${err?.message || '未知错误'}`, true);
      }
    }

    async function loadStudentSuggestions() {
      const merged = new Set(readRecentStudents());
      if (Array.isArray(sharedState.studentNames)) {
        for (const n of sharedState.studentNames) merged.add(n);
        return [...merged];
      }
      const client = getClient();
      if (client) {
        try {
          const { data } = await withTimeout(
            client.from('wayon_student_profiles').select('name').order('name', { ascending: true }),
            8000,
            '加载学生列表超时'
          );
          const names = (Array.isArray(data) ? data : [])
            .map((r) => String(r?.name || '').trim())
            .filter(Boolean);
          sharedState.studentNames = names;
          for (const n of names) merged.add(n);
        } catch {
          sharedState.studentNames = [];
        }
      }
      return [...merged];
    }

    function ensureReportStyleTag(core) {
      if (document.getElementById('wayon-sp-report-css') || !core?.CHECK_REPORT_CSS) return;
      const style = document.createElement('style');
      style.id = 'wayon-sp-report-css';
      style.textContent = core.CHECK_REPORT_CSS;
      document.head.appendChild(style);
    }

    async function openCheckDialog(sheet, checkOpts = {}) {
      ensureStyles();
      const core = await loadCore();
      const isChoice = Boolean(sheet && core.isChoiceSheet(sheet));
      if (!sheet || (sheet.kind === 'file_sheet' && !isChoice)) {
        showToast('PDF 附件暂不支持在线检查，请优先使用结构化默写卷', true);
        return;
      }
      ensureReportStyleTag(core);
      const baseItems = core.extractCheckItems(sheet);
      if (!baseItems.length) {
        showToast('当前卷子没有可检查的题项', true);
        return;
      }

      const dlg = make('dialog', `sp-dialog sp-check-dlg${isChoice ? ' is-choice' : ''}`);
      dlg.setAttribute('aria-labelledby', 'sp-chk-title');
      dlg.setAttribute('closedby', 'closerequest');

      const defaultStudents = Array.isArray(sheet.payload?.default_students)
        ? sheet.payload.default_students.map((n) => String(n || '').trim()).filter(Boolean)
        : [];

      const prefillStudent = String(checkOpts?.studentName || '').trim();
      const prefillDate = /^\d{4}-\d{2}-\d{2}$/.test(String(checkOpts?.dateStr || '').trim())
        ? String(checkOpts.dateStr).trim()
        : core.formatLocalDateISO();

      const state = {
        step: 'check', // 'check' | 'report'
        defaultStatus: isChoice ? 'pending' : 'correct', // 'correct' (全对起手) | 'pending' (逐题抽查/点选)
        marks: new Map(), // num -> { status: 'correct'|'wrong'|'pending', studentInput: '', studentChoice?: '' }
        hideEn: false,
        showStems: false,
        wrongOnly: false,
        shuffled: false,
        displayOrder: baseItems.map((it) => it.num),
        studentName: prefillStudent,
        dateStr: prefillDate,
        checkMode: isChoice ? 'choice' : 'dictation',
        includeFullDetail: true,
      };

      const itemByNum = new Map(baseItems.map((it) => [it.num, it]));
      const getStatus = (num) => state.marks.get(num)?.status || state.defaultStatus;
      const getInput = (num) => state.marks.get(num)?.studentInput || '';
      const getChoice = (num) => state.marks.get(num)?.studentChoice || '';
      const setMark = (num, status, studentInput = getInput(num), studentChoice = getChoice(num)) => {
        state.marks.set(num, { status, studentInput, studentChoice });
      };
      const applyChoice = (item, choiceLetter) => {
        const res = core.gradeChoiceSelection(item, choiceLetter);
        if (res.status === 'pending') state.marks.delete(item.num);
        else state.marks.set(item.num, res);
      };

      const studentDatalistId = `sp-stu-dl-${Date.now()}`;
      const studentDatalist = make('datalist');
      studentDatalist.id = studentDatalistId;
      const populateDatalist = (names) => {
        studentDatalist.textContent = '';
        const merged = [...new Set([...defaultStudents, ...(names || [])])];
        for (const n of merged) {
          const opt = document.createElement('option');
          opt.value = n;
          studentDatalist.append(opt);
        }
      };
      populateDatalist(readRecentStudents());
      void loadStudentSuggestions().then(populateDatalist);

      const head = make('div', 'sp-dlg-head');
      const headMain = make('div', 'sp-chk-head-main');
      const h1 = make('h1', '', `${sheet.title}`);
      h1.id = 'sp-chk-title';
      const liveStat = make('span', 'sp-chk-live');
      liveStat.setAttribute('aria-live', 'polite');
      headMain.append(h1, liveStat);

      const headRight = make('div', 'sp-chk-head-right');
      const stepSwitch = make('div', 'sp-seg');
      const btnStepCheck = makeBtn('sp-seg-btn on', isChoice ? '1. 点选批改' : '1. 在线检查', () => {
        state.step = 'check';
        renderDialog();
      });
      const btnStepReport = makeBtn('sp-seg-btn', '2. 生成报告', () => {
        state.step = 'report';
        renderDialog();
      });
      stepSwitch.append(btnStepCheck, btnStepReport);
      const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
      headRight.append(stepSwitch, closeBtn);
      head.append(headMain, headRight);

      const body = make('div', 'sp-dlg-body');
      const foot = make('div', 'sp-dlg-foot');

      const updateLiveStat = () => {
        const sum = core.summarizeCheckSession(baseItems, state.marks, { defaultStatus: state.defaultStatus });
        const unitWord = sheet.kind === 'cloze_sheet' ? '空' : (isChoice ? '题' : '词');
        if (isChoice && sum.checkedCount === 0) {
          liveStat.textContent = `共 ${sum.total} 题 · 点击选项或快捷填入开始批改`;
        } else if (sum.pendingCount > 0) {
          liveStat.textContent = `已选 ${sum.checkedCount}/${sum.total} ${unitWord} · 对 ${sum.correctCount} · 错 ${sum.wrongCount}${sum.checkedCount > 0 ? `（${sum.accuracyText}）` : ''}`;
        } else {
          liveStat.textContent = `得分 ${sum.correctCount}/${sum.total} · ${sum.accuracyText}${sum.wrongCount ? ` · 错 ${sum.wrongCount} ${unitWord}` : ' · 全对'}`;
        }
        return sum;
      };

      const buildCurrentModel = () => core.buildCheckReportModel(sheet, {
        items: baseItems,
        marks: state.marks,
        defaultStatus: state.defaultStatus,
        studentName: state.studentName,
        dateStr: state.dateStr,
        checkMode: state.checkMode,
        layout: state.includeFullDetail ? 'full_focus' : 'wrong_only',
      });

      const buildStudentChips = (onPick) => {
        if (!defaultStudents.length) return null;
        const wrap = make('div', 'sp-stu-chips');
        wrap.setAttribute('role', 'group');
        wrap.setAttribute('aria-label', '快捷选择学生');
        for (const name of defaultStudents) {
          const active = state.studentName.trim() === name;
          const chip = makeBtn(`sp-pill sub sp-stu-chip${active ? ' on' : ''}`, name, () => onPick(name));
          chip.setAttribute('aria-pressed', active ? 'true' : 'false');
          wrap.append(chip);
        }
        return wrap;
      };

      const renderCheckStep = () => {
        const prevScroll = body.scrollTop;
        body.textContent = '';
        foot.textContent = '';
        const sum = updateLiveStat();

        if (isChoice) {
          const ctrlBar = make('div', 'sp-chk-bar');
          const leftTools = make('div', 'sp-chk-tools');
          leftTools.append(
            makeBtn('sp-pill sub', '一键全对', () => {
              for (const it of baseItems) applyChoice(it, it.answer);
              showToast(`已按标准答案预填 ${baseItems.length} 题，直接点错题选项即可修改`);
              renderCheckStep();
            }, { tip: '先全部填入正确答案，再只需点选学生选错的题' }),
            makeBtn('sp-pill sub', '清空重选', () => {
              state.marks.clear();
              state.wrongOnly = false;
              renderCheckStep();
            })
          );
          const rightTools = make('div', 'sp-chk-tools');
          rightTools.append(
            makeBtn(`sp-pill sub${state.showStems ? ' on' : ''}`, state.showStems ? '收起题干' : '显示题干', () => {
              state.showStems = !state.showStems;
              renderCheckStep();
            }),
            makeBtn(`sp-pill sub${state.wrongOnly ? ' on' : ''}`, `只看错题 (${sum.wrongCount})`, () => {
              state.wrongOnly = !state.wrongOnly;
              renderCheckStep();
            })
          );
          ctrlBar.append(leftTools, rightTools);

          const quickForm = make('form', 'sp-quick-form');
          const quickInp = make('input', 'sp-input sp-quick-inp');
          quickInp.type = 'text';
          quickInp.setAttribute('autocorrect', 'off');
          quickInp.setAttribute('autocapitalize', 'characters');
          quickInp.setAttribute('spellcheck', 'false');
          quickInp.placeholder = '快捷填入：连输选项如 CCDBC ADCCC DDBCC AABCD，或改选如 5:C 8:C 14:C';
          quickInp.setAttribute('aria-label', '快捷填入学生选项');
          const quickBtn = makeBtn('sp-btn sm', '填入', null, { type: 'submit' });
          quickForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const parsed = core.parseQuickChoiceInput(quickInp.value, baseItems);
            if (!parsed.entries.length) {
              showToast(`未识别到有效选项（请输入 A–D 字母串或「题号:选项」，范围 1–${baseItems.length}）`, true);
              return;
            }
            for (const ent of parsed.entries) {
              const item = itemByNum.get(ent.num);
              if (item) applyChoice(item, ent.choice);
            }
            quickInp.value = '';
            const after = core.summarizeCheckSession(baseItems, state.marks, { defaultStatus: state.defaultStatus });
            const msg = `已填入 ${parsed.entries.length} 题（当前对 ${after.correctCount} · 错 ${after.wrongCount}）`;
            showToast(parsed.ignored.length ? `${msg}，忽略：${parsed.ignored.join(', ')}` : msg);
            renderCheckStep();
          });
          quickInp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.isComposing) e.preventDefault();
          });
          quickForm.append(quickInp, quickBtn);
          body.append(ctrlBar, quickForm);

          const visible = baseItems.filter((it) => !state.wrongOnly || getStatus(it.num) === 'wrong');
          if (!visible.length) {
            body.append(make('div', 'sp-empty', '当前没有错题'));
          } else {
            const singleCol = visible.length < 6;
            const half = singleCol ? visible.length : Math.ceil(visible.length / 2);
            const colsWrap = make('div', `sp-chk-cols sp-choice-cols${singleCol ? ' is-one' : ''}`);

            const renderChoiceCard = (it) => {
              const st = getStatus(it.num);
              const picked = getChoice(it.num);
              const card = make('div', `sp-choice-card is-${st}`);

              const row = make('div', 'sp-choice-row');
              const numEl = make('span', 'sp-choice-num', String(it.num).padStart(2, '0'));

              const optsWrap = make('div', 'sp-choice-opts');
              optsWrap.setAttribute('role', 'group');
              optsWrap.setAttribute('aria-label', `第 ${it.num} 题学生选项`);

              for (const key of it.optionKeys || ['A', 'B', 'C', 'D']) {
                const optWord = it.options?.[key] || '';
                const isPicked = picked === key;
                const isAnswer = it.answer === key;
                let cls = 'sp-opt-btn';
                if (isPicked) cls += isAnswer ? ' is-ok' : ' is-bad';
                else if (isAnswer) cls += ' is-key';

                const btn = make('button', cls, key);
                btn.type = 'button';
                btn.setAttribute('aria-pressed', isPicked ? 'true' : 'false');
                btn.setAttribute('aria-label', `第 ${it.num} 题选 ${key}${optWord ? ` ${optWord}` : ''}`);
                if (optWord) btn.title = `${key}) ${optWord}`;
                btn.addEventListener('click', () => {
                  applyChoice(it, isPicked ? '' : key);
                  renderCheckStep();
                });
                optsWrap.append(btn);
              }

              const meta = make('div', 'sp-choice-meta');
              const ansLine = make('div', 'sp-choice-ansline');
              if (st === 'wrong') {
                const wrongStr = getInput(it.num);
                if (wrongStr) ansLine.append(make('del', 'sp-choice-del', wrongStr));
                ansLine.append(make('strong', 'sp-choice-ans is-fix', `${it.answer}) ${it.en}`));
              } else {
                ansLine.append(make('strong', 'sp-choice-ans', `${it.answer}) ${it.en}`));
              }
              meta.append(ansLine);
              if (it.zh) meta.append(make('div', 'sp-choice-zh', it.zh));

              const mark = make(
                'span',
                `sp-choice-mk is-${st}`,
                st === 'correct' ? '✓' : (st === 'wrong' ? '✗' : '—')
              );
              mark.setAttribute('aria-hidden', 'true');

              row.append(numEl, optsWrap, meta, mark);
              card.append(row);

              if (state.showStems && it.stem) {
                const detail = make('div', 'sp-choice-detail');
                detail.append(make('div', 'sp-choice-stem', it.stem));
                const optWords = make('div', 'sp-choice-optwords');
                for (const key of it.optionKeys || ['A', 'B', 'C', 'D']) {
                  const optWord = it.options?.[key] || '';
                  if (!optWord) continue;
                  const tagCls = key === it.answer
                    ? ' is-key'
                    : (picked === key ? ' is-bad' : '');
                  optWords.append(make('span', `sp-choice-optword${tagCls}`, `${key}) ${optWord}`));
                }
                detail.append(optWords);
                card.append(detail);
              }

              return card;
            };

            const leftCol = make('div', 'sp-chk-col');
            visible.slice(0, half).forEach((it) => leftCol.append(renderChoiceCard(it)));
            colsWrap.append(leftCol);
            if (!singleCol) {
              const rightCol = make('div', 'sp-chk-col');
              visible.slice(half).forEach((it) => rightCol.append(renderChoiceCard(it)));
              colsWrap.append(rightCol);
            }
            body.append(colsWrap);
          }
        } else {
          // Compact control bar for vocab / cloze sheets
          const ctrlBar = make('div', 'sp-chk-bar');
          const modeSeg = make('div', 'sp-seg sm');
          modeSeg.append(
            makeBtn(`sp-seg-btn${state.defaultStatus === 'correct' ? ' on' : ''}`, '全对起手（点标错题）', () => {
              state.defaultStatus = 'correct';
              for (const [num, m] of state.marks.entries()) {
                if (m.status === 'pending') state.marks.delete(num);
              }
              renderCheckStep();
            }),
            makeBtn(`sp-seg-btn${state.defaultStatus === 'pending' ? ' on' : ''}`, '逐题抽查', () => {
              state.defaultStatus = 'pending';
              renderCheckStep();
            })
          );

          const toolRow = make('div', 'sp-chk-tools');
          if (sheet.kind === 'vocab_sheet') {
            toolRow.append(
              makeBtn(`sp-pill sub${state.hideEn ? ' on' : ''}`, state.hideEn ? '显示英文' : '遮住英文', () => {
                state.hideEn = !state.hideEn;
                renderCheckStep();
              }),
              makeBtn(`sp-pill sub${state.shuffled ? ' on' : ''}`, state.shuffled ? '恢复原序' : '乱序抽查', () => {
                state.shuffled = !state.shuffled;
                state.displayOrder = state.shuffled
                  ? core.shuffleArray(baseItems.map((it) => it.num))
                  : baseItems.map((it) => it.num);
                renderCheckStep();
              })
            );
          }
          toolRow.append(
            makeBtn(`sp-pill sub${state.wrongOnly ? ' on' : ''}`, `只看错题 (${sum.wrongCount})`, () => {
              state.wrongOnly = !state.wrongOnly;
              renderCheckStep();
            }),
            makeBtn('sp-pill sub', '重置', () => {
              state.marks.clear();
              state.wrongOnly = false;
              renderCheckStep();
            })
          );
          ctrlBar.append(modeSeg, toolRow);

          // Quick wrong input form
          const quickForm = make('form', 'sp-quick-form');
          const quickInp = make('input', 'sp-input sp-quick-inp');
          quickInp.type = 'text';
          quickInp.setAttribute('autocorrect', 'off');
          quickInp.setAttribute('autocapitalize', 'none');
          quickInp.setAttribute('spellcheck', 'false');
          quickInp.placeholder = '快捷标错：输入题号或「题号:误写」，如 7 8 17 25 或 2:moderater, 6:switch off';
          quickInp.setAttribute('aria-label', '快捷标错输入');
          const quickBtn = makeBtn('sp-btn sm', '标错', null, { type: 'submit' });
          quickForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const parsed = core.parseQuickWrongInput(quickInp.value, baseItems.length);
            if (!parsed.entries.length) {
              showToast('未识别到有效题号（范围 1–' + baseItems.length + '）', true);
              return;
            }
            for (const ent of parsed.entries) {
              setMark(ent.num, 'wrong', ent.studentInput || getInput(ent.num));
            }
            quickInp.value = '';
            const msg = `已标错 ${parsed.entries.length} 题：#${parsed.entries.map((x) => x.num).join(', #')}`;
            showToast(parsed.ignored.length ? `${msg}（忽略无效项：${parsed.ignored.join(', ')}）` : msg);
            renderCheckStep();
          });
          quickInp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.isComposing) e.preventDefault();
          });
          quickForm.append(quickInp, quickBtn);
          body.append(ctrlBar, quickForm);

          // Items rendering
          if (sheet.kind === 'cloze_sheet') {
            const wrap = make('div', 'sp-chk-cloze-wrap');
            let num = 1;
            for (const blk of sheet.payload?.blocks || []) {
              const box = make('div', 'sp-cloze-pblk');
              if (blk.title) box.append(make('div', 'sp-cloze-phead', blk.title));
              for (const ln of blk.lines || []) {
                const row = make('div', 'sp-cloze-pline sp-chk-cloze-line');
                const lineContent = make('div', 'sp-chk-cloze-txt');
                if (ln.label) lineContent.append(make('b', '', `${ln.label}：`));
                const raw = String(ln.text || '');
                const lineWrongNums = [];
                let last = 0;
                let lineHasVisible = !state.wrongOnly;
                for (const m of raw.matchAll(/\[\[([^\[\]]+?)\]\]/g)) {
                  if (m.index > last) lineContent.append(document.createTextNode(raw.slice(last, m.index)));
                  const curNum = num++;
                  const ans = m[1].trim();
                  const st = getStatus(curNum);
                  if (st === 'wrong') {
                    lineWrongNums.push({ num: curNum, ans });
                    lineHasVisible = true;
                  }
                  const tok = make('button', `sp-chk-tok is-${st}`);
                  tok.type = 'button';
                  tok.setAttribute('aria-pressed', st === 'wrong' ? 'true' : 'false');
                  tok.append(make('sup', '', `#${curNum}`), make('span', '', ans), make('i', '', st === 'wrong' ? '✗' : st === 'correct' ? '✓' : '○'));
                  tok.addEventListener('click', () => {
                    const next = st === 'wrong' ? 'correct' : 'wrong';
                    setMark(curNum, next);
                    renderCheckStep();
                  });
                  lineContent.append(tok);
                  last = m.index + m[0].length;
                }
                if (last < raw.length) lineContent.append(document.createTextNode(raw.slice(last)));
                if (!lineHasVisible) continue;
                row.append(lineContent);
                if (lineWrongNums.length) {
                  const edits = make('div', 'sp-chk-cloze-edits');
                  for (const w of lineWrongNums) {
                    const inp = make('input', 'sp-wrong-inp');
                    inp.type = 'text';
                    inp.setAttribute('autocorrect', 'off');
                    inp.setAttribute('autocapitalize', 'none');
                    inp.setAttribute('spellcheck', 'false');
                    inp.value = getInput(w.num);
                    inp.placeholder = `#${w.num}（${w.ans}）学生误写（可留空）`;
                    inp.addEventListener('input', () => setMark(w.num, 'wrong', inp.value));
                    edits.append(inp);
                  }
                  row.append(edits);
                }
                box.append(row);
              }
              if (box.children.length > (blk.title ? 1 : 0)) wrap.append(box);
            }
            body.append(wrap);
          } else {
            // Vertical column-first layout (1..half left, half+1..N right) matching the printed A4 paper 1:1
            const ordered = state.displayOrder
              .map((n) => itemByNum.get(n))
              .filter(Boolean)
              .filter((it) => !state.wrongOnly || getStatus(it.num) === 'wrong');

            if (!ordered.length) {
              body.append(make('div', 'sp-empty', '当前没有错题'));
            } else {
              const singleCol = ordered.length < 6;
              const half = singleCol ? ordered.length : Math.ceil(ordered.length / 2);
              const colsWrap = make('div', `sp-chk-cols${singleCol ? ' is-one' : ''}${state.hideEn ? ' hide-en' : ''}`);

              const renderItemCard = (it) => {
                const st = getStatus(it.num);
                const card = make('div', `sp-chk-item is-${st}`);
                const top = make('div', 'sp-chk-item-top');

                const numEl = make('span', 'sp-chk-num', `${it.num}.`);
                const main = make('div', 'sp-chk-main');
                const wordRow = make('div', 'sp-chk-word-row');
                const enText = it.abbr ? `${it.en} (${it.abbr})` : it.en;
                wordRow.append(make('span', 'sp-chk-en', enText));
                if (it.pos) wordRow.append(make('span', 'sp-chk-pos', it.pos));

                if (typeof globalThis.wayonVocab?.speakQuizItem === 'function') {
                  const spk = makeBtn('sp-chk-spk', '', (e) => {
                    e.stopPropagation();
                    try { globalThis.wayonVocab.speakQuizItem({ word: it.en }); } catch {}
                  }, { svg: SVG.speaker, tip: '朗读发音' });
                  wordRow.append(spk);
                }
                main.append(wordRow, make('div', 'sp-chk-zh', it.zh));

                const statusArea = make('div', 'sp-chk-status');
                if (state.defaultStatus === 'pending') {
                  const okBtn = makeBtn(`sp-mk-btn ok${st === 'correct' ? ' on' : ''}`, '✓', (e) => {
                    e.stopPropagation();
                    setMark(it.num, st === 'correct' ? 'pending' : 'correct');
                    renderCheckStep();
                  }, { tip: '标记已掌握' });
                  okBtn.setAttribute('aria-pressed', st === 'correct' ? 'true' : 'false');
                  const badBtn = makeBtn(`sp-mk-btn bad${st === 'wrong' ? ' on' : ''}`, '✗', (e) => {
                    e.stopPropagation();
                    setMark(it.num, st === 'wrong' ? 'pending' : 'wrong');
                    renderCheckStep();
                  }, { tip: '标记错误' });
                  badBtn.setAttribute('aria-pressed', st === 'wrong' ? 'true' : 'false');
                  statusArea.append(okBtn, badBtn);
                  if (state.hideEn) {
                    card.addEventListener('click', (e) => {
                      if (e.target.closest('input, button')) return;
                      card.classList.toggle('peek');
                    });
                  }
                } else {
                  const badge = make('span', `sp-chk-badge is-${st}`, st === 'wrong' ? '✗ 错' : '✓');
                  statusArea.append(badge);
                  card.addEventListener('click', (e) => {
                    if (e.target.closest('input, button')) return;
                    if (state.hideEn && !card.classList.contains('peek') && e.target.closest('.sp-chk-en')) {
                      card.classList.add('peek');
                      return;
                    }
                    setMark(it.num, st === 'wrong' ? 'correct' : 'wrong');
                    renderCheckStep();
                  });
                }

                top.append(numEl, main, statusArea);
                card.append(top);

                if (st === 'wrong') {
                  const inp = make('input', 'sp-wrong-inp');
                  inp.type = 'text';
                  inp.setAttribute('autocorrect', 'off');
                  inp.setAttribute('autocapitalize', 'none');
                  inp.setAttribute('spellcheck', 'false');
                  inp.value = getInput(it.num);
                  inp.placeholder = '学生误写（可留空，如 moderater）';
                  inp.addEventListener('click', (e) => e.stopPropagation());
                  inp.addEventListener('input', () => setMark(it.num, 'wrong', inp.value));
                  card.append(inp);
                }
                return card;
              };

              const leftCol = make('div', 'sp-chk-col');
              ordered.slice(0, half).forEach((it) => leftCol.append(renderItemCard(it)));
              colsWrap.append(leftCol);
              if (!singleCol) {
                const rightCol = make('div', 'sp-chk-col');
                ordered.slice(half).forEach((it) => rightCol.append(renderItemCard(it)));
                colsWrap.append(rightCol);
              }
              body.append(colsWrap);
            }
          }
        }

        // Footer: student name quick entry + next step
        const stuWrap = make('div', 'sp-chk-foot-stu');
        const stuLbl = make('label', '', isChoice ? '学生' : '本次检查学生');
        const stuId = `sp-foot-stu-${Date.now()}`;
        stuLbl.setAttribute('for', stuId);
        const stuInp = make('input', 'sp-input sp-stu-inp');
        stuInp.id = stuId;
        stuInp.type = 'text';
        stuInp.setAttribute('list', studentDatalistId);
        stuInp.placeholder = defaultStudents.length ? `选择或填写（如：${defaultStudents[0]}）` : '填写学生姓名（如：赵梓轩）';
        stuInp.value = state.studentName;
        stuInp.addEventListener('input', () => { state.studentName = stuInp.value; });
        stuInp.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            state.step = 'report';
            renderDialog();
          }
        });
        stuWrap.append(stuLbl, stuInp);
        const footChips = buildStudentChips((name) => {
          state.studentName = name;
          renderCheckStep();
        });
        if (footChips) stuWrap.append(footChips);

        const rightActs = make('div', 'sp-batch-acts');
        rightActs.append(
          makeBtn('sp-btn pri', isChoice ? '生成批改报告 →' : '生成检查报告 →', () => {
            state.step = 'report';
            renderDialog();
          })
        );
        foot.append(stuWrap, rightActs);
        if (prevScroll > 0) body.scrollTop = prevScroll;
      };

      const renderReportStep = () => {
        body.textContent = '';
        foot.textContent = '';
        updateLiveStat();

        // Compact single-row report config bar (lightweight & simple)
        const cfgBar = make('div', 'sp-rep-cfg');

        const fStu = make('div', 'sp-rep-field');
        const stuId = `sp-rep-stu-${Date.now()}`;
        const lStu = make('label', '', '检查学生姓名');
        lStu.setAttribute('for', stuId);
        const stuRow = make('div', 'sp-rep-stu-row');
        const inpStu = make('input', 'sp-input sp-rep-stu');
        inpStu.id = stuId;
        inpStu.type = 'text';
        inpStu.setAttribute('list', studentDatalistId);
        inpStu.placeholder = defaultStudents.length ? `如：${defaultStudents[0]}` : '填写学生姓名（如：赵梓轩）';
        inpStu.value = state.studentName;
        stuRow.append(inpStu);
        const repChips = buildStudentChips((name) => {
          state.studentName = name;
          renderReportStep();
        });
        if (repChips) stuRow.append(repChips);
        fStu.append(lStu, stuRow);

        const fDate = make('div', 'sp-rep-field');
        const dateId = `sp-rep-date-${Date.now()}`;
        const lDate = make('label', '', '日期');
        lDate.setAttribute('for', dateId);
        const inpDate = make('input', 'sp-input sp-rep-date');
        inpDate.id = dateId;
        inpDate.type = 'date';
        inpDate.value = state.dateStr;
        fDate.append(lDate, inpDate);

        const fMode = make('div', 'sp-rep-field');
        fMode.append(make('label', '', '检查方式'));
        const modeSeg = make('div', 'sp-seg sm');
        const modeOpts = isChoice
          ? [['choice', '选择题'], ['retest', '重测']]
          : [['dictation', '默写'], ['oral', '口头'], ['retest', '重测']];
        for (const [key, shortLbl] of modeOpts) {
          modeSeg.append(makeBtn(`sp-seg-btn${state.checkMode === key ? ' on' : ''}`, shortLbl, () => {
            state.checkMode = key;
            renderReportStep();
          }));
        }
        fMode.append(modeSeg);

        const fFull = make('label', 'sp-rep-toggle');
        const chkFull = make('input');
        chkFull.type = 'checkbox';
        chkFull.checked = state.includeFullDetail;
        chkFull.addEventListener('change', () => {
          state.includeFullDetail = chkFull.checked;
          refreshPreview();
        });
        fFull.append(chkFull, make('span', '', '附全部明细'));

        cfgBar.append(fStu, fDate, fMode, fFull);

        const previewWrap = make('div', 'sp-rep-stage');
        const refreshPreview = () => {
          const model = buildCurrentModel();
          previewWrap.innerHTML = core.buildCheckReportInnerHtml(model);
        };
        inpStu.addEventListener('input', () => {
          state.studentName = inpStu.value;
          refreshPreview();
        });
        inpDate.addEventListener('input', () => {
          state.dateStr = inpDate.value || core.formatLocalDateISO();
          refreshPreview();
        });

        refreshPreview();
        body.append(cfgBar, previewWrap);

        // Footer actions
        const leftActs = make('div', 'sp-batch-acts');
        const rightActs = make('div', 'sp-batch-acts');

        let notifiedComplete = false;
        const notifyCompleteOnce = (model) => {
          if (notifiedComplete || typeof checkOpts?.onCompleted !== 'function') return;
          notifiedComplete = true;
          try { void checkOpts.onCompleted(model); } catch {}
        };

        const ensureNameNote = (model) => {
          if (model.studentName) {
            rememberRecentStudent(model.studentName);
            void persistCheckRecord(sheet, model);
          }
          notifyCompleteOnce(model);
        };

        leftActs.append(
          makeBtn('sp-btn sm', '← 返回修改', () => {
            state.step = 'check';
            renderDialog();
          }),
          makeBtn('sp-btn sm', '记录抽查', async () => {
            const model = buildCurrentModel();
            if (!String(model.studentName || '').trim()) {
              showToast('请先填写学生姓名再记录抽查', true);
              inpStu.focus();
              return;
            }
            rememberRecentStudent(model.studentName);
            const saved = await persistCheckRecord(sheet, model);
            if (saved) notifyCompleteOnce(model);
            showToast(saved ? `已记录「${model.studentName}」本次抽查结果` : '保存失败', !saved);
          }, { svg: SVG.clipboardCheck, tip: '保存本次抽查记录到「抽查汇总」（复制/下载/打印时也会自动保存）' }),
          makeBtn('sp-btn sm', '复制文字', async () => {
            const model = buildCurrentModel();
            ensureNameNote(model);
            const txt = core.buildCheckReportCopyText(sheet, {
              items: baseItems,
              marks: state.marks,
              defaultStatus: state.defaultStatus,
              studentName: state.studentName,
              dateStr: state.dateStr,
              checkMode: state.checkMode,
              layout: state.includeFullDetail ? 'full_focus' : 'wrong_only',
            });
            const ok = await copyPlain(txt);
            showToast(ok ? '已复制检查报告文字，可直接粘贴发群' : '复制失败', !ok);
          }, { svg: SVG.copy }),
          makeBtn('sp-btn sm', '打印报告', async () => {
            const model = buildCurrentModel();
            ensureNameNote(model);
            const html = core.buildCheckReportHtml(sheet, {
              items: baseItems,
              marks: state.marks,
              defaultStatus: state.defaultStatus,
              studentName: state.studentName,
              dateStr: state.dateStr,
              checkMode: state.checkMode,
              layout: state.includeFullDetail ? 'full_focus' : 'wrong_only',
            });
            await printHtmlInHiddenFrame(html);
          }, { svg: SVG.print })
        );

        const curSum = core.summarizeCheckSession(baseItems, state.marks, { defaultStatus: state.defaultStatus });
        if (curSum.wrongItems.length > 0) {
          leftActs.append(
            makeBtn('sp-btn sm', `打印错词重测 (${curSum.wrongItems.length})`, async () => {
              const model = buildCurrentModel();
              ensureNameNote(model);
              const retest = core.buildWrongRetestSheet(sheet, curSum.wrongItems, state.studentName);
              const html = core.buildSupplementPrintHtml([retest], { mode: 'student', shuffle: false });
              await printHtmlInHiddenFrame(html);
            }, { svg: SVG.shuffle, tip: '仅将本次错题生成空白 A4 学生重测卷直接打印' })
          );
        }

        const copyImgBtn = makeBtn('sp-btn sm', '复制图片', async () => {
          const model = buildCurrentModel();
          ensureNameNote(model);
          copyImgBtn.disabled = true;
          try {
            const canvas = renderCheckReportCanvas(model);
            const blob = await canvasToPngBlob(canvas);
            if (navigator.clipboard && typeof ClipboardItem !== 'undefined' && navigator.clipboard.write) {
              await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
              showToast(`已复制高清报告图（${core.formatByteSize(blob.size)}），可直接粘贴到微信！`);
            } else {
              // Fallback to download when browser blocks image clipboard write
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${model.filenameBase}.png`;
              document.body.appendChild(a);
              a.click();
              a.remove();
              setTimeout(() => URL.revokeObjectURL(url), 20000);
              showToast('当前浏览器不支持直接复制图片，已为您自动下载 PNG');
            }
          } catch (err) {
            showToast(`复制图片失败：${err?.message || '请改用「下载 PNG」'}`, true);
          } finally {
            copyImgBtn.disabled = false;
          }
        }, { svg: SVG.image, tip: '复制高清 PNG 到剪贴板，⌘+V 直接发微信' });

        const dlPngBtn = makeBtn('sp-btn pri', '下载 PNG 报告', async () => {
          const model = buildCurrentModel();
          ensureNameNote(model);
          dlPngBtn.disabled = true;
          try {
            const canvas = renderCheckReportCanvas(model);
            const blob = await canvasToPngBlob(canvas);
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${model.filenameBase}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 20000);
            showToast(`已生成「${model.filenameBase}.png」（${core.formatByteSize(blob.size)}）`);
          } catch (err) {
            showToast(`生成 PNG 失败：${err?.message || '未知错误'}`, true);
          } finally {
            dlPngBtn.disabled = false;
          }
        }, { svg: SVG.download });

        rightActs.append(copyImgBtn, dlPngBtn);
        foot.append(leftActs, rightActs);

        if (!state.studentName.trim()) {
          setTimeout(() => inpStu.focus(), 30);
        }
      };

      const renderDialog = () => {
        btnStepCheck.classList.toggle('on', state.step === 'check');
        btnStepReport.classList.toggle('on', state.step === 'report');
        if (state.step === 'report') renderReportStep();
        else renderCheckStep();
      };

      dlg.append(studentDatalist, head, body, foot);
      dlg.addEventListener('close', () => dlg.remove(), { once: true });
      document.body.appendChild(dlg);
      renderDialog();
      dlg.showModal();
    }

    async function openAnswerDialog(sheet) {
      const core = await loadCore();
      const isChoice = Boolean(sheet && core.isChoiceSheet(sheet));
      const dlg = make('dialog', 'sp-dialog');
      dlg.setAttribute('aria-labelledby', 'sp-ans-title');
      attachLightDismiss(dlg);

      const head = make('div', 'sp-dlg-head');
      const h1 = make('h1', '', `${sheet.title} · 参考答案`);
      h1.id = 'sp-ans-title';
      const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
      head.append(h1, closeBtn);

      const body = make('div', 'sp-dlg-body');

      if (isChoice) {
        const items = core.extractCheckItems(sheet);
        const groups = [];
        for (let i = 0; i < items.length; i += 5) {
          const slice = items.slice(i, i + 5);
          const s = String(slice[0].num).padStart(2, '0');
          const e = String(slice[slice.length - 1].num).padStart(2, '0');
          groups.push(`${s}-${e}: ${slice.map((it) => it.answer || '?').join('')}`);
        }
        if (groups.length) {
          body.append(make('div', 'sp-ans-keystrip', groups.join('  ｜  ')));
        }
        const singleCol = items.length < 6;
        const half = singleCol ? items.length : Math.ceil(items.length / 2);
        const cols = make('div', `sp-ans-cols${singleCol ? ' is-one' : ''}`);
        const buildChoiceAnsRow = (it) => {
          const row = make('div', 'sp-ans-item');
          row.append(make('span', 'sp-ans-num', `${String(it.num).padStart(2, '0')}.`));
          const txt = make('div');
          txt.append(make('span', 'sp-ans-en', `${it.answer}) ${it.en}`));
          if (it.zh) txt.append(make('span', 'sp-ans-zh', ` · ${it.zh}`));
          row.append(txt);
          return row;
        };
        const leftCol = make('div', 'sp-ans-col');
        items.slice(0, half).forEach((it) => leftCol.append(buildChoiceAnsRow(it)));
        cols.append(leftCol);
        if (!singleCol) {
          const rightCol = make('div', 'sp-ans-col');
          items.slice(half).forEach((it) => rightCol.append(buildChoiceAnsRow(it)));
          cols.append(rightCol);
        }
        body.append(cols);
      } else if (sheet.kind === 'vocab_sheet') {
        for (const sec of sheet.payload?.sections || []) {
          if (sec.title) body.append(make('div', 'sp-ans-sec', sec.title));
          const items = sec.items || [];
          const singleCol = items.length < 6;
          const half = singleCol ? items.length : Math.ceil(items.length / 2);
          const cols = make('div', `sp-ans-cols${singleCol ? ' is-one' : ''}`);
          const buildRow = (it, num) => {
            const row = make('div', 'sp-ans-item');
            row.append(make('span', 'sp-ans-num', `${num}.`));
            const txt = make('div');
            txt.append(make('span', 'sp-ans-en', it.en + (it.abbr ? ` (${it.abbr})` : '')));
            if (it.pos) txt.append(make('span', 'sp-ans-pos', it.pos));
            txt.append(make('span', 'sp-ans-zh', it.zh));
            row.append(txt);
            return row;
          };
          const leftCol = make('div', 'sp-ans-col');
          items.slice(0, half).forEach((it, idx) => leftCol.append(buildRow(it, idx + 1)));
          cols.append(leftCol);
          if (!singleCol) {
            const rightCol = make('div', 'sp-ans-col');
            items.slice(half).forEach((it, idx) => rightCol.append(buildRow(it, half + idx + 1)));
            cols.append(rightCol);
          }
          body.append(cols);
        }
      } else if (sheet.kind === 'cloze_sheet') {
        const wrap = make('div', 'sp-cloze-preview');
        for (const blk of sheet.payload?.blocks || []) {
          const box = make('div', 'sp-cloze-pblk');
          if (blk.title) box.append(make('div', 'sp-cloze-phead', blk.title));
          for (const ln of blk.lines || []) {
            const row = make('div', 'sp-cloze-pline');
            if (ln.label) {
              const lbl = make('b', '', `${ln.label}：`);
              row.append(lbl);
            }
            const raw = String(ln.text || '');
            let last = 0;
            for (const m of raw.matchAll(/\[\[([^\[\]]+?)\]\]/g)) {
              if (m.index > last) row.append(document.createTextNode(raw.slice(last, m.index)));
              row.append(make('span', 'sp-cloze-ans', m[1].trim()));
              last = m.index + m[0].length;
            }
            if (last < raw.length) row.append(document.createTextNode(raw.slice(last)));
            if (ln.tip) row.append(make('span', 'sp-meta-chip', ` ${ln.tip}`));
            box.append(row);
          }
          wrap.append(box);
        }
        body.append(wrap);
      } else if (sheet.kind === 'file_sheet') {
        const client = getClient();
        const target = sheet.answer_file_path || sheet.student_file_path;
        if (!target || !client) {
          body.append(make('div', 'sp-empty', '未上传教师答案附件'));
        } else {
          const loading = make('div', 'sp-empty', '正在加载云端预览…');
          body.append(loading);
          client.storage.from(STORAGE_BUCKET).download(target).then(({ data, error }) => {
            loading.remove();
            if (!dlg.open) return;
            if (error || !data) {
              body.append(make('div', 'sp-empty', `预览加载失败：${error?.message || '未知错误'}`));
              return;
            }
            const url = URL.createObjectURL(data);
            dlg.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
            if (/\.(png|jpe?g|webp)$/i.test(target)) {
              const img = make('img');
              img.src = url;
              img.alt = sheet.title;
              img.style.cssText = 'max-width:100%;border-radius:10px';
              body.append(img);
            } else {
              const iframe = make('iframe', 'sp-pdf-frame');
              iframe.src = url;
              iframe.title = sheet.title;
              body.append(iframe);
            }
          }).catch((err) => {
            loading.remove();
            if (dlg.open) body.append(make('div', 'sp-empty', `预览加载失败：${err?.message || '网络异常'}`));
          });
        }
      }

      const foot = make('div', 'sp-dlg-foot');
      const leftActs = make('div', 'sp-batch-acts');
      const rightActs = make('div', 'sp-batch-acts');

      if (isChoice) {
        leftActs.append(
          makeBtn('sp-btn sm', '复制答案', async () => {
            const ok = await copyPlain(core.buildAnswerCopyText(sheet));
            showToast(ok ? '已复制答案文本' : '复制失败', !ok);
          }, { svg: SVG.copy })
        );
        if (sheet.answer_file_path) {
          leftActs.append(
            makeBtn('sp-btn sm', '下载原版答案', () => void downloadStoredFile(getClient(), sheet.answer_file_path, `${sheet.title}_答案.pdf`), { svg: SVG.download })
          );
        }
        rightActs.append(
          makeBtn('sp-btn sm danger', '删除', () => { dlg.close(); void deleteSheet(sheet); }, { svg: SVG.trash }),
          makeBtn('sp-btn sm check', '点选批改', () => { dlg.close(); void openCheckDialog(sheet); }, { svg: SVG.clipboardCheck }),
          makeBtn('sp-btn sm pri', '打印学生卷', () => void printSheet(sheet, { mode: 'student' }), { svg: SVG.print })
        );
      } else if (sheet.kind !== 'file_sheet') {
        leftActs.append(
          makeBtn('sp-btn sm', '复制答案', async () => {
            const ok = await copyPlain(core.buildAnswerCopyText(sheet));
            showToast(ok ? '已复制答案文本' : '复制失败', !ok);
          }, { svg: SVG.copy }),
          makeBtn('sp-btn sm', '乱序打印学生卷', () => void printSheet(sheet, { mode: 'student', shuffle: true }), { svg: SVG.shuffle }),
          makeBtn('sp-btn sm', '打印答案版', () => void printSheet(sheet, { mode: 'answer' }), { svg: SVG.print }),
          makeBtn('sp-btn sm', '编辑', () => { dlg.close(); void openEditorDialog(sheet); }, { svg: SVG.edit })
        );
        rightActs.append(
          makeBtn('sp-btn sm danger', '删除', () => { dlg.close(); void deleteSheet(sheet); }, { svg: SVG.trash }),
          makeBtn('sp-btn sm check', '在线检查', () => { dlg.close(); void openCheckDialog(sheet); }, { svg: SVG.clipboardCheck }),
          makeBtn('sp-btn sm pri', '打印学生卷', () => void printSheet(sheet, { mode: 'student' }), { svg: SVG.print })
        );
      } else {
        if (sheet.answer_file_path) {
          leftActs.append(
            makeBtn('sp-btn sm', '下载答案', () => void downloadStoredFile(getClient(), sheet.answer_file_path, `${sheet.title}_答案.pdf`), { svg: SVG.download })
          );
        }
        rightActs.append(
          makeBtn('sp-btn sm danger', '删除', () => { dlg.close(); void deleteSheet(sheet); }, { svg: SVG.trash }),
          makeBtn('sp-btn sm pri', '打印学生卷', () => void printSheet(sheet, { mode: 'student' }), { svg: SVG.print })
        );
      }

      foot.append(leftActs, rightActs);
      dlg.append(head, body, foot);
      dlg.addEventListener('close', () => dlg.remove(), { once: true });
      document.body.appendChild(dlg);
      dlg.showModal();
    }

    async function openEditorDialog(editingSheet = null) {
      const core = await loadCore();
      const dlg = make('dialog', 'sp-dialog');
      dlg.setAttribute('aria-labelledby', 'sp-edit-title');
      attachLightDismiss(dlg);

      let activeTab = editingSheet ? 'paste' : 'paste';
      let pasteKind = editingSheet?.kind === 'cloze_sheet' ? 'cloze_sheet' : 'vocab_sheet';

      const head = make('div', 'sp-dlg-head');
      const h1 = make('h1', '', editingSheet ? `编辑「${editingSheet.title}」` : '新增 / 导入补充抽查卷');
      h1.id = 'sp-edit-title';
      const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
      head.append(h1, closeBtn);

      const body = make('div', 'sp-dlg-body');
      const foot = make('div', 'sp-dlg-foot');

      const tabBar = make('div', 'sp-form-tabs');
      const contentBox = make('div');
      contentBox.style.cssText = 'display:flex;flex-direction:column;gap:12px';

      const renderTabs = () => {
        tabBar.textContent = '';
        const defs = editingSheet
          ? [['paste', '编辑内容']]
          : [['paste', '粘贴建卷（超轻量 ~2 KB）'], ['file', '上传轻量化文件（PDF / 图）'], ['json', '批量导入 JSON']];
        for (const [k, lbl] of defs) {
          tabBar.append(makeBtn(`sp-pill${activeTab === k ? ' on' : ''}`, lbl, () => {
            activeTab = k;
            renderTabs();
            renderTabBody();
          }));
        }
      };

      const renderTabBody = () => {
        contentBox.textContent = '';
        foot.textContent = '';

        if (activeTab === 'paste') {
          const modeRow = make('div', 'sp-form-tabs');
          modeRow.append(
            makeBtn(`sp-pill sub${pasteKind === 'vocab_sheet' ? ' on' : ''}`, '词汇默写表', () => { pasteKind = 'vocab_sheet'; renderTabBody(); }),
            makeBtn(`sp-pill sub${pasteKind === 'cloze_sheet' ? ' on' : ''}`, '句子 / 模板挖空（[[答案]]）', () => { pasteKind = 'cloze_sheet'; renderTabBody(); })
          );

          const metaRow = make('div', 'sp-form-row');
          const fTitle = make('div', 'sp-field');
          const inpTitle = make('input', 'sp-input');
          inpTitle.placeholder = '例：选择性必修1 Unit 5 / 不规则动词专项';
          inpTitle.value = editingSheet?.title || '';
          fTitle.append(make('label', '', '标题 *'), inpTitle);

          const fCat = make('div', 'sp-field');
          const inpCat = make('input', 'sp-input');
          inpCat.setAttribute('list', 'sp-cat-datalist');
          inpCat.placeholder = '教材单元 / 专项抽查 / 学员专属';
          inpCat.value = editingSheet?.category || '专项抽查';
          const dlCat = make('datalist');
          dlCat.id = 'sp-cat-datalist';
          const cats = new Set([...core.DEFAULT_CATEGORIES, ...sharedState.sheets.map((s) => s.category).filter(Boolean)]);
          for (const c of cats) { const opt = document.createElement('option'); opt.value = c; dlCat.append(opt); }
          fCat.append(make('label', '', '分类'), inpCat, dlCat);

          const fSeries = make('div', 'sp-field');
          const inpSeries = make('input', 'sp-input');
          inpSeries.placeholder = '可选，如：外研社选择性必修1 / 语法专项';
          inpSeries.value = editingSheet?.series || '';
          fSeries.append(make('label', '', '所属分册 / 专题'), inpSeries);
          metaRow.append(fTitle, fCat, fSeries);

          const fText = make('div', 'sp-field');
          const ta = make('textarea', 'sp-textarea');
          ta.placeholder = pasteKind === 'vocab_sheet'
            ? '每行一词，支持直接从 Excel 复制或粘贴：\nMonday\tn.\t星期一\tMon.\nintegrity\tn.\t正直诚实\nseed - 种子，籽\n用 ## 小节标题 可分段'
            : '用 [[答案]] 标记需要挖空的词或短语，用 ## 标记小节标题：\n## 一、开头段谓语替换\n【1. 展示】The line graph [[displays]] / [[illustrates]] how prices changed.';
          if (editingSheet) {
            ta.value = pasteKind === 'cloze_sheet'
              ? core.serializeClozeToText(editingSheet.payload)
              : core.serializeVocabToText(editingSheet.payload);
          }
          const statChip = make('span', 'sp-meta-chip', '');
          const updatePreview = () => {
            if (pasteKind === 'vocab_sheet') {
              const p = core.parseVocabLines(ta.value);
              const bytes = core.estimatePayloadBytes({ sections: p.sections });
              statChip.textContent = p.item_count ? `已识别 ${p.item_count} 词 · 约 ${core.formatByteSize(bytes)}` : '等待输入词条…';
            } else {
              const p = core.parseClozeText(ta.value);
              const bytes = core.estimatePayloadBytes({ blocks: p.blocks });
              statChip.textContent = p.item_count ? `已识别 ${p.item_count} 空 · 约 ${core.formatByteSize(bytes)}` : '等待输入挖空内容…';
            }
          };
          ta.addEventListener('input', updatePreview);
          updatePreview();
          fText.append(make('label', '', pasteKind === 'vocab_sheet' ? '词表正文（纯文本入库，超轻量）' : '挖空正文（用 [[...]] 标出挖空处）'), ta);

          contentBox.append(modeRow, metaRow, fText);

          const saveBtn = makeBtn('sp-btn pri', editingSheet ? '保存修改' : '保存并入库', async () => {
            const client = getClient();
            if (!client) { showToast('请先登录管理员账号', true); return; }
            const uid = await ensureOwner(client);
            if (!uid) { showToast('未检测到管理员登录态', true); return; }
            saveBtn.disabled = true;
            try {
              const parsed = pasteKind === 'vocab_sheet' ? core.parseVocabLines(ta.value) : core.parseClozeText(ta.value);
              const row = core.prepareSupplementRow({
                slug: editingSheet?.slug || '',
                title: inpTitle.value.trim(),
                category: inpCat.value.trim() || '专项抽查',
                series: inpSeries.value.trim(),
                kind: pasteKind,
                payload: pasteKind === 'vocab_sheet' ? { sections: parsed.sections } : { blocks: parsed.blocks },
                sort_order: editingSheet?.sort_order ?? 0,
              }, uid);
              const { error } = await withTimeout(
                client.from('wayon_supplements').upsert(row, { onConflict: 'owner_id,slug' }),
                CLOUD_TIMEOUT_MS,
                '保存超时'
              );
              if (error) throw new Error(error.message);
              dlg.close();
              showToast(`已保存「${row.title}」（${core.formatByteSize(row.byte_size)}）`);
              await loadAll(true);
            } catch (err) {
              showToast(err?.message || '保存失败', true);
              saveBtn.disabled = false;
            }
          });
          foot.append(statChip, saveBtn);
          setTimeout(() => inpTitle.focus(), 30);
          return;
        }

        if (activeTab === 'file') {
          const metaRow = make('div', 'sp-form-row');
          const fCat = make('div', 'sp-field');
          const inpCat = make('input', 'sp-input');
          inpCat.value = '专项抽查';
          fCat.append(make('label', '', '归入分类'), inpCat);
          const fSeries = make('div', 'sp-field');
          const inpSeries = make('input', 'sp-input');
          inpSeries.placeholder = '可选，如：语法专项 / 学员名';
          fSeries.append(make('label', '', '分册 / 专题'), inpSeries);
          metaRow.append(fCat, fSeries);

          const fileInp = make('input');
          fileInp.type = 'file';
          fileInp.multiple = true;
          fileInp.accept = '.pdf,.docx,.png,.jpg,.jpeg,.webp';
          fileInp.hidden = true;

          const dz = make('div', 'sp-dropzone');
          dz.append(
            make('b', '', '点击选择或拖拽 PDF / 图片 / Word 文件（单文件 ≤ 5 MB）'),
            make('span', '', '同名前缀含「学生版 / 教师答案版」会自动配对为同一张卡片')
          );
          const fileListBox = make('div', 'sp-meta-chip', '');
          let pickedFiles = [];
          const refreshPicked = (files) => {
            pickedFiles = [...(files || [])];
            if (!pickedFiles.length) { fileListBox.textContent = ''; return; }
            const pairs = core.pairUploadedFiles(pickedFiles);
            const totalB = pickedFiles.reduce((s, f) => s + (f.size || 0), 0);
            const oversize = pickedFiles.filter((f) => f.size > core.MAX_UPLOAD_BYTES);
            fileListBox.textContent = oversize.length
              ? `⚠️ 有 ${oversize.length} 个文件超过 5 MB 轻量化上限，请压缩后再传`
              : `已选 ${pickedFiles.length} 个文件 → 自动配对 ${pairs.length} 份卡片（合计 ${core.formatByteSize(totalB)}）`;
          };
          dz.addEventListener('click', () => fileInp.click());
          dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
          dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
          dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); refreshPicked(e.dataTransfer?.files); });
          fileInp.addEventListener('change', () => { refreshPicked(fileInp.files); fileInp.value = ''; });

          contentBox.append(metaRow, fileInp, dz, fileListBox);

          const upBtn = makeBtn('sp-btn pri', '上传并入库', async () => {
            if (!pickedFiles.length) { showToast('请先选择文件', true); return; }
            if (pickedFiles.some((f) => f.size > core.MAX_UPLOAD_BYTES)) {
              showToast('存在超过 5 MB 的文件，请先压缩或改用「粘贴建卷」', true);
              return;
            }
            const client = getClient();
            const uid = client ? await ensureOwner(client) : '';
            if (!uid) { showToast('请先登录管理员账号', true); return; }
            upBtn.disabled = true;
            try {
              const pairs = core.pairUploadedFiles(pickedFiles);
              let done = 0;
              for (const p of pairs) {
                const slug = core.slugifySupplement(p.baseName, inpSeries.value.trim());
                let studentPath = '';
                let answerPath = '';
                let docxPath = '';
                let sizeSum = 0;
                const uploadOne = async (file, role) => {
                  const ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
                  const key = core.normalizeStorageKey(slug, role, ext);
                  const { error } = await withTimeout(
                    client.storage.from(STORAGE_BUCKET).upload(key, file, { upsert: true, contentType: file.type || undefined }),
                    CLOUD_TIMEOUT_MS,
                    `上传 ${file.name} 超时`
                  );
                  if (error) throw new Error(error.message);
                  sizeSum += file.size || 0;
                  return key;
                };
                if (p.student) studentPath = await uploadOne(p.student, 'student');
                if (p.answer) answerPath = await uploadOne(p.answer, 'answer');
                if (p.docx) docxPath = await uploadOne(p.docx, 'docx');
                const row = core.prepareSupplementRow({
                  slug,
                  title: p.baseName,
                  category: inpCat.value.trim() || '专项抽查',
                  series: inpSeries.value.trim(),
                  kind: 'file_sheet',
                  student_file_path: studentPath || answerPath,
                  answer_file_path: answerPath,
                  docx_file_path: docxPath,
                  byte_size: sizeSum,
                }, uid);
                const { error } = await withTimeout(
                  client.from('wayon_supplements').upsert(row, { onConflict: 'owner_id,slug' }),
                  CLOUD_TIMEOUT_MS,
                  '写入记录超时'
                );
                if (error) throw new Error(error.message);
                done++;
              }
              dlg.close();
              showToast(`已成功上传 ${done} 份轻量化资料！`);
              await loadAll(true);
            } catch (err) {
              showToast(`上传失败：${err?.message || '未知错误'}`, true);
              upBtn.disabled = false;
            }
          }, { svg: SVG.upload });
          foot.append(make('span', 'sp-meta-chip', '提示：纯文字词表优先用「粘贴建卷」，体积可缩小 98%'), upBtn);
          return;
        }

        if (activeTab === 'json') {
          const jsonInp = make('input');
          jsonInp.type = 'file';
          jsonInp.multiple = true;
          jsonInp.accept = '.json,application/json';
          jsonInp.hidden = true;
          const dz = make('div', 'sp-dropzone');
          dz.append(
            make('b', '', '点击选择或拖拽结构化抽查卷 JSON（支持单份或数组批量导入）'),
            make('span', '', '由本地脚本 supplements_sync.py 生成，全校 25+ 份卷子仅 ~75 KB')
          );
          const stat = make('div', 'sp-meta-chip', '');
          let pickedJsons = [];
          const onPick = (files) => {
            pickedJsons = [...(files || [])].filter((f) => /\.json$/i.test(f.name));
            stat.textContent = pickedJsons.length ? `已选 ${pickedJsons.length} 个 JSON 文件` : '';
          };
          dz.addEventListener('click', () => jsonInp.click());
          dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
          dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
          dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); onPick(e.dataTransfer?.files); });
          jsonInp.addEventListener('change', () => { onPick(jsonInp.files); jsonInp.value = ''; });
          contentBox.append(jsonInp, dz, stat);

          const impBtn = makeBtn('sp-btn pri', '开始批量导入', async () => {
            if (!pickedJsons.length) { showToast('请先选择 JSON 文件', true); return; }
            const client = getClient();
            const uid = client ? await ensureOwner(client) : '';
            if (!uid) { showToast('请先登录管理员账号', true); return; }
            impBtn.disabled = true;
            try {
              const rows = [];
              for (const f of pickedJsons) {
                const parsed = JSON.parse(await f.text());
                const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.sheets) ? parsed.sheets : [parsed]);
                for (const item of arr) rows.push(core.prepareSupplementRow(item, uid));
              }
              if (!rows.length) throw new Error('JSON 中没有可导入的抽查卷');
              for (let i = 0; i < rows.length; i += 20) {
                const chunk = rows.slice(i, i + 20);
                const { error } = await withTimeout(
                  client.from('wayon_supplements').upsert(chunk, { onConflict: 'owner_id,slug' }),
                  CLOUD_TIMEOUT_MS,
                  '批量导入超时'
                );
                if (error) throw new Error(error.message);
              }
              const totalBytes = rows.reduce((s, r) => s + (r.byte_size || 0), 0);
              dlg.close();
              showToast(`已成功导入 ${rows.length} 份抽查卷（共 ${core.formatByteSize(totalBytes)}）！`);
              await loadAll(true);
            } catch (err) {
              showToast(`导入失败：${err?.message || '未知错误'}`, true);
              impBtn.disabled = false;
            }
          }, { svg: SVG.upload });
          foot.append(make('span', 'sp-meta-chip', '相同 slug 自动覆盖更新，不会重复'), impBtn);
        }
      };

      renderTabs();
      renderTabBody();
      body.append(tabBar, contentBox);
      dlg.append(head, body, foot);
      dlg.addEventListener('close', () => dlg.remove(), { once: true });
      document.body.appendChild(dlg);
      dlg.showModal();
    }

    function renderTopbar() {
      if (!topbarRight) return;
      topbarRight.textContent = '';
      const search = make('input', 'fb-search');
      search.type = 'search';
      search.placeholder = '搜单元 / 专项 / 词汇';
      search.setAttribute('aria-label', '搜索补充抽查卷');
      search.value = sharedState.query;
      search.addEventListener('input', () => {
        sharedState.query = search.value;
        renderBodyOnly();
      });

      const batchBtn = makeBtn(
        `wayon-icon-btn fb-icon-btn${sharedState.batchMode ? ' on' : ''}`,
        '',
        () => {
          sharedState.batchMode = !sharedState.batchMode;
          if (!sharedState.batchMode) sharedState.selectedIds.clear();
          render();
        },
        { svg: SVG.checkSq, tip: sharedState.batchMode ? '退出批量打印模式' : '勾选多份一键批量打印' }
      );
      const refreshBtn = makeBtn('wayon-icon-btn fb-icon-btn', '', () => void loadAll(true), { svg: SVG.refresh, tip: '刷新补充资料库' });
      topbarRight.append(search, batchBtn, refreshBtn);
    }

    function filteredSheets() {
      const q = sharedState.query.trim().toLowerCase();
      return sharedState.sheets.filter((s) => {
        if (sharedState.category !== '全部' && s.category !== sharedState.category) return false;
        if (sharedState.series !== '全部' && s.series !== sharedState.series) return false;
        if (q) {
          const hay = `${s.title} ${s.series} ${s.category} ${s.subtitle}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    let lastBatchVisible = false;

    function renderBodyOnly() {
      if (!container.isConnected) return;
      const core = coreMod;
      container.textContent = '';
      const selCount = sharedState.selectedIds.size;
      const root = make('div', `sp-root${sharedState.batchMode ? ' batch-on' : ''}${selCount > 0 ? ' has-batch-dock' : ''}`);

      if (sharedState.loading && !sharedState.loaded) {
        lastBatchVisible = false;
        root.append(make('div', 'sp-empty', '正在读取私有补充抽查库…'));
        container.append(root);
        return;
      }
      if (sharedState.error) {
        lastBatchVisible = false;
        const box = make('div', 'sp-empty', sharedState.error);
        box.append(makeBtn('sp-btn', '重试', () => void loadAll(true)));
        root.append(box);
        container.append(root);
        return;
      }

      // Dynamic categories preserving default order first
      const catList = ['全部'];
      const presentCats = new Set(sharedState.sheets.map((s) => s.category).filter(Boolean));
      for (const c of (core?.DEFAULT_CATEGORIES || ['教材单元', '专项抽查', '学员专属'])) {
        if (presentCats.has(c)) catList.push(c);
      }
      for (const c of presentCats) {
        if (!catList.includes(c)) catList.push(c);
      }
      if (!catList.includes(sharedState.category)) sharedState.category = '全部';

      const filterRow = make('div', 'sp-filter-row');
      const pills = make('div', 'sp-pills');
      for (const c of catList) {
        const cnt = c === '全部' ? sharedState.sheets.length : sharedState.sheets.filter((s) => s.category === c).length;
        pills.append(makeBtn(`sp-pill${sharedState.category === c ? ' on' : ''}`, `${c} ${cnt}`, () => {
          sharedState.category = c;
          sharedState.series = '全部';
          renderBodyOnly();
        }));
      }

      const openSummaryDialog = async () => {
        const dlg = make('dialog', 'sp-dialog sp-summary-dialog');
        const head = make('div', 'sp-dlg-head');
        const titleBox = make('div', 'sp-dlg-title');
        titleBox.append(make('h1', '', '学生补充任务抽查汇总'), make('span', 'sp-dlg-sub', '自动记录每次「在线检查」生成的报告结果'));
        const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
        head.append(titleBox, closeBtn);
        const body = make('div', 'sp-dlg-body sp-sum-body');
        body.append(make('div', 'sp-empty', '正在读取抽查记录…'));
        const foot = make('div', 'sp-dlg-foot');
        const leftFoot = make('div', 'sp-batch-acts');
        const rightFoot = make('div', 'sp-batch-acts');
        rightFoot.append(makeBtn('sp-btn sm', '关闭', () => dlg.close()));
        foot.append(leftFoot, rightFoot);
        dlg.append(head, body, foot);
        dlg.addEventListener('close', () => dlg.remove(), { once: true });
        document.body.appendChild(dlg);
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');

        let allRecords = await loadCheckRecords(true);
        let activeStudent = '全部';
        let query = '';
        const modeLabel = (m) => (m === 'oral' ? '口头' : m === 'retest' ? '重测' : m === 'choice' ? '选择' : '默写');

        const buildCopyText = (rows) => {
          if (!rows.length) return '';
          const grouped = new Map();
          for (const r of rows) {
            if (!grouped.has(r.student_name)) grouped.set(r.student_name, []);
            grouped.get(r.student_name).push(r);
          }
          const lines = ['【补充任务抽查汇总】'];
          for (const [stu, list] of grouped) {
            const avg = Math.round(list.reduce((s, r) => s + (Number(r.accuracy_pct) || 0), 0) / list.length);
            lines.push('', `${stu}（${list.length} 次 · 平均 ${avg}%）`);
            for (const r of list) {
              const wr = r.wrong_words?.length ? ` · 错：${r.wrong_words.join(', ')}` : ' · 全对';
              lines.push(`- ${r.date_str} ${r.sheet_title} [${modeLabel(r.check_mode)}] ${r.correct_count}/${r.total} (${r.accuracy_pct}%)${wr}`);
            }
          }
          return lines.join('\n');
        };

        const renderSummary = () => {
          body.textContent = '';
          leftFoot.textContent = '';
          const counts = new Map();
          for (const r of allRecords) {
            const s = String(r.student_name || '').trim();
            if (s) counts.set(s, (counts.get(s) || 0) + 1);
          }
          const studentList = [...counts.keys()].sort((a, b) => (counts.get(b) - counts.get(a)) || a.localeCompare(b, 'zh'));
          if (activeStudent !== '全部' && !counts.has(activeStudent)) activeStudent = '全部';

          const q = query.trim().toLowerCase();
          const filtered = allRecords.filter((r) => {
            if (activeStudent !== '全部' && r.student_name !== activeStudent) return false;
            if (!q) return true;
            return [r.student_name, r.sheet_title, r.series, r.date_str, ...(r.wrong_words || [])].join(' ').toLowerCase().includes(q);
          });

          const totalChecks = filtered.length;
          const totalStudents = new Set(filtered.map((r) => r.student_name)).size;
          const avgAcc = totalChecks ? Math.round(filtered.reduce((s, r) => s + (Number(r.accuracy_pct) || 0), 0) / totalChecks) : 0;
          const totalWrong = filtered.reduce((s, r) => s + (Number(r.wrong_count) || 0), 0);

          const stats = make('div', 'sp-sum-stats');
          for (const [lbl, val] of [['抽查次数', `${totalChecks} 次`], ['涉及学生', `${totalStudents} 人`], ['平均正确率', totalChecks ? `${avgAcc}%` : '—'], ['累计错词', `${totalWrong} 词`]]) {
            const tile = make('div', 'sp-sum-stat');
            tile.append(make('span', 'lbl', lbl), make('b', 'val', val));
            stats.append(tile);
          }
          body.append(stats);

          const toolbar = make('div', 'sp-sum-toolbar');
          const pills = make('div', 'sp-pills');
          pills.append(makeBtn(`sp-pill sub${activeStudent === '全部' ? ' on' : ''}`, `全部 ${allRecords.length}`, () => { activeStudent = '全部'; renderSummary(); }));
          for (const stu of studentList) {
            pills.append(makeBtn(`sp-pill sub${activeStudent === stu ? ' on' : ''}`, `${stu} ${counts.get(stu)}`, () => { activeStudent = stu; renderSummary(); }));
          }
          const searchIn = make('input', 'sp-input sp-sum-search');
          searchIn.type = 'search';
          searchIn.placeholder = '搜学生 / 单元 / 错词';
          searchIn.value = query;
          searchIn.addEventListener('input', () => { query = searchIn.value; renderSummary(); });
          toolbar.append(pills, searchIn);
          body.append(toolbar);

          leftFoot.append(
            makeBtn('sp-btn sm', '复制汇总', async () => {
              const txt = buildCopyText(filtered);
              if (!txt) { showToast('当前没有可复制的抽查记录', true); return; }
              const ok = await copyPlain(txt);
              showToast(ok ? '已复制补充任务抽查汇总' : '复制失败', !ok);
            }, { svg: SVG.copy })
          );

          if (!filtered.length) {
            body.append(make('div', 'sp-empty', allRecords.length ? '没有匹配的抽查记录' : '暂无抽查记录；在任意补充卷点「在线检查」，填学生姓名并保存/复制/下载报告后会自动汇总到这里。'));
            return;
          }

          const grouped = new Map();
          for (const r of filtered) {
            if (!grouped.has(r.student_name)) grouped.set(r.student_name, []);
            grouped.get(r.student_name).push(r);
          }
          const wrap = make('div', 'sp-sum-groups');
          for (const [stu, list] of grouped) {
            const card = make('section', 'sp-sum-card');
            const avg = Math.round(list.reduce((s, r) => s + (Number(r.accuracy_pct) || 0), 0) / list.length);
            const accCls = avg >= 90 ? 'ok' : avg >= 75 ? 'mid' : 'bad';
            const cHead = make('div', 'sp-sum-card-head');
            const cLeft = make('div', 'sp-sum-card-title');
            cLeft.append(make('b', '', stu), make('span', 'sp-meta-chip', `${list.length} 次 · 最近 ${list[0].date_str}`));
            cHead.append(cLeft, make('span', `sp-sum-acc ${accCls}`, `平均 ${avg}%`));
            const rowsWrap = make('div', 'sp-sum-rows');
            for (const r of list) {
              const rCls = r.accuracy_pct >= 90 ? 'ok' : r.accuracy_pct >= 75 ? 'mid' : 'bad';
              const row = make('div', 'sp-sum-row');
              const info = make('div', 'sp-sum-row-main');
              const line1 = make('div', 'sp-sum-row-top');
              line1.append(make('span', 'sp-sum-date', r.date_str), make('span', 'sp-sum-sheet', r.sheet_title), make('span', 'sp-tag', modeLabel(r.check_mode)));
              info.append(line1);
              if (r.wrong_words?.length) info.append(make('div', 'sp-sum-wrong', `错词：${r.wrong_words.join('、')}`));
              else info.append(make('div', 'sp-sum-wrong is-clean', '本次全对'));
              const right = make('div', 'sp-sum-row-right');
              right.append(
                make('span', 'sp-sum-score', `${r.correct_count}/${r.total}`),
                make('span', `sp-sum-acc sm ${rCls}`, `${r.accuracy_pct}%`),
                makeBtn('sp-btn sm sp-icon-only', '', async () => {
                  allRecords = allRecords.filter((x) => x.key !== r.key);
                  await saveCheckRecordsToCloud(allRecords);
                  renderSummary();
                  showToast('已移除该条抽查记录');
                }, { svg: SVG.trash, tip: '移除此记录' })
              );
              row.append(info, right);
              rowsWrap.append(row);
            }
            card.append(cHead, rowsWrap);
            wrap.append(card);
          }
          body.append(wrap);
        };

        renderSummary();
      };

      const rightBox = make('div', 'sp-filter-right');
      const totalBytes = sharedState.sheets.reduce((sum, s) => sum + (Number(s.byte_size) || 0), 0);
      if (core) {
        rightBox.append(make('span', 'sp-meta-chip', `${sharedState.sheets.length} 份 · ${core.formatByteSize(totalBytes)}`));
      }
      const addIconBtn = makeBtn('sp-btn pri sp-icon-only', '', () => void openEditorDialog(null), { svg: SVG.upload, tip: '新增 / 导入补充抽查卷' });
      addIconBtn.setAttribute('aria-label', '新增 / 导入补充抽查卷');
      const sumBtn = makeBtn('sp-btn sp-sum-trigger', '抽查汇总', () => void openSummaryDialog(), { svg: SVG.clipboardCheck, tip: '查看各学生补充任务抽查情况汇总' });
      rightBox.append(addIconBtn, sumBtn);
      filterRow.append(pills, rightBox);
      root.append(filterRow);

      // Secondary series pills when multiple series exist in current category
      const catPool = sharedState.category === '全部'
        ? sharedState.sheets
        : sharedState.sheets.filter((s) => s.category === sharedState.category);
      const seriesList = [...new Set(catPool.map((s) => s.series).filter(Boolean))];
      if (seriesList.length > 1) {
        if (sharedState.series !== '全部' && !seriesList.includes(sharedState.series)) sharedState.series = '全部';
        const sRow = make('div', 'sp-series-row');
        for (const sr of ['全部', ...seriesList]) {
          sRow.append(makeBtn(`sp-pill sub${sharedState.series === sr ? ' on' : ''}`, sr, () => {
            sharedState.series = sr;
            renderBodyOnly();
          }));
        }
        root.append(sRow);
      }

      // Floating bottom Liquid Glass batch dock (zero layout shift on card grid)
      const isBatchVisible = selCount > 0;
      const batchBar = make('div', `sp-batch-bar${isBatchVisible && !lastBatchVisible ? ' is-entering' : ''}`);
      batchBar.hidden = !isBatchVisible;
      batchBar.setAttribute('role', 'region');
      batchBar.setAttribute('aria-label', '批量打印操作栏');
      const countEl = make('span', 'sp-batch-count', `已选 ${selCount} 份`);
      countEl.title = '仅打印学生空白页';
      countEl.dataset.tip = '仅打印学生空白页';
      const sepEl = make('span', 'sp-batch-sep');
      sepEl.setAttribute('aria-hidden', 'true');
      const bActs = make('div', 'sp-batch-acts');
      const dispatchSelectedSheets = () => {
        const dm = globalThis.wayonDailyMounts;
        if (typeof dm?.openQuickDispatch !== 'function') {
          showToast('挂载模块加载中，请稍候重试', true);
          return;
        }
        const picked = sharedState.sheets.filter((s) => sharedState.selectedIds.has(s.id));
        const drafts = picked.map((s) => dm.buildDraftFromSupplement?.(s)).filter(Boolean);
        if (!drafts.length) return;
        const defaultStudents = [...new Set(picked.flatMap((s) => Array.isArray(s.payload?.default_students) ? s.payload.default_students : []))];
        dm.openQuickDispatch(drafts, {
          defaultStudents,
          flash: showToast,
          onMounted: () => {
            sharedState.selectedIds.clear();
            renderBodyOnly();
          },
        });
      };
      bActs.append(
        makeBtn('sp-btn sm sp-batch-clear', '清空', () => { sharedState.selectedIds.clear(); renderBodyOnly(); }, { tip: '清空已勾选的抽查卷' }),
        ...(typeof globalThis.wayonDailyMounts?.openQuickDispatch === 'function' ? [
          makeBtn('sp-btn sm sp-batch-mount', '挂到抽背', dispatchSelectedSheets, { svg: SVG.pin, tip: '将已勾选的抽查卷挂到学生当天抽背' })
        ] : []),
        makeBtn('sp-btn sm', '乱序打印', () => void batchPrintSelected({ shuffle: true }), { svg: SVG.shuffle, tip: '乱序批量打印学生空白页' }),
        makeBtn('sp-btn sm pri', `批量打印 (${selCount})`, () => void batchPrintSelected({ shuffle: false }), { svg: SVG.print, tip: `一键批量打印 ${selCount} 份学生空白页` })
      );
      batchBar.append(countEl, sepEl, bActs);
      lastBatchVisible = isBatchVisible;

      const list = filteredSheets();
      if (!list.length) {
        const empty = make('div', 'sp-empty', sharedState.sheets.length ? '没有匹配的抽查卷' : '还没有放入抽查资料，点右上角上传按钮即可粘贴建卷或导入');
        if (!sharedState.sheets.length) {
          empty.append(makeBtn('sp-btn pri', '新增第一份抽查卷', () => void openEditorDialog(null), { svg: SVG.upload }));
        }
        root.append(empty, batchBar);
        container.append(root);
        return;
      }

      const grid = make('div', 'sp-grid');
      for (const sheet of list) {
        const isSel = sharedState.selectedIds.has(sheet.id);
        const isChoice = Boolean(core?.isChoiceSheet(sheet));
        const card = make('article', `sp-card${isSel ? ' selected' : ''}`);
        const top = make('div', 'sp-card-top');
        const badges = make('div', 'sp-badges');
        if (sheet.series) badges.append(make('span', 'sp-tag series', sheet.series));
        else badges.append(make('span', 'sp-tag', sheet.category));
        if (isChoice) badges.append(make('span', 'sp-tag choice', '选择题'));
        else if (sheet.kind === 'cloze_sheet') badges.append(make('span', 'sp-tag cloze', '挖空卷'));
        else if (sheet.kind === 'file_sheet') badges.append(make('span', 'sp-tag file', 'PDF附件'));

        const topRight = make('div', 'sp-card-top-right');
        const actR = make('div', 'sp-card-act-right');
        if (typeof globalThis.wayonDailyMounts?.openQuickDispatch === 'function') {
          actR.append(
            makeBtn('sp-btn sm sp-icon-only sp-card-pin', '', () => {
              const dm = globalThis.wayonDailyMounts;
              const draft = dm.buildDraftFromSupplement?.(sheet);
              if (!draft) return;
              dm.openQuickDispatch([draft], {
                defaultStudents: Array.isArray(sheet.payload?.default_students) ? sheet.payload.default_students : [],
                flash: showToast,
              });
            }, {
              svg: SVG.pin,
              tip: '挂到学生当天抽背',
            })
          );
        }
        if (sheet.kind !== 'file_sheet') {
          actR.append(
            makeBtn('sp-btn sm sp-icon-only', '', () => void printSheet(sheet, { mode: 'student', shuffle: true }), {
              svg: SVG.shuffle,
              tip: '乱序打印学生卷',
            }),
            makeBtn('sp-btn sm sp-icon-only', '', () => void openEditorDialog(sheet), {
              svg: SVG.edit,
              tip: '编辑内容',
            })
          );
        } else if (sheet.student_file_path) {
          actR.append(
            makeBtn('sp-btn sm sp-icon-only', '', () => void downloadStoredFile(getClient(), sheet.student_file_path, `${sheet.title}.pdf`), {
              svg: SVG.download,
              tip: '下载学生版文件',
            })
          );
        }

        const chkWrap = make('label', 'sp-check-wrap');
        chkWrap.title = '勾选加入批量打印';
        const chk = make('input');
        chk.type = 'checkbox';
        chk.checked = isSel;
        chk.setAttribute('aria-label', `勾选 ${sheet.title} 批量打印`);
        chk.addEventListener('change', () => {
          if (chk.checked) sharedState.selectedIds.add(sheet.id);
          else sharedState.selectedIds.delete(sheet.id);
          renderBodyOnly();
        });
        chkWrap.append(chk);
        topRight.append(actR, chkWrap);
        top.append(badges, topRight);

        const titleEl = make('div', 'sp-card-title', sheet.title);
        const subParts = [];
        if (isChoice) subParts.push(`${sheet.item_count} 题`);
        else if (sheet.kind === 'vocab_sheet') subParts.push(`${sheet.item_count} 词`);
        else if (sheet.kind === 'cloze_sheet') subParts.push(`${sheet.item_count} 空`);
        else if (sheet.answer_file_path) subParts.push('含答案');
        if (core && sheet.byte_size) subParts.push(core.formatByteSize(sheet.byte_size));
        if (sheet.subtitle) subParts.push(sheet.subtitle);
        const subEl = make('div', 'sp-card-sub', subParts.join(' · '));

        const acts = make('div', 'sp-card-actions');
        const actL = make('div', 'sp-card-act-left');

        actL.append(
          makeBtn('sp-btn sm pri', '打印', () => void printSheet(sheet, { mode: 'student' }), {
            svg: SVG.print,
            tip: '一键打印学生空白页（不打印答案）',
          })
        );
        if (sheet.kind !== 'file_sheet' || isChoice) {
          actL.append(
            makeBtn('sp-btn sm check', isChoice ? '点选批改' : '在线检查', () => void openCheckDialog(sheet), {
              svg: SVG.clipboardCheck,
              tip: isChoice
                ? '按学生所选 A/B/C/D 点选批改，实时判分并一键生成高清批改报告'
                : '在线逐题核对 / 快捷标错，填学生姓名一键生成高清检查报告',
            })
          );
        }
        actL.append(
          makeBtn('sp-btn sm', '看答案', () => void openAnswerDialog(sheet), {
            svg: SVG.eye,
            tip: isChoice ? '速查标准答案与词义 / 复制 / 下载原版答案' : '弹窗速查教师标准答案 / 复制 / 乱序重测',
          })
        );

        acts.append(actL);
        card.append(top, titleEl, subEl, acts);
        grid.append(card);
      }

      root.append(grid, batchBar);
      container.append(root);
    }

    function render() {
      renderTopbar();
      renderBodyOnly();
    }

    return { loadAll, render, printSheet, openCheckDialog, openAnswerDialog };
  }

  let headlessCtrl = null;
  function getActionCtrl() {
    if (sharedState.activeCtrl) return sharedState.activeCtrl;
    if (!headlessCtrl) {
      const dummy = document.createElement('div');
      headlessCtrl = createController({ container: dummy, topbarRight: null });
    }
    return headlessCtrl;
  }

  async function ensureLoaded(force = false) {
    const ctrl = getActionCtrl();
    await ctrl.loadAll(force, { silent: true });
    return sharedState.sheets.slice();
  }

  function renderLibrarySupplements(container, topbarRight) {
    ensureStyles();
    container.className = 'lib-supplements-body';
    const ctrl = createController({ container, topbarRight });
    sharedState.activeCtrl = ctrl;
    sharedState.activeContainer = container;
    if (sharedState.loaded) {
      ctrl.render();
      if (Date.now() - sharedState.lastLoadedAt > AUTO_SYNC_TAB_TTL_MS && !hasOpenSupplementDialog()) {
        void ctrl.loadAll(true, { silent: true });
      }
    } else {
      void ctrl.loadAll(false);
    }
    return ctrl;
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (!sharedState.loaded || sharedState.syncing || !sharedState.activeCtrl) return;
    if (!sharedState.activeContainer?.isConnected || hasOpenSupplementDialog()) return;
    if (Date.now() - sharedState.lastLoadedAt > AUTO_SYNC_VISIBILITY_TTL_MS) {
      void sharedState.activeCtrl.loadAll(true, { silent: true });
    }
  });

  globalThis.wayonSupplements = {
    renderLibrarySupplements,
    loadCore,
    renderCheckReportCanvas,
    ensureLoaded,
    getSheets: () => sharedState.sheets.slice(),
    printSheet: (sheet, opts) => getActionCtrl().printSheet(sheet, opts),
    openCheckDialog: (sheet, opts) => getActionCtrl().openCheckDialog(sheet, opts),
    openAnswerDialog: (sheet) => getActionCtrl().openAnswerDialog(sheet),
  };
})();
