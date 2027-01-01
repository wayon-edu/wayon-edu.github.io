// Presentation only. Existing room/seat handlers and cloud identities stay intact.
(() => {
  if (typeof document === 'undefined' || document.getElementById('wayon-room-layout')) return;
  const style = document.createElement('style');
  style.id = 'wayon-room-layout';
  style.textContent = `
  /* Parent workbench integration: full-width flush classroom frame, no sidebar height override. */
  .wayon-workbench:has(#classroom-frame) #list{columns:1;max-width:none!important}
  .wayon-workbench:has(#classroom-frame) .main-content{max-width:none!important;padding-bottom:18px!important}
  body.wayon-workbench .app-layout #classroom-frame{display:block;width:100%!important;max-width:none!important;height:var(--room-frame-height,calc(100dvh - 116px))!important;min-height:0!important;border:0!important;border-radius:var(--wayon-r-panel,24px)!important;background:transparent!important;box-shadow:none!important}
  @media(max-width:1023px){.wayon-workbench:has(#classroom-frame) #list>div:has(>a[target="_blank"]){min-height:44px!important}.wayon-workbench .sidebar #workflow-tools{position:absolute;left:14px;top:calc(100% + 8px);flex-direction:row!important;gap:4px!important;margin:0!important;z-index:4}}

  /* Apple Cupertino · Liquid Glass tokens scoped strictly to the rooms page (never pollutes parent :root). */
  html.wayon-room-root,body.wayon-room{
    --rm-sans:-apple-system,BlinkMacSystemFont,"SF Pro Display","SF Pro Text","PingFang SC","Hiragino Sans GB","Helvetica Neue",sans-serif;
    --rm-canvas-light:#F5F5F7;--rm-canvas-dark:#000000;
    --rm-surface-light:#FFFFFF;--rm-surface-dark:#1C1C1E;
    --rm-elevated-light:#FFFFFF;--rm-elevated-dark:#242426;
    --rm-fg-light:#1D1D1F;--rm-fg-dark:#F5F5F7;
    --rm-fg2-light:#6E6E73;--rm-fg2-dark:#98989D;
    --rm-fg3-light:#86868B;--rm-fg3-dark:#6E6E73;
    --rm-ink-light:#18181B;--rm-ink-dark:#F5F5F7;
    --rm-ink-hover-light:#27272A;--rm-ink-hover-dark:#E5E5EA;
    --rm-ink-fg-light:#FFFFFF;--rm-ink-fg-dark:#18181B;
    --rm-accent-light:#0071E3;--rm-accent-dark:#2997FF;
    --rm-accent-hover-light:#0077ED;--rm-accent-hover-dark:#4CA8FF;
    --rm-accent-sub-light:rgba(0,113,227,.08);--rm-accent-sub-dark:rgba(41,151,255,.15);
    --wayon-r-panel:24px;--wayon-r-card:18px;--wayon-r-inner:12px;--wayon-r-pill:999px;
    --rm-hairline-light:rgba(29,29,31,.09);--rm-hairline-dark:rgba(255,255,255,.12);
    --rm-hairline-soft-light:rgba(29,29,31,.05);--rm-hairline-soft-dark:rgba(255,255,255,.065);
    --rm-card-rim-light:rgba(255,255,255,.96);--rm-card-rim-dark:rgba(255,255,255,.12);
    --rm-ring-light:rgba(0,0,0,.045);--rm-ring-dark:rgba(255,255,255,.09);
    --rm-shadow1-light:rgba(0,0,0,.05);--rm-shadow1-dark:rgba(0,0,0,.52);
    --rm-shadow2-light:rgba(0,0,0,.025);--rm-shadow2-dark:rgba(0,0,0,.36);
    --rm-shadow-hover-light:rgba(0,0,0,.11);--rm-shadow-hover-dark:rgba(0,0,0,.72);
    --rm-seg-track-light:rgba(118,118,128,.12);--rm-seg-track-dark:rgba(118,118,128,.28);
    --rm-seg-inset-light:rgba(0,0,0,.065);--rm-seg-inset-dark:rgba(0,0,0,.48);
    --rm-seg-lip-light:rgba(255,255,255,.78);--rm-seg-lip-dark:rgba(255,255,255,.08);
    --rm-thumb-top-light:#FFFFFF;--rm-thumb-top-dark:rgba(99,99,102,.92);
    --rm-thumb-bot-light:#FAFAFC;--rm-thumb-bot-dark:rgba(72,72,74,.84);
    --rm-thumb-rim-light:#FFFFFF;--rm-thumb-rim-dark:rgba(255,255,255,.22);
    --rm-thumb-shadow-light:rgba(0,0,0,.10);--rm-thumb-shadow-dark:rgba(0,0,0,.46);
    --rm-glass-top-light:rgba(255,255,255,.92);--rm-glass-top-dark:rgba(42,42,46,.90);
    --rm-glass-bot-light:rgba(248,249,252,.86);--rm-glass-bot-dark:rgba(28,28,30,.88);
    --rm-ok-bg-light:rgba(52,199,89,.13);--rm-ok-bg-dark:rgba(48,209,88,.18);
    --rm-ok-fg-light:#1B7F37;--rm-ok-fg-dark:#32D74B;
    --rm-ok-border-light:rgba(27,127,55,.24);--rm-ok-border-dark:rgba(50,215,75,.30);
    --rm-pre-bg-light:rgba(0,113,227,.065);--rm-pre-bg-dark:rgba(41,151,255,.12);
    --rm-pre-border-light:rgba(0,113,227,.52);--rm-pre-border-dark:rgba(41,151,255,.58);
    --rm-danger-bg-light:rgba(255,59,48,.12);--rm-danger-bg-dark:rgba(255,69,58,.22);
    --rm-danger-fg-light:#D70015;--rm-danger-fg-dark:#FF6961;
    --rm-now-light:#FF3B30;--rm-now-dark:#FF453A;
    --rm-edit-light:#B85D00;--rm-edit-dark:#FF9F0A;
    --rm-hall-band-light:rgba(118,118,128,.04);--rm-hall-band-dark:rgba(255,255,255,.03);
    --rm-off-stripe-light:rgba(118,118,128,.055);--rm-off-stripe-dark:rgba(255,255,255,.045);
    --rm-sb-thumb-light:rgba(29,29,31,.24);--rm-sb-thumb-dark:rgba(245,245,247,.28);
    /* Harmonious Apple Calendar semantic pastels (WCAG AA/AAA text contrast in both modes) */
    --rm-t1-bg-light:rgba(0,113,227,.105);--rm-t1-bg-dark:rgba(41,151,255,.18);
    --rm-t1-bar-light:#0071E3;--rm-t1-bar-dark:#2997FF;
    --rm-t1-fg-light:#004A9E;--rm-t1-fg-dark:#8AC8FF;
    --rm-t2-bg-light:rgba(88,86,214,.11);--rm-t2-bg-dark:rgba(94,92,230,.22);
    --rm-t2-bar-light:#5856D6;--rm-t2-bar-dark:#7D7AFF;
    --rm-t2-fg-light:#3C3AA6;--rm-t2-fg-dark:#BEBDFE;
    --rm-t3-bg-light:rgba(48,176,199,.125);--rm-t3-bg-dark:rgba(64,200,224,.19);
    --rm-t3-bar-light:#1EA4BC;--rm-t3-bar-dark:#40C8E0;
    --rm-t3-fg-light:#0B6475;--rm-t3-fg-dark:#8BE4F4;
    --rm-t4-bg-light:rgba(255,149,0,.12);--rm-t4-bg-dark:rgba(255,159,10,.19);
    --rm-t4-bar-light:#E08600;--rm-t4-bar-dark:#FF9F0A;
    --rm-t4-fg-light:#8C4F00;--rm-t4-fg-dark:#FFCA6B;
    --rm-t5-bg-light:rgba(118,118,128,.105);--rm-t5-bg-dark:rgba(142,142,147,.19);
    --rm-t5-bar-light:#8E8E93;--rm-t5-bar-dark:#98989D;
    --rm-t5-fg-light:#48484A;--rm-t5-fg-dark:#D1D1D6;

    /* Base light resolved tokens (fallback for browsers without light-dark()) */
    --rm-canvas:var(--rm-canvas-light);--rm-surface:var(--rm-surface-light);--rm-elevated:var(--rm-elevated-light);
    --rm-fg:var(--rm-fg-light);--rm-fg2:var(--rm-fg2-light);--rm-fg3:var(--rm-fg3-light);
    --wayon-ink:var(--rm-ink-light);--wayon-ink-hover:var(--rm-ink-hover-light);--wayon-ink-fg:var(--rm-ink-fg-light);
    --rm-accent:var(--rm-accent-light);--rm-accent-hover:var(--rm-accent-hover-light);--rm-accent-sub:var(--rm-accent-sub-light);
    --rm-hairline:var(--rm-hairline-light);--rm-hairline-soft:var(--rm-hairline-soft-light);
    --rm-card-rim:var(--rm-card-rim-light);--rm-ring:var(--rm-ring-light);
    --rm-shadow1:var(--rm-shadow1-light);--rm-shadow2:var(--rm-shadow2-light);--rm-shadow-hover:var(--rm-shadow-hover-light);
    --rm-seg-track:var(--rm-seg-track-light);--rm-seg-inset:var(--rm-seg-inset-light);--rm-seg-lip:var(--rm-seg-lip-light);
    --rm-thumb-top:var(--rm-thumb-top-light);--rm-thumb-bot:var(--rm-thumb-bot-light);--rm-thumb-rim:var(--rm-thumb-rim-light);--rm-thumb-shadow:var(--rm-thumb-shadow-light);
    --rm-glass-top:var(--rm-glass-top-light);--rm-glass-bot:var(--rm-glass-bot-light);
    --rm-ok-bg:var(--rm-ok-bg-light);--rm-ok-fg:var(--rm-ok-fg-light);--rm-ok-border:var(--rm-ok-border-light);
    --rm-pre-bg:var(--rm-pre-bg-light);--rm-pre-border:var(--rm-pre-border-light);
    --rm-danger-bg:var(--rm-danger-bg-light);--rm-danger-fg:var(--rm-danger-fg-light);
    --rm-now:var(--rm-now-light);--rm-edit:var(--rm-edit-light);
    --rm-hall-band:var(--rm-hall-band-light);--rm-off-stripe:var(--rm-off-stripe-light);--rm-sb-thumb:var(--rm-sb-thumb-light);
    --t1:var(--rm-t1-bg-light);--t1b:var(--rm-t1-bar-light);--t1fg:var(--rm-t1-fg-light);
    --t2:var(--rm-t2-bg-light);--t2b:var(--rm-t2-bar-light);--t2fg:var(--rm-t2-fg-light);
    --t3:var(--rm-t3-bg-light);--t3b:var(--rm-t3-bar-light);--t3fg:var(--rm-t3-fg-light);
    --t4:var(--rm-t4-bg-light);--t4b:var(--rm-t4-bar-light);--t4fg:var(--rm-t4-fg-light);
    --t5:var(--rm-t5-bg-light);--t5b:var(--rm-t5-bar-light);--t5fg:var(--rm-t5-fg-light);

    /* Bridge legacy ROOM_PAGE_TEMPLATE variables to the Apple palette */
    --bg:var(--rm-canvas);--card:var(--rm-surface);--fg:var(--rm-fg);--fg-secondary:var(--rm-fg2);--muted:var(--rm-fg2);
    --line:var(--rm-hairline);--line-strong:var(--rm-hairline);--accent:var(--rm-accent);--accent-subtle:var(--rm-accent-sub);
    --code-bg:var(--rm-canvas);--bad:var(--rm-now);--bad-dark:var(--rm-danger-fg);--bad-bg:var(--rm-danger-bg);
    --done-dark:var(--rm-ok-fg);--done-bg:var(--rm-ok-bg);--edit:var(--rm-edit);--hall:var(--rm-ok-bg);--hallb:var(--rm-ok-border);
  }
  html.wayon-room-root{
    color-scheme:light dark;
    accent-color:var(--rm-accent);
    scrollbar-color:var(--rm-sb-thumb) transparent;
  }
  html.wayon-room-root[data-theme="dark"],
  html.wayon-room-root:has(> head > meta[name="color-scheme"][content="dark"]){color-scheme:dark}
  html.wayon-room-root[data-theme="light"],
  html.wayon-room-root:has(> head > meta[name="color-scheme"][content="light"]){color-scheme:light}

  @media (prefers-color-scheme: dark){
    html.wayon-room-root:not([data-theme="light"]):not(:has(> head > meta[name="color-scheme"][content="light"])),
    html.wayon-room-root:not([data-theme="light"]):not(:has(> head > meta[name="color-scheme"][content="light"])) body.wayon-room{
      --rm-canvas:var(--rm-canvas-dark);--rm-surface:var(--rm-surface-dark);--rm-elevated:var(--rm-elevated-dark);
      --rm-fg:var(--rm-fg-dark);--rm-fg2:var(--rm-fg2-dark);--rm-fg3:var(--rm-fg3-dark);
      --wayon-ink:var(--rm-ink-dark);--wayon-ink-hover:var(--rm-ink-hover-dark);--wayon-ink-fg:var(--rm-ink-fg-dark);
      --rm-accent:var(--rm-accent-dark);--rm-accent-hover:var(--rm-accent-hover-dark);--rm-accent-sub:var(--rm-accent-sub-dark);
      --rm-hairline:var(--rm-hairline-dark);--rm-hairline-soft:var(--rm-hairline-soft-dark);
      --rm-card-rim:var(--rm-card-rim-dark);--rm-ring:var(--rm-ring-dark);
      --rm-shadow1:var(--rm-shadow1-dark);--rm-shadow2:var(--rm-shadow2-dark);--rm-shadow-hover:var(--rm-shadow-hover-dark);
      --rm-seg-track:var(--rm-seg-track-dark);--rm-seg-inset:var(--rm-seg-inset-dark);--rm-seg-lip:var(--rm-seg-lip-dark);
      --rm-thumb-top:var(--rm-thumb-top-dark);--rm-thumb-bot:var(--rm-thumb-bot-dark);--rm-thumb-rim:var(--rm-thumb-rim-dark);--rm-thumb-shadow:var(--rm-thumb-shadow-dark);
      --rm-glass-top:var(--rm-glass-top-dark);--rm-glass-bot:var(--rm-glass-bot-dark);
      --rm-ok-bg:var(--rm-ok-bg-dark);--rm-ok-fg:var(--rm-ok-fg-dark);--rm-ok-border:var(--rm-ok-border-dark);
      --rm-pre-bg:var(--rm-pre-bg-dark);--rm-pre-border:var(--rm-pre-border-dark);
      --rm-danger-bg:var(--rm-danger-bg-dark);--rm-danger-fg:var(--rm-danger-fg-dark);
      --rm-now:var(--rm-now-dark);--rm-edit:var(--rm-edit-dark);
      --rm-hall-band:var(--rm-hall-band-dark);--rm-off-stripe:var(--rm-off-stripe-dark);--rm-sb-thumb:var(--rm-sb-thumb-dark);
      --t1:var(--rm-t1-bg-dark);--t1b:var(--rm-t1-bar-dark);--t1fg:var(--rm-t1-fg-dark);
      --t2:var(--rm-t2-bg-dark);--t2b:var(--rm-t2-bar-dark);--t2fg:var(--rm-t2-fg-dark);
      --t3:var(--rm-t3-bg-dark);--t3b:var(--rm-t3-bar-dark);--t3fg:var(--rm-t3-fg-dark);
      --t4:var(--rm-t4-bg-dark);--t4b:var(--rm-t4-bar-dark);--t4fg:var(--rm-t4-fg-dark);
      --t5:var(--rm-t5-bg-dark);--t5b:var(--rm-t5-bar-dark);--t5fg:var(--rm-t5-fg-dark);
    }
  }
  html.wayon-room-root[data-theme="dark"],
  html.wayon-room-root[data-theme="dark"] body.wayon-room,
  html.wayon-room-root:has(> head > meta[name="color-scheme"][content="dark"]),
  html.wayon-room-root:has(> head > meta[name="color-scheme"][content="dark"]) body.wayon-room{
    --rm-canvas:var(--rm-canvas-dark);--rm-surface:var(--rm-surface-dark);--rm-elevated:var(--rm-elevated-dark);
    --rm-fg:var(--rm-fg-dark);--rm-fg2:var(--rm-fg2-dark);--rm-fg3:var(--rm-fg3-dark);
    --wayon-ink:var(--rm-ink-dark);--wayon-ink-hover:var(--rm-ink-hover-dark);--wayon-ink-fg:var(--rm-ink-fg-dark);
    --rm-accent:var(--rm-accent-dark);--rm-accent-hover:var(--rm-accent-hover-dark);--rm-accent-sub:var(--rm-accent-sub-dark);
    --rm-hairline:var(--rm-hairline-dark);--rm-hairline-soft:var(--rm-hairline-soft-dark);
    --rm-card-rim:var(--rm-card-rim-dark);--rm-ring:var(--rm-ring-dark);
    --rm-shadow1:var(--rm-shadow1-dark);--rm-shadow2:var(--rm-shadow2-dark);--rm-shadow-hover:var(--rm-shadow-hover-dark);
    --rm-seg-track:var(--rm-seg-track-dark);--rm-seg-inset:var(--rm-seg-inset-dark);--rm-seg-lip:var(--rm-seg-lip-dark);
    --rm-thumb-top:var(--rm-thumb-top-dark);--rm-thumb-bot:var(--rm-thumb-bot-dark);--rm-thumb-rim:var(--rm-thumb-rim-dark);--rm-thumb-shadow:var(--rm-thumb-shadow-dark);
    --rm-glass-top:var(--rm-glass-top-dark);--rm-glass-bot:var(--rm-glass-bot-dark);
    --rm-ok-bg:var(--rm-ok-bg-dark);--rm-ok-fg:var(--rm-ok-fg-dark);--rm-ok-border:var(--rm-ok-border-dark);
    --rm-pre-bg:var(--rm-pre-bg-dark);--rm-pre-border:var(--rm-pre-border-dark);
    --rm-danger-bg:var(--rm-danger-bg-dark);--rm-danger-fg:var(--rm-danger-fg-dark);
    --rm-now:var(--rm-now-dark);--rm-edit:var(--rm-edit-dark);
    --rm-hall-band:var(--rm-hall-band-dark);--rm-off-stripe:var(--rm-off-stripe-dark);--rm-sb-thumb:var(--rm-sb-thumb-dark);
    --t1:var(--rm-t1-bg-dark);--t1b:var(--rm-t1-bar-dark);--t1fg:var(--rm-t1-fg-dark);
    --t2:var(--rm-t2-bg-dark);--t2b:var(--rm-t2-bar-dark);--t2fg:var(--rm-t2-fg-dark);
    --t3:var(--rm-t3-bg-dark);--t3b:var(--rm-t3-bar-dark);--t3fg:var(--rm-t3-fg-dark);
    --t4:var(--rm-t4-bg-dark);--t4b:var(--rm-t4-bar-dark);--t4fg:var(--rm-t4-fg-dark);
    --t5:var(--rm-t5-bg-dark);--t5b:var(--rm-t5-bar-dark);--t5fg:var(--rm-t5-fg-dark);
  }
  @supports (color: light-dark(white, black)){
    html.wayon-room-root,html.wayon-room-root body.wayon-room{
      --rm-canvas:light-dark(var(--rm-canvas-light),var(--rm-canvas-dark));
      --rm-surface:light-dark(var(--rm-surface-light),var(--rm-surface-dark));
      --rm-elevated:light-dark(var(--rm-elevated-light),var(--rm-elevated-dark));
      --rm-fg:light-dark(var(--rm-fg-light),var(--rm-fg-dark));
      --rm-fg2:light-dark(var(--rm-fg2-light),var(--rm-fg2-dark));
      --rm-fg3:light-dark(var(--rm-fg3-light),var(--rm-fg3-dark));
      --wayon-ink:light-dark(var(--rm-ink-light),var(--rm-ink-dark));
      --wayon-ink-hover:light-dark(var(--rm-ink-hover-light),var(--rm-ink-hover-dark));
      --wayon-ink-fg:light-dark(var(--rm-ink-fg-light),var(--rm-ink-fg-dark));
      --rm-accent:light-dark(var(--rm-accent-light),var(--rm-accent-dark));
      --rm-accent-hover:light-dark(var(--rm-accent-hover-light),var(--rm-accent-hover-dark));
      --rm-accent-sub:light-dark(var(--rm-accent-sub-light),var(--rm-accent-sub-dark));
      --rm-hairline:light-dark(var(--rm-hairline-light),var(--rm-hairline-dark));
      --rm-hairline-soft:light-dark(var(--rm-hairline-soft-light),var(--rm-hairline-soft-dark));
      --rm-card-rim:light-dark(var(--rm-card-rim-light),var(--rm-card-rim-dark));
      --rm-ring:light-dark(var(--rm-ring-light),var(--rm-ring-dark));
      --rm-shadow1:light-dark(var(--rm-shadow1-light),var(--rm-shadow1-dark));
      --rm-shadow2:light-dark(var(--rm-shadow2-light),var(--rm-shadow2-dark));
      --rm-shadow-hover:light-dark(var(--rm-shadow-hover-light),var(--rm-shadow-hover-dark));
      --rm-seg-track:light-dark(var(--rm-seg-track-light),var(--rm-seg-track-dark));
      --rm-seg-inset:light-dark(var(--rm-seg-inset-light),var(--rm-seg-inset-dark));
      --rm-seg-lip:light-dark(var(--rm-seg-lip-light),var(--rm-seg-lip-dark));
      --rm-thumb-top:light-dark(var(--rm-thumb-top-light),var(--rm-thumb-top-dark));
      --rm-thumb-bot:light-dark(var(--rm-thumb-bot-light),var(--rm-thumb-bot-dark));
      --rm-thumb-rim:light-dark(var(--rm-thumb-rim-light),var(--rm-thumb-rim-dark));
      --rm-thumb-shadow:light-dark(var(--rm-thumb-shadow-light),var(--rm-thumb-shadow-dark));
      --rm-glass-top:light-dark(var(--rm-glass-top-light),var(--rm-glass-top-dark));
      --rm-glass-bot:light-dark(var(--rm-glass-bot-light),var(--rm-glass-bot-dark));
      --rm-ok-bg:light-dark(var(--rm-ok-bg-light),var(--rm-ok-bg-dark));
      --rm-ok-fg:light-dark(var(--rm-ok-fg-light),var(--rm-ok-fg-dark));
      --rm-ok-border:light-dark(var(--rm-ok-border-light),var(--rm-ok-border-dark));
      --rm-pre-bg:light-dark(var(--rm-pre-bg-light),var(--rm-pre-bg-dark));
      --rm-pre-border:light-dark(var(--rm-pre-border-light),var(--rm-pre-border-dark));
      --rm-danger-bg:light-dark(var(--rm-danger-bg-light),var(--rm-danger-bg-dark));
      --rm-danger-fg:light-dark(var(--rm-danger-fg-light),var(--rm-danger-fg-dark));
      --rm-now:light-dark(var(--rm-now-light),var(--rm-now-dark));
      --rm-edit:light-dark(var(--rm-edit-light),var(--rm-edit-dark));
      --rm-hall-band:light-dark(var(--rm-hall-band-light),var(--rm-hall-band-dark));
      --rm-off-stripe:light-dark(var(--rm-off-stripe-light),var(--rm-off-stripe-dark));
      --rm-sb-thumb:light-dark(var(--rm-sb-thumb-light),var(--rm-sb-thumb-dark));
      --t1:light-dark(var(--rm-t1-bg-light),var(--rm-t1-bg-dark));
      --t1b:light-dark(var(--rm-t1-bar-light),var(--rm-t1-bar-dark));
      --t1fg:light-dark(var(--rm-t1-fg-light),var(--rm-t1-fg-dark));
      --t2:light-dark(var(--rm-t2-bg-light),var(--rm-t2-bg-dark));
      --t2b:light-dark(var(--rm-t2-bar-light),var(--rm-t2-bar-dark));
      --t2fg:light-dark(var(--rm-t2-fg-light),var(--rm-t2-fg-dark));
      --t3:light-dark(var(--rm-t3-bg-light),var(--rm-t3-bg-dark));
      --t3b:light-dark(var(--rm-t3-bar-light),var(--rm-t3-bar-dark));
      --t3fg:light-dark(var(--rm-t3-fg-light),var(--rm-t3-fg-dark));
      --t4:light-dark(var(--rm-t4-bg-light),var(--rm-t4-bg-dark));
      --t4b:light-dark(var(--rm-t4-bar-light),var(--rm-t4-bar-dark));
      --t4fg:light-dark(var(--rm-t4-fg-light),var(--rm-t4-fg-dark));
      --t5:light-dark(var(--rm-t5-bg-light),var(--rm-t5-bg-dark));
      --t5b:light-dark(var(--rm-t5-bar-light),var(--rm-t5-bar-dark));
      --t5fg:light-dark(var(--rm-t5-fg-light),var(--rm-t5-fg-dark));
    }
  }

  /* Base canvas & standalone vs embedded framing */
  body.wayon-room{background:var(--rm-canvas)!important;color:var(--rm-fg)!important;font-family:var(--rm-sans)!important;padding:12px 18px 14px!important;gap:8px!important;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale}
  html.wayon-room-root.is-embedded,body.wayon-room.is-embedded{background:transparent!important}
  body.wayon-room.is-embedded{padding:2px 2px 6px!important;gap:8px!important}
  .wayon-room .room-scroll-hint{display:none;font-size:12px;color:var(--rm-fg2);flex:none;margin:-2px 0 2px}
  .wayon-room.room-overflow .room-scroll-hint{display:block}
  .wayon-room .foot{font-size:11.5px;line-height:1.45;color:var(--rm-fg2);padding:2px 4px 0;flex:none}
  .wayon-room .foot:empty{display:none}
  .wayon-room .sheet{max-height:calc(100dvh - 16px);overflow-y:auto}
  `;
  document.head.append(style);

  const timelineStyle = document.createElement('style');
  timelineStyle.id = 'wayon-room-timeline';
  timelineStyle.textContent = `
  /* Ultra-slim single-row Apple Calendar micro-header (zero redundant heading or conflict-free badge). */
  .wayon-room .top{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;min-height:36px;padding:0 2px!important;border-bottom:0!important;flex:none}
  /* Keep semantic title for screen readers while freeing 100% of its vertical visual height */
  .wayon-room .top>b{position:absolute!important;clip-path:inset(50%)!important;overflow:hidden!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;border:0!important;white-space:nowrap!important}
  /* Status pill: silent when conflict-free; crisp Apple Red pill ONLY on real conflict / overflow / missing data */
  .wayon-room .top #cf,
  .wayon-room .top #booking-warning{order:1;display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 11px;border-radius:999px;font-size:12px!important;font-weight:600;line-height:1;letter-spacing:-.01em;white-space:nowrap}
  .wayon-room .top #cf.no,
  .wayon-room .top #cf.miss,
  .wayon-room .top #booking-warning{background:var(--rm-danger-bg);color:var(--rm-danger-fg)}
  .wayon-room .top #cf.ok,
  .wayon-room .top #cf:empty,
  .wayon-room .top #cf[hidden]{display:none!important}
  /* Compact inline legend inside the same single top bar */
  .wayon-room .top .legend{order:2;display:inline-flex;align-items:center;flex-wrap:wrap;gap:4px 13px!important;font-size:12px!important;line-height:1.35;color:var(--rm-fg2);padding:0;margin:0;min-height:0;flex:1 1 auto;min-width:0}
  .wayon-room .legend span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
  .wayon-room .legend i{width:8px!important;height:8px!important;border-radius:999px!important;flex:none}
  .wayon-room .legend .lg-hall-note{margin-left:0;color:var(--rm-fg2);opacity:.92}
  .wayon-room .legend .lg-hall-swatch{width:10px!important;height:10px!important;border-radius:3px!important;border:1.5px dashed var(--rm-accent);background:transparent!important;box-sizing:border-box}
  @keyframes tl-spin{to{transform:rotate(360deg)}}
  .wayon-room .top .tl-refresh,
  .wayon-room .top .tl-fullscreen{order:3;margin-left:auto;display:grid;place-items:center;width:32px;height:32px;padding:0;border-radius:999px;background:var(--rm-seg-track);border:0;color:var(--rm-fg2);text-decoration:none;cursor:pointer;flex:none;touch-action:manipulation;transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .top .tl-refresh svg,
  .wayon-room .top .tl-fullscreen svg{width:15px;height:15px;pointer-events:none}
  .wayon-room .top .tl-refresh:disabled{opacity:.58;cursor:default}
  .wayon-room .top .tl-refresh[aria-busy="true"] svg{animation:tl-spin .9s linear infinite}
  .wayon-room .top .tl-refresh+.tl-fullscreen{margin-left:0}
  .wayon-room .top .tl-summary{order:3;margin-left:auto;font-size:12px;font-weight:450;color:var(--rm-fg2);font-variant-numeric:tabular-nums;letter-spacing:-.005em;white-space:nowrap}
  .wayon-room .top :is(.tl-refresh,.tl-fullscreen)+.tl-summary{margin-left:0}
  .wayon-room .top .tl-summary:empty{display:none}
  #rm-hover-tip{position:fixed;top:0;left:0;z-index:2147483646;pointer-events:none;padding:5px 10px;border-radius:8px;font:500 12px/1.25 var(--rm-sans,sans-serif);white-space:nowrap;background:rgba(24,24,27,.92);color:#fff;box-shadow:0 8px 22px -6px rgba(0,0,0,.28);opacity:0;visibility:hidden;transition:opacity .12s ease}
  #rm-hover-tip[data-show="1"]{opacity:1;visibility:visible}
  @media(hover:none),(pointer:coarse){#rm-hover-tip{display:none!important}}

  /* Apple Cupertino physical-spring sliding segmented date control */
  .wayon-room .top .days{order:4;position:relative;margin-left:auto!important;display:inline-flex;align-items:center;gap:0!important;padding:3px;border-radius:999px;background:var(--rm-seg-track);border:0!important;box-shadow:inset 0 .5px 1.5px var(--rm-seg-inset),inset 0 -.5px 0 var(--rm-seg-lip);user-select:none;flex:none}
  .wayon-room .top .tl-summary+.days{margin-left:0!important}
  .wayon-room .top .days .tl-seg-thumb{position:absolute;top:3px;left:0;height:calc(100% - 6px);width:var(--seg-w,0px);border-radius:999px;background:linear-gradient(180deg,var(--rm-thumb-top) 0%,var(--rm-thumb-bot) 100%);box-shadow:inset 0 1px .5px var(--rm-thumb-rim),0 2px 8px -1px var(--rm-thumb-shadow),0 .5px 1.5px var(--rm-shadow2);transform:translate3d(var(--seg-x,3px),0,0);pointer-events:none;z-index:0;opacity:0;will-change:transform,width}
  .wayon-room .top .days.is-thumb-ready .tl-seg-thumb{opacity:1}
  @media (prefers-reduced-motion: no-preference){
    .wayon-room .top .days.is-animated .tl-seg-thumb{
      transition:transform .34s cubic-bezier(.32,.72,0,1),width .3s cubic-bezier(.22,1,.36,1);
      transition:transform .44s linear(0,.014 .8%,.056 1.7%,.214 3.6%,.659 8.1%,.848 10.6%,.974 13.1%,1.044 15.6%,1.074 18.2%,1.078 20.9%,1.066 24%,1.024 31.8%,1.003 38.4%,.995 45.2%,.996 53.5%,1.001 66.5%,1),width .32s cubic-bezier(.22,1,.36,1);
    }
  }
  .wayon-room .top .days button{position:relative;z-index:1;height:28px!important;min-height:28px!important;padding:0 13px!important;border:0!important;border-radius:999px!important;background:transparent!important;color:var(--rm-fg2)!important;box-shadow:none!important;font-size:12.5px!important;font-weight:500!important;letter-spacing:-.01em;font-variant-numeric:tabular-nums;touch-action:manipulation;transition:color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .top .days button.on{color:var(--rm-fg)!important;font-weight:600!important;background:transparent!important;box-shadow:none!important}
  .wayon-room .top .days:not(.is-thumb-ready) button.on{background:var(--rm-surface)!important;box-shadow:0 1px 4px var(--rm-thumb-shadow)!important}
  .wayon-room .top .days button:focus-visible{outline:2px solid var(--rm-accent);outline-offset:2px}

  /* Compact segmented view toggle ([ ☰ Agenda | ▦ Grid ]) matching .days Cupertino pill */
  .wayon-room .top .tl-view-toggle{order:4;display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:999px;background:var(--rm-seg-track);box-shadow:inset 0 .5px 1.5px var(--rm-seg-inset),inset 0 -.5px 0 var(--rm-seg-lip);flex:none;user-select:none}
  .wayon-room .top .tl-view-btn{display:inline-flex;align-items:center;justify-content:center;width:30px;height:28px;min-height:28px;padding:0;border:0;border-radius:999px;background:transparent;color:var(--rm-fg2);cursor:pointer;touch-action:manipulation;transition:color .16s cubic-bezier(.23,1,.32,1),background-color .16s cubic-bezier(.23,1,.32,1),box-shadow .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .top .tl-view-btn svg{width:15px;height:15px;display:block;pointer-events:none}
  .wayon-room .top .tl-view-btn.on{background:linear-gradient(180deg,var(--rm-thumb-top) 0%,var(--rm-thumb-bot) 100%);color:var(--rm-fg);box-shadow:inset 0 1px .5px var(--rm-thumb-rim),0 2px 6px -1px var(--rm-thumb-shadow),0 .5px 1.5px var(--rm-shadow2)}
  .wayon-room .top .tl-view-btn:focus-visible{outline:2px solid var(--rm-accent);outline-offset:2px}

  /* Compact Liquid Glass info disclosure button */
  .wayon-room .top .room-info{position:relative;order:5;margin-left:0;flex:none;font-size:12px}
  .wayon-room .top .room-info>summary{display:grid;place-items:center;list-style:none;width:32px;height:32px;border:0;border-radius:999px;background:var(--rm-seg-track);color:var(--rm-fg2);cursor:pointer;font-size:14px;touch-action:manipulation;transition:background-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .top .room-info>summary::-webkit-details-marker{display:none}
  .wayon-room .top .room-info[open]>summary{color:var(--rm-fg);background:var(--rm-hairline)}
  .wayon-room .top .room-info>summary:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
  .room-info-panel{display:none;position:absolute;right:0;top:calc(100% + 8px);z-index:30;width:min(340px,calc(100vw - 32px));padding:14px 16px;border:0;border-radius:20px;background:linear-gradient(168deg,var(--rm-glass-top) 0%,var(--rm-glass-bot) 100%);backdrop-filter:blur(28px) saturate(200%);-webkit-backdrop-filter:blur(28px) saturate(200%);box-shadow:inset 0 1px .5px var(--rm-card-rim),0 18px 42px -12px var(--rm-shadow-hover),0 0 0 .5px var(--rm-hairline);font-size:12px;line-height:1.68;color:var(--rm-fg2);overflow-wrap:anywhere;transform-origin:top right}
  .room-info[open]>.room-info-panel,.room-info:focus-within>.room-info-panel{display:block}
  @media(hover:hover) and (pointer:fine){
    .room-info:hover>.room-info-panel{display:block}
    .wayon-room .top .tl-refresh:hover:not(:disabled),
    .wayon-room .top .tl-fullscreen:hover,
    .wayon-room .top .room-info>summary:hover{background:var(--rm-hairline);color:var(--rm-fg)}
    .wayon-room .top .days button:hover{color:var(--rm-fg)!important;background:transparent!important}
    .wayon-room .top .tl-view-btn:hover{color:var(--rm-fg)}
  }
  .room-info-panel p{margin:0 0 8px}.room-info-panel [role=status]{padding:0!important;background:transparent!important;border:0!important;color:var(--rm-fg2)!important;font-size:11.5px!important}
  .room-info-panel #sync{white-space:normal;display:block;color:var(--rm-fg3)}
  .room-info-panel [role=status]+#sync{margin-top:6px;padding-top:6px;border-top:.5px solid var(--rm-hairline)}

  /* Apple Calendar rounded elevated board */
  .wayon-room .room-scroll{flex:1;min-height:0;min-width:0;width:100%;overflow:auto;overscroll-behavior:contain;border-radius:24px!important;background:var(--rm-surface);box-shadow:inset 0 1px 0 var(--rm-card-rim),0 6px 28px -6px var(--rm-shadow1),0 1px 2px var(--rm-shadow2),0 0 0 .5px var(--rm-ring);scrollbar-width:thin;scrollbar-color:var(--rm-sb-thumb) transparent}
  @supports not (scrollbar-color: auto){
    .wayon-room .room-scroll{scrollbar-width:auto}
    .wayon-room .room-scroll::-webkit-scrollbar{width:8px;height:8px}
    .wayon-room .room-scroll::-webkit-scrollbar-thumb{background:var(--rm-sb-thumb);border-radius:999px}
    .wayon-room .room-scroll::-webkit-scrollbar-track{background:transparent}
  }
  .wayon-room .room-scroll>.grid.tl{min-width:860px!important;height:auto!important;min-height:0!important;row-gap:0!important;column-gap:0!important;align-items:stretch;background:var(--rm-surface)}

  /* Sticky column headers */
  .wayon-room .grid.tl>.h{position:sticky;top:0;z-index:6;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:6px;padding:0 12px!important;background:var(--rm-surface);border-bottom:.5px solid var(--rm-hairline);border-left:.5px solid var(--rm-hairline-soft);font-size:12.5px!important;font-weight:600;letter-spacing:-.01em;color:var(--rm-fg);white-space:nowrap;overflow:visible}
  .wayon-room .grid.tl>.h small{display:inline;font-size:11px!important;font-weight:500;color:var(--rm-fg3);font-variant-numeric:tabular-nums}
  .wayon-room .grid.tl>.h.man::after{content:"✎";color:var(--rm-edit);font-size:11px;margin-left:auto}
  .wayon-room .grid.tl>.h.tl-corner{left:0;z-index:7;justify-content:center!important;border-left:0;border-right:.5px solid var(--rm-hairline-soft);color:var(--rm-fg3);font-size:11.5px!important;font-weight:500;padding:0!important}

  /* Time axis gutter & crisp hairlines */
  .wayon-room .tl-time{position:sticky;left:0;z-index:3;background:var(--rm-surface);border-right:.5px solid var(--rm-hairline-soft);font-size:11px;font-weight:500;line-height:1;color:var(--rm-fg3);text-align:right;padding-right:10px;font-variant-numeric:tabular-nums;transform:translateY(-5px);white-space:nowrap}
  .wayon-room .tl-time.first{transform:translateY(3px)}
  .wayon-room .tl-time.hour{color:var(--rm-fg2);font-weight:550;font-size:11.5px}
  .wayon-room .tl-slot{border-top:.5px solid var(--rm-hairline-soft);border-left:.5px solid var(--rm-hairline-soft);cursor:copy;min-width:0;transition:background-color .14s ease}
  .wayon-room .tl-slot.half{border-top-style:dashed}
  .wayon-room .tl-slot.off{background:repeating-linear-gradient(135deg,transparent 0 7px,var(--rm-off-stripe) 7px 8px)}
  @media(hover:hover) and (pointer:fine){
    .wayon-room .tl-slot:hover{background:var(--rm-accent-sub)}
  }

  /* Apple Calendar pastel lesson cards with rounded left accent bar */
  .wayon-room .k.tl-lesson{position:relative;z-index:2;justify-self:start;display:grid;grid-template-columns:minmax(0,1fr);grid-auto-rows:min-content;align-items:start;align-content:start;column-gap:6px;row-gap:2px;margin:2px 5px;padding:7px 10px 7px 13px;border:0!important;border-radius:11px;overflow:hidden;box-shadow:none;box-sizing:border-box;transition:filter .18s ease,box-shadow .2s ease}
  .wayon-room .k.tl-lesson::before{content:"";position:absolute;left:4px;top:6px;bottom:6px;width:3px;border-radius:99px;background:var(--ev-bar,var(--rm-accent))}
  @media (prefers-reduced-motion: no-preference){
    .wayon-room .k.tl-lesson{transition:transform .2s cubic-bezier(.23,1,.32,1),box-shadow .2s cubic-bezier(.23,1,.32,1)}
    @media(hover:hover) and (pointer:fine){
      .wayon-room .k.tl-lesson:hover{transform:scale(1.012);box-shadow:0 6px 16px -4px var(--rm-shadow-hover);z-index:4}
    }
  }
  .wayon-room .k.tl-lesson .w{grid-column:1;grid-row:1;font-size:13px;line-height:1.32;font-weight:600;letter-spacing:-.015em;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
  .wayon-room .k.tl-lesson .tt{grid-column:1;grid-row:2;order:0;font-size:11px;line-height:1.3;font-weight:500;opacity:.78;white-space:nowrap;font-variant-numeric:tabular-nums}
  .wayon-room .k.tl-lesson .s{grid-column:1;grid-row:3;font-size:11.5px;line-height:1.35;opacity:.86;white-space:normal;overflow-wrap:anywhere}
  .wayon-room .k.tl-lesson .room-subject,.wayon-room .k.tl-lesson .room-teacher{display:inline;font-size:inherit;opacity:1}
  .wayon-room .k.tl-lesson .room-teacher::before{content:" · "}
  .wayon-room .k.tl-lesson.short{grid-template-columns:minmax(0,1fr) auto;padding:3px 9px 3px 12px;align-content:center;align-items:center}
  .wayon-room .k.tl-lesson.short .s{display:none}
  .wayon-room .k.tl-lesson.short .w{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .wayon-room .k.tl-lesson.short .tt{grid-column:2;grid-row:1}
  .wayon-room .k.tl-lesson.man{box-shadow:inset 0 0 0 1.25px color-mix(in oklab,var(--rm-edit) 65%,transparent)}
  .wayon-room .k.tl-lesson.man::after{content:"✎";position:absolute;bottom:3px;right:7px;font-size:10px;color:var(--rm-edit);opacity:.9}
  .wayon-room .k.tl-lesson.bad{outline:2px solid var(--rm-now);outline-offset:-2px;box-shadow:0 0 0 2px var(--rm-danger-bg)}
  .wayon-room .k.tl-lesson:focus-visible{outline:2px solid var(--rm-accent);outline-offset:1px}
  .wayon-room .tl-preview{z-index:5;margin:2px 5px;border:1.5px dashed var(--rm-accent);border-radius:11px;background:var(--rm-accent-sub);color:var(--rm-accent);font-size:12px;font-weight:600;padding:5px 10px;pointer-events:none;font-variant-numeric:tabular-nums}

  /* Crisp Apple Red current time line + left time pill badge */
  .wayon-room .tl-now{z-index:5;height:1.5px;background:var(--rm-now);align-self:start;pointer-events:none;position:relative}
  .wayon-room .tl-now::before{content:"";position:absolute;left:-4px;top:-3.25px;width:8px;height:8px;border-radius:999px;background:var(--rm-now);box-shadow:0 0 0 3px var(--rm-danger-bg)}
  .wayon-room .tl-now-badge{position:absolute;left:-54px;top:-9px;padding:2px 6px;border-radius:999px;background:var(--rm-now);color:#FFFFFF;font-size:10px;font-weight:600;line-height:1.3;font-variant-numeric:tabular-nums;white-space:nowrap;box-shadow:0 2px 6px var(--rm-danger-bg)}

  /* Hall whole-day board: soft neutral wash + Apple Green confirmed / dashed Apple Blue pre-booked bars */
  .wayon-room .tl-hallband{border-top:.5px solid var(--rm-hairline-soft);border-left:.5px solid var(--rm-hairline-soft);background:var(--rm-hall-band);cursor:copy;position:relative;transition:background-color .16s ease}
  .wayon-room .tl-hallband.over{background:var(--rm-danger-bg);box-shadow:inset 0 0 0 1.5px var(--rm-now)}
  .wayon-room .tl-hallband.man::after{content:"✎";position:absolute;right:7px;bottom:4px;font-size:10px;color:var(--rm-edit)}
  .wayon-room .tl-hallcount{position:absolute;right:8px;top:4px;font-size:10.5px;font-weight:500;color:var(--rm-fg3);font-variant-numeric:tabular-nums;pointer-events:none}
  .wayon-room .tl-hallband.over .tl-hallcount{color:var(--rm-danger-fg);font-weight:700}
  .wayon-room .tl-hallbar{z-index:2;justify-self:start;display:flex;flex-direction:column;gap:2px;margin:20px 0 4px;padding:6px 8px;border-radius:10px;background:var(--rm-ok-bg);border:1px solid var(--rm-ok-border);color:var(--rm-ok-fg);font-size:12px;font-weight:600;line-height:1.25;letter-spacing:-.01em;overflow:hidden;cursor:pointer;min-width:0;box-sizing:border-box;touch-action:manipulation;transition:background-color .16s cubic-bezier(.23,1,.32,1),border-color .16s cubic-bezier(.23,1,.32,1),color .16s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1),filter .16s ease}
  .wayon-room .tl-hallbar.pre{background:var(--rm-pre-bg);border:1.5px dashed var(--rm-pre-border);color:var(--rm-accent)}
  .wayon-room .tl-hallbar.vertical{align-items:center;padding:6px 0}
  .wayon-room .tl-hallbar.vertical .tl-hallname{writing-mode:vertical-rl;text-orientation:mixed;letter-spacing:.06em;white-space:nowrap}
  .wayon-room .tl-hallname{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .wayon-room .tl-hallmeta{font-size:10.5px;font-weight:500;opacity:.82}
  .wayon-room .tl-hallbar:focus-visible{outline:2px solid var(--rm-accent);outline-offset:1px}
  @media (prefers-reduced-motion: no-preference){
    .wayon-room .tl-hallbar:active{transform:scale(.98)}
  }

  /* Liquid Glass floating edit sheets (#tlsh, #tlhall, #sh) + scrim backdrop */
  .wayon-room .tl-sheet-backdrop{position:fixed;inset:0;z-index:24;background:rgba(0,0,0,.28);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);opacity:0;pointer-events:none;transition:opacity .18s cubic-bezier(.23,1,.32,1)}
  .wayon-room .tl-sheet-backdrop.on{opacity:1;pointer-events:auto}
  .wayon-room .sheet{inset:auto 16px 16px 16px;margin:0 auto;max-width:680px;border:0;border-radius:var(--wayon-r-panel,24px);padding:18px 20px max(18px,env(safe-area-inset-bottom));background:linear-gradient(168deg,var(--rm-glass-top) 0%,var(--rm-glass-bot) 100%);backdrop-filter:blur(32px) saturate(200%);-webkit-backdrop-filter:blur(32px) saturate(200%);color:var(--rm-fg);box-shadow:inset 0 1px .5px var(--rm-card-rim),0 24px 60px -12px rgba(0,0,0,.32),0 0 0 .5px var(--rm-hairline);overscroll-behavior:contain;z-index:25;opacity:0;transform:translate3d(0,16px,0);transition:opacity .18s cubic-bezier(.32,.72,0,1),transform .22s cubic-bezier(.32,.72,0,1),display .22s allow-discrete}
  .wayon-room .sheet.on{display:flex;opacity:1;transform:translate3d(0,0,0)}
  @starting-style{.wayon-room .sheet.on{opacity:0;transform:translate3d(0,16px,0)}}
  .wayon-room .sheet .tl-sh-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px}
  .wayon-room .sheet .t{font-size:16px;font-weight:650;letter-spacing:-.02em;color:var(--rm-fg);margin:0}
  .wayon-room .sheet .hint{font-size:12px;color:var(--rm-fg2);line-height:1.5}
  .wayon-room .sheet .row{display:flex;align-items:center;gap:8px;margin-top:10px}
  .wayon-room .sheet .tl-row-spacer{flex:1 1 auto}
  .wayon-room .sheet button{min-height:36px;padding:0 16px;border:0;border-radius:var(--wayon-r-pill,999px);background:var(--rm-seg-track);color:var(--rm-fg);font-size:13px;font-weight:550;cursor:pointer;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .sheet .tl-icon-btn{display:inline-flex;align-items:center;justify-content:center;width:36px;min-width:36px;height:36px;min-height:36px;padding:0;border:0;border-radius:var(--wayon-r-pill,999px);background:var(--rm-seg-track);color:var(--rm-fg2);cursor:pointer;flex:none;touch-action:manipulation}
  .wayon-room .sheet .tl-icon-btn[hidden]{display:none!important}
  .wayon-room .sheet .tl-icon-btn svg{width:17px;height:17px;stroke-width:1.75;pointer-events:none;flex:none}
  .wayon-room .sheet .tl-icon-btn:focus-visible{outline:2px solid var(--wayon-ink,#18181b);outline-offset:2px}
  .wayon-room .sheet .pri{background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600;box-shadow:0 4px 12px -3px rgba(0,0,0,.22)}
  .wayon-room #tlhall .tl-fields{display:grid;grid-template-columns:1fr;gap:10px}
  .wayon-room #tlhall label,.wayon-room #tlsh label{display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:500;color:var(--rm-fg2)}
  .wayon-room #tlhall input:not([type=checkbox]),.wayon-room #tlsh input,.wayon-room #tlsh select{font:inherit;font-size:15px;min-height:40px;padding:6px 12px;border:0;border-radius:var(--wayon-r-inner,12px);background:var(--rm-surface);color:var(--rm-fg);box-shadow:0 0 0 .5px var(--rm-hairline),inset 0 1px 0 var(--rm-card-rim);min-width:0}
  .wayon-room #tlhall input:not([type=checkbox]):focus,.wayon-room #tlsh input:focus,.wayon-room #tlsh select:focus{outline:2px solid var(--wayon-ink,#18181b);outline-offset:0}
  .wayon-room #tlhall .tl-hallsegs{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
  .wayon-room #tlhall .tl-hallseg{flex-direction:row;align-items:center;gap:6px;min-height:38px;padding:0 13px;border:1px solid var(--rm-hairline);border-radius:var(--wayon-r-pill,999px);background:var(--rm-surface);font-size:13px;color:var(--rm-fg);cursor:pointer;touch-action:manipulation}
  .wayon-room #tlhall .tl-hallseg:has(input:checked){border-color:var(--wayon-ink,#18181b);background:var(--wayon-ink,#18181b);color:var(--wayon-ink-fg,#fff);font-weight:600}
  .wayon-room #tlhall .tl-hallseg input{width:16px;height:16px;margin:0;accent-color:var(--wayon-ink,#18181b)}
  .wayon-room #tlhall .tl-err,.wayon-room #tlsh .tl-err{color:var(--rm-danger-fg);font-size:12.5px;font-weight:500;min-height:1em}
  .wayon-room #tlsh .tl-fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}

  /* Mobile/Agenda Card View (.tl-agenda): Apple Cupertino concentric cards, zero horizontal overflow */
  .wayon-room .tl-agenda{display:none;flex:1;min-height:0;min-width:0;width:100%;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;flex-direction:column;gap:10px;padding:2px 1px 16px;box-sizing:border-box;scrollbar-width:thin;scrollbar-color:var(--rm-sb-thumb) transparent}
  body.wayon-room[data-room-view="agenda"] .tl-agenda{display:flex!important}
  body.wayon-room[data-room-view="agenda"] .room-scroll,
  body.wayon-room[data-room-view="agenda"] .room-scroll-hint{display:none!important}
  .wayon-room .tl-ag-card{position:relative;display:flex;flex-direction:column;gap:0;padding:14px 15px 13px 19px;border-radius:20px;background:var(--rm-surface);border:1px solid var(--rm-hairline-soft);box-shadow:inset 0 1px 0 var(--rm-card-rim),0 2px 10px -4px var(--rm-shadow1),0 1px 2px var(--rm-shadow2);cursor:pointer;text-align:left;min-width:0;box-sizing:border-box;touch-action:manipulation;transition:background-color .16s cubic-bezier(.23,1,.32,1),border-color .16s cubic-bezier(.23,1,.32,1),box-shadow .18s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .tl-ag-card::before{content:"";position:absolute;left:6px;top:14px;bottom:14px;width:3.5px;border-radius:99px;background:var(--ev-bar,var(--rm-accent))}
  .wayon-room .tl-ag-card:focus-visible{outline:2px solid var(--rm-accent);outline-offset:2px}
  .wayon-room .tl-ag-card.man{border-color:color-mix(in oklab,var(--rm-edit) 42%,var(--rm-hairline-soft))}
  .wayon-room .tl-ag-card.bad{border-color:var(--rm-now);box-shadow:0 0 0 2px var(--rm-danger-bg)}
  .wayon-room .tl-ag-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
  .wayon-room .tl-ag-sub{display:flex;align-items:baseline;flex-wrap:wrap;gap:0 5px;min-width:0;font-size:14px;line-height:1.35;color:var(--rm-fg);overflow-wrap:anywhere}
  .wayon-room .tl-ag-subj{font-weight:650;letter-spacing:-.015em;color:var(--rm-fg)}
  .wayon-room .tl-ag-teacher{font-size:13px;font-weight:500;color:var(--rm-fg2)}
  .wayon-room .tl-ag-room{flex:none;display:inline-flex;align-items:center;gap:4px;padding:3px 9px;border-radius:999px;background:var(--ev-bg,var(--rm-seg-track));color:var(--ev-fg,var(--rm-fg2));font-size:11.5px;font-weight:600;line-height:1.25;letter-spacing:-.01em;white-space:nowrap}
  .wayon-room .tl-ag-card.bad .tl-ag-room{background:var(--rm-danger-bg);color:var(--rm-danger-fg)}
  .wayon-room .tl-ag-time-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 10px;margin:7px 0 10px}
  .wayon-room .tl-ag-time{font-size:23px;font-weight:700;line-height:1.12;letter-spacing:-.03em;color:var(--rm-fg);font-variant-numeric:tabular-nums;white-space:nowrap}
  .wayon-room .tl-ag-live{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:999px;background:var(--rm-danger-bg);color:var(--rm-danger-fg);font-size:11px;font-weight:650;line-height:1.2;white-space:nowrap}
  .wayon-room .tl-ag-live::before{content:"";width:6px;height:6px;border-radius:999px;background:var(--rm-now);flex:none}
  .wayon-room .tl-ag-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:9px;border-top:.5px solid var(--rm-hairline-soft);min-width:0}
  .wayon-room .tl-ag-who{display:flex;align-items:center;gap:6px;min-width:0;font-size:13.5px;font-weight:500;line-height:1.38;color:var(--rm-fg2);white-space:normal;overflow-wrap:anywhere}
  .wayon-room .tl-ag-who>span[aria-hidden]{display:inline-flex;align-items:center;justify-content:center;flex:none}
  .wayon-room .tl-ag-who svg{width:14px;height:14px;flex:none;display:block;color:var(--ev-bar,var(--rm-accent));opacity:.9}
  .wayon-room .tl-ag-right{display:inline-flex;align-items:center;gap:5px;flex:none;color:var(--rm-fg3)}
  .wayon-room .tl-ag-man{font-size:11.5px;color:var(--rm-edit);font-weight:600}
  .wayon-room .tl-ag-chev{font-size:16px;line-height:1;opacity:.65}
  .wayon-room .tl-ag-empty{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding:32px 20px;border-radius:20px;background:var(--rm-surface);border:1px solid var(--rm-hairline-soft);box-shadow:inset 0 1px 0 var(--rm-card-rim),0 2px 10px -4px var(--rm-shadow1);color:var(--rm-fg2);font-size:14px;text-align:center}
  .wayon-room .tl-ag-add-row{display:flex;justify-content:center;padding:2px 0}
  .wayon-room .tl-ag-add-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 14px;border:1px solid var(--rm-hairline);border-radius:999px;background:var(--rm-surface);color:var(--rm-fg2);font-size:12.5px;font-weight:550;cursor:pointer;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .tl-ag-hall{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-radius:20px;background:var(--rm-surface);border:1px solid var(--rm-hairline-soft);box-shadow:inset 0 1px 0 var(--rm-card-rim),0 2px 10px -4px var(--rm-shadow1),0 1px 2px var(--rm-shadow2);min-width:0;box-sizing:border-box}
  .wayon-room .tl-ag-hall-head{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
  .wayon-room .tl-ag-hall-title{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:650;letter-spacing:-.015em;color:var(--rm-fg)}
  .wayon-room .tl-ag-hall-meta{font-size:12px;font-weight:500;color:var(--rm-fg2);font-variant-numeric:tabular-nums}
  .wayon-room .tl-ag-hall-meta.over{color:var(--rm-danger-fg);font-weight:700}
  .wayon-room .tl-ag-hall-plus{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;min-width:28px;min-height:28px;padding:0;border:0;border-radius:999px;background:var(--rm-seg-track);color:var(--rm-fg2);cursor:pointer;flex:none;touch-action:manipulation;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .tl-ag-hall-plus svg{width:14px;height:14px;display:block;pointer-events:none}
  @media(hover:hover) and (pointer:fine){
    .wayon-room .tl-hallband:hover{background:var(--rm-accent-sub)}
    .wayon-room .tl-hallbar:hover{filter:brightness(.97)}
    .wayon-room .sheet button:hover{filter:brightness(.95)}
    .wayon-room .sheet .tl-icon-btn:hover{background:var(--rm-hairline);color:var(--rm-fg);filter:none}
    .wayon-room .sheet .tl-icon-btn.danger:hover{background:var(--rm-danger-bg);color:var(--rm-danger-fg)}
    .wayon-room .sheet .pri:hover{background:var(--wayon-ink-hover,#27272a);filter:none}
    .wayon-room .tl-ag-card:hover{border-color:var(--rm-hairline);box-shadow:inset 0 1px 0 var(--rm-card-rim),0 8px 22px -10px var(--rm-shadow-hover),0 1px 2px var(--rm-shadow2)}
    .wayon-room .tl-ag-add-btn:hover{background:var(--rm-hairline);border-color:var(--rm-fg);color:var(--rm-fg)}
    .wayon-room .tl-ag-hall-plus:hover{background:var(--rm-hairline);color:var(--rm-fg)}
    .wayon-room .tl-ag-hall-phead:hover{color:var(--rm-fg)}
    .wayon-room .tl-ag-chip:hover{filter:brightness(.96)}
    .wayon-room .tl-ag-hall .tl-ag-hall-plus{opacity:0;transition:opacity .15s ease,background-color .15s ease,color .15s ease,transform .12s cubic-bezier(.23,1,.32,1)}
    .wayon-room .tl-ag-hall:hover .tl-ag-hall-plus,.wayon-room .tl-ag-hall:focus-within .tl-ag-hall-plus{opacity:1}
  }
  .wayon-room .tl-ag-hall-empty{font-size:12.5px;color:var(--rm-fg3);padding:2px 0}
  .wayon-room .tl-ag-hall-period{display:flex;flex-direction:column;gap:6px;padding-top:9px;border-top:.5px solid var(--rm-hairline-soft)}
  .wayon-room .tl-ag-hall-period:first-of-type{padding-top:2px;border-top:0}
  .wayon-room .tl-ag-hall-phead{display:flex;align-items:center;justify-content:space-between;gap:8px;background:transparent;border:0;padding:0;text-align:left;cursor:pointer;color:var(--rm-fg2);font-size:12px;font-weight:550;font-variant-numeric:tabular-nums;touch-action:manipulation}
  .wayon-room .tl-ag-hall-pcount{padding:1px 7px;border-radius:999px;background:var(--rm-seg-track);color:var(--rm-fg2);font-size:11px;font-weight:600}
  .wayon-room .tl-ag-hall-pcount.over{background:var(--rm-danger-bg);color:var(--rm-danger-fg)}
  .wayon-room .tl-ag-hall-chips{display:flex;flex-wrap:wrap;gap:6px}
  .wayon-room .tl-ag-chip{display:inline-flex;align-items:center;gap:4px;min-height:30px;padding:4px 10px;border-radius:999px;background:var(--rm-ok-bg);border:1px solid var(--rm-ok-border);color:var(--rm-ok-fg);font-size:12.5px;font-weight:600;line-height:1.2;cursor:pointer;touch-action:manipulation;transition:filter .16s ease,background-color .16s ease,transform .12s cubic-bezier(.23,1,.32,1)}
  .wayon-room .tl-ag-chip.pre{background:var(--rm-pre-bg);border:1.5px dashed var(--rm-pre-border);color:var(--rm-accent)}
  .wayon-room .tl-ag-chip-tag{font-size:10.5px;font-weight:500;opacity:.82}
  .wayon-room .tl-ag-chip:focus-visible,.wayon-room .tl-ag-hall-plus:focus-visible,.wayon-room .tl-ag-add-btn:focus-visible{outline:2px solid var(--rm-accent);outline-offset:2px}
  @media (prefers-reduced-motion: no-preference){
    @keyframes tl-ag-fade{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:translateY(0)}}
    .wayon-room .tl-ag-card:active,.wayon-room .tl-ag-chip:active{transform:scale(.985)}
    .wayon-room .sheet button:active,.wayon-room .top .days button:active,.wayon-room .top .tl-view-btn:active,.wayon-room .top .tl-refresh:active:not(:disabled),.wayon-room .top .tl-fullscreen:active,.wayon-room .top .room-info>summary:active,.wayon-room .tl-ag-add-btn:active,.wayon-room .tl-ag-hall-plus:active{transform:scale(.96)}
    .wayon-room .tl-agenda.is-entering .tl-ag-card,
    .wayon-room .tl-agenda.is-entering .tl-ag-hall{animation:tl-ag-fade .22s cubic-bezier(.22,1,.36,1) both}
  }
  @media (prefers-reduced-motion: reduce){
    ::view-transition-group(*),::view-transition-old(*),::view-transition-new(*){animation:none!important}
    .wayon-room .sheet,.wayon-room .tl-sheet-backdrop{transition:none!important;transform:none!important}
    @starting-style{.wayon-room .sheet.on{transform:none}}
  }

  /* Forced Colors Mode accessibility fallbacks */
  @media (forced-colors: active){
    .wayon-room .room-scroll,.wayon-room .k.tl-lesson,.wayon-room .tl-hallbar,.wayon-room .sheet,.wayon-room .tl-ag-card,.wayon-room .tl-ag-hall,.wayon-room .tl-view-toggle{border:1px solid CanvasText!important;box-shadow:none!important}
    .wayon-room .top .days button.on,.wayon-room .top .tl-view-btn.on{outline:2px solid Highlight!important}
    .wayon-room .k.tl-lesson.bad,.wayon-room .tl-ag-card.bad{outline:2px solid LinkText!important}
    .wayon-room .tl-now{background:Highlight!important}
  }

  /* Responsive refinement */
  @media(max-width:1120px){.wayon-room .top .tl-summary{display:none}}
  @media(max-width:700px){
    body.wayon-room{padding:8px 10px 10px!important}
    body.wayon-room.is-embedded{padding:2px 2px 6px!important}
    .wayon-room .top{gap:6px 6px}
    .wayon-room .top .days{order:4;flex:1 1 auto;min-width:0;margin-left:0!important}
    .wayon-room .top .days button{flex:1;height:36px!important;min-height:36px!important;padding:0 10px!important}
    .wayon-room .top .tl-view-toggle{order:4;flex:none;padding:3px}
    .wayon-room .top .tl-view-btn{width:32px;height:36px;min-height:36px}
    .wayon-room .top .room-info{order:5;flex:none;margin-left:0}
    .wayon-room .top .room-info>summary{width:36px;height:36px}
    .wayon-room .room-scroll{border-radius:20px!important}
    .wayon-room .tl-time{font-size:10px;padding-right:6px}
    .wayon-room .k.tl-lesson{padding:5px 7px 5px 11px;margin:1px 3px}
    .wayon-room .k.tl-lesson .w{font-size:12.5px}
    .wayon-room .k.tl-lesson .s,.wayon-room .k.tl-lesson .tt{font-size:10.5px}
    .wayon-room .sheet{inset:auto 0 0 0;border-radius:var(--wayon-r-panel,24px) var(--wayon-r-panel,24px) 0 0;max-width:none}
    .wayon-room .sheet button{min-height:42px}
    .wayon-room .sheet .tl-icon-btn{width:40px;min-width:40px;height:40px;min-height:40px}
    .wayon-room #tlhall input:not([type=checkbox]),.wayon-room #tlsh input,.wayon-room #tlsh select{font-size:16px}
  }
  `;
  document.head.append(timelineStyle);

  const fluentStyle = document.createElement('style');
  fluentStyle.id = 'wayon-room-fluent2';
  fluentStyle.textContent = `
  /* Microsoft Word for Mac (Fluent 2 Office Ribbon & Calendar Matrix) overrides */
  html.wayon-room-root,body.wayon-room{
    --rm-sans:"Segoe UI Variable","Segoe UI",-apple-system,BlinkMacSystemFont,"SF Pro Text","PingFang SC","Microsoft YaHei",sans-serif;
    --rm-canvas-light:#F4F5F8;--rm-canvas-dark:#14181F;
    --rm-surface-light:#FFFFFF;--rm-surface-dark:#1E242E;
    --rm-elevated-light:#FFFFFF;--rm-elevated-dark:#252C38;
    --rm-fg-light:#242424;--rm-fg-dark:#F3F4F6;
    --rm-fg2-light:#5C6675;--rm-fg2-dark:#A8B3C2;
    --rm-fg3-light:#707A8A;--rm-fg3-dark:#8893A5;
    --rm-accent-light:#0F6CBD;--rm-accent-dark:#4AA3F0;
    --rm-accent-hover-light:#115EA3;--rm-accent-hover-dark:#6CB8F6;
    --rm-accent-sub-light:#EBF3FC;--rm-accent-sub-dark:rgba(74,163,240,.16);
    --rm-hairline-light:#DCE2EC;--rm-hairline-dark:#2E3645;
    --rm-hairline-soft-light:#E8EDF4;--rm-hairline-soft-dark:#262E3B;
    --rm-seg-track-light:#EEF2F7;--rm-seg-track-dark:#262E3B;
    --rm-t1-bg-light:#EBF3FC;--rm-t1-bar-light:#0F6CBD;--rm-t1-fg-light:#0B4F8C;
    --rm-t2-bg-light:#E8F5EE;--rm-t2-bar-light:#107C41;--rm-t2-fg-light:#0D5B30;
    --rm-t3-bg-light:#FDF3E7;--rm-t3-bar-light:#C45E00;--rm-t3-fg-light:#8F4400;
    --rm-t4-bg-light:#F3ECFA;--rm-t4-bar-light:#7B42BC;--rm-t4-fg-light:#582C8A;
    --rm-t5-bg-light:#F1F3F6;--rm-t5-bar-light:#5C6675;--rm-t5-fg-light:#3D4552;
    --wayon-r-panel:16px;--wayon-r-card:12px;--wayon-r-inner:8px;
  }
  body.wayon-room{background:var(--rm-canvas)!important;padding:12px 16px!important;gap:10px!important}
  /* Floating White Ribbon Bar — clean 1-row desktop / 2-row mobile without orphaned | | separators */
  .wayon-room .top{
    background:var(--rm-surface);border-radius:14px;padding:8px 12px!important;min-height:46px;
    gap:6px 8px!important;box-shadow:0 2px 8px rgba(15,23,42,.05),0 0 0 1px rgba(15,23,42,.06);
  }
  .wayon-room .top .room-brand-ico,.wayon-room .top .ribbon-sep{display:none!important}
  .wayon-room .top .legend{background:transparent!important;box-shadow:none!important;border:0!important;border-radius:0!important;padding:0 4px 0 0!important}
  .wayon-room .top .tl-refresh,.wayon-room .top .tl-fullscreen,.wayon-room .top .room-info>summary{
    background:transparent;color:var(--rm-fg2);border-radius:8px;width:32px;height:32px;
    box-shadow:inset 0 0 0 1px var(--rm-hairline);
    transition:background-color .14s ease,color .14s ease,transform .1s ease;
  }
  .wayon-room .top .tl-refresh:hover,.wayon-room .top .tl-fullscreen:hover,.wayon-room .top .room-info>summary:hover{
    background:var(--rm-accent-sub);color:var(--rm-accent);
  }
  @media(max-width:700px){
    .wayon-room .top{padding:8px 10px!important;gap:7px 6px!important}
    .wayon-room .top .days{order:1!important;flex:1 1 auto!important;min-width:0!important;margin-left:0!important}
    .wayon-room .top .days button{height:30px!important;min-height:30px!important;padding:0 8px!important;font-size:12.5px!important}
    .wayon-room .top .tl-view-toggle{order:2!important;flex:none!important;margin-left:0!important}
    .wayon-room .top .tl-view-btn{width:30px!important;height:30px!important;min-height:30px!important}
    .wayon-room .top .tl-refresh{order:3!important;margin-left:0!important;width:32px!important;height:32px!important}
    .wayon-room.is-embedded .top .tl-fullscreen{display:none!important}
    .wayon-room .top .tl-fullscreen{order:3!important;margin-left:0!important;width:32px!important;height:32px!important}
    .wayon-room .top .room-info{order:4!important;margin-left:0!important}
    .wayon-room .top .room-info>summary{width:32px!important;height:32px!important}
    .wayon-room .top .legend{order:6!important;flex:1 0 100%!important;padding:6px 2px 0!important;border-top:1px solid var(--rm-hairline-soft)!important;gap:4px 10px!important;font-size:11.5px!important}
  }
  .wayon-room .top .tl-refresh:active,.wayon-room .top .tl-fullscreen:active,.wayon-room .top .room-info>summary:active{transform:scale(.96)}
  .wayon-room .top .room-info>summary svg{width:15px;height:15px;display:block;pointer-events:none}
  /* Word Blue active day switcher pill */
  .wayon-room .top .days{
    border-radius:10px;padding:2px;background:var(--rm-seg-track);
    box-shadow:inset 0 0 0 1px var(--rm-hairline);
  }
  .wayon-room .top .days .tl-seg-thumb{
    border-radius:8px;background:var(--rm-accent)!important;
    box-shadow:0 1px 3px rgba(15,108,189,.28)!important;
  }
  .wayon-room .top .days button{border-radius:8px!important;height:28px!important;min-height:28px!important}
  .wayon-room .top .days button.on{color:#FFFFFF!important;font-weight:600!important}
  .wayon-room .top .days:not(.is-thumb-ready) button.on{background:var(--rm-accent)!important;color:#FFFFFF!important}
  .wayon-room .top .tl-view-toggle{
    border-radius:10px;padding:2px;background:var(--rm-seg-track);
    box-shadow:inset 0 0 0 1px var(--rm-hairline);margin-left:2px;
  }
  .wayon-room .top .tl-view-btn{border-radius:8px;height:28px;min-height:28px}
  .wayon-room .top .tl-view-btn.on{background:var(--rm-surface);color:var(--rm-accent);box-shadow:0 1px 2px rgba(15,23,42,.08)}
  /* Crisp Office table matrix */
  .wayon-room .room-scroll{
    border-radius:14px!important;border:1px solid #DCE3EC;
    box-shadow:0 2px 6px rgba(15,23,42,.05),0 0 0 1px rgba(15,23,42,.04)!important;
  }
  .wayon-room .grid.tl>.h{border-bottom:1px solid #DCE3EC;border-left:1px solid #E8EDF4;background:#F7F9FC}
  html.wayon-room-root[data-theme="dark"] .wayon-room .grid.tl>.h{background:#19202A;border-color:#2E3645}
  .wayon-room .tl-slot{border-top:1px solid #E8EDF4;border-left:1px solid #E8EDF4}
  .wayon-room .k.tl-lesson{border-radius:8px!important;box-shadow:0 1px 2px rgba(15,23,42,.06)}
  .wayon-room .k.tl-lesson:active{transform:scale(.98)}
  .wayon-room .sheet button.pri{background:#0F6CBD!important;color:#FFFFFF!important}
  `;
  document.head.append(fluentStyle);

  // Explicit theme detection & cross-iframe sync (Safari resolves prefers-color-scheme to OS inside iframes).
  const readDocumentTheme = doc => {
    const t = doc?.documentElement?.dataset?.theme;
    if (t === 'dark' || t === 'light') return t;
    const meta = doc?.querySelector?.('meta[name="color-scheme"]')?.getAttribute?.('content');
    if (meta === 'dark' || meta === 'light') return meta;
    return '';
  };

  // Calendar view: rooms on a real time axis instead of four fixed two-hour cells.
  // Storage is unchanged: a lesson still lives in every A–D cell it overlaps, with its exact time in x[3].
  function installTimeline(grid, top) {
    if (typeof render !== 'function' || typeof items !== 'function' || typeof setCell !== 'function') return;
    const STEP = 5, SNAP = 10, MIN_ROW = 6, MAX_ROW = 12;   // grid rows are 5 minutes; dragging snaps to 10
    const toM = t => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(t || '').trim()); return m ? +m[1] * 60 + +m[2] : NaN; };
    const toT = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const plain = value => String(value || '').replace(/[【】「」]/g, '').trim();
    const HALL_COURSE_SUFFIX = /(?:[-－—\s])*(?:(?:(?:雅思|托福|SAT|GRE|IELTS|TOEFL|英语|能力提升|校内|同步|阅读|听力|口语|写作|语法|数学)\s*)?(?:1\s*v\s*1|一对一|1对1)(?:课程|班)?|高中同步课程|初中同步课程|小学同步课程|英语能力提升课程|(?:雅思|托福|SAT)(?:基础|强化|冲刺)?(?:课程|班)|[-－—]\s*(?:雅思|托福|SAT|GRE|IELTS|TOEFL))$/i;
    const hallName = value => {
      const raw = String(value || '').trim().replace(/(?:\s*[（(]自习[)）])+$/g, '').trim();
      if (!raw) return '';
      const headed = /^(?:【([^】]+)】|「([^」]+)」|\[([^\]]+)\])\s*(.*)$/.exec(raw);
      if (headed && (!headed[4] || HALL_COURSE_SUFFIX.test(headed[4]))) return plain(headed[1] || headed[2] || headed[3]);
      const p = plain(raw);
      if (/[&＆/／、]|\s+and\s+|班|小组|多人|三人/i.test(p) && !/(?:1\s*v\s*1|一对一|1对1)(?:课程|班)?$/i.test(p)) return p;
      return p.replace(HALL_COURSE_SUFFIX, '').trim() || p;
    };
    // The page data matches D up to 21:30 while showing 15:40–17:40 (same rule as the generator).
    const segStop = si => S[si][0] === 'D' ? '21:30' : S[si][2];
    const spanOf = (x, si) => { const m = /^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/.exec(String(x[3] || '').trim()); return m ? [m[1], m[2]] : [S[si][1], S[si][2]]; };
    const idOf = (x, si) => { const [a, b] = spanOf(x, si); return JSON.stringify([x[0] || '', x[1] || '', x[2] || '', a, b]); };
    const rooms = R.map((_, i) => i).filter(i => i !== HALL);
    const lessonsOf = (ri, source) => {
      const out = [];
      S.forEach((_, si) => (source(ri, si) || []).forEach(x => {
        if (!x) return;
        const id = idOf(x, si);
        let lesson = out.find(l => l.id === id);
        if (!lesson) { const [a, b] = spanOf(x, si); lesson = {id, x, a, b, ri, segs: []}; out.push(lesson); }
        if (!lesson.segs.includes(si)) lesson.segs.push(si);
      }));
      return out.sort((p, q) => p.a.localeCompare(q.a) || p.b.localeCompare(q.b));
    };
    function removeLesson(lesson) {
      lesson.segs.forEach(si => setCell(lesson.ri, si, items(lesson.ri, si).filter(x => !(x && idOf(x, si) === lesson.id))));
    }
    function addLesson(ri, who, subject, teacher, a, b) {
      let targets = S.map((_, si) => si).filter(si => a < segStop(si) && b > S[si][1]);
      if (!targets.length) {   // e.g. a lunch-time lesson: keep it in the nearest cell, shown at its real time
        const mid = (toM(a) + toM(b)) / 2, dist = si => Math.min(Math.abs(mid - toM(S[si][1])), Math.abs(mid - toM(S[si][2])));
        targets = [S.map((_, si) => si).sort((p, q) => dist(p) - dist(q))[0]];
      }
      targets.forEach(si => {
        const time = a === S[si][1] && b === S[si][2] ? '' : a + '-' + b;
        setCell(ri, si, items(ri, si).concat([[who, subject, teacher, time]]));
      });
    }
    let view = null, tdrag = null, pendingRender = false, renderedDay = null, sheetLesson = null;
    const scroller = grid.closest('.room-scroll');
    const agendaEl = el('div', 'tl-agenda');
    agendaEl.setAttribute('aria-label', '当日课程列表');
    agendaEl.tabIndex = -1;
    if (scroller && typeof scroller.after === 'function') scroller.after(agendaEl);
    else document.body.append(agendaEl);

    // Smooth auto-switch (<700px Agenda Cards, >=700px Timeline Grid) + session-only manual override
    const AGENDA_BREAKPOINT = 700;
    const AGENDA_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="6.5" rx="2"/><rect x="3" y="13.5" width="18" height="6.5" rx="2"/></svg>';
    const GRID_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 9h18M9 3v18M15 9v12"/></svg>';
    const USER_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
    const PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
    const CLOSE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
    const TRASH_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7M14 10v7"/></svg>';
    const RESET_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
    let manualViewMode = null;
    const isMobileViewport = () => typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < AGENDA_BREAKPOINT;
    const activeViewMode = () => manualViewMode || (isMobileViewport() ? 'agenda' : 'grid');
    const prefersReducedMotion = () => {
      try { return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
      catch { return false; }
    };
    const runViewTransition = (update, focusTarget) => {
      const stageBefore = activeViewMode() === 'agenda' ? agendaEl : scroller;
      if (prefersReducedMotion() || typeof document.startViewTransition !== 'function') {
        update();
        if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus({preventScroll: true});
        return;
      }
      if (stageBefore) stageBefore.style.viewTransitionName = 'rm-stage';
      let stageAfter = null;
      const vt = document.startViewTransition(() => {
        if (stageBefore) stageBefore.style.viewTransitionName = '';
        update();
        stageAfter = activeViewMode() === 'agenda' ? agendaEl : scroller;
        if (stageAfter) stageAfter.style.viewTransitionName = 'rm-stage';
      });
      vt?.finished?.finally?.(() => {
        if (stageBefore) stageBefore.style.viewTransitionName = '';
        if (stageAfter) stageAfter.style.viewTransitionName = '';
        const dl = $('days');
        if (dl) syncDaysThumb(dl, false);
        if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus({preventScroll: true});
      });
    };

    const viewToggle = el('div', 'tl-view-toggle');
    viewToggle.setAttribute('role', 'group');
    viewToggle.setAttribute('aria-label', '切换列表/课表视图');
    const btnAgenda = el('button', 'tl-view-btn');
    btnAgenda.type = 'button'; btnAgenda.dataset.view = 'agenda';
    btnAgenda.title = '列表视图'; btnAgenda.setAttribute('aria-label', '列表视图'); btnAgenda.setAttribute('data-tip', '列表视图');
    btnAgenda.innerHTML = AGENDA_ICON;
    const btnGrid = el('button', 'tl-view-btn');
    btnGrid.type = 'button'; btnGrid.dataset.view = 'grid';
    btnGrid.title = '课表网格视图'; btnGrid.setAttribute('aria-label', '课表网格视图'); btnGrid.setAttribute('data-tip', '课表网格视图');
    btnGrid.innerHTML = GRID_ICON;
    viewToggle.append(btnAgenda, btnGrid);
    let enterTimer = 0;
    function syncViewMode(animateAgenda) {
      const mode = activeViewMode();
      if (document.body.dataset) document.body.dataset.roomView = mode;
      btnAgenda.classList.toggle('on', mode === 'agenda');
      btnAgenda.setAttribute('aria-pressed', String(mode === 'agenda'));
      btnGrid.classList.toggle('on', mode === 'grid');
      btnGrid.setAttribute('aria-pressed', String(mode === 'grid'));
      if (animateAgenda && mode === 'agenda' && !prefersReducedMotion()) {
        agendaEl.classList.remove('is-entering');
        agendaEl.classList.add('is-entering');
        clearTimeout(enterTimer);
        enterTimer = setTimeout(() => agendaEl.classList.remove('is-entering'), 260);
      }
      return mode;
    }
    const setViewMode = next => {
      if (next !== 'agenda' && next !== 'grid') return;
      const prev = activeViewMode();
      manualViewMode = next;
      if (prev === next) { syncViewMode(false); return; }
      runViewTransition(() => {
        syncViewMode(next === 'agenda');
        if (next === 'grid') timelineRender();
      }, next === 'agenda' ? agendaEl : null);
    };
    btnAgenda.onclick = () => setViewMode('agenda');
    btnGrid.onclick = () => setViewMode('grid');
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      let lastAuto = activeViewMode();
      window.addEventListener('resize', () => {
        if (manualViewMode !== null) return;
        const next = activeViewMode();
        if (next !== lastAuto) {
          lastAuto = next;
          syncViewMode(next === 'agenda');
          if (next === 'grid') timelineRender();
        }
      });
    }
    function rowHeight(rows) {
      const head = 38, room = scroller ? scroller.clientHeight - head - 8 : 0;
      return Math.max(MIN_ROW, Math.min(MAX_ROW, Math.floor(room / rows) || MIN_ROW));
    }
    const lineOf = m => Math.round((m - view.lo) / STEP) + 2;
    const place = (node, row1, row2, col) => { node.style.gridRow = row1 + ' / ' + row2; node.style.gridColumn = String(col); return node; };

    // Quiet right-aligned summary (only shown in the single-row micro-bar; stays silent about conflict-free status).
    const inFrame = (() => { try { return typeof window !== 'undefined' && window.self !== window.top; } catch { return true; } })();
    const REFRESH_WORKFLOW_URL = 'https://github.com/wjdeggzh0316-tech/Wayon/actions/workflows/wayon_completion_refresh.yml';
    if (top && !top.querySelector('.tl-refresh')) {
      const refBtn = el('button', 'tl-refresh');
      refBtn.type = 'button';
      refBtn.title = '刷新课表与状态';
      refBtn.setAttribute('aria-label', '刷新课表与状态');
      refBtn.setAttribute('data-tip', '刷新课表与状态');
      refBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 6a8 8 0 0 1 13.2 3M4.7 15A8 8 0 0 0 18 18"/></svg>';
      const getParentRefresh = () => { try { return inFrame && window.parent && window.parent !== window ? window.parent.document?.getElementById('completion-refresh') : null; } catch { return null; } };
      const syncRefBusy = () => {
        const pr = getParentRefresh();
        const busy = pr?.getAttribute?.('aria-busy') === 'true';
        if (busy) { refBtn.setAttribute('aria-busy', 'true'); refBtn.disabled = true; }
        else { refBtn.removeAttribute('aria-busy'); refBtn.disabled = false; }
      };
      refBtn.onclick = () => {
        const pr = getParentRefresh();
        if (pr) {
          if (pr.tagName === 'BUTTON') { pr.click(); setTimeout(syncRefBusy, 30); return; }
          if (pr.href) { try { window.open(pr.href, '_blank', 'noopener,noreferrer'); return; } catch {} }
        }
        try { window.open(REFRESH_WORKFLOW_URL, '_blank', 'noopener,noreferrer'); } catch {}
      };
      try {
        const pDoc = inFrame && window.parent && window.parent !== window ? window.parent.document : null;
        if (pDoc && typeof MutationObserver === 'function') {
          new MutationObserver(syncRefBusy).observe(pDoc.body, {subtree: true, childList: true, attributes: true, attributeFilter: ['aria-busy', 'disabled']});
          syncRefBusy();
        }
      } catch {}
      top.append(refBtn);
    }
    if (top && inFrame && !top.querySelector('.tl-fullscreen')) {
      const full = el('a', 'tl-fullscreen');
      full.href = (typeof window !== 'undefined' && window.location?.href) || './rooms.html';
      full.target = '_blank';
      full.rel = 'noopener noreferrer';
      full.title = '全屏新窗口打开';
      full.setAttribute('aria-label', '全屏新窗口打开');
      full.setAttribute('data-tip', '全屏打开');
      full.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
      top.append(full);
    }
    if (typeof document.addEventListener === 'function' && typeof window.matchMedia === 'function' && !document.getElementById('rm-hover-tip')) {
      const rTip = el('div', ''); rTip.id = 'rm-hover-tip'; rTip.setAttribute('role', 'tooltip'); document.body.append(rTip);
      let rActive = null, rTimer = 0;
      const hideRTip = () => { if (rTimer) { clearTimeout(rTimer); rTimer = 0; } if (rActive?.dataset?.rmSavedTitle !== undefined) { rActive.title = rActive.dataset.rmSavedTitle; delete rActive.dataset.rmSavedTitle; } rActive = null; delete rTip.dataset.show; };
      document.addEventListener('pointerover', e => {
        if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches) return;
        const t = e.target?.closest?.('[data-tip]');
        if (!t) { if (rActive) hideRTip(); return; }
        if (t === rActive) return;
        hideRTip(); rActive = t;
        if (t.title) { t.dataset.rmSavedTitle = t.title; t.removeAttribute('title'); }
        rTimer = setTimeout(() => {
          rTimer = 0; if (!rActive || !rActive.isConnected) return;
          const txt = rActive.getAttribute('data-tip') || ''; if (!txt) return;
          rTip.textContent = txt;
          const rc = rActive.getBoundingClientRect(), tr = rTip.getBoundingClientRect();
          const tw = tr.width || 64, th = tr.height || 26;
          const topY = rc.top - th - 8 < 6 ? rc.bottom + 8 : rc.top - th - 8;
          const leftX = Math.max(6, Math.min((window.innerWidth || 800) - tw - 6, rc.left + (rc.width - tw) / 2));
          rTip.style.left = Math.round(leftX) + 'px'; rTip.style.top = Math.round(topY) + 'px';
          rTip.dataset.show = '1';
        }, 150);
      }, true);
      document.addEventListener('pointerout', e => { if (rActive && (e.target === rActive || rActive.contains?.(e.target)) && !rActive.contains?.(e.relatedTarget)) hideRTip(); }, true);
      document.addEventListener('pointerdown', hideRTip, true);
      window.addEventListener('scroll', hideRTip, {passive: true});
    }
    const summaryEl = el('span', 'tl-summary', '');
    if (top) {
      top.append(summaryEl);
      const infoEl = top.querySelector('.room-info');
      if (infoEl && typeof infoEl.before === 'function') infoEl.before(viewToggle);
      else top.append(viewToggle);
    }

    // Persistent Apple spring segmented date control state
    let lastDayKeys = '', daysThumb = null, daysButtons = [], daysBound = false;
    function syncDaysThumb(dl, animate) {
      if (!dl || !daysThumb) return;
      const active = daysButtons.find(b => b.classList.contains('on'));
      if (!active || typeof active.offsetLeft !== 'number' || typeof active.offsetWidth !== 'number' || active.offsetWidth <= 0) {
        dl.classList.remove('is-thumb-ready');
        return;
      }
      if (!animate) dl.classList.remove('is-animated');
      daysThumb.style.setProperty('--seg-x', active.offsetLeft + 'px');
      daysThumb.style.setProperty('--seg-w', active.offsetWidth + 'px');
      dl.classList.add('is-thumb-ready');
      if (!animate && typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => dl.classList.add('is-animated'));
      }
    }

    // Hall: one whole-day board. Each person is a bar running through the periods they sit in the hall.
    // Storage is unchanged: one seat entry per A–D period, as before.
    function hallPeople() {
      const people = new Map();
      S.forEach((_, si) => items(HALL, si).forEach(x => {
        if (!x) return;
        const raw = String(x[0] || '').trim(); if (!raw) return;
        const name = hallName(raw); if (!name) return;
        if (!people.has(name)) people.set(name, {name, rawNames: new Set(), segs: new Map()});
        const p = people.get(name);
        p.rawNames.add(raw);
        const existing = p.segs.get(si);
        if (!existing || (existing[1] === '课后' && x[1] !== '课后')) p.segs.set(si, x);
      }));
      return [...people.values()].sort((p, q) => Math.min(...p.segs.keys()) - Math.min(...q.segs.keys()) || p.name.localeCompare(q.name, 'zh'));
    }
    function matchesHallPerson(x, target) {
      if (!x) return false;
      const raw = String(x[0] || '').trim();
      if (!raw) return false;
      if (typeof target === 'object' && target) return target.rawNames?.has(raw) || hallName(raw) === target.name;
      return raw === target || hallName(raw) === hallName(target);
    }
    function setHallPerson(target, name, wanted, confirmSegs) {
      const oldName = typeof target === 'object' && target ? target.name : hallName(target);
      const cleanNew = hallName(name) || name;
      const renamed = cleanNew !== oldName;
      S.forEach((_, si) => {
        const arr = items(HALL, si).slice();
        const idxs = [];
        arr.forEach((x, idx) => { if (matchesHallPerson(x, target)) idxs.push(idx); });
        if (wanted.has(si)) {
          if (confirmSegs instanceof Set && !confirmSegs.has(si) && !renamed && idxs.length === 1) return;
          const at = idxs[0] ?? -1, prev = at >= 0 ? arr[at] : null;
          const shouldConfirm = confirmSegs === true || (confirmSegs instanceof Set && confirmSegs.has(si));
          const status = prev ? (shouldConfirm && prev[1] === '课后' ? '确定' : prev[1]) : '自习';
          const storedName = !renamed && prev ? prev[0] : name;
          const entry = [storedName, status || '自习', prev ? prev[2] || '' : '', prev ? prev[3] || '' : ''];
          if (at >= 0) {
            arr[at] = entry;
            for (let k = 1; k < idxs.length; k++) arr[idxs[k]] = null;
          } else {
            const free = arr.findIndex(x => !x);
            if (free < 0) arr.push(entry); else arr[free] = entry;
          }
        } else {
          if (!idxs.length) return;
          idxs.forEach(idx => { arr[idx] = null; });
        }
        setCell(HALL, si, arr);
      });
    }
    function hallBoard(col) {
      let maxHall = 0;
      S.forEach((s, si) => {   // period bands: counts, capacity, click to add someone
        const n = seated(items(HALL, si)); if (n > maxHall) maxHall = n;
        const band = el('div', 'tl-hallband' + (n > SEATS ? ' over' : '') + (has(key(HALL, si)) ? ' man' : ''));
        band.append(el('span', 'tl-hallcount', s[0] + ' · ' + n + '/' + SEATS));
        band.title = '大厅 ' + s[0] + ' 段 ' + n + '/' + SEATS;
        band.onclick = () => openHall(null, si);
        place(band, lineOf(toM(s[1])), lineOf(Math.min(toM(s[2]), view.hi)), col); grid.append(band);
      });
      const people = hallPeople(), lanes = Math.max(1, people.length);
      const width = view.cols[HALL] ? view.cols[HALL].getBoundingClientRect().width : 200;
      const vertical = width / lanes < 64;
      people.forEach((person, lane) => {
        const segs = [...person.segs.keys()].sort((a, b) => a - b), runs = [];
        segs.forEach(si => {
          const last = runs[runs.length - 1];
          const isPre = person.segs.get(si)[1] === '课后';
          if (last && last[last.length - 1] === si - 1 && (person.segs.get(last[0])[1] === '课后') === isPre) last.push(si);
          else runs.push([si]);
        });
        runs.forEach(run => {
          const pre = run.every(si => person.segs.get(si)[1] === '课后');
          const from = S[run[0]][1], to = S[run[run.length - 1]][2];
          const bar = el('div', 'tl-hallbar' + (pre ? ' pre' : '') + (vertical ? ' vertical' : ''));
          bar.append(el('span', 'tl-hallname', person.name));
          if (!vertical) bar.append(el('span', 'tl-hallmeta', (pre ? '预占 · ' : '') + run.map(si => S[si][0]).join(' ')));
          bar.style.width = 'calc(' + (100 / lanes) + '% - 6px)';
          bar.style.marginLeft = 'calc(' + (100 * lane / lanes) + '% + 3px)';
          bar.tabIndex = 0; bar.setAttribute('role', 'button');
          const label = person.name + ' 大厅 ' + run.map(si => S[si][0]).join('、') + ' 段 ' + from + '–' + to + (pre ? '（预占）' : '');
          bar.title = label; bar.setAttribute('aria-label', label);
          const act = () => {
            if (pre) { const before = JSON.stringify(ed); setHallPerson(person, person.name, new Set(person.segs.keys()), new Set(run)); commit(before); }
            else openHall(person);
          };
          bar.onclick = e => { e.stopPropagation(); act(); };
          bar.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(); } };
          place(bar, lineOf(toM(from)), lineOf(Math.min(toM(to), view.hi)), col); grid.append(bar);
        });
      });
      return maxHall;
    }
    function parseLessonMeta(lesson) {
      const x = lesson.x;
      const borrowed = /（课表外）$/.test(String(x[1] || ''));
      let who = plain(x[0]), subject = x[1] || '', teacher = x[2] || '';
      if (borrowed) {
        subject = subject.replace(/（课表外）$/, '').trim();
        const arrow = who.indexOf('👉');
        if (arrow >= 0) { teacher = who.slice(0, arrow).trim() || teacher; who = who.slice(arrow + 2).trim() || who; }
      }
      const tone = borrowed ? '5' : tcol[x[2]] || '5';
      return {borrowed, who, subject, teacher, tone};
    }
    function renderAgenda(allLessons, maxHall, nowMin) {
      agendaEl.textContent = '';
      const sorted = allLessons.slice().sort((p, q) => toM(p.lesson.a) - toM(q.lesson.a) || toM(p.lesson.b) - toM(q.lesson.b) || p.lesson.ri - q.lesson.ri);
      if (!sorted.length) {
        const empty = el('div', 'tl-ag-empty');
        empty.append(el('div', '', DATA.missing && !DATA.booking_preview ? '课表待生成' : '今日暂无排课'));
        const addBtn = el('button', 'tl-ag-add-btn', '＋ 添加排课');
        addBtn.type = 'button';
        addBtn.onclick = () => openLesson(null, rooms[0] ?? 0, S[0]?.[1] || '09:00');
        empty.append(addBtn);
        agendaEl.append(empty);
      } else {
        sorted.forEach(({lesson, man, bad}) => {
          const {borrowed, who, subject, teacher, tone} = parseLessonMeta(lesson);
          const card = el('div', 'tl-ag-card' + (borrowed ? ' borrowed' : '') + (man ? ' man' : '') + (bad ? ' bad' : ''));
          card.style.setProperty('--ev-bar', 'var(--t' + tone + 'b)');
          card.style.setProperty('--ev-bg', 'var(--t' + tone + ')');
          card.style.setProperty('--ev-fg', 'var(--t' + tone + 'fg)');
          card.tabIndex = 0; card.setAttribute('role', 'button');
          const roomLabel = R[lesson.ri] || '';
          const subText = [subject, teacher].filter(Boolean).join(' · ');
          card.setAttribute('aria-label', roomLabel + ' ' + lesson.a + '到' + lesson.b + ' ' + who + (subText ? ' ' + subText : '') + (borrowed ? '，易赛' : '') + (bad ? '，时间冲突' : ''));
          const topRow = el('div', 'tl-ag-top');
          const subEl = el('div', 'tl-ag-sub');
          if (subject) subEl.append(el('span', 'tl-ag-subj', subject));
          if (teacher) subEl.append(el('span', 'tl-ag-teacher', (subject ? '· ' : '') + teacher));
          if (!subject && !teacher) subEl.append(el('span', 'tl-ag-subj', borrowed ? '易赛' : '课程'));
          const roomPill = el('span', 'tl-ag-room', (bad ? '⚠️ 冲突 · ' : '') + roomLabel + (borrowed ? ' · 易赛' : ''));
          topRow.append(subEl, roomPill);

          const timeRow = el('div', 'tl-ag-time-row');
          timeRow.append(el('div', 'tl-ag-time', lesson.a + ' – ' + lesson.b));
          const isLive = curD === today && Number.isFinite(nowMin) && nowMin >= toM(lesson.a) && nowMin < toM(lesson.b);
          if (isLive) timeRow.append(el('span', 'tl-ag-live', '进行中'));

          const footRow = el('div', 'tl-ag-foot');
          const whoEl = el('div', 'tl-ag-who');
          const ico = el('span', ''); ico.setAttribute('aria-hidden', 'true'); ico.innerHTML = USER_ICON;
          whoEl.append(ico, document.createTextNode(who || '未命名学生'));
          const rightEl = el('div', 'tl-ag-right');
          if (man) rightEl.append(el('span', 'tl-ag-man', '✎'));
          const chev = el('span', 'tl-ag-chev', '›'); chev.setAttribute('aria-hidden', 'true');
          rightEl.append(chev);
          footRow.append(whoEl, rightEl);

          card.append(topRow, timeRow, footRow);
          card.onclick = () => openLesson(lesson);
          card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLesson(lesson); } };
          agendaEl.append(card);
        });
        const addRow = el('div', 'tl-ag-add-row');
        const addBtn = el('button', 'tl-ag-add-btn', '＋ 添加排课');
        addBtn.type = 'button';
        addBtn.onclick = () => openLesson(null, rooms[0] ?? 0, S[0]?.[1] || '09:00');
        addRow.append(addBtn);
        agendaEl.append(addRow);
      }

      // Compact Hall Self-Study section (grouped by A–D period with exact same confirm / edit handlers)
      const people = hallPeople();
      const hallCard = el('section', 'tl-ag-hall');
      hallCard.setAttribute('aria-label', '大厅自习');
      const hHead = el('div', 'tl-ag-hall-head');
      const hTitle = el('div', 'tl-ag-hall-title');
      hTitle.append(document.createTextNode('大厅自习'));
      const hMeta = el('span', 'tl-ag-hall-meta' + (maxHall > SEATS ? ' over' : ''), people.length ? (people.length + ' 人 · 峰值 ' + maxHall + '/' + SEATS + ' 座') : ('0/' + SEATS + ' 座'));
      hTitle.append(hMeta);
      const hPlus = el('button', 'tl-ag-hall-plus');
      hPlus.type = 'button'; hPlus.title = '添加到大厅'; hPlus.setAttribute('aria-label', '添加到大厅'); hPlus.setAttribute('data-tip', '添加到大厅');
      hPlus.innerHTML = PLUS_ICON;
      hPlus.onclick = () => openHall(null, 0);
      hHead.append(hTitle, hPlus);
      hallCard.append(hHead);

      if (!people.length) {
        hallCard.append(el('div', 'tl-ag-hall-empty', '暂无自习'));
      } else {
        S.forEach((s, si) => {
          const inSeg = people.filter(p => p.segs.has(si));
          const n = seated(items(HALL, si));
          if (!inSeg.length && n === 0) return;
          const pBox = el('div', 'tl-ag-hall-period');
          const pHead = el('button', 'tl-ag-hall-phead');
          pHead.type = 'button';
          pHead.title = '大厅 ' + s[0] + ' 段 ' + s[1] + '–' + s[2];
          pHead.append(el('span', '', s[0] + ' 段  ' + s[1] + '–' + s[2]), el('span', 'tl-ag-hall-pcount' + (n > SEATS ? ' over' : ''), n + '/' + SEATS + ' 座'));
          pHead.onclick = () => openHall(null, si);
          const chips = el('div', 'tl-ag-hall-chips');
          inSeg.forEach(person => {
            const isPre = person.segs.get(si)?.[1] === '课后';
            const chip = el('button', 'tl-ag-chip' + (isPre ? ' pre' : ''));
            chip.type = 'button';
            chip.append(document.createTextNode(person.name));
            if (isPre) chip.append(el('span', 'tl-ag-chip-tag', '待确认'));
            chip.title = person.name + ' · ' + s[0] + ' 段' + (isPre ? '（预占）' : '');
            chip.setAttribute('aria-label', chip.title);
            chip.onclick = e => {
              e.stopPropagation();
              if (isPre) {
                const before = JSON.stringify(ed);
                setHallPerson(person, person.name, new Set(person.segs.keys()), new Set([si]));
                commit(before);
              } else {
                openHall(person);
              }
            };
            chips.append(chip);
          });
          pBox.append(pHead, chips);
          hallCard.append(pBox);
        });
      }
      agendaEl.append(hallCard);
    }
    function lessonNode(lesson, col, lane, lanes, man, bad) {
      const minutes = toM(lesson.b) - toM(lesson.a);
      // Borrowed rooms ("（课表外）") read like lessons — student, then subject·teacher — and are always grey.
      // A booking label "易赛 老师👉学生" splits into teacher and student; the stored entry is unchanged.
      const {borrowed, who, subject, teacher, tone} = parseLessonMeta(lesson);
      const node = el('div', 'k tl-lesson' + (borrowed ? ' borrowed' : '') + (minutes < 45 ? ' short' : '') + (man ? ' man' : '') + (bad ? ' bad' : ''));
      node.style.background = 'var(--t' + tone + ')';
      node.style.color = 'var(--t' + tone + 'fg)';
      node.style.borderLeftColor = 'var(--t' + tone + 'b)';
      node.style.setProperty('--ev-bar', 'var(--t' + tone + 'b)');
      node.append(el('div', 'w', who));
      node.append(el('div', 'tt', lesson.a + '–' + lesson.b));
      const sub = [subject, teacher].filter(Boolean).join('·');
      if (sub) node.append(el('div', 's', sub));
      node.tabIndex = 0; node.setAttribute('role', 'button');
      node.setAttribute('aria-label', R[lesson.ri] + ' ' + lesson.a + '到' + lesson.b + ' ' + who + (sub ? ' ' + sub : '') + (borrowed ? '，易赛' : '') + (bad ? '，时间冲突' : ''));
      node.title = who + ' ' + lesson.a + '–' + lesson.b + (sub ? '\n' + sub : '') + (borrowed ? '\n易赛（课表外）' : '') + (bad ? '\n⚠️ 与同教室另一节课时间重叠' : '');
      node.style.width = 'calc(' + (100 / lanes) + '% - ' + (lanes > 1 ? 8 : 10) + 'px)';
      node.style.marginLeft = 'calc(' + (100 * lane / lanes) + '% + 5px)';
      place(node, lineOf(toM(lesson.a)), lineOf(toM(lesson.b)), col);
      node.addEventListener('pointerdown', e => lessonDown(e, node, lesson));
      node.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLesson(lesson); } };
      return node;
    }
    function timelineRender() {
      if (tdrag?.active && curD === renderedDay) { pendingRender = true; return; }
      if (tdrag) { if (tdrag.raf) cancelAnimationFrame(tdrag.raf); if (tdrag.active) tdrag = null; }
      pendingRender = false; renderedDay = curD;
      if (typeof curD === 'string' && typeof mdD === 'function') document.title = 'Wayon 教室使用 ' + mdD(curD);
      grid.textContent = ''; grid.classList.add('tl');
      const current = rooms.map(ri => lessonsOf(ri, items));
      let lo = toM(S[0][1]), hi = toM(S[S.length - 1][2]);
      current.flat().forEach(l => { lo = Math.min(lo, toM(l.a)); hi = Math.max(hi, toM(l.b)); });
      lo = Math.floor(lo / 30) * 30; hi = Math.ceil(hi / 30) * 30;
      const rows = (hi - lo) / STEP, rowH = rowHeight(rows), hallCol = R.length + 1;
      view = {lo, hi, rowH, cols: {}};
      grid.style.setProperty('grid-template-columns', '60px repeat(' + rooms.length + ',minmax(108px,1fr)) minmax(190px,1.15fr)', 'important');
      grid.style.setProperty('grid-template-rows', '38px repeat(' + rows + ',' + rowH + 'px)', 'important');
      const corner = el('div', 'h tl-corner', '时间'); place(corner, 1, 2, 1); grid.append(corner);
      R.forEach((name, ri) => {
        const head = el('div', 'h', name.replace('教室', '').replace('（自习）', ''));
        if (ri === HALL) head.append(el('small', '', SEATS + ' 座'));
        else if (S.some((_, si) => has(key(ri, si)))) { head.classList.add('man'); head.title = '已手动修改'; }
        place(head, 1, 2, ri + 2); grid.append(head);
        view.cols[ri] = head;
      });
      const gaps = [];
      for (let i = 0; i + 1 < S.length; i++) gaps.push([toM(S[i][2]), toM(S[i + 1][1])]);
      const off = m => gaps.some(([a, b]) => m >= a && m < b);
      for (let m = lo; m < hi; m += 30) {
        const label = el('div', 'tl-time' + (m % 60 ? '' : ' hour') + (m === lo ? ' first' : ''), toT(m));
        place(label, lineOf(m), lineOf(m) + 2, 1); grid.append(label);
        rooms.forEach(ri => {
          for (let part = 0; part < 30; part += 10) {
            const t = m + part, slot = el('div', 'tl-slot' + (part ? ' sub' : m % 60 ? ' half' : '') + (off(t) ? ' off' : ''));
            if (part) slot.style.borderTopColor = 'transparent';
            slot.setAttribute('aria-hidden', 'true');
            slot.onclick = () => { if (!tdrag) openLesson(null, ri, toT(t)); };
            place(slot, lineOf(t), lineOf(t + 10), ri + 2); grid.append(slot);
          }
        });
      }
      let bad = 0, maxHall = 0, nowMin = NaN;
      const allLessons = [];
      rooms.forEach((ri, i) => {
        const list = current[i], originals = new Set(lessonsOf(ri, orig).map(l => l.id));
        // Overlapping lessons in one room sit side by side and are flagged as a conflict.
        const lane = [], clusters = [];
        list.forEach(l => {
          let c = clusters[clusters.length - 1];
          if (!c || l.a >= c.end) { c = {end: l.b, ends: []}; clusters.push(c); }
          if (l.b > c.end) c.end = l.b;
          let j = c.ends.findIndex(e => e <= l.a); if (j < 0) j = c.ends.length;
          c.ends[j] = l.b; lane.push([c, j]);
        });
        list.forEach((l, k) => {
          const [c, j] = lane[k], conflict = c.ends.length > 1, isMan = !originals.has(l.id);
          if (conflict) bad++;
          allLessons.push({lesson: l, man: isMan, bad: conflict});
          grid.append(lessonNode(l, ri + 2, j, c.ends.length, isMan, conflict));
        });
      });
      maxHall = hallBoard(hallCol);
      if (curD === today) {
        const now = new Date(new Date().getTime() + 8 * 3600000), m = now.getUTCHours() * 60 + now.getUTCMinutes();
        nowMin = m;
        if (m >= lo && m < hi) {
          const line = el('div', 'tl-now'); line.style.marginTop = ((m - lo) % STEP) / STEP * rowH + 'px';
          line.append(el('span', 'tl-now-badge', toT(m)));
          line.setAttribute('aria-hidden', 'true'); place(line, lineOf(m - (m - lo) % STEP), lineOf(m - (m - lo) % STEP) + 1, '2 / ' + (hallCol + 1)); grid.append(line);
        }
      }
      renderAgenda(allLessons, maxHall, nowMin);
      syncViewMode(false);
      const legend = $('lg'), anyBorrowed = !!grid.querySelector('.tl-lesson.borrowed');
      if (legend) {
        if (legend.querySelector?.('.lg-pre,.lg-ok')) {
          const notes = [...(legend.children || [])].filter(span => span.querySelector?.('.lg-pre,.lg-ok'));
          const note = el('span', 'lg-hall-note');
          const swatch = el('i', 'lg-hall-swatch'); swatch.setAttribute('aria-hidden', 'true');
          note.append(swatch, document.createTextNode('大厅预占'));
          notes.forEach(span => span.remove());
          legend.append(note);
        }
        if (anyBorrowed && !legend.querySelector('.lg-borrowed')) {
          const item = el('span', 'lg-borrowed'), dot = el('i'); dot.style.background = 'var(--t5b)';
          item.append(dot, document.createTextNode('易赛')); legend.prepend(item);
        } else if (!anyBorrowed) legend.querySelector('.lg-borrowed')?.remove();
      }
      const foot = $('f');
      if (foot && foot.textContent.includes('按住课程块')) foot.textContent = foot.textContent.split('按住课程块')[0].trim();
      const pairs = Math.ceil(bad / 2);
      const cf = $('cf');
      if (cf) {
        if (DATA.missing) {
          cf.className = 'miss';
          cf.hidden = false;
          cf.textContent = DATA.booking_preview ? '课表待更新 · 已显示借用预留' : '这天还没生成';
        } else if (bad > 0 || maxHall > SEATS) {
          cf.className = 'no';
          cf.hidden = false;
          const alerts = [];
          if (bad > 0) alerts.push('⚠️ ' + pairs + ' 处教室时间重叠');
          if (maxHall > SEATS) alerts.push('⚠️ 大厅超员 ' + maxHall + '/' + SEATS);
          cf.textContent = alerts.join(' · ');
        } else {
          // Zero conflicts: stay silently hidden instead of taking space with a green status badge.
          cf.className = 'ok';
          cf.textContent = '';
          cf.hidden = true;
        }
      }
      const totalLessons = current.reduce((acc, list) => acc + list.length, 0);
      summaryEl.textContent = DATA.missing ? '' : (totalLessons + ' 节排课 · 大厅 ' + maxHall + '/' + SEATS + ' 座');

      const dl = $('days');
      if (dl) {
        const dayKeys = [...new Set([today, tomorrow, ...Object.keys(ALL).filter(d => d >= today)])].sort().slice(0, 7);
        const keysStr = dayKeys.join(',');
        if (keysStr !== lastDayKeys) {
          lastDayKeys = keysStr;
          dl.textContent = '';
          dl.setAttribute('role', 'group');
          dl.setAttribute('aria-label', '选择课表日期');
          daysThumb = el('span', 'tl-seg-thumb');
          daysThumb.setAttribute('aria-hidden', 'true');
          dl.append(daysThumb);
          daysButtons = dayKeys.map(d => {
            const on = d === curD;
            const b = el('button', on ? 'on' : '', relD(d) + mdD(d));
            b.type = 'button';
            b.dataset.day = d;
            b.setAttribute('aria-pressed', String(on));
            b.onclick = () => { if (d !== curD) runViewTransition(() => { useDay(d); syncViewMode(activeViewMode() === 'agenda'); }); };
            dl.append(b);
            return b;
          });
          if (!daysBound && typeof dl.addEventListener === 'function') {
            daysBound = true;
            dl.addEventListener('keydown', e => {
              const i = daysButtons.indexOf(e.target);
              if (i < 0) return;
              let next = -1;
              if (e.key === 'ArrowRight') next = (i + 1) % daysButtons.length;
              else if (e.key === 'ArrowLeft') next = (i - 1 + daysButtons.length) % daysButtons.length;
              else if (e.key === 'Home') next = 0;
              else if (e.key === 'End') next = daysButtons.length - 1;
              if (next >= 0 && daysButtons[next]) {
                e.preventDefault();
                daysButtons[next].focus();
                const targetDay = daysButtons[next].dataset.day;
                if (targetDay && targetDay !== curD) runViewTransition(() => { useDay(targetDay); syncViewMode(activeViewMode() === 'agenda'); });
              }
            });
            if (typeof ResizeObserver === 'function') new ResizeObserver(() => syncDaysThumb(dl, false)).observe(dl);
          }
          syncDaysThumb(dl, false);
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => syncDaysThumb(dl, false));
        } else {
          daysButtons.forEach((b, idx) => {
            const d = dayKeys[idx], on = d === curD;
            b.classList.toggle('on', on);
            b.setAttribute('aria-pressed', String(on));
            b.textContent = relD(d) + mdD(d);
          });
          syncDaysThumb(dl, true);
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => syncDaysThumb(dl, true));
        }
      }
    }
    // Drag a lesson to another room or time; the preview snaps to 10 minutes and keeps the length.
    function lessonDown(e, node, lesson) {
      if (e.button !== undefined && e.button !== 0) return;
      e.stopPropagation();
      const r = node.getBoundingClientRect();
      tdrag = {active: true, pointerId: e.pointerId, node, lesson, x0: e.clientX, y0: e.clientY, grab: e.clientY - r.top, moved: false, preview: null, target: null, raf: 0, px: 0, py: 0};
      try { node.setPointerCapture(e.pointerId); } catch (_) {}
      node.onpointermove = lessonMove; node.onpointerup = lessonUp; node.onpointercancel = () => finishDrag(false);
    }
    function dropAt(px, py) {
      const length = toM(tdrag.lesson.b) - toM(tdrag.lesson.a);
      const ri = rooms.find(r => { const box = view.cols[r].getBoundingClientRect(); return px >= box.left - 4 && px <= box.right + 4; });
      if (ri === undefined) return null;
      const topY = view.cols[ri].getBoundingClientRect().bottom;
      let start = view.lo + Math.round((py - tdrag.grab - topY) / (view.rowH * SNAP / STEP)) * SNAP;
      start = Math.max(view.lo, Math.min(view.hi - length, start));
      return {ri, a: toT(start), b: toT(start + length)};
    }
    function paintDrag() {
      if (!tdrag?.active) return;
      tdrag.raf = 0;
      const target = dropAt(tdrag.px, tdrag.py);
      tdrag.target = target;
      if (!target) { if (tdrag.preview) tdrag.preview.hidden = true; return; }
      if (!tdrag.preview) { tdrag.preview = el('div', 'tl-preview'); grid.append(tdrag.preview); }
      tdrag.preview.hidden = false;
      tdrag.preview.textContent = R[target.ri].replace('教室', '') + ' ' + target.a + '–' + target.b;
      place(tdrag.preview, lineOf(toM(target.a)), lineOf(toM(target.b)), target.ri + 2);
    }
    function lessonMove(e) {
      if (!tdrag?.active) return;
      tdrag.px = e.clientX; tdrag.py = e.clientY;
      if (!tdrag.moved) { if (Math.hypot(e.clientX - tdrag.x0, e.clientY - tdrag.y0) < 5) return; tdrag.moved = true; tdrag.node.classList.add('dragging'); }
      if (!tdrag.raf) tdrag.raf = requestAnimationFrame(paintDrag);
    }
    function finishDrag(apply, quiet) {
      const d = tdrag; if (!d || !d.active) return;
      d.active = false;
      if (d.raf) cancelAnimationFrame(d.raf);
      d.node.onpointermove = d.node.onpointerup = d.node.onpointercancel = null;
      setTimeout(() => { if (tdrag === d) tdrag = null; }, 0);
      const t = d.target, l = d.lesson;
      if (apply && t && (t.ri !== l.ri || t.a !== l.a)) {
        const before = JSON.stringify(ed);
        removeLesson(l); addLesson(t.ri, l.x[0] || '', l.x[1] || '', l.x[2] || '', t.a, t.b);
        commit(before);
      } else if (!quiet || pendingRender) render();
    }
    function lessonUp(e) {
      if (!tdrag?.active) return;
      if (!tdrag.moved) { const lesson = tdrag.lesson; finishDrag(false, true); openLesson(lesson); return; }
      tdrag.px = e.clientX; tdrag.py = e.clientY; paintDrag(); finishDrag(true);
    }
    window.addEventListener('blur', () => { if (tdrag?.active) finishDrag(false); });
    document.addEventListener('pointercancel', e => { if (tdrag?.active && (tdrag.pointerId === undefined || e.pointerId === tdrag.pointerId)) finishDrag(false); }, true);
    document.addEventListener('pointerup', e => { if (tdrag?.active && (tdrag.pointerId === undefined || e.pointerId === tdrag.pointerId) && !tdrag.node.isConnected) finishDrag(false); }, true);
    // Lesson editor: who / subject / teacher / room / start / end. Only this page's table changes.
    const sheetBackdrop = el('div', 'tl-sheet-backdrop'); sheetBackdrop.setAttribute('aria-hidden', 'true');
    const sheet = el('div', 'sheet'); sheet.id = 'tlsh'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); sheet.setAttribute('aria-labelledby', 'tlsh-title');
    const shHead = el('div', 'tl-sh-head'), title = el('div', 't'), bClose = el('button', 'tl-icon-btn tl-close');
    title.id = 'tlsh-title';
    bClose.type = 'button'; bClose.title = '关闭'; bClose.setAttribute('aria-label', '关闭'); bClose.setAttribute('data-tip', '关闭'); bClose.innerHTML = CLOSE_ICON;
    shHead.append(title, bClose);
    const fields = el('div', 'tl-fields'), err = el('div', 'tl-err');
    const field = (label, input) => { const box = el('label', '', label); box.append(input); fields.append(box); return input; };
    const inWho = field('学生 / 班级', el('input')), inSub = field('科目', el('input')), inTeacher = field('老师', el('input'));
    const inRoom = field('教室', el('select')), inA = field('开始', el('input')), inB = field('结束', el('input'));
    inA.type = inB.type = 'time'; inA.step = inB.step = 600;
    const teacherList = el('datalist'); teacherList.id = 'tl-teachers'; inTeacher.setAttribute('list', teacherList.id);
    rooms.forEach(ri => { const o = el('option', '', R[ri]); o.value = String(ri); inRoom.append(o); });
    const row = el('div', 'row');
    const bDel = el('button', 'tl-icon-btn danger');
    bDel.type = 'button'; bDel.title = '删除'; bDel.setAttribute('aria-label', '删除'); bDel.setAttribute('data-tip', '删除'); bDel.innerHTML = TRASH_ICON;
    const bReset = el('button', 'tl-icon-btn');
    bReset.type = 'button'; bReset.title = '恢复原样'; bReset.setAttribute('aria-label', '恢复这间教室原样'); bReset.setAttribute('data-tip', '恢复原样'); bReset.innerHTML = RESET_ICON;
    const bSpacer = el('span', 'tl-row-spacer');
    const bCancel = el('button', ''); bCancel.type = 'button'; bCancel.append(el('span', '', '取消'));
    const bSave = el('button', 'pri', '保存'); bSave.type = 'button';
    row.append(bDel, bReset, bSpacer, bCancel, bSave);
    sheet.append(shHead, fields, err, row, teacherList); document.body.append(sheetBackdrop, sheet);
    let lessonTrigger = null, hallTrigger = null;
    const restoreFocus = target => {
      if (target && target.isConnected && typeof target.focus === 'function') {
        try { target.focus({ preventScroll: true }); } catch { try { target.focus(); } catch {} }
      }
    };
    const syncBackdrop = () => {
      sheetBackdrop.classList.toggle('on', sheet.classList.contains('on') || hallSheet.classList.contains('on'));
    };
    function openLesson(lesson, ri, start) {
      if (hallSheet.classList.contains('on')) closeHall();
      const ae = document.activeElement;
      lessonTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
      sheetLesson = lesson;
      teacherList.textContent = ''; (DATA.teachers || []).forEach(t => { const o = el('option'); o.value = t; teacherList.append(o); });
      const r = lesson ? lesson.ri : ri, a = lesson ? lesson.a : start;
      const b = lesson ? lesson.b : toT(Math.min(toM(start) + 60, view.hi + 120));
      title.textContent = lesson ? '修改课程' : '添加课程 · ' + R[r] + ' ' + a;
      inWho.value = lesson ? lesson.x[0] || '' : '';
      inSub.value = lesson ? lesson.x[1] || '' : ''; inTeacher.value = lesson ? lesson.x[2] || '' : '';
      inRoom.value = String(r); inA.value = a; inB.value = b; err.textContent = '';
      bDel.hidden = !lesson; bReset.hidden = !S.some((_, si) => has(key(r, si)));
      sheet.classList.add('on'); syncBackdrop(); (lesson ? inA : inWho).focus();
    }
    const closeLesson = () => {
      sheet.classList.remove('on'); sheetLesson = null; syncBackdrop();
      const target = lessonTrigger; lessonTrigger = null; restoreFocus(target);
    };
    bClose.onclick = closeLesson;
    bCancel.onclick = closeLesson;
    bSave.onclick = () => {
      const who = inWho.value.trim(), a = inA.value, b = inB.value, ri = +inRoom.value;
      if (!who) { err.textContent = '请填写学生或班级'; inWho.focus(); return; }
      if (!/^\d{2}:\d{2}$/.test(a) || !/^\d{2}:\d{2}$/.test(b) || a >= b) { err.textContent = '结束时间要晚于开始时间'; inB.focus(); return; }
      const before = JSON.stringify(ed);
      if (sheetLesson) removeLesson(sheetLesson);
      addLesson(ri, who, inSub.value.trim(), inTeacher.value.trim(), a, b);
      closeLesson(); commit(before);
    };
    bDel.onclick = () => { if (!sheetLesson) return; const before = JSON.stringify(ed); removeLesson(sheetLesson); closeLesson(); commit(before); };
    bReset.onclick = () => { const ri = sheetLesson ? sheetLesson.ri : +inRoom.value, before = JSON.stringify(ed); S.forEach((_, si) => setCell(ri, si, null)); closeLesson(); commit(before); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('on')) closeLesson(); });
    // Hall editor: a name and the periods that person sits in the hall.
    const hallSheet = el('div', 'sheet'); hallSheet.id = 'tlhall'; hallSheet.setAttribute('role', 'dialog'); hallSheet.setAttribute('aria-modal', 'true'); hallSheet.setAttribute('aria-labelledby', 'tlhall-title');
    const hHead = el('div', 'tl-sh-head'), hTitle = el('div', 't'), hClose = el('button', 'tl-icon-btn tl-close');
    hTitle.id = 'tlhall-title';
    hClose.type = 'button'; hClose.title = '关闭'; hClose.setAttribute('aria-label', '关闭'); hClose.setAttribute('data-tip', '关闭'); hClose.innerHTML = CLOSE_ICON;
    hHead.append(hTitle, hClose);
    const hFields = el('div', 'tl-fields'), hErr = el('div', 'tl-err'), hSegs = el('div', 'tl-hallsegs');
    const hName = el('input'); { const box = el('label', '', '姓名'); box.append(hName); hFields.append(box); }
    const hChecks = S.map((s, si) => { const box = el('label', 'tl-hallseg'), c = el('input'); c.type = 'checkbox'; c.value = String(si); box.append(c, document.createTextNode(s[0] + ' 段 ' + s[1] + '–' + s[2])); hSegs.append(box); return c; });
    const hRow = el('div', 'row');
    const hDel = el('button', 'tl-icon-btn danger');
    hDel.type = 'button'; hDel.title = '从大厅移除'; hDel.setAttribute('aria-label', '从大厅移除'); hDel.setAttribute('data-tip', '删除'); hDel.innerHTML = TRASH_ICON;
    const hSpacer = el('span', 'tl-row-spacer');
    const hCancel = el('button', ''); hCancel.type = 'button'; hCancel.append(el('span', '', '取消'));
    const hSave = el('button', 'pri', '保存'); hSave.type = 'button';
    hRow.append(hDel, hSpacer, hCancel, hSave);
    hallSheet.append(hHead, hFields, hSegs, hErr, hRow);
    document.body.append(hallSheet);
    sheetBackdrop.onclick = () => {
      if (sheet.classList.contains('on')) closeLesson();
      if (hallSheet.classList.contains('on')) closeHall();
    };
    let hallPerson = null;
    function openHall(person, si) {
      if (sheet.classList.contains('on')) closeLesson();
      const ae = document.activeElement;
      hallTrigger = ae && ae !== document.body && typeof ae.focus === 'function' ? ae : null;
      hallPerson = person;
      hTitle.textContent = person ? '大厅 · ' + plain(person.name) : '添加到大厅';
      hName.value = person ? person.name : '';
      hChecks.forEach((c, i) => { c.checked = person ? person.segs.has(i) : i === si; });
      hDel.hidden = !person; hErr.textContent = '';
      hallSheet.classList.add('on'); syncBackdrop(); hName.focus();
    }
    const closeHall = () => {
      hallSheet.classList.remove('on'); hallPerson = null; syncBackdrop();
      const target = hallTrigger; hallTrigger = null; restoreFocus(target);
    };
    hClose.onclick = closeHall;
    hCancel.onclick = closeHall;
    hSave.onclick = () => {
      const name = hName.value.trim(), wanted = new Set(hChecks.filter(c => c.checked).map(c => +c.value));
      if (!name) { hErr.textContent = '请填写姓名'; hName.focus(); return; }
      if (!wanted.size) { hErr.textContent = '请至少选一个时段'; return; }
      const before = JSON.stringify(ed);
      if (hallPerson && hallName(name) !== hallPerson.name) {
        setHallPerson(hallPerson, hallPerson.name, new Set(), false);
        setHallPerson(name, name, wanted, true);
      } else {
        setHallPerson(hallPerson || name, name, wanted, true);
      }
      closeHall(); commit(before);
    };
    hDel.onclick = () => { if (!hallPerson) return; const before = JSON.stringify(ed); setHallPerson(hallPerson, hallPerson.name, new Set(), false); closeHall(); commit(before); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && hallSheet.classList.contains('on')) closeHall(); });
    render = timelineRender;   // the page's own commit/useDay/cloud apply call render()
    if (typeof useDay === 'function') {
      const origUseDay = useDay;
      useDay = d => { origUseDay(d); if (typeof curD === 'string' && typeof mdD === 'function') document.title = 'Wayon 教室使用 ' + mdD(curD); };
    }
    if (scroller && typeof ResizeObserver === 'function') {
      let last = 0;
      new ResizeObserver(() => { if (!view || tdrag) return; const next = rowHeight((view.hi - view.lo) / STEP); if (next !== view.rowH && next !== last) { last = next; render(); } }).observe(scroller);
    }
    setInterval(() => { if (!document.hidden && !tdrag && !sheet.classList.contains('on') && !hallSheet.classList.contains('on') && curD === today) render(); }, 300000);
    render();
  }

  const setup = () => {
    if (document.body.classList.contains('wayon-workbench')) {
      let scheduled = false;
      const syncFrameTheme = () => {
        const frame = document.getElementById('classroom-frame');
        if (!frame?.contentWindow || typeof location === 'undefined') return;
        try { frame.contentWindow.postMessage({type: 'wayon-theme', theme: readDocumentTheme(document)}, location.origin); } catch (_) {}
      };
      const fit = () => {
        scheduled = false;
        const frame = document.getElementById('classroom-frame'); if (!frame) return;
        if (!frame.dataset.wayonThemeBound) {
          frame.dataset.wayonThemeBound = '1';
          frame.addEventListener('load', syncFrameTheme);
        }
        syncFrameTheme();
        const top = frame.getBoundingClientRect().top + (Number(window.scrollY) || 0);
        const minimum = window.innerWidth <= 700 ? 620 : 360;
        const mc = frame.closest?.('.main-content');
        const bottom = (mc && typeof getComputedStyle === 'function' ? parseFloat(getComputedStyle(mc).paddingBottom) : 18) || 18;
        const height = Math.max(minimum, Math.floor(window.innerHeight - top - Math.max(18, bottom)));
        const value = height + 'px';
        if (frame.style.getPropertyValue('--room-frame-height') !== value) frame.style.setProperty('--room-frame-height', value);
      };
      const schedule = () => { if (!scheduled && document.getElementById('classroom-frame')) { scheduled = true; requestAnimationFrame(fit); } };
      if (typeof MutationObserver === 'function') {
        new MutationObserver(schedule).observe(document.body, {childList: true, subtree: true});
        if (document.documentElement) new MutationObserver(syncFrameTheme).observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme']});
        if (document.head) new MutationObserver(syncFrameTheme).observe(document.head, {childList: true, subtree: true, attributes: true, attributeFilter: ['content']});
      }
      if (typeof ResizeObserver === 'function') new ResizeObserver(schedule).observe(document.querySelector('.app-layout') || document.body);
      window.addEventListener('resize', schedule); schedule(); return;
    }
    if (!document.body.classList.contains('wayon-room')) return;

    // Mark root for scoped Cupertino light/dark color-scheme and apply explicit theme handoff.
    document.documentElement?.classList?.add('wayon-room-root');
    const isEmbedded = (() => { try { return typeof window !== 'undefined' && window.self !== window.top; } catch (_) { return false; } })();
    if (isEmbedded) { document.documentElement?.classList?.add('is-embedded'); document.body.classList.add('is-embedded'); }
    let schemeMeta = document.querySelector?.('meta[name="color-scheme"]') || null;
    if (!schemeMeta && document.head) {
      schemeMeta = document.createElement('meta');
      schemeMeta.setAttribute('name', 'color-scheme');
      schemeMeta.setAttribute('content', 'light dark');
      document.head.append(schemeMeta);
    }
    const applyTheme = theme => {
      const next = theme === 'dark' || theme === 'light' ? theme : '';
      if (document.documentElement?.dataset) {
        if (next) document.documentElement.dataset.theme = next;
        else delete document.documentElement.dataset.theme;
      }
      if (schemeMeta) schemeMeta.setAttribute('content', next || 'light dark');
    };
    try {
      const urlTheme = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('theme') : '';
      if (urlTheme === 'dark' || urlTheme === 'light') applyTheme(urlTheme);
      else if (isEmbedded && window.parent && window.parent !== window) applyTheme(readDocumentTheme(window.parent.document));
    } catch (_) {}
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('message', e => {
        if (typeof location !== 'undefined' && e.origin === location.origin && e.data?.type === 'wayon-theme') applyTheme(e.data.theme);
      });
    }

    const top = document.querySelector('.top'), grid = document.getElementById('g');
    if (!top || !grid) return;
    const legendEl = document.getElementById('lg');
    if (legendEl && legendEl.parentNode !== top) top.append(legendEl);

    const info = document.createElement('details'); info.className = 'room-info';
    const summary = document.createElement('summary'); summary.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#0F6CBD" fill-opacity=".14" stroke="#0F6CBD" stroke-width="1.75"/><path d="M12 11v5M12 8h.01" stroke="#0F6CBD" stroke-width="1.9" stroke-linecap="round"/></svg>'; summary.title = '课表状态'; summary.setAttribute('aria-label', '课表状态'); summary.setAttribute('data-tip', '状态');
    const panel = document.createElement('div'); panel.className = 'room-info-panel';
    const status = document.querySelector('body>[role="status"]'); if (status) panel.append(status);
    const sync = document.getElementById('sync'); if (sync) panel.append(sync);
    info.append(summary, panel); top.append(info);
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && info.open) info.open = false; });

    const plain = value => String(value || '').replace(/[【】「」]/g, '').trim();
    const decorate = () => {
      // Names only: brackets around a student name are presentation, never stored data.
      grid.querySelectorAll('.k .w').forEach(node => { const next = plain(node.textContent); if (next !== node.textContent) node.textContent = next; });
      // A lesson that continues from the previous slot is shown as a continuation, not a blank cell.
      grid.querySelectorAll('.c.used:not(.seat)').forEach(cell => {
        if (cell.querySelector('.k,.room-cont')) return;
        let list = [];
        try { if (typeof items === 'function') list = items(Number(cell.dataset.ri), Number(cell.dataset.si)) || []; } catch (_) { list = []; }
        const lessons = list.filter(Boolean);
        const box = document.createElement('div'); box.className = 'room-cont';
        if (!lessons.length) { box.textContent = '占用中'; cell.append(box); return; }
        for (const x of lessons) {
          const line = document.createElement('div');
          const who = document.createElement('b'); who.textContent = plain(x[0]) || '课程';
          const end = String(x[3] || '').split('-')[1];
          line.append(who, document.createTextNode(' 接上节' + (end ? ' · 至 ' + end.trim() : '')));
          box.append(line);
        }
        cell.setAttribute('aria-label', '上一时段课程延续：' + lessons.map(x => plain(x[0])).join('、'));
        cell.append(box);
      });
      grid.querySelectorAll('.k:not(.chip) .s').forEach(node => {
        if (node.dataset.roomLayout) return;
        node.dataset.roomLayout = '1'; const text = node.textContent, i = text.lastIndexOf('·'); if (i < 0) return;
        const subject = document.createElement('span'), teacher = document.createElement('span');
        subject.className = 'room-subject'; teacher.className = 'room-teacher';
        subject.textContent = text.slice(0, i); teacher.textContent = text.slice(i + 1);
        node.replaceChildren(subject, teacher);
      });
      grid.querySelectorAll('.hallbox').forEach(box => {
        const free = box.querySelector('.seat.free');
        if (free && !free.classList.contains('room-seat-add')) {
          free.classList.add('room-seat-add'); free.textContent = '＋ 加座';
          free.title = free.getAttribute('aria-label') + '：添加自习';
        }
      });
      // Hall notes collapse into one quiet item at the end of the legend.
      const legend = document.getElementById('lg');
      if (legend && legend.querySelector('.lg-pre,.lg-ok')) {
        const notes = [...legend.children].filter(span => span.querySelector('.lg-pre,.lg-ok'));
        const note = document.createElement('span'); note.className = 'lg-hall-note';
        const swatch = document.createElement('i'); swatch.className = 'lg-hall-swatch'; swatch.setAttribute('aria-hidden', 'true');
        note.append(swatch, document.createTextNode('大厅预占'));
        notes.forEach(span => span.remove()); legend.append(note);
      }
      const foot = document.getElementById('f'); if (foot && foot.textContent.includes('按住课程块')) foot.textContent = foot.textContent.split('按住课程块')[0].trim();
    };
    installTimeline(grid, top);
    decorate(); new MutationObserver(decorate).observe(grid, {childList: true});
    // Narrow screens: say that the room table scrolls sideways, and hide the hint at the end.
    const scroller = grid.closest('.room-scroll');
    if (scroller) {
      const hint = document.createElement('div'); hint.className = 'room-scroll-hint'; hint.setAttribute('aria-hidden', 'true'); hint.textContent = '← 左右滑动查看全部教室 →';
      scroller.before(hint);
      const update = () => { const more = scroller.scrollWidth - scroller.clientWidth > 4; document.body.classList.toggle('room-overflow', more); hint.style.visibility = more && scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 4 ? 'visible' : 'hidden'; };
      scroller.addEventListener('scroll', update, {passive: true}); window.addEventListener('resize', update);
      if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(scroller);
      update();
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, {once: true}); else setup();
})();
