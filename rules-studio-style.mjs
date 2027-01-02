// Component-scoped Spatial Frosted Glass presentation for the task rules editor.
// Desktop first (1280–1440): frosted roster on the left, frosted glass rule cards on the right.
export const STYLE = String.raw`
.rules-studio,
.wayon-rules-dialog {
  color-scheme: light dark;
  --rs-sans: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", "PingFang SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif;

  /* Raw Light (Spatial Frosted Glass) & Dark Tokens */
  --rs-bg-light: #EEF2F7;
  --rs-bg-dark: #0D1117;
  --rs-surface-light: rgba(255, 255, 255, 0.74);
  --rs-surface-dark: rgba(24, 29, 39, 0.76);
  --rs-well-light: rgba(255, 255, 255, 0.54);
  --rs-well-dark: rgba(24, 29, 39, 0.56);
  --rs-zebra-light: rgba(15, 23, 42, 0.025);
  --rs-zebra-dark: rgba(255, 255, 255, 0.028);
  --rs-hover-light: rgba(20, 23, 31, 0.055);
  --rs-hover-dark: rgba(232, 238, 248, 0.09);
  --rs-ink-light: #14171F;
  --rs-ink-dark: #F2F5F9;
  --rs-secondary-light: #3A4252;
  --rs-secondary-dark: #C8D1DF;
  --rs-muted-light: #636E82;
  --rs-muted-dark: #8E9AB0;
  --rs-line-light: rgba(15, 23, 42, 0.075);
  --rs-line-dark: rgba(255, 255, 255, 0.085);
  --rs-line-strong-light: rgba(15, 23, 42, 0.14);
  --rs-line-strong-dark: rgba(255, 255, 255, 0.16);
  --rs-card-rim-light: rgba(255, 255, 255, 0.94);
  --rs-card-rim-dark: rgba(255, 255, 255, 0.13);
  --rs-card-ring-light: rgba(255, 255, 255, 0.72);
  --rs-card-ring-dark: rgba(255, 255, 255, 0.10);
  --rs-shadow1-light: rgba(15, 23, 42, 0.08);
  --rs-shadow1-dark: rgba(0, 0, 0, 0.48);
  --rs-shadow2-light: rgba(15, 23, 42, 0.04);
  --rs-shadow2-dark: rgba(0, 0, 0, 0.28);

  --rs-blue-light: #181C24;
  --rs-blue-dark: #F2F5F9;
  --rs-blue-hover-light: #252B37;
  --rs-blue-hover-dark: #FFFFFF;
  --rs-tab-line-light: #14171F;
  --rs-tab-line-dark: #F2F5F9;
  --rs-blue-soft-light: rgba(20, 23, 31, 0.065);
  --rs-blue-soft-dark: rgba(232, 238, 248, 0.10);
  --rs-blue-ink-light: #14171F;
  --rs-blue-ink-dark: #F2F5F9;
  --rs-ink-cta-fg-light: #FFFFFF;
  --rs-ink-cta-fg-dark: #11151D;

  --rs-green-light: #146C34;
  --rs-green-dark: #86EFAC;
  --rs-green-soft-light: rgba(21, 128, 61, 0.10);
  --rs-green-soft-dark: rgba(34, 197, 94, 0.14);
  --rs-switch-on-light: #15803D;
  --rs-switch-on-dark: #22C55E;
  --rs-switch-off-light: rgba(99, 110, 130, 0.30);
  --rs-switch-off-dark: rgba(142, 154, 176, 0.36);
  --rs-switch-mixed-light: #B45309;
  --rs-switch-mixed-dark: #F59E0B;

  --rs-orange-light: #92400E;
  --rs-orange-dark: #FCD34D;
  --rs-orange-soft-light: rgba(180, 83, 9, 0.10);
  --rs-orange-soft-dark: rgba(245, 158, 11, 0.15);

  --rs-red-light: #B91C1C;
  --rs-red-dark: #FCA5A5;
  --rs-red-soft-light: rgba(220, 38, 38, 0.09);
  --rs-red-soft-dark: rgba(239, 68, 68, 0.14);

  --rs-seg-track-light: rgba(20, 23, 31, 0.065);
  --rs-seg-track-dark: rgba(232, 238, 248, 0.10);
  --rs-seg-inset-light: rgba(15, 23, 42, 0.04);
  --rs-seg-inset-dark: rgba(0, 0, 0, 0.35);
  --rs-seg-lip-light: rgba(255, 255, 255, 0.85);
  --rs-seg-lip-dark: rgba(255, 255, 255, 0.08);
  --rs-seg-thumb-light: rgba(255, 255, 255, 0.94);
  --rs-seg-thumb-dark: rgba(255, 255, 255, 0.15);
  --rs-seg-shadow-light: rgba(15, 23, 42, 0.12);
  --rs-seg-shadow-dark: rgba(0, 0, 0, 0.38);

  --rs-glass-top-light: rgba(255, 255, 255, 0.88);
  --rs-glass-top-dark: rgba(31, 38, 50, 0.88);
  --rs-glass-bot-light: rgba(255, 255, 255, 0.72);
  --rs-glass-bot-dark: rgba(24, 29, 39, 0.76);
  --rs-island-bg-light: rgba(20, 23, 31, 0.86);
  --rs-island-bg-dark: rgba(31, 38, 50, 0.94);
  --rs-sb-thumb-light: rgba(15, 23, 42, 0.20);
  --rs-sb-thumb-dark: rgba(242, 245, 249, 0.22);
  --rs-chev-default-light: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%233A4252' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --rs-chev-default-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23C8D1DF' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --rs-chev-auto-light: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23146C34' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --rs-chev-auto-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2386EFAC' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --rs-chev-warn-light: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23B91C1C' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");
  --rs-chev-warn-dark: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23FCA5A5' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");

  /* Light defaults */
  --bg: var(--rs-bg-light);
  --surface: var(--rs-surface-light);
  --well: var(--rs-well-light);
  --zebra: var(--rs-zebra-light);
  --hover: var(--rs-hover-light);
  --ink: var(--rs-ink-light);
  --secondary: var(--rs-secondary-light);
  --muted: var(--rs-muted-light);
  --line: var(--rs-line-light);
  --line-strong: var(--rs-line-strong-light);
  --card-rim: var(--rs-card-rim-light);
  --card-ring: var(--rs-card-ring-light);
  --shadow1: var(--rs-shadow1-light);
  --shadow2: var(--rs-shadow2-light);
  --blue: var(--rs-blue-light);
  --blue-hover: var(--rs-blue-hover-light);
  --tab-line: var(--rs-tab-line-light);
  --blue-soft: var(--rs-blue-soft-light);
  --blue-ink: var(--rs-blue-ink-light);
  --ink-cta-fg: var(--rs-ink-cta-fg-light);
  --green: var(--rs-green-light);
  --green-soft: var(--rs-green-soft-light);
  --switch-on: var(--rs-switch-on-light);
  --switch-off: var(--rs-switch-off-light);
  --switch-mixed: var(--rs-switch-mixed-light);
  --orange: var(--rs-orange-light);
  --orange-soft: var(--rs-orange-soft-light);
  --red: var(--rs-red-light);
  --red-soft: var(--rs-red-soft-light);
  --seg-track: var(--rs-seg-track-light);
  --seg-inset: var(--rs-seg-inset-light);
  --seg-lip: var(--rs-seg-lip-light);
  --seg-thumb: var(--rs-seg-thumb-light);
  --seg-shadow: var(--rs-seg-shadow-light);
  --glass-top: var(--rs-glass-top-light);
  --glass-bot: var(--rs-glass-bot-light);
  --island-bg: var(--rs-island-bg-light);
  --sb-thumb: var(--rs-sb-thumb-light);
  --chev-default: var(--rs-chev-default-light);
  --chev-auto: var(--rs-chev-auto-light);
  --chev-warn: var(--rs-chev-warn-light);

  accent-color: var(--blue);
  scrollbar-color: var(--sb-thumb) transparent;
}

:root[data-theme="dark"] .rules-studio,
:root[data-theme="dark"] .wayon-rules-dialog,
:root:has(> head > meta[name="color-scheme"][content="dark"]) .rules-studio,
:root:has(> head > meta[name="color-scheme"][content="dark"]) .wayon-rules-dialog {
  color-scheme: dark;
}
:root[data-theme="light"] .rules-studio,
:root[data-theme="light"] .wayon-rules-dialog,
:root:has(> head > meta[name="color-scheme"][content="light"]) .rules-studio,
:root:has(> head > meta[name="color-scheme"][content="light"]) .wayon-rules-dialog {
  color-scheme: light;
  --chev-default: var(--rs-chev-default-light);
  --chev-auto: var(--rs-chev-auto-light);
  --chev-warn: var(--rs-chev-warn-light);
}

@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not(:has(> head > meta[name="color-scheme"][content="light"])) .rules-studio,
  :root:not([data-theme="light"]):not(:has(> head > meta[name="color-scheme"][content="light"])) .wayon-rules-dialog {
    --bg: var(--rs-bg-dark);
    --surface: var(--rs-surface-dark);
    --well: var(--rs-well-dark);
    --zebra: var(--rs-zebra-dark);
    --hover: var(--rs-hover-dark);
    --ink: var(--rs-ink-dark);
    --secondary: var(--rs-secondary-dark);
    --muted: var(--rs-muted-dark);
    --line: var(--rs-line-dark);
    --line-strong: var(--rs-line-strong-dark);
    --card-rim: var(--rs-card-rim-dark);
    --card-ring: var(--rs-card-ring-dark);
    --shadow1: var(--rs-shadow1-dark);
    --shadow2: var(--rs-shadow2-dark);
    --blue: var(--rs-blue-dark);
    --blue-hover: var(--rs-blue-hover-dark);
    --tab-line: var(--rs-tab-line-dark);
    --blue-soft: var(--rs-blue-soft-dark);
    --blue-ink: var(--rs-blue-ink-dark);
    --ink-cta-fg: var(--rs-ink-cta-fg-dark);
    --green: var(--rs-green-dark);
    --green-soft: var(--rs-green-soft-dark);
    --switch-on: var(--rs-switch-on-dark);
    --switch-off: var(--rs-switch-off-dark);
    --switch-mixed: var(--rs-switch-mixed-dark);
    --orange: var(--rs-orange-dark);
    --orange-soft: var(--rs-orange-soft-dark);
    --red: var(--rs-red-dark);
    --red-soft: var(--rs-red-soft-dark);
    --seg-track: var(--rs-seg-track-dark);
    --seg-inset: var(--rs-seg-inset-dark);
    --seg-lip: var(--rs-seg-lip-dark);
    --seg-thumb: var(--rs-seg-thumb-dark);
    --seg-shadow: var(--rs-seg-shadow-dark);
    --glass-top: var(--rs-glass-top-dark);
    --glass-bot: var(--rs-glass-bot-dark);
    --island-bg: var(--rs-island-bg-dark);
    --sb-thumb: var(--rs-sb-thumb-dark);
    --chev-default: var(--rs-chev-default-dark);
    --chev-auto: var(--rs-chev-auto-dark);
    --chev-warn: var(--rs-chev-warn-dark);
  }
}

:root[data-theme="dark"] .rules-studio,
:root[data-theme="dark"] .wayon-rules-dialog,
:root:has(> head > meta[name="color-scheme"][content="dark"]) .rules-studio,
:root:has(> head > meta[name="color-scheme"][content="dark"]) .wayon-rules-dialog {
  --bg: var(--rs-bg-dark);
  --surface: var(--rs-surface-dark);
  --well: var(--rs-well-dark);
  --zebra: var(--rs-zebra-dark);
  --hover: var(--rs-hover-dark);
  --ink: var(--rs-ink-dark);
  --secondary: var(--rs-secondary-dark);
  --muted: var(--rs-muted-dark);
  --line: var(--rs-line-dark);
  --line-strong: var(--rs-line-strong-dark);
  --card-rim: var(--rs-card-rim-dark);
  --card-ring: var(--rs-card-ring-dark);
  --shadow1: var(--rs-shadow1-dark);
  --shadow2: var(--rs-shadow2-dark);
  --blue: var(--rs-blue-dark);
  --blue-hover: var(--rs-blue-hover-dark);
  --tab-line: var(--rs-tab-line-dark);
  --blue-soft: var(--rs-blue-soft-dark);
  --blue-ink: var(--rs-blue-ink-dark);
  --ink-cta-fg: var(--rs-ink-cta-fg-dark);
  --green: var(--rs-green-dark);
  --green-soft: var(--rs-green-soft-dark);
  --switch-on: var(--rs-switch-on-dark);
  --switch-off: var(--rs-switch-off-dark);
  --switch-mixed: var(--rs-switch-mixed-dark);
  --orange: var(--rs-orange-dark);
  --orange-soft: var(--rs-orange-soft-dark);
  --red: var(--rs-red-dark);
  --red-soft: var(--rs-red-soft-dark);
  --seg-track: var(--rs-seg-track-dark);
  --seg-inset: var(--rs-seg-inset-dark);
  --seg-lip: var(--rs-seg-lip-dark);
  --seg-thumb: var(--rs-seg-thumb-dark);
  --seg-shadow: var(--rs-seg-shadow-dark);
  --glass-top: var(--rs-glass-top-dark);
  --glass-bot: var(--rs-glass-bot-dark);
  --island-bg: var(--rs-island-bg-dark);
  --sb-thumb: var(--rs-sb-thumb-dark);
  --chev-default: var(--rs-chev-default-dark);
  --chev-auto: var(--rs-chev-auto-dark);
  --chev-warn: var(--rs-chev-warn-dark);
}

@supports (color: light-dark(white, black)) {
  .rules-studio,
  .wayon-rules-dialog {
    --bg: light-dark(var(--rs-bg-light), var(--rs-bg-dark));
    --surface: light-dark(var(--rs-surface-light), var(--rs-surface-dark));
    --well: light-dark(var(--rs-well-light), var(--rs-well-dark));
    --zebra: light-dark(var(--rs-zebra-light), var(--rs-zebra-dark));
    --hover: light-dark(var(--rs-hover-light), var(--rs-hover-dark));
    --ink: light-dark(var(--rs-ink-light), var(--rs-ink-dark));
    --secondary: light-dark(var(--rs-secondary-light), var(--rs-secondary-dark));
    --muted: light-dark(var(--rs-muted-light), var(--rs-muted-dark));
    --line: light-dark(var(--rs-line-light), var(--rs-line-dark));
    --line-strong: light-dark(var(--rs-line-strong-light), var(--rs-line-strong-dark));
    --card-rim: light-dark(var(--rs-card-rim-light), var(--rs-card-rim-dark));
    --card-ring: light-dark(var(--rs-card-ring-light), var(--rs-card-ring-dark));
    --shadow1: light-dark(var(--rs-shadow1-light), var(--rs-shadow1-dark));
    --shadow2: light-dark(var(--rs-shadow2-light), var(--rs-shadow2-dark));
    --blue: light-dark(var(--rs-blue-light), var(--rs-blue-dark));
    --blue-hover: light-dark(var(--rs-blue-hover-light), var(--rs-blue-hover-dark));
    --tab-line: light-dark(var(--rs-tab-line-light), var(--rs-tab-line-dark));
    --blue-soft: light-dark(var(--rs-blue-soft-light), var(--rs-blue-soft-dark));
    --blue-ink: light-dark(var(--rs-blue-ink-light), var(--rs-blue-ink-dark));
    --ink-cta-fg: light-dark(var(--rs-ink-cta-fg-light), var(--rs-ink-cta-fg-dark));
    --green: light-dark(var(--rs-green-light), var(--rs-green-dark));
    --green-soft: light-dark(var(--rs-green-soft-light), var(--rs-green-soft-dark));
    --switch-on: light-dark(var(--rs-switch-on-light), var(--rs-switch-on-dark));
    --switch-off: light-dark(var(--rs-switch-off-light), var(--rs-switch-off-dark));
    --switch-mixed: light-dark(var(--rs-switch-mixed-light), var(--rs-switch-mixed-dark));
    --orange: light-dark(var(--rs-orange-light), var(--rs-orange-dark));
    --orange-soft: light-dark(var(--rs-orange-soft-light), var(--rs-orange-soft-dark));
    --red: light-dark(var(--rs-red-light), var(--rs-red-dark));
    --red-soft: light-dark(var(--rs-red-soft-light), var(--rs-red-soft-dark));
    --seg-track: light-dark(var(--rs-seg-track-light), var(--rs-seg-track-dark));
    --seg-inset: light-dark(var(--rs-seg-inset-light), var(--rs-seg-inset-dark));
    --seg-lip: light-dark(var(--rs-seg-lip-light), var(--rs-seg-lip-dark));
    --seg-thumb: light-dark(var(--rs-seg-thumb-light), var(--rs-seg-thumb-dark));
    --seg-shadow: light-dark(var(--rs-seg-shadow-light), var(--rs-seg-shadow-dark));
    --glass-top: light-dark(var(--rs-glass-top-light), var(--rs-glass-top-dark));
    --glass-bot: light-dark(var(--rs-glass-bot-light), var(--rs-glass-bot-dark));
    --island-bg: light-dark(var(--rs-island-bg-light), var(--rs-island-bg-dark));
    --sb-thumb: light-dark(var(--rs-sb-thumb-light), var(--rs-sb-thumb-dark));
  }
}

.rules-studio {
  font-family: var(--rs-sans);
  font-synthesis: none;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}
.rules-studio, .rules-studio * { box-sizing: border-box; }
.rules-studio button, .rules-studio input, .rules-studio textarea, .rules-studio select { font: inherit; max-width: 100%; }
.rules-studio button { cursor: pointer; color: inherit; -webkit-tap-highlight-color: transparent; }
.rules-studio button:disabled { cursor: default; opacity: .42; }
.rules-studio :focus-visible { outline: 2px solid var(--blue); outline-offset: 2px; }
.rules-studio [hidden] { display: none !important; }
.rules-studio svg { display: block; flex: none; }
.rules-studio .sr-only { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; white-space: nowrap; }

/* ---- Frame: Spatial Frosted Glass canvas + Floating Frosted Topbar */
.rules-studio.app {
  width: 100%; height: calc(100dvh - 110px); min-height: 0; margin: 0; padding: 14px 18px 0;
  display: flex; flex-direction: column; overflow: hidden;
  background: var(--bg); color: var(--ink); font-size: 14px; line-height: 1.5; text-align: left; isolation: isolate;
}
.wayon-rules-dialog .rules-studio.app { height: 100%; max-height: 100%; }

/* Floating Spatial Frosted Topbar */
.rules-studio .topbar {
  flex: none; display: flex; align-items: center; gap: 6px 12px;
  min-height: 52px; margin-bottom: 12px; padding: 8px 12px 8px 16px;
  border-radius: 18px;
  background: var(--surface);
  backdrop-filter: blur(20px) saturate(165%);
  -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 1px solid var(--card-ring);
  box-shadow: inset 0 1px 0 var(--card-rim), 0 16px 44px -14px var(--shadow1), 0 4px 12px -4px var(--shadow2);
}
.rules-studio .brand {
  display: inline-flex; align-items: center; gap: 8px;
  font-size: 15.5px; font-weight: 700; letter-spacing: -.02em; line-height: 1; color: var(--ink); flex: none;
  padding-right: 12px; border-right: 1px solid var(--line-strong);
}
.rules-studio .brand svg { width: 20px; height: 20px; }
.rules-studio .header-actions {
  margin-left: auto; display: flex; align-items: center; gap: 6px; flex: none;
  padding-left: 12px; border-left: 1px solid var(--line-strong);
}
.rules-studio .ribbon-divider {
  width: 1px; height: 22px; background: var(--line-strong); flex: none; margin: 0 4px;
}
.rules-studio .roster-search { display: block; margin: 0; }
.rules-studio .content { min-width: 0; }
.rules-studio > .content { flex: 1; min-height: 0; overflow: auto; }
.rules-studio .studio-body { flex: 1; min-height: 0; display: grid; grid-template-columns: 256px minmax(0, 1fr); gap: 16px; }

/* ---- Floating Segmented Pill Tabs */
.rules-studio .view-seg {
  display: inline-flex; align-items: center; padding: 3px; gap: 2px; margin-left: 2px;
  background: var(--seg-track); border: 1px solid var(--line); border-radius: 999px; box-shadow: none;
}
.rules-studio .view-seg button {
  position: relative;
  display: inline-flex; align-items: center; gap: 5px;
  border: 0; background: transparent; color: var(--secondary); font-size: 13px; font-weight: 550;
  letter-spacing: -.01em; padding: 0 13px; min-height: 28px; height: 28px; border-radius: 999px; white-space: nowrap;
  transition: color .15s ease, background-color .15s ease, box-shadow .15s ease;
}
.rules-studio .view-seg button:hover { color: var(--ink); background: rgba(255, 255, 255, 0.35); }
.rules-studio .view-seg button.active {
  background: var(--seg-thumb); color: var(--ink); font-weight: 650;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 2px 8px -2px var(--seg-shadow);
}
.rules-studio .view-seg button svg { width: 14px; height: 14px; flex: none; }

/* ---- Roster (Frosted List) */
.rules-studio .roster-pane { min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.rules-studio .search input {
  width: 100%; min-height: 36px; padding: 6px 13px; border: 1px solid var(--line-strong); border-radius: 12px;
  background: var(--well); color: var(--ink);
  transition: box-shadow .16s ease, border-color .16s ease, background-color .16s ease;
}
.rules-studio .search input:focus {
  border-color: color-mix(in srgb, var(--blue) 28%, transparent);
  background: var(--glass-top);
  box-shadow: 0 0 0 3px var(--blue-soft);
  outline: none;
}
.rules-studio .search input::placeholder { color: var(--muted); }
.rules-studio .filter-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.rules-studio .chip {
  border: 1px solid var(--line-strong); background: var(--surface); color: var(--secondary);
  border-radius: 999px; padding: 0 11px; min-height: 28px; height: 28px; font-size: 12px; font-weight: 550;
  white-space: nowrap; transition: background-color .15s ease, color .15s ease, border-color .15s ease;
}
.rules-studio .chip:hover { color: var(--ink); border-color: color-mix(in srgb, var(--blue) 28%, var(--line-strong)); background: var(--hover); }
.rules-studio .chip.active { background: var(--blue); border-color: transparent; color: var(--ink-cta-fg); font-weight: 600; }
.rules-studio .roster-count { font-size: 11.5px; color: var(--muted); padding: 0 4px; font-variant-numeric: tabular-nums; }
.rules-studio .roster-list {
  list-style: none; margin: 0; padding: 6px; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain;
  background: var(--surface); backdrop-filter: blur(20px) saturate(165%); -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 1px solid var(--card-ring); border-radius: 18px;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 10px 32px -12px var(--shadow1), 0 2px 8px -2px var(--shadow2);
  scrollbar-width: thin; scrollbar-color: var(--sb-thumb) transparent;
}
.rules-studio .roster-list .empty-state { padding: 24px 10px; }
.rules-studio .roster-item {
  width: 100%; display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 6px 10px;
  border: 0; border-radius: 12px; background: transparent; text-align: left; color: var(--ink);
  transition: background-color .14s ease, color .14s ease;
}
.rules-studio .roster-item:hover { background: var(--hover) !important; }
.rules-studio .roster-item.active {
  background: var(--blue-soft) !important; color: var(--ink); font-weight: 650;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--blue) 14%, transparent);
}
.rules-studio .roster-name { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 550; letter-spacing: -.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.rules-studio .roster-meta { display: inline-flex; align-items: center; gap: 6px; flex: none; }
.rules-studio .roster-status { font-size: 11px; color: var(--muted); white-space: nowrap; }
.rules-studio .system-pill {
  display: inline-flex; align-items: center; border-radius: 999px; padding: 2px 8px;
  background: var(--seg-track); color: var(--secondary); font-size: 10.5px; font-weight: 600;
  letter-spacing: .01em; white-space: nowrap; flex: none;
}
.rules-studio .roster-item.active .system-pill { background: var(--seg-thumb); color: var(--ink); }

/* ---- Detail: Spatial Frosted Rule Cards */
.rules-studio .detail-pane {
  min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain;
  padding: 0 4px 24px 0; scrollbar-gutter: stable;
  scrollbar-width: thin; scrollbar-color: var(--sb-thumb) transparent;
}
.rules-studio .detail-head { display: flex; align-items: center; gap: 12px; margin: 2px 0 12px; min-height: 36px; }
.rules-studio .detail-title { margin: 0; display: flex; align-items: center; gap: 10px; font-size: 20px; font-weight: 700; letter-spacing: -.02em; line-height: 1.28; color: var(--ink); overflow-wrap: anywhere; }
.rules-studio .back-btn { display: none; border: 0; background: transparent; color: var(--ink); padding: 6px 0; min-height: 40px; font-size: 14px; font-weight: 600; white-space: nowrap; }
.rules-studio .rule-block {
  background: var(--surface); backdrop-filter: blur(20px) saturate(165%); -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 1px solid var(--card-ring); border-radius: 18px; padding: 16px 20px 14px; margin-bottom: 14px;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 10px 32px -12px var(--shadow1), 0 2px 8px -2px var(--shadow2);
}
.rules-studio .block-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; padding-bottom: 8px; border-bottom: 1px solid var(--line); margin-bottom: 6px; }
.rules-studio .block-head h3 { margin: 0; font-size: 15px; font-weight: 700; letter-spacing: -.015em; color: var(--ink); display: inline-flex; align-items: center; gap: 6px; }
.rules-studio .block-head h3 svg { width: 17px; height: 17px; flex: none; }
.rules-studio .block-sub { margin: 2px 0 0; font-size: 12px; color: var(--muted); }
.rules-studio .task-group { padding-top: 6px; }
.rules-studio .group-caption { margin: 4px 0 4px; font-size: 11.5px; font-weight: 650; color: var(--muted); letter-spacing: .01em; }
.rules-studio .freq-group { margin-top: 10px; padding-top: 10px; border-top: 1px dashed var(--line-strong); }
.rules-studio .freq-group:first-of-type { border-top: 0; padding-top: 0; }
.rules-studio .freq-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.rules-studio .freq-summary { font-size: 12.5px; color: var(--secondary); font-weight: 600; }
.rules-studio .freq-summary .off { color: var(--orange); }
.rules-studio .freq-summary .on { color: var(--green); }
.rules-studio .link-btn { border: 0; background: transparent; color: var(--ink); font-size: 12.5px; font-weight: 600; padding: 4px 0; min-height: 28px; text-decoration: underline; text-underline-offset: 3px; }
.rules-studio .link-btn:hover { color: var(--secondary); }
.rules-studio .row-settings { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px 12px; margin: 10px 0 8px; padding: 14px; border-radius: 12px; background: var(--well); border: 1px solid var(--line); }
.rules-studio .row-settings .wide { grid-column: 1 / -1; }

/* Rule Rows */
.rules-studio .task-row {
  display: flex; align-items: flex-start; gap: 10px; padding: 6px 8px; margin: 0 -4px;
  border-radius: 10px; border-bottom: 1px solid var(--line);
  transition: background-color .14s ease;
}
.rules-studio .task-row:nth-of-type(even) { background: var(--zebra); }
.rules-studio .task-row:hover { background: var(--hover); }
.rules-studio .task-row:last-child { border-bottom: 0; }
.rules-studio .task-main { flex: 1; min-width: 0; }
.rules-studio .task-input {
  display: block; width: 100%; min-height: 32px; margin: 0; padding: 5px 9px; resize: none; overflow: hidden;
  border: 1px solid transparent; border-radius: 9px; background: transparent; color: var(--ink);
  font-size: 14px; line-height: 1.5; font-weight: 500; field-sizing: content;
  transition: background-color .14s ease, border-color .14s ease, box-shadow .14s ease;
}
.rules-studio .task-input:hover { background: var(--well); border-color: var(--line-strong); }
.rules-studio .task-input:focus {
  background: var(--glass-top); border-color: color-mix(in srgb, var(--blue) 28%, transparent);
  box-shadow: 0 0 0 3px var(--blue-soft); outline: none;
}
.rules-studio .task-input::placeholder { color: var(--muted); font-weight: 400; }
.rules-studio .task-row.is-new .task-input { background: var(--glass-top); border-color: color-mix(in srgb, var(--blue) 32%, transparent); }
.rules-studio .task-row.has-error .task-input { border-color: color-mix(in srgb, var(--red) 55%, transparent); background: var(--red-soft); }
.rules-studio .task-hint { padding: 2px 9px 3px; font-size: 12px; color: var(--muted); line-height: 1.5; }
.rules-studio .task-hint.warn { color: var(--red); font-weight: 600; }
.rules-studio .task-actions { display: flex; align-items: center; gap: 6px; flex: none; padding-top: 2px; }
.rules-studio .task-kind { font-size: 11px; font-weight: 600; color: var(--secondary); background: var(--seg-track); border-radius: 999px; padding: 3px 8px; }
.rules-studio .handler-select {
  appearance: none; -webkit-appearance: none;
  min-height: 28px; min-width: 96px; max-width: 158px; padding: 3px 26px 3px 10px; border: 1px solid var(--line-strong); border-radius: 999px;
  background-color: var(--glass-top); color: var(--secondary); font-size: 12px; font-weight: 600;
  background-image: var(--chev-default);
  background-repeat: no-repeat; background-position: right 8px center; background-size: 12px 12px;
  cursor: pointer;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
}
.rules-studio .handler-select:hover { border-color: color-mix(in srgb, var(--blue) 35%, transparent); }
.rules-studio .handler-select.state-auto {
  color: var(--green); background-color: var(--green-soft); border-color: color-mix(in srgb, var(--green) 28%, transparent);
  background-image: var(--chev-auto);
}
.rules-studio .handler-select.state-manual { color: var(--secondary); background-color: var(--seg-track); border-color: transparent; background-image: var(--chev-default); }
.rules-studio .handler-select.state-unknown, .rules-studio .handler-select.state-invalid {
  color: var(--red); background-color: var(--red-soft); border-color: color-mix(in srgb, var(--red) 30%, transparent);
  background-image: var(--chev-warn);
}
.rules-studio .handler-fixed { font-size: 12px; font-weight: 600; color: var(--secondary); background: var(--seg-track); border-radius: 999px; padding: 4px 10px; white-space: nowrap; }
.rules-studio .icon-btn {
  border: 1px solid transparent; color: var(--secondary); border-radius: 999px; width: 34px; height: 34px; padding: 0;
  display: inline-flex; align-items: center; justify-content: center; background: transparent; flex: none;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease, opacity .14s ease, transform .12s cubic-bezier(.23, 1, .32, 1);
}
.rules-studio .topbar .icon-btn,
.rules-studio .block-actions .icon-btn,
.rules-studio .block-head-actions .icon-btn,
.rules-studio .roster-add-btn,
.rules-studio .rs-plan-reload {
  background: var(--glass-top); color: var(--ink);
  border-color: var(--line-strong);
  box-shadow: inset 0 1px 0 var(--card-rim), 0 2px 6px -2px var(--shadow2);
}
.rules-studio .icon-btn:hover { background: var(--hover); color: var(--ink); border-color: color-mix(in srgb, var(--blue) 26%, transparent); }
.rules-studio .icon-btn svg { width: 16px; height: 16px; stroke-width: 1.75; }
.rules-studio .delete-btn:hover { color: var(--red); background: var(--red-soft); border-color: color-mix(in srgb, var(--red) 30%, transparent); }
@media (prefers-reduced-motion: no-preference) {
  .rules-studio .icon-btn:active:not(:disabled),
  .rules-studio .chip:active:not(:disabled),
  .rules-studio .weekday-picker button:active:not(:disabled) { transform: scale(.96); }
}
.rules-studio .empty-line { margin: 4px 0; padding: 6px 10px; font-size: 13px; color: var(--muted); }
.rules-studio .block-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; padding: 8px 0 2px; }
.rules-studio .add-btn, .rules-studio .add-inline {
  border: 0; background: transparent; color: var(--ink); padding: 6px 2px; min-height: 32px;
  font-size: 13px; font-weight: 600; transition: color .14s ease;
}
.rules-studio .add-inline { font-size: 12px; padding: 4px 10px; min-height: 28px; }
.rules-studio .add-btn:hover, .rules-studio .add-inline:hover { color: var(--secondary); text-decoration: underline; text-underline-offset: 3px; }
.rules-studio .subject-picker {
  display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
  margin: 6px 0 4px; padding: 8px 10px; border-radius: 12px; background: var(--well);
  border: 1px solid var(--line);
}
.rules-studio .subject-picker input {
  flex: 1; min-width: 140px; max-width: 240px; min-height: 32px; padding: 5px 11px; border: 1px solid var(--line-strong); border-radius: 9px;
  background: var(--glass-top); color: var(--ink); font-size: 13px;
}
.rules-studio .special-note {
  display: flex; align-items: center; gap: 8px; margin: 6px 0; padding: 10px 14px;
  border: 1px solid color-mix(in srgb, var(--orange) 26%, transparent); border-radius: 12px; background: var(--orange-soft); color: var(--orange);
  font-size: 12.5px; line-height: 1.6;
}
.rules-studio .special-note > span { flex: 1; min-width: 0; overflow-wrap: anywhere; }

/* ---- Published plan preview */
.rules-studio .plan-block .block-head .link-btn { flex: none; }
.rules-studio .plan-days { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; padding: 6px 0 4px; }
.rules-studio .plan-day { background: var(--well); border: 1px solid var(--line); border-radius: 12px; padding: 12px 14px; min-width: 0; }
.rules-studio .plan-day h4 { margin: 0 0 6px; font-size: 13px; font-weight: 700; color: var(--ink); }
.rules-studio .plan-visit + .plan-visit { margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--line); }
.rules-studio .plan-when { font-size: 12px; font-weight: 600; color: var(--secondary); font-variant-numeric: tabular-nums; }
.rules-studio .plan-source { font-weight: 400; color: var(--muted); }
.rules-studio .plan-visit ul { margin: 4px 0 0; padding-left: 18px; font-size: 13px; line-height: 1.65; color: var(--ink); }
.rules-studio .plan-visit li { overflow-wrap: anywhere; white-space: pre-line; }
.rules-studio .plan-visit li .assign-state { margin-left: 8px; }
.rules-studio .plan-visit .muted { color: var(--muted); list-style: none; margin-left: -18px; }
.rules-studio .assign-state { font-size: 11px; font-weight: 600; border-radius: 999px; padding: 2px 8px; white-space: nowrap; color: var(--secondary); background: var(--seg-track); }
.rules-studio .assign-state.state-sent { color: var(--green); background: var(--green-soft); }
.rules-studio .assign-state.state-waiting { color: var(--orange); background: var(--orange-soft); }
.rules-studio .assign-state.state-decision, .rules-studio .assign-state.state-check { color: var(--red); background: var(--red-soft); }
.rules-studio .plan-note { margin: 4px 0 8px; padding: 9px 12px; border-radius: 10px; background: var(--orange-soft); color: var(--orange); font-size: 12px; font-weight: 550; border: 1px solid color-mix(in srgb, var(--orange) 22%, transparent); }
.rules-studio .plan-day .empty-line { padding: 2px 0; margin: 0; }

.rules-studio .ov-card .rule-block { margin-bottom: 12px; }
.rules-studio .ov-card.is-current .rule-block {
  border-color: color-mix(in srgb, var(--blue) 45%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--blue) 35%, transparent), 0 10px 28px -8px var(--shadow1);
}
.rules-studio .ov-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.rules-studio .ov-open { border: 0; background: transparent; padding: 0; font-size: 15.5px; font-weight: 700; color: var(--ink); text-align: left; overflow-wrap: anywhere; transition: color .14s ease; }
.rules-studio .ov-open:hover { color: var(--secondary); }
.rules-studio .ov-hidden { margin: 4px 2px 12px; font-size: 12px; color: var(--muted); }

/* ---- Toggle Switch */
.rules-studio .status-switch {
  display: inline-flex; align-items: center; gap: 8px; border: 0; background: transparent;
  padding: 4px 0; min-height: 32px; color: var(--green); font-size: 12.5px; font-weight: 600;
  white-space: nowrap; flex: none;
}
.rules-studio .switch-track {
  display: inline-flex; align-items: center; width: 40px; height: 22px; padding: 2px;
  background: var(--switch-on); border-radius: 999px; flex: none;
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, .14);
  transition: background-color .18s ease;
}
.rules-studio .switch-knob {
  display: block; width: 18px; height: 18px; border-radius: 50%; background: #FFFFFF;
  transform: translate3d(18px, 0, 0);
  box-shadow: 0 1.5px 4px rgba(0, 0, 0, .20);
}
@media (prefers-reduced-motion: no-preference) {
  .rules-studio .switch-knob { transition: transform .22s cubic-bezier(.32, .72, 0, 1); }
}
.rules-studio .status-switch.is-off { color: var(--muted); }
.rules-studio .status-switch.is-off .switch-track { background: var(--switch-off); }
.rules-studio .status-switch.is-off .switch-knob { transform: translate3d(0, 0, 0); }
.rules-studio .status-switch.is-mixed,
.rules-studio .status-switch.is-off.is-mixed { color: var(--orange); }
.rules-studio .status-switch.is-mixed .switch-track,
.rules-studio .status-switch.is-off.is-mixed .switch-track { background: var(--switch-mixed); }
.rules-studio .status-switch.is-off.is-mixed .switch-knob { transform: translate3d(9px, 0, 0); }

/* ---- Shared Spatial Pill Controls */
.rules-studio .empty-state { padding: 44px 20px; text-align: center; color: var(--muted); font-size: 13.5px; }
.rules-studio .button {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 34px; height: 34px;
  border: 1px solid var(--line-strong); border-radius: 999px; background: var(--glass-top); padding: 0 15px;
  color: var(--ink); font-size: 13px; font-weight: 600; letter-spacing: -.01em; white-space: nowrap;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 2px 6px -2px var(--shadow2);
  transition: background-color .14s ease, color .14s ease, border-color .14s ease, box-shadow .14s ease, transform .12s ease;
}
.rules-studio .button svg { width: 15px; height: 15px; flex: none; }
.rules-studio .button.small { min-height: 28px; height: 28px; padding: 0 11px; font-size: 12px; }
.rules-studio .button:hover { background: var(--hover); border-color: color-mix(in srgb, var(--blue) 28%, var(--line-strong)); }
.rules-studio .button.primary {
  background: var(--blue); border-color: transparent; color: var(--ink-cta-fg);
  box-shadow: 0 6px 16px -6px var(--shadow1), inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.rules-studio .button.primary:hover { background: var(--blue-hover); border-color: transparent; }
.rules-studio .button.ghost { background: transparent; border-color: transparent; box-shadow: none; color: var(--secondary); }
.rules-studio .button.ghost:hover { background: var(--hover); color: var(--ink); }
.rules-studio .button.danger { color: var(--red); background: var(--red-soft); border-color: color-mix(in srgb, var(--red) 28%, transparent); box-shadow: none; }
.rules-studio .button.danger:hover { filter: brightness(.95); }
@media (prefers-reduced-motion: no-preference) {
  .rules-studio .button:active:not(:disabled) { transform: scale(.97); }
}
.rules-studio .small-note { color: var(--muted); font-size: 11.5px; line-height: 1.6; margin: 0; }
.rules-studio .field { display: flex; flex-direction: column; min-width: 0; gap: 6px; color: var(--secondary); font-size: 12px; font-weight: 600; }
.rules-studio .field.full { grid-column: 1 / -1; }
.rules-studio .field input, .rules-studio .field select, .rules-studio .field textarea {
  width: 100%; min-width: 0; min-height: 36px; padding: 6px 11px; border: 1px solid var(--line-strong); border-radius: 10px;
  background: var(--well); color: var(--ink); font-size: 13.5px;
  transition: box-shadow .15s ease, border-color .15s ease, background-color .15s ease;
}
.rules-studio .field textarea { min-height: 60px; line-height: 1.6; resize: vertical; }
.rules-studio .field input:focus, .rules-studio .field select:focus, .rules-studio .field textarea:focus {
  border-color: color-mix(in srgb, var(--blue) 28%, transparent); background: var(--glass-top);
  box-shadow: 0 0 0 3px var(--blue-soft); outline: none;
}
.rules-studio .weekday-picker { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; max-width: 420px; }
.rules-studio .weekday-picker button {
  min-height: 30px; border: 1px solid var(--line-strong); background: var(--glass-top); color: var(--secondary);
  border-radius: 999px; padding: 4px 0; font-size: 12px; font-weight: 600;
  transition: background-color .14s ease, color .14s ease, border-color .14s ease;
}
.rules-studio .weekday-picker button.active {
  color: var(--ink-cta-fg); background: var(--blue); border-color: transparent;
}

/* ---- Frosted Footer & Toast */
.rules-studio .footer {
  flex: none; display: flex; align-items: center; justify-content: space-between; gap: 14px;
  min-height: 54px; padding: 8px 16px; margin: 6px -18px 0; border-top: 1px solid var(--line);
  background: var(--surface); backdrop-filter: blur(20px) saturate(165%); -webkit-backdrop-filter: blur(20px) saturate(165%);
  box-shadow: inset 0 1px 0 var(--card-rim);
}
.rules-studio .save-state { font-size: 12.5px; color: var(--muted); line-height: 1.5; min-width: 0; }
.rules-studio .save-state.dirty { color: var(--orange); font-weight: 650; }
.rules-studio .save-state.error { color: var(--red); font-weight: 600; }
.rules-studio .footer-actions { display: flex; align-items: center; gap: 8px; flex: none; }
.rules-studio .toast {
  position: fixed; z-index: 100; bottom: 72px; left: 50%; transform: translateX(-50%);
  max-width: calc(100% - 32px); padding: 9px 18px; color: #F2F5F9; border-radius: 999px;
  background: var(--island-bg); backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 14px 36px -8px rgba(0, 0, 0, .36);
  font-size: 13px; font-weight: 550; letter-spacing: -.01em;
}
.rules-studio .login-form {
  width: min(390px, 100%); margin: 36px auto; padding: 28px 26px; border-radius: 22px;
  background: var(--surface); backdrop-filter: blur(20px) saturate(165%); -webkit-backdrop-filter: blur(20px) saturate(165%);
  border: 1px solid var(--card-ring); display: flex; flex-direction: column; gap: 16px;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 16px 44px -14px var(--shadow1);
}
.rules-studio .login-form h2 { font-size: 19px; font-weight: 700; letter-spacing: -.02em; margin: 0; color: var(--ink); }

/* ---- Drawer (diff, special arrangements, save errors) */
.rules-studio dialog.drawer-backdrop {
  position: fixed; inset: 0; width: 100vw; height: 100dvh; max-width: none; max-height: none;
  border: 0; padding: 0; margin: 0; background: transparent; overflow: hidden;
}
.rules-studio dialog.drawer-backdrop:not([open]) { display: none !important; }
.rules-studio dialog.drawer-backdrop[open] { display: flex; align-items: stretch; justify-content: flex-end; }
.rules-studio dialog.drawer-backdrop:modal { overscroll-behavior: contain; }
.rules-studio dialog.drawer-backdrop::backdrop {
  background: rgba(15, 23, 42, .34); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  overflow: hidden; overscroll-behavior: contain;
}
.rules-studio .drawer {
  width: min(520px, 100%); height: 100dvh; margin: 0;
  background: var(--glass-top); backdrop-filter: blur(24px) saturate(180%); -webkit-backdrop-filter: blur(24px) saturate(180%);
  color: var(--ink); display: flex; flex-direction: column; overflow: hidden;
  border-left: 1px solid var(--line-strong);
  box-shadow: -16px 0 48px rgba(15, 23, 42, .18);
  text-align: left;
}
.rules-studio .drawer-head { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 16px 22px; background: var(--surface); border-bottom: 1px solid var(--line); }
.rules-studio .drawer-head h2 { margin: 0; font-size: 17px; font-weight: 700; letter-spacing: -.015em; color: var(--ink); }
.rules-studio .drawer-body { flex: 1; min-height: 0; overflow: auto; overflow-x: hidden; overscroll-behavior: contain; padding: 18px 22px; }
.rules-studio .drawer-foot { flex: none; display: flex; align-items: center; justify-content: flex-end; gap: 8px; padding: 14px 22px max(14px, env(safe-area-inset-bottom)); background: var(--surface); border-top: 1px solid var(--line); }
.rules-studio .drawer-foot .delete-task-button { margin-right: auto; }
.rules-studio .field-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px 12px; }
.rules-studio .editor-error { padding: 10px 14px; background: var(--red-soft); color: var(--red); border-radius: 10px; font-size: 13px; font-weight: 600; border: 1px solid color-mix(in srgb, var(--red) 24%, transparent); }
.rules-studio .diff-list { display: flex; flex-direction: column; gap: 10px; }
.rules-studio .diff-item {
  border: 1px solid var(--card-ring); border-radius: 14px; padding: 12px 15px; background: var(--well);
  box-shadow: inset 0 1px 0 var(--card-rim);
  font-size: 13px; line-height: 1.7; overflow-wrap: anywhere;
}
.rules-studio .diff-item h4 { margin: 0 0 4px; font-weight: 700; color: var(--ink); }
.rules-studio .diff-item ul { margin: 0; padding-left: 18px; }
.rules-studio .error-copy p { margin: 0 0 10px; color: var(--red); }

/* Host modal dialog shell */
.wayon-rules-dialog:not([open]) { display: none !important; }
.wayon-rules-dialog[open] {
  position: fixed !important; inset: 0 !important; margin: auto !important; padding: 0 !important;
  display: flex !important; flex-direction: column !important;
  width: calc(100vw - 32px) !important; max-width: calc(100vw - 32px) !important;
  height: 94dvh !important; max-height: 94dvh !important; overflow: hidden !important;
  border: 1px solid var(--card-ring) !important; border-radius: 22px !important;
  background: var(--bg) !important; color: var(--ink) !important;
  box-shadow: inset 0 1px 0 var(--card-rim), 0 28px 76px -12px rgba(15, 23, 42, .36) !important;
}
.wayon-rules-dialog:modal { overscroll-behavior: contain; }
.wayon-rules-dialog::backdrop {
  background: rgba(15, 23, 42, .34); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
  overflow: hidden; overscroll-behavior: contain;
}

@supports not (scrollbar-color: auto) {
  .rules-studio .roster-list, .rules-studio .detail-pane { scrollbar-width: auto; }
  .rules-studio .roster-list::-webkit-scrollbar, .rules-studio .detail-pane::-webkit-scrollbar { width: 8px; height: 8px; }
  .rules-studio .roster-list::-webkit-scrollbar-thumb, .rules-studio .detail-pane::-webkit-scrollbar-thumb { background: var(--sb-thumb); border-radius: 999px; }
  .rules-studio .roster-list::-webkit-scrollbar-track, .rules-studio .detail-pane::-webkit-scrollbar-track { background: transparent; }
}

@media (forced-colors: active) {
  .rules-studio .rule-block,
  .rules-studio .roster-list,
  .rules-studio .diff-item,
  .wayon-rules-dialog[open] { border: 1px solid CanvasText !important; box-shadow: none !important; }
  .rules-studio .view-seg button.active,
  .rules-studio .chip.active,
  .rules-studio .roster-item.active { outline: 2px solid Highlight; }
}

@media (hover: hover) and (pointer: fine) {
  .rules-studio .task-row .task-actions .icon-btn { opacity: .45; }
  .rules-studio .task-row:hover .task-actions .icon-btn,
  .rules-studio .task-row:focus-within .task-actions .icon-btn,
  .rules-studio .task-row.is-new .task-actions .icon-btn { opacity: 1; }
}

@media (max-width: 1100px) {
  .rules-studio .row-settings { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 760px) {
  .wayon-rules-dialog[open] { width: 100vw !important; max-width: 100vw !important; height: 100dvh !important; max-height: 100dvh !important; border: 0 !important; border-radius: 0 !important; }
  .rules-studio.app { padding: 10px 12px 0; height: calc(100dvh - 80px); }
  .wayon-rules-dialog .rules-studio.app { height: 100%; }
  .rules-studio .topbar { gap: 6px 8px; padding: 8px 10px; border-radius: 16px; flex-wrap: wrap; }
  .rules-studio .brand { border-right: 0; padding-right: 4px; }
  .rules-studio .header-actions { border-left: 0; padding-left: 0; }
  .rules-studio .view-seg { order: 3; margin-left: 0; width: 100%; }
  .rules-studio .view-seg button { flex: 1; justify-content: center; min-height: 34px; height: 34px; padding: 0 6px; }
  .rules-studio .studio-body { grid-template-columns: minmax(0, 1fr); }
  .rules-studio .studio-body.show-detail .roster-pane { display: none; }
  .rules-studio .studio-body:not(.show-detail) .detail-pane { display: none; }
  .rules-studio .back-btn { display: inline-flex; }
  .rules-studio .detail-head { flex-wrap: wrap; gap: 2px 10px; }
  .rules-studio .detail-title { font-size: 19px; }
  .rules-studio .search input { font-size: 16px; min-height: 42px; }
  .rules-studio .roster-item { min-height: 46px; }
  .rules-studio .rule-block { padding: 13px 14px 10px; border-radius: 16px; }
  .rules-studio .task-row { flex-direction: column; gap: 2px; }
  .rules-studio .task-main { width: 100%; }
  .rules-studio .task-input { font-size: 16px; }
  .rules-studio .task-actions { align-self: flex-end; padding-top: 0; }
  .rules-studio .icon-btn { width: 38px; height: 38px; padding: 0; }
  .rules-studio .handler-select { min-height: 34px; }
  .rules-studio .row-settings { grid-template-columns: minmax(0, 1fr); }
  .rules-studio .plan-days { grid-template-columns: minmax(0, 1fr); }
  .rules-studio .footer { flex-wrap: wrap; gap: 8px; margin: 4px -12px 0; padding: 10px 12px max(10px, env(safe-area-inset-bottom)); }
  .rules-studio .footer-actions { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .rules-studio .footer-actions .button { padding: 0 6px; }
  .rules-studio .field-grid { grid-template-columns: minmax(0, 1fr); }
  .rules-studio .drawer-head { padding-top: max(16px, env(safe-area-inset-top)); }
}
@media print {
  .rules-studio.app, .rules-studio .topbar, .rules-studio .roster-list, .rules-studio .rule-block, .rules-studio .plan-day, .rules-studio .diff-item, .rules-studio .footer {
    height: auto; overflow: visible; background: #FFFFFF !important; color: #000000 !important;
    border-color: #CBD5E1 !important; box-shadow: none !important; backdrop-filter: none !important; -webkit-backdrop-filter: none !important;
  }
  .rules-studio .footer, .rules-studio .roster-pane { display: none; }
}
`;
