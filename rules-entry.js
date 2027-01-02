(() => {
  if (window.wayonRulesEntryMounted) return;
  window.wayonRulesEntryMounted = true;

  // Fluent 2 Duotone SVG icon: Word Blue sliders with Emerald active knob
  const svgIcon = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><line x1="4" y1="20" x2="4" y2="14" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><line x1="4" y1="9" x2="4" y2="4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="4" cy="11.5" r="2.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.65"/><line x1="12" y1="20" x2="12" y2="12" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><line x1="12" y1="7" x2="12" y2="4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="12" cy="9.5" r="2.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.65"/><line x1="20" y1="20" x2="20" y2="17" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><line x1="20" y1="12" x2="20" y2="4" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/><circle cx="20" cy="14.5" r="2.2" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.65"/></svg>';

  // Style for rules buttons and Word Fluent 2 Mica dialog integration
  const entryStyle = document.createElement('style');
  entryStyle.id = 'wayon-rules-entry-style';
  entryStyle.textContent = `
    .sidebar-rules-icon-btn {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 40px !important;
      min-width: 40px !important;
      height: 40px !important;
      min-height: 40px !important;
      padding: 0 !important;
      border: 1px solid var(--line, rgba(15,35,65,.12)) !important;
      border-radius: 10px !important;
      background: var(--card, #FFFFFF) !important;
      color: var(--muted, #5A6678) !important;
      cursor: pointer !important;
      flex: none !important;
      box-sizing: border-box !important;
      box-shadow: 0 1px 3px rgba(15,35,65,.06) !important;
      touch-action: manipulation !important;
      transition: color .15s cubic-bezier(.23,1,.32,1), border-color .15s cubic-bezier(.23,1,.32,1), background-color .15s cubic-bezier(.23,1,.32,1), transform .12s cubic-bezier(.23,1,.32,1), box-shadow .15s cubic-bezier(.23,1,.32,1) !important;
      text-decoration: none !important;
      line-height: 1 !important;
    }
    @media (hover: hover) and (pointer: fine) {
      .sidebar-rules-icon-btn:hover {
        color: #0F6CBD !important;
        border-color: rgba(15,108,189,.38) !important;
        background: rgba(15,108,189,.07) !important;
        box-shadow: 0 3px 10px rgba(15,108,189,.12) !important;
      }
    }
    @media (prefers-reduced-motion: no-preference) {
      .sidebar-rules-icon-btn:active {
        transform: scale(.96) !important;
      }
    }
    .sidebar-rules-icon-btn svg {
      width: 19px !important;
      height: 19px !important;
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
        border-radius: 10px !important;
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
      border: 1px solid rgba(15,35,65,0.14);
      border-radius: 16px;
      --re-card-bg: var(--card, var(--apple-surface, #FFFFFF));
      --re-fg: var(--fg, #1B2430);
      --re-muted: var(--muted, #5A6678);
      --re-border: var(--line, rgba(15,35,65,0.14));
      --re-accent: #0F6CBD;
      --re-accent-cta: #0F6CBD;
      --re-accent-cta-hover: #115EA3;
      --re-danger: #C4314B;
      background: #EEF2F7;
      color: var(--re-fg);
      box-shadow: 0 24px 68px rgba(15,35,65,0.28), 0 0 0 1px rgba(255,255,255,0.6) inset;
      overflow: hidden;
      overscroll-behavior: contain;
      font-family: "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
      opacity: 1;
      transform: scale(1);
      transition: opacity .18s cubic-bezier(.23,1,.32,1), transform .2s cubic-bezier(.23,1,.32,1), overlay .2s allow-discrete, display .2s allow-discrete;
    }
    :root[data-theme="dark"] .wayon-rules-dialog[open] {
      --re-card-bg: var(--card, var(--apple-surface, #1E232B));
      --re-fg: var(--fg, #EDF1F7);
      --re-muted: var(--muted, #9BA7B8);
      --re-border: var(--line, rgba(255,255,255,0.14));
      --re-accent: #4EA8F5;
      --re-accent-cta: #1968B8;
      --re-accent-cta-hover: #2278CE;
      --re-danger: #FF7B8E;
      background: #13161B;
      color: var(--re-fg);
      border-color: rgba(255,255,255,0.12);
      box-shadow: 0 28px 80px rgba(0,0,0,0.60);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) .wayon-rules-dialog[open] {
        --re-card-bg: var(--card, var(--apple-surface, #1E232B));
        --re-fg: var(--fg, #EDF1F7);
        --re-muted: var(--muted, #9BA7B8);
        --re-border: var(--line, rgba(255,255,255,0.14));
        --re-accent: #4EA8F5;
        --re-accent-cta: #1968B8;
        --re-accent-cta-hover: #2278CE;
        --re-danger: #FF7B8E;
        background: #13161B;
        color: var(--re-fg);
        border-color: rgba(255,255,255,0.12);
        box-shadow: 0 28px 80px rgba(0,0,0,0.60);
      }
    }
    .wayon-rules-state-card {
      margin: auto;
      padding: 34px 26px;
      text-align: center;
      background: var(--re-card-bg);
      color: var(--re-fg);
      border: 1px solid var(--re-border);
      border-radius: 14px;
      box-shadow: 0 4px 16px rgba(15,35,65,0.08);
      width: min(400px, calc(100% - 32px));
      font-family: "Segoe UI Variable", "Segoe UI", -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif;
    }
    :root[data-theme="dark"] .wayon-rules-state-card {
      box-shadow: 0 8px 28px rgba(0,0,0,0.45);
    }
    @media (prefers-color-scheme: dark) {
      :root:not([data-theme="light"]) .wayon-rules-state-card {
        box-shadow: 0 8px 28px rgba(0,0,0,0.45);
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
    .wayon-rules-state-title.is-error {
      color: var(--re-danger);
    }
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
      min-height: 36px;
      padding: 7px 20px;
      border-radius: 8px;
      border: 1px solid var(--re-border);
      background: var(--re-card-bg);
      color: var(--re-fg);
      font: inherit;
      font-size: 13.5px;
      font-weight: 600;
      cursor: pointer;
      touch-action: manipulation;
      transition: background-color .14s ease, border-color .14s ease;
    }
    .wayon-rules-state-btn.primary {
      border-color: transparent;
      background: var(--re-accent-cta);
      color: #FFFFFF;
    }
    @media (hover: hover) {
      .wayon-rules-state-btn.primary:hover {
        background: var(--re-accent-cta-hover);
      }
    }
    @starting-style {
      .wayon-rules-dialog[open] {
        opacity: 0;
        transform: scale(.97);
      }
    }
    .wayon-rules-dialog::backdrop {
      background: rgba(15, 29, 52, 0.38);
      backdrop-filter: blur(8px);
      -webkit-backdrop-filter: blur(8px);
      overscroll-behavior: contain;
      opacity: 0;
      transition: opacity .18s cubic-bezier(.23,1,.32,1), overlay .2s allow-discrete, display .2s allow-discrete;
    }
    .wayon-rules-dialog[open]::backdrop {
      opacity: 1;
    }
    @starting-style {
      .wayon-rules-dialog[open]::backdrop {
        opacity: 0;
      }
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
        .wayon-rules-dialog[open] {
          transform: none;
        }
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
      dialog.innerHTML = `
        <div class="wayon-rules-state-card">
          <svg class="wayon-rules-state-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
            <rect x="8" y="6" width="32" height="36" rx="5" fill="var(--re-accent)" fill-opacity="0.12" stroke="var(--re-accent)" stroke-width="2.2"/>
            <path d="M16 17h16M16 24h16M16 31h10" stroke="var(--re-accent)" stroke-width="2.2" stroke-linecap="round"/>
          </svg>
          <p class="wayon-rules-state-title">正在载入统一规则管理面板…</p>
          <div class="wayon-rules-state-sub">正在连接 Supabase 规则库</div>
        </div>
      `;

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
        const { mountRules } = await import('./rules-editor.mjs?v=' + Date.now());
        controller = await mountRules({
          document,
          client,
          container: dialog,
          onClose: () => dialog.close()
        });
      } catch (err) {
        console.error('Failed to load rules editor:', err);
        dialog.innerHTML = `
          <div class="wayon-rules-state-card" role="alert">
            <svg class="wayon-rules-state-icon" viewBox="0 0 48 48" fill="none" aria-hidden="true">
              <rect x="8" y="6" width="32" height="36" rx="5" fill="var(--re-danger)" fill-opacity="0.11" stroke="var(--re-danger)" stroke-width="2.2"/>
              <path d="M24 17v10M24 32v.5" stroke="var(--re-danger)" stroke-width="2.6" stroke-linecap="round"/>
            </svg>
            <h3 class="wayon-rules-state-title is-error">无法载入任务规则</h3>
            <p class="wayon-rules-state-sub">请检查网络后重试；当前页面数据保持原样。</p>
            <div class="wayon-rules-state-actions">
              <button type="button" data-rules-retry class="wayon-rules-state-btn primary"><span>重试</span></button>
              <button type="button" data-rules-close class="wayon-rules-state-btn"><span>关闭</span></button>
            </div>
          </div>
        `;
        isMounted = false;
        dialog.querySelector('[data-rules-close]').onclick = () => dialog.close();
        dialog.querySelector('[data-rules-retry]').onclick = () => { void openRulesModal(); };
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
      btn.innerHTML = svgIcon;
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
