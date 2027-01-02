/* Owner-only targeted make-up preview and deploy modal triggered via authenticated Supabase RPCs. */
(() => {
  if (globalThis.wayonTargetedDeployMounted || typeof document === 'undefined' || !document.body?.classList?.contains('wayon-workbench')) return;
  globalThis.wayonTargetedDeployMounted = true;

  const STYLE_ID = 'wayon-targeted-deploy-style';
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .wayon-workbench #targeted-deploy-open[hidden]{display:none!important}
      .wayon-workbench .targeted-deploy-trigger{display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;min-width:34px;min-height:34px;padding:0;border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));border-radius:var(--wayon-r-btn,999px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));backdrop-filter:blur(14px) saturate(150%);-webkit-backdrop-filter:blur(14px) saturate(150%);color:var(--wayon-skin-ink-2,#3A4252);cursor:pointer;touch-action:manipulation;box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),0 2px 6px -2px rgba(15,23,42,.08);transition:border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),background-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
      .wayon-workbench .targeted-deploy-trigger svg{width:17px;height:17px;flex:none;pointer-events:none}
      body.wayon-workbench:not([data-mode="plan"]):not([data-mode="done"]) #targeted-deploy-open,
      body.wayon-workbench[data-aircon-open] #targeted-deploy-open,
      body.wayon-workbench[data-memo-open] #targeted-deploy-open,
      body.wayon-workbench[data-feedback-open] #targeted-deploy-open,
      body.wayon-workbench[data-library-open] #targeted-deploy-open,
      body.wayon-workbench[data-mocks-open] #targeted-deploy-open,
      body.wayon-workbench[data-ledger-open] #targeted-deploy-open{display:none!important}
      dialog#wayon-targeted-dialog:not([open]){display:none}
      dialog#wayon-targeted-dialog[open]{display:flex;flex-direction:column;gap:14px;box-sizing:border-box;width:min(560px,calc(100vw - 28px));max-height:86vh;margin:auto;padding:20px 22px 22px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.72));border-radius:var(--wayon-r-panel,22px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));backdrop-filter:blur(24px) saturate(180%);-webkit-backdrop-filter:blur(24px) saturate(180%);color:var(--wayon-skin-ink,#14171F);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94)),var(--wayon-skin-shadow-float,0 16px 44px -14px rgba(15,23,42,.18),0 4px 12px -4px rgba(15,23,42,.08));font:inherit;overflow:auto;opacity:1;transform:scale(1);transition:opacity .18s cubic-bezier(.23,1,.32,1),transform .2s cubic-bezier(.23,1,.32,1),overlay .2s allow-discrete,display .2s allow-discrete}
      @starting-style{dialog#wayon-targeted-dialog[open]{opacity:0;transform:scale(.96)}}
      dialog#wayon-targeted-dialog:modal{overscroll-behavior:contain}
      dialog#wayon-targeted-dialog::backdrop{background:rgba(15,23,42,.34);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);overflow:hidden;overscroll-behavior:contain;opacity:0;transition:opacity .18s cubic-bezier(.23,1,.32,1),overlay .2s allow-discrete,display .2s allow-discrete}
      dialog#wayon-targeted-dialog[open]::backdrop{opacity:1}
      @starting-style{dialog#wayon-targeted-dialog[open]::backdrop{opacity:0}}
      dialog#wayon-targeted-dialog .sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}
      dialog#wayon-targeted-dialog .td-header{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08))}
      dialog#wayon-targeted-dialog .td-title-wrap{display:inline-flex;align-items:center;gap:9px;min-width:0}
      dialog#wayon-targeted-dialog .td-title-badge{display:inline-flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:999px;background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));color:var(--wayon-skin-ink,#14171F);flex:none}
      dialog#wayon-targeted-dialog .td-title-badge svg{width:16px;height:16px}
      dialog#wayon-targeted-dialog h1{margin:0;font-size:17px;line-height:1.3;letter-spacing:-.02em;font-weight:680;color:var(--wayon-skin-ink,#14171F)}
      dialog#wayon-targeted-dialog .td-close{width:34px;height:34px;min-width:34px;min-height:34px;padding:0;display:inline-flex;align-items:center;justify-content:center;border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));border-radius:var(--wayon-r-btn,999px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94));color:var(--wayon-skin-ink-2,#3A4252);cursor:pointer;flex:none;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
      dialog#wayon-targeted-dialog .td-close svg{width:16px;height:16px;stroke-width:1.75;pointer-events:none;flex:none}
      dialog#wayon-targeted-dialog .td-close:focus-visible,dialog#wayon-targeted-dialog .td-btn:focus-visible,.wayon-workbench .targeted-deploy-trigger:focus-visible{outline:2.5px solid var(--wayon-skin-focus-ring,rgba(24,28,36,.28));outline-offset:2px}
      dialog#wayon-targeted-dialog form{display:flex;flex-direction:column;gap:14px}
      dialog#wayon-targeted-dialog fieldset{margin:0;padding:12px 14px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.68));border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94))}
      dialog#wayon-targeted-dialog legend{padding:0 6px;font-size:12px;font-weight:650;color:var(--wayon-skin-ink-2,#3A4252)}
      dialog#wayon-targeted-dialog .td-checks{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:8px;max-height:200px;overflow:auto;overscroll-behavior:contain;padding-top:4px}
      dialog#wayon-targeted-dialog .td-choice{display:flex;align-items:center;gap:8px;min-height:40px;padding:6px 10px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-strong,rgba(255,255,255,.80));color:var(--wayon-skin-ink,#14171F);transition:background-color .14s ease,border-color .14s ease}
      dialog#wayon-targeted-dialog .td-choice:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.16))}
      dialog#wayon-targeted-dialog .td-choice input[type="checkbox"]{width:17px;height:17px;min-width:17px;min-height:17px;margin:0;accent-color:var(--wayon-skin-cta-bg,#181C24);cursor:pointer}
      dialog#wayon-targeted-dialog .td-choice label{flex:1;min-width:0;font-size:13.5px;line-height:1.35;cursor:pointer;overflow-wrap:anywhere;color:inherit}
      dialog#wayon-targeted-dialog .td-field{display:flex;flex-direction:column;gap:6px}
      dialog#wayon-targeted-dialog .td-field label{font-size:12.5px;font-weight:600;color:var(--wayon-skin-ink-2,#3A4252)}
      dialog#wayon-targeted-dialog .td-hint{font-size:12px;color:var(--wayon-skin-muted,#636E82);margin:0}
      dialog#wayon-targeted-dialog input[type="text"]{font:inherit;font-size:max(1rem,1em);min-height:42px;padding:8px 12px;border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.14));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));color:var(--wayon-skin-ink,#14171F);width:100%;box-sizing:border-box;transition:border-color .14s ease,box-shadow .14s ease,background-color .14s ease}
      dialog#wayon-targeted-dialog input[type="text"]::placeholder{color:var(--wayon-skin-muted,#636E82)}
      dialog#wayon-targeted-dialog input[type="text"]:focus,dialog#wayon-targeted-dialog input[type="text"]:focus-visible{border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.24));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.92));outline:none;box-shadow:0 0 0 3px var(--wayon-skin-accent-soft,rgba(20,23,31,.08))}
      dialog#wayon-targeted-dialog input[aria-invalid="true"]{border-color:var(--wayon-skin-bad,#DC2626)}
      dialog#wayon-targeted-dialog .td-error{min-height:20px;margin:0;font-size:12.5px;color:var(--wayon-skin-bad-ink,#B91C1C)}
      dialog#wayon-targeted-dialog .td-error.is-empty{visibility:hidden}
      dialog#wayon-targeted-dialog .td-actions{display:flex;flex-wrap:wrap;gap:10px;align-items:center;padding:10px 14px;border:1px solid var(--wayon-skin-border,rgba(255,255,255,.68));border-radius:var(--wayon-r-card,18px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94))}
      dialog#wayon-targeted-dialog .td-actions .td-divider{width:1px;height:22px;background:var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));flex:none}
      dialog#wayon-targeted-dialog .td-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:34px;height:34px;padding:0 16px;border-radius:var(--wayon-r-btn,999px);border:1px solid var(--wayon-skin-hairline-strong,rgba(15,23,42,.12));background:var(--wayon-skin-glass-strong,rgba(255,255,255,.88));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.94));color:var(--wayon-skin-ink,#14171F);font:580 13px/1 var(--sans,inherit);cursor:pointer;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
      dialog#wayon-targeted-dialog .td-btn:disabled{opacity:.48;cursor:default}
      dialog#wayon-targeted-dialog .td-btn svg{width:15px;height:15px;flex:none;pointer-events:none}
      dialog#wayon-targeted-dialog .td-btn.primary{background:var(--wayon-skin-cta-bg,#181C24);border-color:transparent;color:var(--wayon-skin-cta-fg,#FFFFFF);box-shadow:var(--wayon-skin-cta-shadow,0 6px 16px -6px rgba(20,23,31,.34),inset 0 1px 0 rgba(255,255,255,.16))}
      dialog#wayon-targeted-dialog .td-btn.danger{background:var(--wayon-skin-bad,#DC2626);border-color:transparent;color:#FFFFFF;box-shadow:0 6px 16px -6px rgba(220,38,38,.36)}
      @media(hover:hover) and (pointer:fine){
        .wayon-workbench .targeted-deploy-trigger:hover:not(:disabled){color:var(--wayon-skin-ink,#14171F);border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.18));background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065))}
        dialog#wayon-targeted-dialog .td-close:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));color:var(--wayon-skin-ink,#14171F)}
        dialog#wayon-targeted-dialog .td-btn:hover:not(:disabled){background:var(--wayon-skin-accent-soft,rgba(20,23,31,.065));border-color:var(--wayon-skin-accent-border,rgba(20,23,31,.18))}
        dialog#wayon-targeted-dialog .td-btn.primary:hover:not(:disabled){background:var(--wayon-skin-cta-hover,#252B37);color:var(--wayon-skin-cta-fg,#FFFFFF)}
        dialog#wayon-targeted-dialog .td-btn.danger:hover:not(:disabled){background:#B91C1C;color:#FFFFFF}
      }
      @media(prefers-reduced-motion:no-preference){
        .wayon-workbench .targeted-deploy-trigger:active:not(:disabled),
        dialog#wayon-targeted-dialog .td-close:active,
        dialog#wayon-targeted-dialog .td-btn:active:not(:disabled){transform:scale(.97)}
      }
      @media(prefers-reduced-motion:reduce){
        dialog#wayon-targeted-dialog[open],dialog#wayon-targeted-dialog::backdrop,
        .wayon-workbench .targeted-deploy-trigger,dialog#wayon-targeted-dialog .td-close,dialog#wayon-targeted-dialog .td-btn{transition:none!important;transform:none!important}
        @starting-style{dialog#wayon-targeted-dialog[open]{transform:none}}
      }
      dialog#wayon-targeted-dialog .td-confirm{padding:12px 14px;border:1px solid color-mix(in srgb,var(--wayon-skin-warn,#B45309) 32%,transparent);border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-warn-soft,rgba(180,83,9,.10));color:var(--wayon-skin-ink,#14171F);display:flex;flex-direction:column;gap:10px}
      dialog#wayon-targeted-dialog .td-confirm[hidden]{display:none!important}
      dialog#wayon-targeted-dialog .td-confirm-text{margin:0;font-size:13px;line-height:1.5;font-weight:550;color:var(--wayon-skin-warn-ink,#92400E)}
      dialog#wayon-targeted-dialog .td-confirm-row{display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap}
      dialog#wayon-targeted-dialog .td-status{display:flex;align-items:center;gap:7px;margin:0;font-size:13px;line-height:1.55;color:var(--wayon-skin-ink-2,#3A4252)}
      dialog#wayon-targeted-dialog .td-status svg{width:16px;height:16px;flex:none}
      dialog#wayon-targeted-dialog progress{width:100%;height:6px;accent-color:var(--wayon-skin-cta-bg,#181C24)}
      dialog#wayon-targeted-dialog pre#wayon-targeted-result{margin:0;padding:12px 14px;border:1px solid var(--wayon-skin-hairline,rgba(15,23,42,.08));border-radius:var(--wayon-r-inner,12px);background:var(--wayon-skin-glass-subtle,rgba(255,255,255,.54));color:var(--wayon-skin-ink,#14171F);font-size:13px;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere;max-height:240px;overflow:auto;overscroll-behavior:contain}
      @media(prefers-color-scheme:dark){
        :root:not([data-theme="light"]) .wayon-workbench .targeted-deploy-trigger{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),0 2px 8px -2px rgba(0,0,0,.35);color:var(--wayon-skin-ink-2,#C8D1DF)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog[open]{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-float,0 18px 48px -14px rgba(0,0,0,.58))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog::backdrop{background:rgba(0,0,0,.56)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-header{border-bottom-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-title-badge,:root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-close{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink-2,#C8D1DF)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog h1{color:var(--wayon-skin-ink,#F2F5F9)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog fieldset,:root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-actions{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.10))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog legend,:root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-field label{color:var(--wayon-skin-ink-2,#C8D1DF)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-choice{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.84));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085));color:var(--wayon-skin-ink,#F2F5F9)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-choice:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.12));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.22))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog input[type="text"]{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));color:var(--wayon-skin-ink,#F2F5F9)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog input[type="text"]:focus,:root:not([data-theme="light"]) dialog#wayon-targeted-dialog input[type="text"]:focus-visible{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.28));box-shadow:0 0 0 3px var(--wayon-skin-accent-soft,rgba(232,238,248,.12))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-actions .td-divider{background:var(--wayon-skin-hairline,rgba(255,255,255,.12))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-btn{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink,#F2F5F9)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-btn.primary{background:var(--wayon-skin-cta-bg,#F2F5F9);border-color:transparent;color:var(--wayon-skin-cta-fg,#11151D);box-shadow:var(--wayon-skin-cta-shadow,0 6px 18px -6px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.65))}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-btn.primary:hover:not(:disabled){background:var(--wayon-skin-cta-hover,#FFFFFF)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-btn.danger{background:#EF4444;border-color:transparent;color:#FFFFFF}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-confirm{background:var(--wayon-skin-warn-soft,rgba(245,158,11,.15));border-color:rgba(251,191,36,.32);color:var(--wayon-skin-ink,#F2F5F9)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-confirm-text{color:var(--wayon-skin-warn-ink,#FCD34D)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog .td-status{color:var(--wayon-skin-ink-2,#C8D1DF)}
        :root:not([data-theme="light"]) dialog#wayon-targeted-dialog pre#wayon-targeted-result{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9)}
      }
      :root[data-theme="dark"] .wayon-workbench .targeted-deploy-trigger{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),0 2px 8px -2px rgba(0,0,0,.35);color:var(--wayon-skin-ink-2,#C8D1DF)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog[open]{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9);box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13)),var(--wayon-skin-shadow-float,0 18px 48px -14px rgba(0,0,0,.58))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog::backdrop{background:rgba(0,0,0,.56)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-header{border-bottom-color:var(--wayon-skin-hairline,rgba(255,255,255,.085))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-title-badge,:root[data-theme="dark"] dialog#wayon-targeted-dialog .td-close{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink-2,#C8D1DF)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog h1{color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog fieldset,:root[data-theme="dark"] dialog#wayon-targeted-dialog .td-actions{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-border,rgba(255,255,255,.10));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.10))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog legend,:root[data-theme="dark"] dialog#wayon-targeted-dialog .td-field label{color:var(--wayon-skin-ink-2,#C8D1DF)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-choice{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.84));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.085));color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-choice:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,.12));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.22))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog input[type="text"]{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog input[type="text"]:focus,:root[data-theme="dark"] dialog#wayon-targeted-dialog input[type="text"]:focus-visible{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-accent-border,rgba(232,238,248,.28));box-shadow:0 0 0 3px var(--wayon-skin-accent-soft,rgba(232,238,248,.12))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-actions .td-divider{background:var(--wayon-skin-hairline,rgba(255,255,255,.12))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-btn{background:var(--wayon-skin-glass-strong,rgba(31,38,50,.88));border-color:var(--wayon-skin-hairline-strong,rgba(255,255,255,.16));box-shadow:var(--wayon-skin-rim,inset 0 1px 0 rgba(255,255,255,.13));color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-btn.primary{background:var(--wayon-skin-cta-bg,#F2F5F9);border-color:transparent;color:var(--wayon-skin-cta-fg,#11151D);box-shadow:var(--wayon-skin-cta-shadow,0 6px 18px -6px rgba(0,0,0,.45),inset 0 1px 0 rgba(255,255,255,.65))}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-btn.primary:hover:not(:disabled){background:var(--wayon-skin-cta-hover,#FFFFFF)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-btn.danger{background:#EF4444;border-color:transparent;color:#FFFFFF}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-confirm{background:var(--wayon-skin-warn-soft,rgba(245,158,11,.15));border-color:rgba(251,191,36,.32);color:var(--wayon-skin-ink,#F2F5F9)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-confirm-text{color:var(--wayon-skin-warn-ink,#FCD34D)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog .td-status{color:var(--wayon-skin-ink-2,#C8D1DF)}
      :root[data-theme="dark"] dialog#wayon-targeted-dialog pre#wayon-targeted-result{background:var(--wayon-skin-glass-subtle,rgba(24,29,39,.56));border-color:var(--wayon-skin-hairline,rgba(255,255,255,.10));color:var(--wayon-skin-ink,#F2F5F9)}
      @media(pointer:coarse){dialog#wayon-targeted-dialog input[type="text"],dialog#wayon-targeted-dialog .td-btn{min-height:44px}dialog#wayon-targeted-dialog .td-close{width:40px;height:40px;min-width:40px;min-height:40px}}
      @media(max-width:599px){.wayon-workbench .targeted-deploy-trigger{width:40px;height:40px;min-width:40px;min-height:40px;padding:0}}
      @media print{dialog#wayon-targeted-dialog[open],dialog#wayon-targeted-dialog fieldset,dialog#wayon-targeted-dialog .td-actions,dialog#wayon-targeted-dialog pre#wayon-targeted-result{background:#FFFFFF!important;color:#000000!important;border-color:#CBD5E1!important;box-shadow:none!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}}
    `;
    (document.head || document.documentElement).append(style);
  }

  const tdSvg = p => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  const targetIcon = tdSvg('<circle cx="12" cy="12" r="8" fill="currentColor" fill-opacity=".09"/><circle cx="12" cy="12" r="2.6" fill="currentColor" fill-opacity=".22"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>');
  const closeIcon = tdSvg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>');
  const previewIcon = tdSvg('<path d="M2.5 12s3.8-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.8 6.5-9.5 6.5S2.5 12 2.5 12Z" fill="currentColor" fill-opacity=".22"/><circle cx="12" cy="12" r="2.8" fill="currentColor"/>');
  const deployIcon = tdSvg('<path d="M21 3 10 14"/><path d="M21 3l-7 18-4-7-7-4z" fill="currentColor" fill-opacity=".14"/>');
  const confirmWarnIcon = tdSvg('<path d="M12 3.5 21 19.5H3z" fill="currentColor" fill-opacity=".18"/><path d="M12 9.5v4.5M12 16.8h.01"/>');
  const checkIcon = tdSvg('<circle cx="12" cy="12" r="9" fill="var(--wayon-skin-ok,#15803D)" fill-opacity=".15" stroke="var(--wayon-skin-ok,#15803D)"/><path d="M8.5 12.2l2.4 2.4 4.8-5" stroke="var(--wayon-skin-ok,#15803D)"/>');
  const warnIcon = tdSvg('<path d="M12 3.5 21 19.5H3z" fill="var(--wayon-skin-warn,#B45309)" fill-opacity=".16" stroke="var(--wayon-skin-warn,#B45309)"/><path d="M12 9.5v4.5M12 16.8h.01" stroke="var(--wayon-skin-warn,#B45309)"/>');
  const errIcon = tdSvg('<circle cx="12" cy="12" r="9" fill="var(--wayon-skin-bad,#DC2626)" fill-opacity=".15" stroke="var(--wayon-skin-bad,#DC2626)"/><path d="M9 9l6 6M15 9l-6 6" stroke="var(--wayon-skin-bad,#DC2626)"/>');
  const spinDotIcon = tdSvg('<circle cx="12" cy="12" r="8" fill="var(--wayon-skin-accent,#181C24)" fill-opacity=".14" stroke="var(--wayon-skin-accent,#181C24)"/><path d="M12 7.5v4.5l3 2" stroke="var(--wayon-skin-accent,#181C24)"/>');
  const openBtn = document.createElement('button');
  openBtn.type = 'button';
  openBtn.id = 'targeted-deploy-open';
  openBtn.className = 'workflow-icon targeted-deploy-trigger';
  openBtn.hidden = true;
  openBtn.title = '定向补发';
  openBtn.setAttribute('aria-label', '定向补发');
  openBtn.setAttribute('data-tip', '定向补发');
  openBtn.innerHTML = targetIcon;

  const dialog = document.createElement('dialog');
  dialog.id = 'wayon-targeted-dialog';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'wayon-targeted-title');

  const header = document.createElement('div');
  header.className = 'td-header';
  const title = document.createElement('h1');
  title.id = 'wayon-targeted-title';
  title.textContent = '定向补发';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'td-close';
  closeBtn.title = '关闭';
  closeBtn.setAttribute('aria-label', '关闭');
  closeBtn.setAttribute('data-tip', '关闭');
  closeBtn.innerHTML = closeIcon;
  closeBtn.onclick = () => dialog.close();
  const titleWrap = document.createElement('div');
  titleWrap.className = 'td-title-wrap';
  const titleBadge = document.createElement('span');
  titleBadge.className = 'td-title-badge';
  titleBadge.setAttribute('aria-hidden', 'true');
  titleBadge.innerHTML = targetIcon;
  titleWrap.append(titleBadge, title);
  header.append(titleWrap, closeBtn);

  const form = document.createElement('form');
  form.id = 'wayon-targeted-form';
  form.setAttribute('novalidate', '');
  form.onsubmit = event => event.preventDefault();

  const fieldset = document.createElement('fieldset');
  const legend = document.createElement('legend');
  legend.textContent = '今日学员';
  const checksBox = document.createElement('div');
  checksBox.className = 'td-checks';
  checksBox.id = 'wayon-targeted-choices';
  fieldset.append(legend, checksBox);

  const field = document.createElement('div');
  field.className = 'td-field';
  const extraLabel = document.createElement('label');
  extraLabel.setAttribute('for', 'wayon-targeted-extra');
  extraLabel.textContent = '手动输入';
  const extraHint = document.createElement('p');
  extraHint.id = 'wayon-targeted-extra-hint';
  extraHint.className = 'td-hint sr-only';
  extraHint.textContent = '输入姓名（逗号分隔），不能填 all';
  const extraInput = document.createElement('input');
  extraInput.type = 'text';
  extraInput.id = 'wayon-targeted-extra';
  extraInput.name = 'extra_students';
  extraInput.placeholder = '输入姓名（逗号分隔）';
  extraInput.setAttribute('placeholder', '输入姓名（逗号分隔）');
  extraInput.setAttribute('autocomplete', 'off');
  extraInput.setAttribute('autocorrect', 'off');
  extraInput.setAttribute('autocapitalize', 'none');
  extraInput.setAttribute('spellcheck', 'false');
  extraInput.setAttribute('enterkeyhint', 'done');
  extraInput.setAttribute('aria-describedby', 'wayon-targeted-extra-hint wayon-targeted-error');
  field.append(extraLabel, extraHint, extraInput);

  const errMsg = document.createElement('p');
  errMsg.id = 'wayon-targeted-error';
  errMsg.className = 'td-error is-empty';
  errMsg.setAttribute('role', 'status');
  errMsg.setAttribute('aria-live', 'polite');

  const actions = document.createElement('div');
  actions.className = 'td-actions';
  const setTdBtnContent = (btn, iconHtml, labelText) => {
    const ico = document.createElement('span');
    ico.className = 'td-btn-ico';
    ico.setAttribute('aria-hidden', 'true');
    ico.innerHTML = iconHtml;
    const lbl = document.createElement('span');
    lbl.textContent = labelText;
    btn.replaceChildren(ico, lbl);
  };
  const previewBtn = document.createElement('button');
  previewBtn.type = 'button';
  previewBtn.id = 'wayon-targeted-preview';
  previewBtn.className = 'td-btn primary';
  setTdBtnContent(previewBtn, previewIcon, '预演');
  previewBtn.setAttribute('aria-label', '只读预演');
  previewBtn.setAttribute('data-tip', '只读预演');
  const deployBtn = document.createElement('button');
  deployBtn.type = 'button';
  deployBtn.id = 'wayon-targeted-deploy';
  deployBtn.className = 'td-btn';
  setTdBtnContent(deployBtn, deployIcon, '补发');
  deployBtn.setAttribute('aria-label', '正式补发');
  deployBtn.setAttribute('data-tip', '正式补发');
  const actionDiv = document.createElement('span');
  actionDiv.className = 'td-divider';
  actionDiv.setAttribute('aria-hidden', 'true');
  actions.append(previewBtn, actionDiv, deployBtn);

  const confirmBox = document.createElement('div');
  confirmBox.id = 'wayon-targeted-confirm';
  confirmBox.className = 'td-confirm';
  confirmBox.hidden = true;
  const confirmText = document.createElement('p');
  confirmText.id = 'wayon-targeted-confirm-text';
  confirmText.className = 'td-confirm-text';
  const confirmRow = document.createElement('div');
  confirmRow.className = 'td-confirm-row';
  const confirmGo = document.createElement('button');
  confirmGo.type = 'button';
  confirmGo.id = 'wayon-targeted-confirm-go';
  confirmGo.className = 'td-btn danger';
  setTdBtnContent(confirmGo, confirmWarnIcon, '确认');
  confirmGo.setAttribute('aria-label', '确认正式补发');
  const confirmCancel = document.createElement('button');
  confirmCancel.type = 'button';
  confirmCancel.id = 'wayon-targeted-confirm-cancel';
  confirmCancel.className = 'td-btn';
  const confirmCancelLabel = document.createElement('span');
  confirmCancelLabel.textContent = '取消';
  confirmCancel.append(confirmCancelLabel);
  confirmRow.append(confirmGo, confirmCancel);
  confirmBox.append(confirmText, confirmRow);

  form.append(fieldset, field, errMsg, actions, confirmBox);

  const progress = document.createElement('progress');
  progress.id = 'wayon-targeted-progress';
  progress.hidden = true;
  const statusEl = document.createElement('p');
  statusEl.id = 'wayon-targeted-status';
  statusEl.className = 'td-status';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');
  const resultPre = document.createElement('pre');
  resultPre.id = 'wayon-targeted-result';
  resultPre.hidden = true;

  dialog.append(header, form, progress, statusEl, resultPre);
  document.body.append(dialog);

  // Fallback light-dismiss only for browsers lacking <dialog closedby>.
  if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
    const outside = event => {
      const r = dialog.getBoundingClientRect();
      return event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', event => { pressedOutside = outside(event); });
    dialog.addEventListener('pointerup', event => { if (pressedOutside && outside(event)) dialog.close(); });
  }
  let lastTrigger = null;
  dialog.addEventListener('close', () => {
    dialog.returnValue = '';
    confirmBox.hidden = true;
    const target = lastTrigger;
    lastTrigger = null;
    if (target && target.isConnected && typeof target.focus === 'function') {
      try { target.focus({ preventScroll: true }); } catch { try { target.focus(); } catch {} }
    }
  });

  const cleanStudentLabel = raw => {
    const shown = globalThis.wayonDisplayName?.(raw);
    const val = typeof shown === 'string' && shown.trim() ? shown.trim() : String(raw || '').replace(/[【】「」\[\]]/g, '').trim();
    return val;
  };

  const todayStr = () => {
    try { return new Date(new Date().getTime() + 8 * 3600000).toISOString().slice(0, 10); }
    catch { return ''; }
  };

  const collectRoster = () => {
    const names = [];
    const seen = new Set();
    const pushName = raw => {
      const n = cleanStudentLabel(raw);
      if (!n || /[&＆/／、]/.test(n) || seen.has(n)) return;
      seen.add(n);
      names.push(n);
    };
    const data = typeof DATA !== 'undefined' ? DATA : globalThis.DATA;
    const day = (typeof today === 'string' && today) || (typeof globalThis.today === 'string' && globalThis.today) || todayStr();
    const planRows = data?._plan?.[day] || data?.[day] || [];
    for (const row of Array.isArray(planRows) ? planRows : []) {
      if (Array.isArray(row) && typeof row[0] === 'string') {
        for (const part of row[0].split(/[&＆/／、]/)) pushName(part);
      }
    }
    const assigned = data?._assigned?.[day]?.students || [];
    for (const st of Array.isArray(assigned) ? assigned : []) {
      if (st && typeof st.name === 'string') pushName(st.name);
    }
    return names;
  };

  const populateChoices = () => {
    const prev = new Set(
      [...checksBox.querySelectorAll('input[type="checkbox"]:checked')].map(el => el.value)
    );
    checksBox.replaceChildren();
    const roster = collectRoster();
    if (!roster.length) {
      const empty = document.createElement('p');
      empty.className = 'td-hint';
      empty.textContent = '暂无单人计划';
      checksBox.append(empty);
      return;
    }
    roster.forEach((name, idx) => {
      const wrap = document.createElement('div');
      wrap.className = 'td-choice';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.id = 'wayon-td-stu-' + idx;
      cb.name = 'student_choice';
      cb.value = name;
      cb.checked = prev.has(name);
      cb.addEventListener('change', clearValidation);
      const lbl = document.createElement('label');
      lbl.setAttribute('for', cb.id);
      lbl.textContent = name;
      wrap.append(cb, lbl);
      checksBox.append(wrap);
    });
  };

  function clearValidation() {
    extraInput.removeAttribute('aria-invalid');
    errMsg.textContent = '';
    errMsg.classList.add('is-empty');
  }

  function showValidation(msg, focusTarget) {
    extraInput.setAttribute('aria-invalid', 'true');
    errMsg.textContent = msg;
    errMsg.classList.remove('is-empty');
    if (focusTarget?.focus) focusTarget.focus();
  }

  extraInput.addEventListener('input', () => {
    clearValidation();
    confirmBox.hidden = true;
  });

  const selectedStudents = () => {
    const chosen = [...checksBox.querySelectorAll('input[type="checkbox"]:checked')].map(el => el.value);
    const manual = String(extraInput.value || '')
      .split(/[,，;；\n]+/)
      .map(s => s.trim())
      .filter(Boolean);
    return [...new Set([...chosen, ...manual])];
  };

  const client = () => globalThis.wayonSupabaseClient?.client || null;
  let running = false;
  let activeRequestId = null;

  const setRunning = busy => {
    running = busy;
    previewBtn.disabled = busy;
    deployBtn.disabled = busy;
    confirmGo.disabled = busy;
    progress.hidden = !busy;
  };

  const renderRequestState = req => {
    if (!req) return;
    const modeLabel = req.dry_run ? '只读预演' : '正式补布置';
    const iconMap = {
      requested: spinDotIcon,
      running: spinDotIcon,
      succeeded: checkIcon,
      failed: warnIcon,
      dispatch_failed: errIcon,
    };
    const stateMap = {
      requested: `已发送${modeLabel}请求，等待 GitHub Actions 启动（目标：${req.students}）…`,
      running: `GitHub Actions 正在执行${modeLabel}（目标：${req.students}）…`,
      succeeded: `${modeLabel}完成（目标：${req.students}）`,
      failed: `${modeLabel}未全部通过（目标：${req.students}）`,
      dispatch_failed: `未能启动 GitHub Actions（${req.error_code || 'DISPATCH_DENIED'}）`,
    };
    statusEl.textContent = '';
    if (iconMap[req.state]) {
      const icoSpan = document.createElement('span');
      icoSpan.innerHTML = iconMap[req.state];
      icoSpan.setAttribute('aria-hidden', 'true');
      icoSpan.style.display = 'inline-flex';
      statusEl.append(icoSpan);
    }
    const msgSpan = document.createElement('span');
    msgSpan.textContent = stateMap[req.state] || `状态：${req.state}`;
    statusEl.append(msgSpan);
    if (typeof req.summary_md === 'string' && req.summary_md.trim()) {
      resultPre.textContent = req.summary_md.trim();
      resultPre.hidden = false;
    } else {
      resultPre.hidden = true;
      resultPre.textContent = '';
    }
  };

  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  async function pollRequest(requestId, wasRealDeploy) {
    const c = client();
    if (!c) return;
    const deadline = Date.now() + 8 * 60 * 1000;
    while (Date.now() < deadline) {
      const {data, error} = await c.rpc('wayon_targeted_deploy_status', {p_request: requestId});
      if (error) throw error;
      const req = data?.request;
      if (req) {
        renderRequestState(req);
        if (['succeeded', 'failed', 'dispatch_failed'].includes(req.state)) {
          if (req.state === 'succeeded' && wasRealDeploy) {
            try { globalThis.wayonRefreshAPI?.reloadPublished?.(); } catch {}
            window.dispatchEvent(new Event('wayon-refresh-published'));
          }
          return;
        }
      }
      await pause(document.visibilityState === 'hidden' ? 8000 : 3500);
    }
    statusEl.textContent = '后台仍在运行中；可稍后在 GitHub Actions 或重新打开此窗口查看结果。';
  }

  async function submitTargeted(dryRun) {
    if (running) return;
    const names = selectedStudents();
    if (!names.length) {
      const firstCb = checksBox.querySelector('input[type="checkbox"]');
      showValidation('请至少勾选或输入 1 位学员姓名。', firstCb || extraInput);
      return;
    }
    if (names.some(n => n.toLowerCase() === 'all')) {
      showValidation('此处仅用于指定学员补发，不能填 all。', extraInput);
      return;
    }
    const c = client();
    if (!c) {
      showValidation('云端连接尚未就绪，请先登录管理员账号。', closeBtn);
      return;
    }
    confirmBox.hidden = true;
    clearValidation();
    setRunning(true);
    resultPre.hidden = true;
    resultPre.textContent = '';
    statusEl.textContent = dryRun ? '正在提交只读预演请求…' : '正在提交正式补布置请求…';
    const reqId = (globalThis.crypto?.randomUUID && globalThis.crypto.randomUUID()) || undefined;
    try {
      const {data, error} = await c.rpc('wayon_request_targeted_deploy', {
        p_students: names.join(', '),
        p_dry_run: Boolean(dryRun),
        p_request: reqId || null,
      });
      if (error) {
        statusEl.textContent = '提交失败：' + (error.message || '请确认已执行最新数据库迁移与管理员权限');
        return;
      }
      if (data?.busy) {
        activeRequestId = data.request_id || null;
        statusEl.textContent = `已有定向任务正在运行（${data.students || ''}），正在同步其进度…`;
        if (activeRequestId) await pollRequest(activeRequestId, !data.dry_run);
        return;
      }
      if (data?.cooldown) {
        statusEl.textContent = '刚刚完成一次请求，请间隔 15 秒后再试。';
        return;
      }
      activeRequestId = data?.request_id || reqId || null;
      if (!activeRequestId) {
        statusEl.textContent = '未取得请求编号，请查看 GitHub Actions。';
        return;
      }
      renderRequestState({state: data?.state || 'requested', students: names.join(', '), dry_run: Boolean(dryRun)});
      await pollRequest(activeRequestId, !dryRun);
    } catch (err) {
      statusEl.textContent = '状态查询中断：' + (err?.message || '请稍后重试');
    } finally {
      setRunning(false);
    }
  }

  previewBtn.onclick = () => {
    confirmBox.hidden = true;
    void submitTargeted(true);
  };
  deployBtn.onclick = () => {
    const names = selectedStudents();
    if (!names.length) {
      const firstCb = checksBox.querySelector('input[type="checkbox"]');
      showValidation('请至少勾选或输入 1 位学员姓名。', firstCb || extraInput);
      return;
    }
    if (names.some(n => n.toLowerCase() === 'all')) {
      showValidation('此处仅用于指定学员补发，不能填 all。', extraInput);
      return;
    }
    clearValidation();
    confirmText.textContent = `确认补发：${names.join('、')}？`;
    confirmBox.hidden = false;
    confirmCancel.focus();
  };
  confirmCancel.onclick = () => {
    confirmBox.hidden = true;
    deployBtn.focus();
  };
  confirmGo.onclick = () => void submitTargeted(false);

  openBtn.onclick = async () => {
    populateChoices();
    clearValidation();
    confirmBox.hidden = true;
    const ae = document.activeElement;
    lastTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : openBtn;
    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
    const firstCb = checksBox.querySelector('input[type="checkbox"]');
    if (firstCb?.focus) firstCb.focus();
    else extraInput.focus();
    try {
      const c = client();
      if (c && !running) {
        const {data} = await c.rpc('wayon_targeted_deploy_status', {p_request: activeRequestId});
        if (data?.request) renderRequestState(data.request);
      }
    } catch {}
  };

  let ownerCheckSeq = 0;
  async function syncOwnerVisibility() {
    const seq = ++ownerCheckSeq;
    const c = client();
    if (!c || globalThis.wayonRefreshAPI?.enabled !== true) {
      openBtn.hidden = true;
      return;
    }
    try {
      const {data: sess} = await c.auth.getSession();
      const uid = sess?.session?.user?.id;
      if (!uid || seq !== ownerCheckSeq) { openBtn.hidden = true; return; }
      const {data: owners, error: ownErr} = await c.from('wayon_owner').select('user_id');
      if (seq !== ownerCheckSeq) return;
      if (ownErr || !Array.isArray(owners) || owners.length !== 1 || owners[0].user_id !== uid) {
        openBtn.hidden = true;
        return;
      }
      const {data: st, error: stErr} = await c.rpc('wayon_targeted_deploy_status', {p_request: null});
      if (seq !== ownerCheckSeq) return;
      if (stErr || st?.enabled !== true) {
        openBtn.hidden = true;
        return;
      }
      openBtn.hidden = false;
    } catch {
      if (seq === ownerCheckSeq) openBtn.hidden = true;
    }
  }

  const mountButton = () => {
    if (openBtn.isConnected && openBtn.parentNode?.id === 'workflow-tools') return;
    const tools = document.getElementById('workflow-tools');
    if (tools && openBtn.parentNode !== tools) {
      tools.prepend(openBtn);
    }
  };
  new MutationObserver(mountButton).observe(document.body, {childList: true, subtree: true});
  mountButton();
  window.addEventListener('wayon-refresh-ready', () => { void syncOwnerVisibility(); });
  void syncOwnerVisibility();
})();
