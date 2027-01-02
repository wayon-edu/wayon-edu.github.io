(() => {
  if (window.wayonRulesEntryMounted) return;
  window.wayonRulesEntryMounted = true;

  // Spatial Frosted Glass sliders icon (pure SVG DOM spec, zero innerHTML)
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const svgEl = (tag, attrs) => {
    const el = document.createElementNS ? document.createElementNS(SVG_NS, tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, String(v));
    return el;
  };
  const makeSlidersIcon = () => {
    const svg = svgEl('svg', { viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': 'true' });
    const items = [
      ['line', { x1: 4, y1: 20, x2: 4, y2: 14, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['line', { x1: 4, y1: 9, x2: 4, y2: 4, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['circle', { cx: 4, cy: 11.5, r: 2.2, fill: 'currentColor', 'fill-opacity': 0.14, stroke: 'currentColor', 'stroke-width': 1.65 }],
      ['line', { x1: 12, y1: 20, x2: 12, y2: 12, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['line', { x1: 12, y1: 7, x2: 12, y2: 4, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['circle', { cx: 12, cy: 9.5, r: 2.2, fill: 'currentColor', 'fill-opacity': 0.14, stroke: 'currentColor', 'stroke-width': 1.65 }],
      ['line', { x1: 20, y1: 20, x2: 20, y2: 17, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['line', { x1: 20, y1: 12, x2: 20, y2: 4, stroke: 'currentColor', 'stroke-width': 1.75, 'stroke-linecap': 'round' }],
      ['circle', { cx: 20, cy: 14.5, r: 2.2, fill: 'currentColor', 'fill-opacity': 0.14, stroke: 'currentColor', 'stroke-width': 1.65 }],
    ];
    for (const [tag, attrs] of items) svg.append(svgEl(tag, attrs));
    return svg;
  };
  const makeStateIcon = (color, fillOp, pathD, strokeW) => {
    const svg = svgEl('svg', { class: 'wayon-rules-state-icon', viewBox: '0 0 48 48', fill: 'none', 'aria-hidden': 'true' });
    svg.append(
      svgEl('rect', { x: 8, y: 6, width: 32, height: 36, rx: 8, fill: color, 'fill-opacity': fillOp, stroke: color, 'stroke-width': 2.2 }),
      svgEl('path', { d: pathD, stroke: color, 'stroke-width': strokeW, 'stroke-linecap': 'round' })
    );
    return svg;
  };

  // Style for rules buttons and Spatial Frosted Glass dialog integration
  const entryStyle = document.createElement('style');
  entryStyle.id = 'wayon-rules-entry-style';
  entryStyle.textContent = `
    .sidebar-rules-icon-btn {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 38px !important;
      min-width: 38px !important;
      height: 38px !important;
      min-height: 38px !important;
      padding: 0 !important;
      border: 1px solid var(--wayon-skin-hairline-strong, rgba(15,23,42,.12)) !important;
      border-radius: var(--wayon-r-btn, 999px) !important;
      background: var(--wayon-skin-glass-strong, rgba(255,255,255,.84)) !important;
      backdrop-filter: blur(14px) saturate(150%) !important;
      -webkit-backdrop-filter: blur(14px) saturate(150%) !important;
      color: var(--wayon-skin-ink-2, #3A4252) !important;
      cursor: pointer !important;
      flex: none !important;
      box-sizing: border-box !important;
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,.94)), 0 2px 6px -2px rgba(15,23,42,.08) !important;
      touch-action: manipulation !important;
      transition: color .15s cubic-bezier(.23,1,.32,1), border-color .15s cubic-bezier(.23,1,.32,1), background-color .15s cubic-bezier(.23,1,.32,1), transform .12s cubic-bezier(.23,1,.32,1), box-shadow .15s cubic-bezier(.23,1,.32,1) !important;
      text-decoration: none !important;
      line-height: 1 !important;
    }
    @media (hover: hover) and (pointer: fine) {
      .sidebar-rules-icon-btn:hover {
        color: var(--wayon-skin-ink, #14171F) !important;
        border-color: var(--wayon-skin-accent-border, rgba(20,23,31,.20)) !important;
        background: var(--wayon-skin-accent-soft, rgba(20,23,31,.075)) !important;
        box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,.96)), 0 4px 12px -4px rgba(15,23,42,.12) !important;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .sidebar-rules-icon-btn:active { transform: scale(.96) !important; }
    }
    .sidebar-rules-icon-btn svg {
      width: 18px !important;
      height: 18px !important;
      flex: none !important;
      pointer-events: none !important;
    }
    .sidebar-rules-card-btn,
    .rules-subbar-pill,
    .wayon-workbench #wayon-rules-open-btn {
      display: none !important;
    }
    @media (max-width: 1023px) {
      .sidebar-rules-icon-btn {
        width: 40px !important;
        min-width: 40px !important;
        height: 40px !important;
        min-height: 40px !important;
      }
    }
    @media (max-width: 599px) {
      .sidebar-rules-icon-btn {
        width: 44px !important;
        min-width: 44px !important;
        height: 44px !important;
        min-height: 44px !important;
      }
    }
    .wayon-rules-dialog:not([open]) {
      display: none !important;
    }
    .wayon-rules-dialog[open] {
      position: fixed !important;
      inset: 0 !important;
      margin: auto !important;
      z-index: 99999 !important;
      display: flex !important;
      flex-direction: column !important;
      box-sizing: border-box;
      width: min(1140px, calc(100vw - 24px));
      height: min(92vh, 940px);
      max-height: 92vh;
      padding: 0;
      border: 1px solid var(--wayon-skin-border, rgba(255,255,255,0.72));
      border-radius: var(--wayon-r-panel, 22px);
      --re-card-bg: var(--wayon-skin-glass-strong, rgba(255,255,255,0.88));
      --re-fg: var(--wayon-skin-ink, #14171F);
      --re-muted: var(--wayon-skin-muted, #636E82);
      --re-border: var(--wayon-skin-hairline-strong, rgba(15,23,42,0.14));
      --re-accent: var(--wayon-skin-accent, #181C24);
      --re-accent-cta: var(--wayon-skin-cta-bg, #181C24);
      --re-accent-cta-hover: var(--wayon-skin-cta-hover, #252B37);
      --re-accent-cta-fg: var(--wayon-skin-cta-fg, #FFFFFF);
      --re-danger: var(--wayon-skin-bad-ink, #B91C1C);
      background: var(--wayon-skin-canvas, #EEF2F7);
      color: var(--re-fg);
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.94)), 0 28px 72px -12px rgba(15,23,42,0.24);
      overflow: hidden;
      overscroll-behavior: contain;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif;
      opacity: 1;
      transform: scale(1);
      transition: opacity .18s cubic-bezier(.23,1,.32,1), transform .2s cubic-bezier(.23,1,.32,1), overlay .2s allow-discrete, display .2s allow-discrete;
    }
    :root[data-theme="dark"] .sidebar-rules-icon-btn {
      background: var(--wayon-skin-glass-strong, rgba(31,38,50,.88)) !important;
      border-color: var(--wayon-skin-hairline-strong, rgba(255,255,255,.16)) !important;
      color: var(--wayon-skin-ink-2, #C8D1DF) !important;
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,.13)), 0 2px 8px -2px rgba(0,0,0,.35) !important;
    }
    :root[data-theme="dark"] .wayon-rules-dialog[open] {
      --re-card-bg: var(--wayon-skin-glass-strong, rgba(31,38,50,0.88));
      --re-fg: var(--wayon-skin-ink, #F2F5F9);
      --re-muted: var(--wayon-skin-muted, #8E9AB0);
      --re-border: var(--wayon-skin-hairline-strong, rgba(255,255,255,0.16));
      --re-accent: var(--wayon-skin-accent, #F2F5F9);
      --re-accent-cta: var(--wayon-skin-cta-bg, #F2F5F9);
      --re-accent-cta-hover: var(--wayon-skin-cta-hover, #FFFFFF);
      --re-accent-cta-fg: var(--wayon-skin-cta-fg, #11151D);
      --re-danger: var(--wayon-skin-bad-ink, #FCA5A5);
      background: var(--wayon-skin-canvas, #0D1117);
      color: var(--re-fg);
      border-color: var(--wayon-skin-border, rgba(255,255,255,0.10));
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.13)), 0 28px 80px rgba(0,0,0,0.62);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) .sidebar-rules-icon-btn {
        background: var(--wayon-skin-glass-strong, rgba(31,38,50,.88)) !important;
        border-color: var(--wayon-skin-hairline-strong, rgba(255,255,255,.16)) !important;
        color: var(--wayon-skin-ink-2, #C8D1DF) !important;
        box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,.13)), 0 2px 8px -2px rgba(0,0,0,.35) !important;
      }
      :root:not([data-theme="light"]) .wayon-rules-dialog[open] {
        --re-card-bg: var(--wayon-skin-glass-strong, rgba(31,38,50,0.88));
        --re-fg: var(--wayon-skin-ink, #F2F5F9);
        --re-muted: var(--wayon-skin-muted, #8E9AB0);
        --re-border: var(--wayon-skin-hairline-strong, rgba(255,255,255,0.16));
        --re-accent: var(--wayon-skin-accent, #F2F5F9);
        --re-accent-cta: var(--wayon-skin-cta-bg, #F2F5F9);
        --re-accent-cta-hover: var(--wayon-skin-cta-hover, #FFFFFF);
        --re-accent-cta-fg: var(--wayon-skin-cta-fg, #11151D);
        --re-danger: var(--wayon-skin-bad-ink, #FCA5A5);
        background: var(--wayon-skin-canvas, #0D1117);
        color: var(--re-fg);
        border-color: var(--wayon-skin-border, rgba(255,255,255,0.10));
        box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.13)), 0 28px 80px rgba(0,0,0,0.62);
      }
    }
    .wayon-rules-state-card {
      margin: auto;
      padding: 34px 26px;
      text-align: center;
      background: var(--re-card-bg);
      backdrop-filter: blur(20px) saturate(165%);
      -webkit-backdrop-filter: blur(20px) saturate(165%);
      color: var(--re-fg);
      border: 1px solid var(--wayon-skin-border, rgba(255,255,255,0.72));
      border-radius: var(--wayon-r-panel, 22px);
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.94)), 0 16px 44px -14px rgba(15,23,42,0.14);
      width: min(400px, calc(100% - 32px));
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif;
    }
    :root[data-theme="dark"] .wayon-rules-state-card {
      border-color: var(--wayon-skin-border, rgba(255,255,255,0.10));
      box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.13)), 0 18px 48px -14px rgba(0,0,0,0.58);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) .wayon-rules-state-card {
        border-color: var(--wayon-skin-border, rgba(255,255,255,0.10));
        box-shadow: var(--wayon-skin-rim, inset 0 1px 0 rgba(255,255,255,0.13)), 0 18px 48px -14px rgba(0,0,0,0.58);
      }
    }
    .wayon-rules-state-icon {
      width: 40px;
      height: 40px;
      margin: 0 auto 12px;
      display: block;
    }
    .wayon-rules-state-title {
      font-size: 15.5px;
      font-weight: 650;
      color: var(--re-fg);
      margin: 0 0 8px;
    }
    .wayon-rules-state-title.is-error { color: var(--re-danger); }
    .wayon-rules-state-sub {
      font-size: 13px;
      color: var(--re-muted);
      margin: 0;
    }
    .wayon-rules-state-actions {
      display: flex;
      justify-content: center;
      gap: 10px;
      margin-top: 18px;
    }
    .wayon-rules-state-btn {
      min-height: 34px;
      height: 34px;
      padding: 0 18px;
      border-radius: var(--wayon-r-btn, 999px);
      border: 1px solid var(--re-border);
      background: var(--re-card-bg);
      color: var(--re-fg);
      font: inherit;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
      touch-action: manipulation;
      transition: background-color .14s ease, border-color .14s ease, transform .12s ease;
    }
    .wayon-rules-state-btn.primary {
      border-color: transparent;
      background: var(--re-accent-cta);
      color: var(--re-accent-cta-fg);
    }
    @media (hover: hover) {
      .wayon-rules-state-btn.primary:hover { background: var(--re-accent-cta-hover); }
    }
    @starting-style {
      .wayon-rules-dialog[open] {
        opacity: 0;
        transform: scale(.97);
      }
    }
    .wayon-rules-dialog::backdrop {
      background: rgba(15, 23, 42, 0.34);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      overscroll-behavior: contain;
      opacity: 0;
      transition: opacity .18s cubic-bezier(.23,1,.32,1), overlay .2s allow-discrete, display .2s allow-discrete;
    }
    .wayon-rules-dialog[open]::backdrop { opacity: 1; }
    @starting-style {
      .wayon-rules-dialog[open]::backdrop { opacity: 0; }
    }
    @media (prefers-reduced-motion: reduce) {
      .sidebar-rules-icon-btn,
      .wayon-rules-dialog[open],
      .wayon-rules-dialog::backdrop,
      .wayon-rules-state-btn {
        transition: none !important;
        transform: none !important;
      }
      @starting-style {
        .wayon-rules-dialog[open] { transform: none; }
      }
    }
    @media print {
      .wayon-rules-dialog[open], .wayon-rules-state-card {
        background: #FFFFFF !important;
        color: #000000 !important;
        border-color: #CBD5E1 !important;
        box-shadow: none !important;
        backdrop-filter: none !important;
        -webkit-backdrop-filter: none !important;
      }
    }
  `;
  (document.head || document.documentElement).append(entryStyle);

  let dialog = null;
  let isMounted = false;
  let controller = null;
  let lastTrigger = null;

  async function openRulesModal() {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'wayon-rules-dialog';
      dialog.className = 'wayon-rules-dialog';
      dialog.setAttribute('closedby', 'any');
      dialog.setAttribute('aria-label', '任务规则 · Task Rules');
      document.body.append(dialog);

      // Guard Esc / light-dismiss cancel when unsaved edits exist
      dialog.addEventListener('cancel', event => {
        if (controller?.hasUnsavedChanges?.()) {
          event.preventDefault();
          controller.requestClose?.();
        }
      });

      // Fallback light-dismiss only for browsers lacking <dialog closedby>.
      if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
        const outside = event => {
          const rect = dialog.getBoundingClientRect();
          return (
            event.clientX < rect.left ||
            event.clientX > rect.right ||
            event.clientY < rect.top ||
            event.clientY > rect.bottom
          );
        };
        let pressedOutside = false;
        dialog.addEventListener('pointerdown', event => { pressedOutside = event.target === dialog && outside(event); });
        dialog.addEventListener('pointerup', event => {
          if (pressedOutside && event.target === dialog && outside(event)) {
            if (controller?.hasUnsavedChanges?.()) controller.requestClose?.();
            else dialog.close();
          }
          pressedOutside = false;
        });
      }
      dialog.addEventListener('close', () => {
        const target = lastTrigger;
        lastTrigger = null;
        if (target && target.isConnected && typeof target.focus === 'function') {
          try { target.focus({ preventScroll: true }); } catch { try { target.focus(); } catch {} }
        }
      });
    }

    if (!dialog.open) {
      const ae = document.activeElement;
      lastTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
      dialog.showModal();
    }

    if (!isMounted) {
      isMounted = true;
      const loadingCard = document.createElement('div');
      loadingCard.className = 'wayon-rules-state-card';
      const loadingTitle = document.createElement('p');
      loadingTitle.className = 'wayon-rules-state-title';
      loadingTitle.textContent = '正在载入统一规则管理面板…';
      const loadingSub = document.createElement('div');
      loadingSub.className = 'wayon-rules-state-sub';
      loadingSub.textContent = '正在连接 Supabase 规则库';
      loadingCard.append(makeStateIcon('var(--re-accent)', '0.10', 'M16 17h16M16 24h16M16 31h10', 2.2), loadingTitle, loadingSub);
      dialog.replaceChildren(loadingCard);

      try {
        const within = (promise, ms) => Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('TIMEOUT')), ms))]);
        const config = await (await fetch('./checks-public-config.json?v=' + Date.now(), { cache: 'no-store' })).json();
        // Reuse the workspace's client: a second auth client on the same storage key races it.
        const shared = globalThis.wayonSupabaseClient;
        let client = shared && shared.url === config.url ? shared.client : null;
        if (!client) {
          let sdk;
          try {
            // Same origin first: no third-party CDN between the workspace and its own cloud data.
            sdk = await within(import('./supabase-js-2.49.4.mjs'), 15000);
          } catch { try {
            sdk = await within(import('https://esm.sh/@supabase/supabase-js@2.49.4'), 15000);
          } catch {
            try {
              sdk = await within(import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm'), 15000);
            } catch {
              sdk = await within(import('https://unpkg.com/@supabase/supabase-js@2.49.4/dist/module/index.js'), 15000);
            }
          } }
          client = sdk.createClient(config.url, config.key);
        }
        const { mountRules } = await import('./rules-editor.mjs?v=20261206-11&t=' + Date.now());
        controller = await mountRules({
          document,
          client,
          container: dialog,
          onClose: () => dialog.close()
        });
      } catch (err) {
        console.error('Failed to load rules editor:', err);
        const errCard = document.createElement('div');
        errCard.className = 'wayon-rules-state-card';
        errCard.setAttribute('role', 'alert');
        const errTitle = document.createElement('h3');
        errTitle.className = 'wayon-rules-state-title is-error';
        errTitle.textContent = '无法载入任务规则';
        const errSub = document.createElement('p');
        errSub.className = 'wayon-rules-state-sub';
        errSub.textContent = '请检查网络后重试；当前页面数据保持原样。';
        const errActions = document.createElement('div');
        errActions.className = 'wayon-rules-state-actions';
        const retryBtn = document.createElement('button');
        retryBtn.type = 'button';
        retryBtn.setAttribute('data-rules-retry', '');
        retryBtn.className = 'wayon-rules-state-btn primary';
        const retrySpan = document.createElement('span');
        retrySpan.textContent = '重试';
        retryBtn.append(retrySpan);
        retryBtn.onclick = () => { void openRulesModal(); };
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.setAttribute('data-rules-close', '');
        closeBtn.className = 'wayon-rules-state-btn';
        const closeSpan = document.createElement('span');
        closeSpan.textContent = '关闭';
        closeBtn.append(closeSpan);
        closeBtn.onclick = () => dialog.close();
        errActions.append(retryBtn, closeBtn);
        errCard.append(makeStateIcon('var(--re-danger)', '0.10', 'M24 17v10M24 32v.5', 2.6), errTitle, errSub, errActions);
        dialog.replaceChildren(errCard);
        isMounted = false;
      }
    } else if (controller?.refreshIfClean) {
      await controller.refreshIfClean();
    }
  }

  // Expose global trigger
  window.wayonOpenRules = openRulesModal;

  let earlyObs = null;
  let bodyObs = null;
  const mountButtons = (records) => {
    if (Array.isArray(records) && records.length && document.getElementById('wayon-rules-btn')?.isConnected) {
      const relevant = records.some(r => {
        const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
        return el === document.body || Boolean(el?.closest?.('.sidebar, .sidebar-footer'));
      });
      if (!relevant) return;
    }
    // 1. Clean up any deprecated or extra buttons
    document.getElementById('wayon-rules-open-btn')?.remove();
    document.getElementById('wayon-rules-sidebar-btn')?.remove();
    document.getElementById('wayon-rules-subbar-btn')?.remove();

    // 2. Mount single icon-only button near Settings in .sidebar-footer
    if (!document.getElementById('wayon-rules-btn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'wayon-rules-btn';
      btn.className = 'sidebar-rules-icon-btn';
      btn.title = '任务规则';
      btn.setAttribute('aria-label', '任务规则');
      btn.setAttribute('data-tip', '任务规则');
      btn.append(makeSlidersIcon());
      btn.onclick = openRulesModal;

      const settings = document.getElementById('account-settings');
      const footer = document.querySelector('.sidebar-footer');
      if (settings && settings.parentNode) {
        settings.parentNode.insertBefore(btn, settings);
      } else if (footer) {
        footer.append(btn);
      } else {
        const sidebar = document.querySelector('.sidebar');
        if (sidebar) sidebar.append(btn);
      }
    }
  };

  const startObserving = () => {
    if (earlyObs) { earlyObs.disconnect(); earlyObs = null; }
    mountButtons();
    const target = document.body || document.documentElement;
    if (target && !bodyObs) {
      bodyObs = new MutationObserver(mountButtons);
      bodyObs.observe(target, { childList: true, subtree: true });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', startObserving, { once: true });
    const rootEl = document.documentElement;
    if (rootEl) {
      try {
        earlyObs = new MutationObserver(mountButtons);
        earlyObs.observe(rootEl, { childList: true, subtree: true });
      } catch {}
    }
  } else {
    startObserving();
  }

  window.addEventListener('load', () => mountButtons());
})();
