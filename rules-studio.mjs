import { SYSTEMS, clone, clean, todayShanghai, isoDatePart, isFrequencyExpired, isOverrideExpired, inspectTask, taskLines, manualTask, setManual, validateDraft, publicData } from './rules-model.mjs?v=20261206-11';
import { canonical, saveCatalog } from './rules-store.mjs?v=20261111-studio4';
import { buildRuleEntities, entityStatus, setEntityStatus, activeFrequencyRows, expiredFrequencyRows, ruleEntityDisplayName } from './rules-entities.mjs?v=20261206-11';
import { STYLE } from './rules-studio-style.mjs?v=20270102-01';
import { parseTaskUnits, replaceTaskUnit, removeTaskUnit } from './rule-task-text.mjs?v=20261111-studio4';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const same = (a, b) => canonical(a) === canonical(b);
const WEEKDAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
const CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6.5 6.5 11 11M6.5 17.5 17.5 6.5"/></svg>';
const CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5 10 17.5 19 7"/></svg>';
const EDIT = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m16 3 5 5-12 12-6 1 1-6Z" fill="var(--blue, currentColor)" fill-opacity="0.16" stroke="var(--blue, currentColor)" stroke-width="1.7" stroke-linejoin="round"/><path d="m14 5 5 5" stroke="var(--blue, currentColor)" stroke-width="1.7" stroke-linecap="round"/></svg>';
const RELOAD = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M20.5 12a8.5 8.5 0 1 1-2.5-6" stroke="var(--blue, currentColor)" stroke-width="1.8" stroke-linecap="round"/><path d="M20.5 3.5V9H15" stroke="var(--blue, currentColor)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SPECIALS = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" fill="var(--orange, currentColor)" fill-opacity="0.14" stroke="var(--orange, currentColor)" stroke-width="1.5"/><path d="M7 9h10M7 13h10M7 17h6" stroke="var(--orange, currentColor)" stroke-width="1.6" stroke-linecap="round"/><circle cx="17" cy="17" r="2.2" fill="var(--orange, currentColor)"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" fill="var(--blue, currentColor)" fill-opacity="0.16" stroke="var(--blue, currentColor)"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="var(--green, currentColor)" fill-opacity="0.15"/><path d="M12 7.5v9M7.5 12h9" stroke="var(--green, currentColor)" stroke-width="2" stroke-linecap="round"/></svg>';
const TAG_PLUS = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 7a2 2 0 0 1 2-2h5l8 8-6 6-8-8V7Z" fill="var(--orange, currentColor)" fill-opacity="0.15" stroke="var(--orange, currentColor)" stroke-width="1.6" stroke-linejoin="round"/><circle cx="8.5" cy="8.5" r="1.2" fill="var(--orange, currentColor)"/><path d="M17.5 3.5v5M15 6h5" stroke="var(--green, currentColor)" stroke-width="2" stroke-linecap="round"/></svg>';
const USER_PLUS = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9.5" cy="7.5" r="3.8" fill="var(--blue, currentColor)" fill-opacity="0.16" stroke="var(--blue, currentColor)" stroke-width="1.7"/><path d="M3 20v-1.5a4.5 4.5 0 0 1 4.5-4.5h4a4.5 4.5 0 0 1 4.5 4.5V20" stroke="var(--blue, currentColor)" stroke-width="1.7" stroke-linecap="round"/><path d="M19.5 7.5v5.5M16.75 10.25h5.5" stroke="var(--green, currentColor)" stroke-width="2" stroke-linecap="round"/></svg>';
const RESTORE = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.8-6.3L3.5 8.2" stroke="var(--blue, currentColor)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M3.5 3.5v4.7h4.7" stroke="var(--blue, currentColor)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BRAND_ICON = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="2.5" width="18" height="19" rx="3" fill="var(--blue, currentColor)" fill-opacity="0.14" stroke="var(--blue, currentColor)" stroke-width="1.6"/><path d="M7.5 8h9M7.5 12h9M7.5 16h5.5" stroke="var(--blue, currentColor)" stroke-width="1.7" stroke-linecap="round"/><circle cx="17.5" cy="17.5" r="4" fill="var(--green, currentColor)"/><path d="M16 17.5l1.1 1.1 2-2.2" stroke="var(--ink-cta-fg, #FFFFFF)" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SAVE_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5A1.5 1.5 0 0 1 6.5 3h9.4a1.5 1.5 0 0 1 1.06.44l2.6 2.6a1.5 1.5 0 0 1 .44 1.06V19.5a1.5 1.5 0 0 1-1.5 1.5h-12A1.5 1.5 0 0 1 5 19.5z"/><path d="M8.5 3v5h6.5V3"/><path d="M8.5 21v-6.5h7V21"/></svg>';
const DIFF_ICON = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="4" width="10" height="16" rx="2" fill="var(--blue, currentColor)" fill-opacity="0.14" stroke="var(--blue, currentColor)" stroke-width="1.6"/><rect x="11" y="4" width="10" height="16" rx="2" fill="currentColor" fill-opacity="0.08" stroke="currentColor" stroke-width="1.6"/><path d="M14 9h4M14 13h4" stroke="var(--blue, currentColor)" stroke-width="1.5" stroke-linecap="round"/></svg>';
const VIEW_ICONS = {
  person: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="8" r="3.6" fill="var(--blue, currentColor)" fill-opacity="0.16" stroke="var(--blue, currentColor)" stroke-width="1.6"/><path d="M5 20a7 7 0 0 1 14 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
  attendance: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="var(--blue, currentColor)" fill-opacity="0.14" stroke="var(--blue, currentColor)" stroke-width="1.6"/><path d="M8 9h8M8 13h8M8 17h5" stroke="var(--blue, currentColor)" stroke-width="1.5" stroke-linecap="round"/></svg>',
  checkin: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" fill="var(--green, currentColor)" fill-opacity="0.14" stroke="var(--green, currentColor)" stroke-width="1.6"/><path d="m8.5 12.2 2.4 2.4 4.8-5.1" stroke="var(--green, currentColor)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  archived: '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5" width="17" height="4" rx="1.2" fill="var(--orange, currentColor)" fill-opacity="0.15" stroke="var(--orange, currentColor)" stroke-width="1.5"/><path d="M5.5 9v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V9" stroke="currentColor" stroke-width="1.5"/><path d="M10 13.5h4" stroke="var(--orange, currentColor)" stroke-width="1.6" stroke-linecap="round"/></svg>',
};
const FILTERS = [['all', '全部'], ['on', '打卡中'], ['off', '打卡暂停']];
const VIEWS = [['person', '按学员'], ['attendance', '全部随课'], ['checkin', '全部打卡'], ['archived', '已归档']];
const ONE_TASK = '一项任务只填一条；多项任务请分别添加。';
const DEFAULT_SAVE_HINT = '保存规则仅更新后续计划，不影响今天已发作业；今天如需补发，请用「指定学员补布置」。';
function infoTip(text, ariaLabel = '说明') {
  const safe = escape(text);
  return `<span class="rs-tip-wrap"><button type="button" class="rs-info-tip" aria-label="${escape(ariaLabel)}" title="${safe}"><span aria-hidden="true">ⓘ</span></button><span class="rs-tip-pop" role="tooltip">${safe}</span></span>`;
}
const STUDIO_REFINED_STYLE = String.raw`
@keyframes rs-tip-in {
  from { opacity: 0; transform: translateY(3px); }
  to { opacity: 1; transform: translateY(0); }
}
@keyframes rs-spin {
  to { transform: rotate(360deg); }
}
.rules-studio.app { padding: 14px 20px 0; }
.rules-studio .studio-body { grid-template-columns: 248px minmax(0, 1fr); gap: 16px; }

/* ---- Roster compact polish */
.rules-studio .roster-pane { gap: 8px; }
.rules-studio .roster-search-row { display: flex; align-items: center; gap: 7px; }
.rules-studio .roster-search-row .roster-search { flex: 1; min-width: 0; }
.rules-studio .search input { min-height: 36px; padding: 7px 13px; font-size: 13.5px; }
.rules-studio .roster-add-btn { width: 36px; height: 36px; color: var(--ink); }
.rules-studio .roster-add-btn:hover { background: var(--blue-soft); border-color: var(--blue); }
.rules-studio .filter-chips { gap: 5px; }
.rules-studio .chip { padding: 4px 10px; min-height: 27px; font-size: 11.5px; }
.rules-studio .roster-list { padding: 4px; border-radius: 12px; scroll-padding-block: 6px; }
.rules-studio .roster-item { min-height: 37px; padding: 6px 10px; border-radius: 10px; }
.rules-studio .roster-name { font-size: 13.5px; }
.rules-studio .roster-status {
  padding: 1px 6px; border-radius: 999px; background: var(--well); font-size: 10.5px; font-weight: 500;
}

/* ---- Detail head & clean status strip */
.rules-studio .detail-pane { padding: 0 4px 20px 0; }
.rules-studio .detail-head {
  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
  gap: 8px 14px; margin: 0 0 12px; min-height: 34px;
}
.rules-studio .detail-head-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.rules-studio .detail-title { font-size: 20px; font-weight: 650; letter-spacing: -.028em; gap: 8px; }
.rules-studio .detail-meta { display: inline-flex; align-items: center; gap: 6px; flex: none; flex-wrap: wrap; }
.rules-studio .detail-stat {
  display: inline-flex; align-items: center; padding: 3px 9px; border-radius: 999px;
  background: var(--seg-track); color: var(--secondary); font-size: 11.5px; font-weight: 550;
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.rules-studio .detail-badge {
  display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 999px;
  font-size: 11.5px; font-weight: 600; white-space: nowrap;
}
.rules-studio .detail-badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; flex: none; }
.rules-studio .detail-badge.is-on { color: var(--green); background: var(--green-soft); }
.rules-studio .detail-badge.is-mixed { color: var(--orange); background: var(--orange-soft); }
.rules-studio .detail-badge.is-off { color: var(--muted); background: var(--seg-track); }

/* ---- Unified edit cards: Attendance -> Checkin -> Specials */
.rules-studio .rule-block {
  border-radius: 12px; padding: 14px 18px 13px; margin-bottom: 12px;
  border: 1px solid var(--card-ring);
  box-shadow: 0 3px 10px var(--shadow1), inset 0 1px 0 var(--card-rim);
}
.rules-studio .block-head { align-items: center; padding-bottom: 8px; min-height: 32px; gap: 10px; }
.rules-studio .block-title-row { position: relative; display: inline-flex; align-items: center; gap: 5px; min-width: 0; }
.rules-studio .block-head-actions { display: inline-flex; align-items: center; gap: 7px; flex: none; }
.rules-studio .block-head h3 {
  font-size: 15px; font-weight: 650; letter-spacing: -.018em;
  display: inline-flex; align-items: center; gap: 6px;
}
.rules-studio .count-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px;
  padding: 0 6px; border-radius: 999px; background: var(--seg-track); color: var(--secondary);
  font-size: 11px; font-weight: 600; font-variant-numeric: tabular-nums;
}
.rules-studio .status-switch { min-height: 28px; padding: 2px 0; gap: 7px; font-size: 12px; }
.rules-studio .switch-track { width: 38px; height: 22px; }
.rules-studio .switch-knob { width: 18px; height: 18px; transform: translate3d(16px, 0, 0); }
.rules-studio .status-switch.is-off .switch-knob { transform: translate3d(0, 0, 0); }
.rules-studio .status-switch.is-off.is-mixed .switch-knob { transform: translate3d(8px, 0, 0); }

/* ---- Minimal hover/focus info tips (zero edge clipping) */
.rules-studio .rs-tip-wrap { position: static; display: inline-flex; align-items: center; vertical-align: middle; flex: none; }
.rules-studio .rs-info-tip {
  display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px;
  padding: 0; border: 0; border-radius: 999px; background: transparent; color: var(--muted);
  opacity: .68; font-size: 12.5px; line-height: 1; cursor: help;
  transition: opacity .15s ease, color .15s ease, background-color .15s ease;
}
.rules-studio .rs-info-tip:hover,
.rules-studio .rs-info-tip:focus-visible { opacity: 1; color: var(--blue); background: var(--blue-soft); }
.rules-studio .rs-tip-pop {
  display: none; position: absolute; left: 0; top: calc(100% + 6px); z-index: 80;
  width: max-content; max-width: min(296px, calc(100vw - 68px)); padding: 7px 11px;
  border-radius: 10px; background: var(--island-bg); color: #F5F5F7;
  font-size: 12px; font-weight: 450; line-height: 1.5; white-space: normal; text-align: left;
  box-shadow: inset 0 .5px 0 rgba(255, 255, 255, .16), 0 10px 26px -6px rgba(0, 0, 0, .32);
  pointer-events: none;
}
.rules-studio .rs-tip-wrap:not(.rs-gear-wrap):hover .rs-tip-pop,
.rules-studio .rs-tip-wrap:not(.rs-gear-wrap):focus-within .rs-tip-pop,
.rules-studio .rs-gear-wrap .freq-gear-btn:hover + .rs-tip-pop,
.rules-studio .rs-gear-wrap .freq-gear-btn:focus-visible + .rs-tip-pop { display: block; animation: rs-tip-in .14s ease-out both; }
.rules-studio .rs-gear-wrap { position: relative; }
.rules-studio .rs-gear-wrap .rs-tip-pop {
  left: auto; right: 0; top: auto; bottom: calc(100% + 6px);
  max-width: 180px; white-space: nowrap;
}
.rules-studio .footer-status .rs-tip-pop {
  left: 0; right: auto; top: auto; bottom: calc(100% + 8px);
  max-width: min(360px, calc(100vw - 48px));
}
@media (prefers-reduced-motion: reduce) {
  .rules-studio .rs-tip-wrap:not(.rs-gear-wrap):hover .rs-tip-pop,
  .rules-studio .rs-tip-wrap:not(.rs-gear-wrap):focus-within .rs-tip-pop,
  .rules-studio .rs-gear-wrap .freq-gear-btn:hover + .rs-tip-pop,
  .rules-studio .rs-gear-wrap .freq-gear-btn:focus-visible + .rs-tip-pop { animation: none; }
}

/* ---- Clean task groups & check-in frequency pills */
.rules-studio .task-group { padding-top: 4px; }
.rules-studio .task-group + .task-group { margin-top: 8px; padding-top: 9px; border-top: .5px solid var(--line); }
.rules-studio .group-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
.rules-studio .group-caption { margin: 0 0 3px; font-size: 11.5px; font-weight: 600; color: var(--muted); letter-spacing: .015em; }
.rules-studio .group-head .group-caption { margin: 0; }
.rules-studio .freq-group { margin-top: 9px; padding-top: 9px; border-top: .5px solid var(--line); }
.rules-studio .freq-group:first-of-type { margin-top: 2px; padding-top: 0; border-top: 0; }
.rules-studio .freq-head {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  flex-wrap: nowrap; margin-bottom: 3px; min-height: 28px;
}
.rules-studio .freq-head-actions { display: inline-flex; align-items: center; gap: 4px; flex: none; }
.rules-studio .freq-summary {
  display: inline-flex; align-items: center; flex-wrap: wrap; gap: 3px;
  padding: 3px 10px; border-radius: 999px; background: var(--well); color: var(--secondary);
  font-size: 11.5px; font-weight: 550; line-height: 1.45; min-width: 0;
}
.rules-studio .freq-add-btn {
  width: 30px; height: 30px; padding: 0;
  color: var(--muted); opacity: .82; border-radius: 999px; flex: none;
}
.rules-studio .freq-add-btn svg { width: 14px; height: 14px; }
.rules-studio .freq-add-btn:hover,
.rules-studio .freq-add-btn:focus-visible { opacity: 1; background: var(--green-soft); color: var(--green); }
.rules-studio .freq-gear-btn {
  width: 30px; height: 30px; padding: 0;
  color: var(--muted); opacity: .78; border-radius: 999px; flex: none;
}
.rules-studio .freq-gear-btn svg { width: 15px; height: 15px; }
.rules-studio .freq-gear-btn:hover,
.rules-studio .freq-gear-btn:focus-visible { opacity: 1; color: var(--ink); background: var(--hover); }
.rules-studio .freq-gear-btn.is-open { opacity: 1; color: var(--ink); background: var(--blue-soft); }
.rules-studio .row-settings { gap: 8px 10px; margin: 6px 0 8px; padding: 12px; border-radius: 12px; }
.rules-studio .group-row-extras {
  grid-column: 1 / -1; margin-top: 2px; padding-top: 8px; border-top: .5px solid var(--line);
}
.rules-studio .group-row-extras > summary {
  cursor: pointer; list-style: none; font-size: 12px; font-weight: 550; color: var(--secondary);
  display: inline-flex; align-items: center; gap: 6px; user-select: none;
}
.rules-studio .group-row-extras > summary::-webkit-details-marker { display: none; }
.rules-studio .group-row-extras > summary:hover { color: var(--ink); }
.rules-studio .group-row-extras[open] .extras-chevron { transform: rotate(90deg); }
.rules-studio .extras-chevron { display: inline-block; font-size: 11px; transition: transform .16s ease; }
.rules-studio .group-extra-list { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
.rules-studio .group-extra-card {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 10px;
  padding: 10px; border-radius: 10px; background: var(--surface); box-shadow: 0 0 0 .5px var(--line);
}
.rules-studio .group-extra-title {
  grid-column: 1 / -1; font-size: 12px; font-weight: 600; color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.rules-studio .freq-group .task-composer.is-group-inline { margin: 6px 0 2px; padding: 8px 10px; }

/* ---- Task rows: task text as visual hero & clean right column */
.rules-studio .task-row {
  gap: 8px; padding: 4px 4px; margin: 0 -4px;
  border-bottom: .5px solid color-mix(in oklab, var(--line) 65%, transparent);
}
.rules-studio .task-row:hover { background: color-mix(in oklab, var(--hover) 55%, transparent); }
.rules-studio .task-row:last-child { border-bottom: 0; }
.rules-studio .task-input { min-height: 32px; padding: 5px 9px; border-radius: 9px; font-size: 14px; line-height: 1.48; }
.rules-studio .task-actions { gap: 6px; padding-top: 2px; }
.rules-studio .task-kind { font-size: 10.5px; padding: 2px 7px; }
.rules-studio .handler-select { min-height: 28px; font-size: 11.5px; font-weight: 600; }
.rules-studio .handler-fixed { font-size: 11.5px; padding: 4px 10px; }
.rules-studio .task-row .delete-btn { width: 30px; height: 30px; padding: 0; }
@media (hover: none) {
  .rules-studio .task-row .delete-btn { opacity: .74; }
}
.rules-studio .empty-line { margin: 2px 0; padding: 5px 9px; font-size: 12.5px; }
.rules-studio .add-icon-btn { width: 30px; height: 30px; padding: 0; color: var(--ink); }
.rules-studio .add-icon-btn svg { width: 15px; height: 15px; }
.rules-studio .add-icon-btn:hover { background: var(--green-soft); border-color: color-mix(in srgb, var(--green) 35%, transparent); color: var(--green); }
.rules-studio .add-inline-btn { width: 26px; height: 26px; padding: 0; color: var(--secondary); background: var(--well); box-shadow: 0 0 0 .5px var(--line-strong); }
.rules-studio .add-inline-btn svg { width: 13px; height: 13px; }
.rules-studio .add-inline-btn:hover { background: var(--blue); color: var(--ink-cta-fg); box-shadow: none; }
.rules-studio .add-inline-btn:hover svg path { stroke: currentColor; }
.rules-studio .add-inline-btn:hover svg circle { fill: currentColor; fill-opacity: 0.2; }

/* ---- Inline new-task composer with quick-config pills */
.rules-studio .task-composer {
  margin: 8px 0 4px; padding: 10px 11px; border-radius: 14px;
  background: var(--well); box-shadow: 0 0 0 1px color-mix(in oklab, var(--blue) 28%, transparent);
}
.rules-studio .task-composer.has-error {
  box-shadow: 0 0 0 1px color-mix(in oklab, var(--red) 50%, transparent);
}
.rules-studio .task-composer-row { display: flex; align-items: flex-start; gap: 8px; }
.rules-studio .task-composer .task-input {
  background: var(--surface); border-color: transparent;
  box-shadow: 0 0 0 .5px var(--line-strong);
}
.rules-studio .task-composer .task-input:focus {
  border-color: color-mix(in oklab, var(--blue) 48%, transparent);
  box-shadow: 0 0 0 3px var(--blue-soft);
}
.rules-studio .confirm-btn {
  width: 30px; height: 30px; padding: 0;
  background: var(--blue); color: var(--ink-cta-fg); box-shadow: none;
}
.rules-studio .confirm-btn:hover { background: var(--blue-hover); color: var(--ink-cta-fg); }
.rules-studio .confirm-btn svg { width: 15px; height: 15px; }
.rules-studio .quick-config {
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px;
  margin-top: 8px; padding-top: 8px; border-top: .5px solid var(--line);
}
.rules-studio .quick-group {
  display: inline-flex; align-items: center; padding: 2px; gap: 2px;
  border-radius: 999px; background: var(--seg-track);
}
.rules-studio .quick-pill {
  border: 0; background: transparent; color: var(--secondary);
  border-radius: 999px; padding: 3px 10px; min-height: 24px; font-size: 11.5px; font-weight: 550;
  white-space: nowrap; transition: background-color .15s ease, color .15s ease, box-shadow .15s ease, transform .14s cubic-bezier(.23, 1, .32, 1);
}
.rules-studio .quick-pill:hover { color: var(--ink); }
.rules-studio .quick-pill.active {
  background: var(--surface); color: var(--ink); font-weight: 600;
  box-shadow: 0 1px 3px var(--seg-shadow);
}
.rules-studio .quick-pill.is-toggle {
  background: var(--surface); box-shadow: 0 0 0 .5px var(--line-strong); color: var(--secondary);
}
.rules-studio .quick-pill.is-toggle.active {
  background: var(--blue); color: var(--ink-cta-fg); box-shadow: none;
}
.rules-studio .quick-subrow {
  width: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding-top: 2px;
}
.rules-studio .quick-subrow .weekday-picker {
  display: inline-grid; grid-template-columns: repeat(7, 30px); gap: 6px; width: auto; max-width: none;
}
.rules-studio .quick-subrow .weekday-picker button {
  width: 30px; height: 30px; min-height: 30px; padding: 0; font-size: 12px;
  display: inline-flex; align-items: center; justify-content: center;
}
.rules-studio .quick-date-field {
  display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--secondary); font-weight: 550;
}
.rules-studio .quick-date-field input {
  min-height: 28px; padding: 3px 9px; border: 0; border-radius: 9px;
  background: var(--surface); color: var(--ink); font-size: 12px;
  box-shadow: 0 0 0 .5px var(--line-strong);
}
.rules-studio .system-picker {
  display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px;
}
.rules-studio .system-option {
  border: 0; min-height: 36px; padding: 6px 10px; border-radius: 11px;
  background: var(--surface); color: var(--secondary); font-size: 13px; font-weight: 550;
  box-shadow: 0 0 0 .5px var(--line-strong);
  transition: background-color .15s ease, color .15s ease, box-shadow .15s ease, transform .14s cubic-bezier(.23, 1, .32, 1);
}
.rules-studio .system-option:hover { color: var(--ink); background: var(--hover); }
.rules-studio .system-option.active {
  background: var(--blue); color: var(--ink-cta-fg); font-weight: 600; box-shadow: none;
}
@media (prefers-reduced-motion: no-preference) {
  .rules-studio .quick-pill:active,
  .rules-studio .system-option:active { transform: scale(.96); }
}

.rules-studio .special-note { margin: 5px 0; padding: 8px 12px; border-radius: 12px; font-size: 12.5px; line-height: 1.55; }
.rules-studio .special-note .icon-btn { width: 30px; height: 30px; padding: 0; }

/* ---- Read-only plan preview card at bottom */
.rules-studio .plan-block {
  margin-top: 16px; margin-bottom: 6px;
  background: color-mix(in oklab, var(--surface) 74%, var(--well));
  box-shadow: inset 0 1px 0 var(--card-rim), 0 1px 4px var(--shadow2), 0 0 0 .5px var(--line);
}
.rules-studio .plan-head-meta {
  display: inline-flex; align-items: center; gap: 8px; flex: none;
  flex-wrap: wrap; justify-content: flex-end;
}
.rules-studio .plan-stamp { font-size: 11.5px; color: var(--muted); font-variant-numeric: tabular-nums; white-space: nowrap; }
.rules-studio .rs-plan-reload { width: 30px; height: 30px; padding: 0; }
.rules-studio .rs-plan-reload svg { width: 14px; height: 14px; }
.rules-studio .rs-plan-reload.is-loading svg { animation: rs-spin .8s linear infinite; }
.rules-studio .plan-days { gap: 10px; padding: 4px 0 2px; }
.rules-studio .plan-day { background: var(--surface); border-radius: 13px; padding: 10px 13px; box-shadow: 0 0 0 .5px var(--line); }
.rules-studio .plan-day h4 { margin: 0 0 5px; font-size: 12.5px; font-weight: 650; color: var(--secondary); font-variant-numeric: tabular-nums; }
.rules-studio .plan-when { font-size: 11.5px; }
.rules-studio .plan-visit ul { margin: 3px 0 0; padding-left: 16px; font-size: 12.5px; line-height: 1.6; }
.rules-studio .plan-note { margin: 2px 0 8px; padding: 7px 11px; border-radius: 10px; font-size: 12px; line-height: 1.45; }
.rules-studio .plan-note.is-rebuilding { background: var(--blue-soft); color: var(--blue); }

/* ---- Crisp non-truncating footer */
.rules-studio .footer { min-height: 54px; padding: 10px 20px; margin: 6px -20px 0; gap: 12px; }
.rules-studio .footer-status { position: relative; display: flex; align-items: center; gap: 5px; min-width: 0; flex: 1; }
.rules-studio .save-state { font-size: 12.5px; line-height: 1.45; color: var(--muted); min-width: 0; overflow-wrap: anywhere; }
.rules-studio .footer-actions { gap: 6px; }
.rules-studio .footer-actions .button { min-height: 34px; padding: 6px 14px; font-size: 12.5px; }
.rules-studio .diff-badge {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 18px; height: 18px; padding: 0 5px; border-radius: 999px;
  background: var(--orange-soft); color: var(--orange);
  font-size: 11px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1;
}
.rules-studio .diff-badge[hidden] { display: none; }
.rules-studio .task-recipes {
  display: flex; flex-wrap: wrap; align-items: center; gap: 5px;
  margin-top: 6px;
}
.rules-studio .recipe-pill {
  display: inline-flex; align-items: center; gap: 4px;
  min-height: 24px; padding: 2px 9px; border-radius: 999px;
  border: 1px solid color-mix(in srgb, var(--blue) 28%, transparent);
  background: var(--blue-soft); color: var(--blue-ink);
  font-size: 11.5px; font-weight: 600; line-height: 1.25; cursor: pointer;
  touch-action: manipulation;
  transition: background-color .14s ease, border-color .14s ease, color .14s ease, transform .12s ease;
}
.rules-studio .recipe-pill:hover {
  background: var(--blue); border-color: var(--blue); color: var(--ink-cta-fg);
}
.rules-studio .recipe-pill:active { transform: scale(.96); }
.rules-studio .recipe-pill.is-manual {
  border-color: var(--line-strong); background: var(--well); color: var(--secondary);
}
.rules-studio .recipe-pill.is-manual:hover {
  background: var(--hover); border-color: var(--blue); color: var(--ink);
}
.rules-studio .ov-card .rule-block { margin-bottom: 10px; }

/* ---- Auto-archived expired rules (quiet secondary shelf & dedicated view) */
.rules-studio .view-seg .tab-count {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 17px; height: 17px; margin-left: 4px; padding: 0 5px; border-radius: 999px;
  background: var(--orange-soft); color: var(--orange); font-size: 10.5px; font-weight: 700;
  font-variant-numeric: tabular-nums; line-height: 1;
}
.rules-studio .view-seg button.active .tab-count {
  background: color-mix(in srgb, var(--blue) 14%, transparent); color: var(--tab-line);
}
.rules-studio .roster-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  min-height: 20px; padding: 0 4px;
}
.rules-studio .roster-bar .roster-count { padding: 0; margin: 0; }
.rules-studio .roster-archive-link {
  border: 0; background: transparent; padding: 2px 6px; border-radius: 999px;
  color: var(--muted); font-size: 11.5px; font-weight: 550; white-space: nowrap;
  transition: color .15s ease, background-color .15s ease;
}
.rules-studio .roster-archive-link:hover,
.rules-studio .roster-archive-link:focus-visible { color: var(--blue); background: var(--blue-soft); }
.rules-studio .roster-status.is-archived {
  background: var(--seg-track); color: var(--muted);
}
.rules-studio .detail-stat.is-archived-jump {
  border: 0; cursor: pointer; background: var(--well); color: var(--muted);
  box-shadow: 0 0 0 .5px var(--line-strong);
  transition: color .15s ease, background-color .15s ease;
}
.rules-studio .detail-stat.is-archived-jump:hover,
.rules-studio .detail-stat.is-archived-jump:focus-visible { color: var(--blue); background: var(--blue-soft); }
.rules-studio .archive-disclosure {
  margin-top: 10px; margin-bottom: 8px; border-radius: 16px;
  background: color-mix(in oklab, var(--surface) 58%, var(--well));
  box-shadow: 0 0 0 .5px var(--line);
  overflow: hidden;
}
.rules-studio .archive-disclosure.drawer-archive { margin-top: 14px; margin-bottom: 0; }
.rules-studio .archive-summary {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  min-height: 42px; padding: 9px 15px; cursor: pointer; list-style: none;
  color: var(--secondary); font-size: 13px; font-weight: 600;
  transition: background-color .15s ease, color .15s ease;
}
.rules-studio .archive-summary::-webkit-details-marker { display: none; }
.rules-studio .archive-summary:hover { background: var(--hover); color: var(--ink); }
.rules-studio .archive-summary-main {
  display: inline-flex; align-items: center; gap: 7px; min-width: 0; flex-wrap: wrap;
}
.rules-studio .archive-chevron {
  display: inline-block; width: 12px; color: var(--muted); font-size: 12px; line-height: 1;
  transition: transform .16s ease;
}
.rules-studio .archive-disclosure[open] > .archive-summary .archive-chevron { transform: rotate(90deg); }
.rules-studio .archive-subtitle { font-size: 11.5px; font-weight: 450; color: var(--muted); }
.rules-studio .archive-toggle-hint { font-size: 11.5px; font-weight: 500; color: var(--muted); white-space: nowrap; flex: none; }
.rules-studio .archive-disclosure[open] > .archive-summary .archive-toggle-open { display: none; }
.rules-studio .archive-disclosure:not([open]) > .archive-summary .archive-toggle-close { display: none; }
.rules-studio .archive-body { padding: 8px 15px 12px; border-top: .5px solid var(--line); }
.rules-studio .archive-section-label {
  margin: 8px 0 4px; font-size: 11px; font-weight: 600; color: var(--muted); letter-spacing: .015em;
}
.rules-studio .archive-section-label:first-child { margin-top: 2px; }
.rules-studio .archive-head-left { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 6px; min-width: 0; }
.rules-studio .archive-head-actions { display: inline-flex; align-items: center; gap: 5px; flex: none; }
.rules-studio .archive-date-pill {
  display: inline-flex; align-items: center; padding: 2px 8px; border-radius: 999px;
  background: var(--seg-track); color: var(--muted); font-size: 11px; font-weight: 600;
  font-variant-numeric: tabular-nums; white-space: nowrap;
}
.rules-studio .archive-restore-btn {
  width: 30px; height: 30px; padding: 0;
  background: var(--surface); color: var(--ink);
  box-shadow: 0 0 0 .5px var(--line-strong);
}
.rules-studio .archive-restore-btn svg { width: 15px; height: 15px; }
.rules-studio .archive-restore-btn:hover,
.rules-studio .archive-restore-btn:focus-visible { background: var(--blue-soft); color: var(--ink); }
.rules-studio .freq-group.is-archived .task-row { opacity: .82; transition: opacity .15s ease; }
.rules-studio .freq-group.is-archived .task-row:hover,
.rules-studio .freq-group.is-archived .task-row:focus-within { opacity: 1; }
.rules-studio .special-note.is-archived {
  background: var(--well); color: var(--secondary);
  border-color: var(--line); box-shadow: 0 0 0 .5px var(--line);
}
.rules-studio .special-note.is-archived .archive-date-pill { margin-right: 6px; }
.rules-studio .archive-card .block-head { padding-bottom: 8px; }
@media (prefers-reduced-motion: reduce) {
  .rules-studio .archive-chevron { transition: none; }
  .rules-studio .rs-plan-reload.is-loading svg { animation: none; }
  .rules-studio .recipe-pill { transition: none; }
}

@media (forced-colors: active) {
  .rules-studio .rs-tip-pop,
  .rules-studio .archive-disclosure,
  .rules-studio .archive-date-pill,
  .rules-studio .recipe-pill { border: 1px solid CanvasText; }
}
@media (max-width: 760px), (pointer: coarse) {
  .rules-studio .freq-gear-btn,
  .rules-studio .archive-restore-btn,
  .rules-studio .rs-plan-reload,
  .rules-studio .add-icon-btn,
  .rules-studio .add-inline-btn,
  .rules-studio .confirm-btn,
  .rules-studio .roster-add-btn { width: 38px; height: 38px; padding: 0; }
  .rules-studio .task-row .delete-btn,
  .rules-studio .task-composer .delete-btn { width: 38px; height: 38px; padding: 0; opacity: .76; }
  .rules-studio .quick-pill,
  .rules-studio .recipe-pill { min-height: 30px; padding: 4px 11px; font-size: 12px; }
}
@media (max-width: 760px) {
  .rules-studio.app { padding: 12px 14px 0; }
  .rules-studio .studio-body { grid-template-columns: minmax(0, 1fr); gap: 0; }
  .rules-studio .detail-pane { padding: 0 0 20px; scrollbar-gutter: auto; }
  .rules-studio .roster-add-btn { width: 44px; height: 44px; }
  .rules-studio .view-seg button { font-size: 12px; padding: 5px 2px; }
  .rules-studio .view-seg .tab-count { margin-left: 3px; padding: 0 4px; font-size: 10px; }
  .rules-studio .detail-head { gap: 6px 10px; }
  .rules-studio .detail-title { font-size: 19px; }
  .rules-studio .detail-meta { width: 100%; }
  .rules-studio .rule-block { padding: 12px 13px 11px; border-radius: 16px; margin-bottom: 10px; }
  .rules-studio .task-composer-row { flex-direction: column; gap: 6px; }
  .rules-studio .task-composer-row .task-actions { align-self: flex-end; }
  .rules-studio .archive-summary { padding: 9px 12px; }
  .rules-studio .archive-body { padding: 8px 12px 10px; }
  .rules-studio .freq-head { flex-wrap: wrap; }
  .rules-studio .plan-head-meta { gap: 6px; }
  .rules-studio .footer { margin: 4px -14px 0; padding: 10px 14px max(10px, env(safe-area-inset-bottom)); }
  .rules-studio .footer-status { width: 100%; }
}
`;
const PERSON_ALIAS_GROUPS = [
  ["卢泰戈", "Tiger", "泰戈"],
  ["郭璟", "Jack", "guojing"],
  ["叶雅蕙", "Amber"],
  ["徐畅", "Amy"],
  ["吴洋亿", "George"],
  ["何昊隆", "Dino"],
  ["Iven", "Ivan"],
  ["李洪睿", "朱洪睿", "John"],
  ["胡博文", "Ares"],
  ["陈昭卓", "James"],
  ["丁嘉宝", "嘉宝"],
  ["聂彦如", "彦如"],
  ["陈书进", "书进"],
  ["潘韬薄", "韬薄"],
  ["陈芊妤", "芊妤"],
  ["朱宸萱", "宸萱"],
  ["陈雨轩", "雨轩"],
  ["汪梓培", "梓培"],
  ["曾俊皓", "俊皓"],
  ["曾钰轩", "钰轩"],
  ["潘俊杰", "俊杰"],
  ["陈若晨", "若晨"],
  ["王佳乐", "佳乐", "王子"],
  ["王浩东", "浩东"],
  ["黄小雅", "小雅"],
  ["张依辰", "依辰"],
  ["余俊林", "俊林"]
];
const PY_BOUNDARIES = [
  ['a', '阿'], ['b', '八'], ['c', '嚓'], ['d', '哒'], ['e', '妸'], ['f', '发'], ['g', '旮'],
  ['h', '哈'], ['j', '讥'], ['k', '咔'], ['l', '垃'], ['m', '妈'], ['n', '拿'], ['o', '噢'],
  ['p', '啪'], ['q', '期'], ['r', '然'], ['s', '撒'], ['t', '塌'], ['w', '挖'], ['x', '昔'],
  ['y', '压'], ['z', '匝']
];
const PY_POLY = { 曾: 'z', 沈: 's', 仇: 'q', 单: 's', 查: 'z', 解: 'x', 区: 'o', 覃: 'q', 翟: 'z', 褚: 'c', 朴: 'p', 阚: 'k', 缪: 'm', 盛: 's', 藏: 'z' };
let pyCollator;
function pyCharInitial(ch) {
  if (PY_POLY[ch]) return PY_POLY[ch];
  if (!/[\u4e00-\u9fff]/.test(ch)) return '';
  if (pyCollator === undefined) {
    try { pyCollator = new Intl.Collator('zh-CN-u-co-pinyin'); } catch { pyCollator = null; }
  }
  if (!pyCollator || pyCollator.compare(ch, PY_BOUNDARIES[0][1]) < 0) return '';
  for (let i = PY_BOUNDARIES.length - 1; i >= 0; i--) {
    if (pyCollator.compare(ch, PY_BOUNDARIES[i][1]) >= 0) return PY_BOUNDARIES[i][0];
  }
  return '';
}
const normSearch = value => String(value ?? '').normalize('NFKC').toLowerCase().trim();
function pinyinInitials(value) {
  let out = '';
  for (const ch of normSearch(value)) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else out += pyCharInitial(ch);
  }
  return out;
}
export function entityMatchesQuery(entity, rawQuery, extraTexts = []) {
  const q = normSearch(rawQuery);
  if (!q) return true;
  const labels = [entity?.name || '', ...(entity?.rawLabels || [])];
  const memberTokens = new Set();
  for (const raw of labels) {
    for (const part of String(raw || '').replace(/[【】「」\[\]()（）]/g, ' ').split(/[&＆/／、,，\s\-]+/)) {
      const p = part.trim();
      if (!p) continue;
      memberTokens.add(p.toLowerCase());
      for (const m of p.matchAll(/[A-Za-z][A-Za-z0-9'.-]*/g)) if (m[0].length >= 2) memberTokens.add(m[0].toLowerCase());
      const zh = p.replace(/[A-Za-z0-9_.\-\s'’]+/g, '').trim();
      if (zh.length >= 2) memberTokens.add(zh.toLowerCase());
    }
  }
  const aliases = [];
  for (const grp of PERSON_ALIAS_GROUPS) {
    if (grp.some(g => memberTokens.has(g.toLowerCase()))) aliases.push(...grp);
  }
  const partsAll = [...labels, entity?.system || '', entity?.systemLabel || '', ...aliases, ...extraTexts];
  const hay = partsAll.map(normSearch).filter(Boolean).join('\n') + '\n' + partsAll.map(pinyinInitials).filter(Boolean).join('\n');
  if (hay.includes(q)) return true;
  const tokens = q.split(/[\s&＆/／、,，]+/).filter(Boolean);
  return tokens.length > 0 && tokens.every(t => hay.includes(t));
}

// These are projections of the catalog, never replacement business records.
export function attendanceItems(payload, entity) {
  const result = [];
  for (const key of entity.attendanceKeys) {
    const rule = payload.attendance_rules?.[key];
    if (!rule) continue;
    const add = (text, kind, subject, index) => result.push({ ref: JSON.stringify([key, kind, subject, index]), text, rule, key, kind, subject, index });
    if (rule.vocab_task) add(rule.vocab_task, 'vocab', '通用', 0);
    (rule.attendance_tasks || []).forEach((text, index) => add(text, 'common', '通用', index));
    for (const [subject, texts] of Object.entries(rule.subject_rules || {})) texts.forEach((text, index) => add(text, 'subject', subject, index));
    for (const window of rule.lesson_windows || []) {
      const subject = window.weekdays.map(day => WEEKDAYS[day]).join('、') + ' ' + window.start + '–' + window.end + '（' + window.effective_from + '起；周末汇总）';
      window.tasks.forEach((task, index) => {
        add(task.text, 'window', subject, index);
        result.at(-1).window = window;
      });
    }
  }
  return result;
}
export function checkinItems(payload, entity, options = {}) {
  const rows = options?.day
    ? (options.expired ? expiredFrequencyRows(entity, payload, options.day) : activeFrequencyRows(entity, payload, options.day))
    : (payload.frequency_rows || []).filter(row => entity.frequencyIds.includes(row.id));
  return rows.flatMap(row =>
    parseTaskUnits(row['任务内容']).map((unit, index) => ({ ref: JSON.stringify([row.id, index]), text: unit.text, unit, rule: row, rowId: row.id, index })));
}
function authored(rule, scope) {
  return scope === 'checkin' ? taskLines(rule['任务内容']) : [rule.vocab_task, ...(rule.attendance_tasks || []), ...Object.values(rule.subject_rules || {}).flat(), ...(rule.lesson_windows || []).flatMap(window => window.tasks.map(task => task.text))].filter(Boolean);
}
export function updateManual(rule, scope, before, after, manual) {
  // An old line-level flag may apply to more than one logical parent. Preserve
  // every other task's explicit teacher treatment before removing that flag.
  let targetSkipped = false;
  const preserve = authored(rule, scope).filter(text => {
    if (!targetSkipped && text === after) { targetSkipped = true; return false; }
    return manualTask(rule, text);
  });
  if (before && before !== after && !authored(rule, scope).includes(before) && manualTask(rule, before)) setManual(rule, before, false);
  if (after && manualTask(rule, after) !== manual) setManual(rule, after, manual);
  for (const text of preserve) if (!manualTask(rule, text)) setManual(rule, text, true);
}
const uuid = () => globalThis.crypto?.randomUUID?.() || 'rule-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
const dateLabel = value => value ? String(value).slice(0, 10).replace(/^\d{4}-(\d{2})-(\d{2})$/, (_, month, day) => Number(month) + '月' + Number(day) + '日') : '';
const completed = row => row['本次已完成'] === true || row['本次已完成'] === '__YES__';
function frequency(row) {
  if (row['重复'] === '每天' && Number.isInteger(row.every_n_days) && row.every_n_days >= 2) return '每' + row.every_n_days + '天';
  if (row['重复'] === '随课/每天' && Number.isInteger(row.every_n_lessons) && row.every_n_lessons >= 2) return '每' + row.every_n_lessons + '节课';
  return row['重复'] === '每周固定几天' ? '每周' + (row['周几'] || []).map(day => String(day).replace(/^周/, '')).join('、') : row['重复'] === '随课/每天' ? '有课日' : row['重复'] || '未设频率';
}
function effectiveStartDate(row, today) {
  const start = isoDatePart(row['date:下次日期:start']);
  return start && (!today || start > today) ? start : '';
}
function freqGroupSignature(row, today) {
  const repeat = row['重复'] || '未设频率';
  const weekdays = repeat === '每周固定几天' ? WEEKDAYS.filter(day => (row['周几'] || []).includes(day)) : [];
  const every = Number.isInteger(row.every_n_days) && row.every_n_days >= 2 ? row.every_n_days : null;
  const everyLessons = Number.isInteger(row.every_n_lessons) && row.every_n_lessons >= 2 ? row.every_n_lessons : null;
  return JSON.stringify([
    row['状态'] === '进行中' ? '进行中' : String(row['状态'] || ''),
    repeat,
    every,
    everyLessons,
    (every || everyLessons) ? isoDatePart(row['date:下次日期:start']) : '',
    weekdays,
    Boolean(row['仅无课日']),
    String(row['形式'] || ''),
    effectiveStartDate(row, today),
    isoDatePart(row['date:重复截止:start']),
    completed(row),
  ]);
}
function groupActiveCheckinRows(rows, today) {
  const map = new Map();
  for (const row of rows) {
    const key = freqGroupSignature(row, today);
    let group = map.get(key);
    if (!group) {
      group = { key, id: String(row.id), rows: [], rowIds: [] };
      map.set(key, group);
    }
    group.rows.push(row);
    group.rowIds.push(String(row.id));
  }
  return [...map.values()];
}
function rowSummary(row, today = '') {
  const start = effectiveStartDate(row, today);
  return [frequency(row), row['仅无课日'] ? '仅无课日' : '', row['形式'] || '', start ? dateLabel(start) + '起' : '', row['date:重复截止:start'] ? '至' + dateLabel(row['date:重复截止:start']) : '', completed(row) ? '本次已人工确认完成' : ''].filter(Boolean).join(' · ');
}

// Plain-language change list. It only reads the two payloads.
function multisetChanges(before, after) {
  const left = [...before], right = [];
  for (const text of after) { const at = left.indexOf(text); if (at >= 0) left.splice(at, 1); else right.push(text); }
  const lines = [];
  const pairs = left.length === right.length ? left.length : 0;
  for (let i = 0; i < pairs; i++) lines.push('「' + left[i] + '」改成「' + right[i] + '」');
  if (!pairs) { for (const text of left) lines.push('删除「' + text + '」'); for (const text of right) lines.push('新增「' + text + '」'); }
  return lines;
}
function manualChanges(beforeRule, afterRule, beforeTexts, afterTexts) {
  return afterTexts.filter(text => beforeTexts.includes(text) && manualTask(beforeRule, text) !== manualTask(afterRule, text))
    .map(text => '「' + text + '」改为' + (manualTask(afterRule, text) ? '交老师处理' : '自动识别'));
}
export function describeChanges(before = {}, after = {}) {
  const groups = new Map();
  const push = (name, line) => { if (!groups.has(name)) groups.set(name, []); groups.get(name).push(line); };
  for (const key of new Set([...Object.keys(before.attendance_rules || {}), ...Object.keys(after.attendance_rules || {})])) {
    const old = before.attendance_rules?.[key], next = after.attendance_rules?.[key];
    if (same(old, next)) continue;
    const name = ruleEntityDisplayName(next?.name || old?.name || key);
    if (!old) push(name, '新增随课规则');
    if (!next) { push(name, '删除随课规则'); continue; }
    const section = (label, a, b) => { for (const line of multisetChanges(a, b)) push(name, '随课 · ' + label + '：' + line); };
    section('单词', old?.vocab_task ? [old.vocab_task] : [], next.vocab_task ? [next.vocab_task] : []);
    section('每节课', old?.attendance_tasks || [], next.attendance_tasks || []);
    for (const subject of new Set([...Object.keys(old?.subject_rules || {}), ...Object.keys(next.subject_rules || {})])) section(subject + '课', old?.subject_rules?.[subject] || [], next.subject_rules?.[subject] || []);
    section('周中时段', (old?.lesson_windows || []).flatMap(window => window.tasks.map(task => task.text)), (next.lesson_windows || []).flatMap(window => window.tasks.map(task => task.text)));
    for (const line of manualChanges(old || {}, next, authored(old || {}, 'attendance'), authored(next, 'attendance'))) push(name, '随课：' + line);
    const known = ['name', 'system', 'vocab_task', 'attendance_tasks', 'subject_rules', 'lesson_windows', 'manual_tasks'];
    if (old && Object.keys({ ...old, ...next }).some(field => !known.includes(field) && !same(old[field], next[field]))) push(name, '随课：其他设置有改动');
  }
  const oldRows = new Map((before.frequency_rows || []).map(row => [row.id, row])), newRows = new Map((after.frequency_rows || []).map(row => [row.id, row]));
  for (const id of new Set([...oldRows.keys(), ...newRows.keys()])) {
    const old = oldRows.get(id), next = newRows.get(id);
    if (same(old, next)) continue;
    const name = ruleEntityDisplayName(next?.['学员'] || old?.['学员']);
    if (!old) { push(name, '新增打卡任务：' + taskLines(next['任务内容']).map(text => '「' + text + '」').join('、') + '（' + rowSummary(next) + '）'); continue; }
    if (!next) { push(name, '删除打卡安排：' + taskLines(old['任务内容']).map(text => '「' + text + '」').join('、')); continue; }
    for (const line of multisetChanges(taskLines(old['任务内容']), taskLines(next['任务内容']))) push(name, '打卡：' + line);
    for (const line of manualChanges(old, next, taskLines(old['任务内容']), taskLines(next['任务内容']))) push(name, '打卡：' + line);
    const status = row => row['状态'] === '进行中' ? '正在进行' : row['状态'] || '未设';
    if (old['状态'] !== next['状态']) push(name, '打卡：' + status(old) + ' → ' + status(next));
    const fields = [['频率', frequency], ['有课安排', row => row['仅无课日'] ? '仅无课日' : '含上课日'], ['形式', row => row['形式'] || '未设'], ['开始日期', row => dateLabel(row['date:下次日期:start']) || '未设'], ['结束日期', row => dateLabel(row['date:重复截止:start']) || '未设'], ['单词方式', row => row['单词布置方式'] || '跟随任务内容'], ['阅读方式', row => row['特殊阅读规则'] || '跟随默认'], ['备注', row => row['备注'] || '无']];
    for (const [label, read] of fields) if (read(old) !== read(next)) push(name, '打卡' + label + '：' + read(old) + ' → ' + read(next));
  }
  const oldOverrides = (before.overrides || []).map(canonical), newOverrides = (after.overrides || []).map(canonical);
  if (!same(oldOverrides, newOverrides)) {
    const describe = value => { const rule = JSON.parse(value); return (rule.student || '未填写') + '：' + (rule.subject || (rule.kind === 'vocab' ? '单词' : '自动任务')) + (rule.action === 'pause' ? '暂停' : '交老师处理') + '，' + (rule.start || '立即') + ' 至 ' + (rule.end || '另行恢复'); };
    for (const value of oldOverrides.filter(value => !newOverrides.includes(value))) push('特殊安排', '去掉 ' + describe(value));
    for (const value of newOverrides.filter(value => !oldOverrides.includes(value))) push('特殊安排', '设置 ' + describe(value));
  }
  return [...groups].map(([name, lines]) => ({ name, lines }));
}

// ---- Published plan: read-only view of what the Python compiler already produced.
const planKey = value => ruleEntityDisplayName(String(value ?? '')).replace(/[【】「」\[\]\s]/g, '').toLocaleLowerCase();
export function addDays(day, count) {
  const date = new Date(day + 'T12:00:00Z'); date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
}
export const ASSIGN_LABELS = { sent: '已布置', waiting: '等上一批完成', not_sent: '还没发', decision: '需决定', check: '需核对' };
function planNames(entity) {
  const names = new Set();
  for (const value of [entity.name, ...(entity.rawLabels || [])]) {
    names.add(planKey(value));
    for (const part of String(ruleEntityDisplayName(value)).split(/\s*(?:[&＆/／、]|\band\b)\s*/i)) if (part.trim()) names.add(planKey(part));
  }
  names.delete('');
  return names;
}
function labelMatches(label, names) {
  const key = planKey(label);
  if (names.has(key)) return true;
  // "George吴洋亿SAT一对一" belongs to "George". Only a Latin name may carry such a tail, and the
  // tail must not continue the name (Leonard is not Leo); Chinese names must match exactly (李培 is not 李培生).
  return [...names].some(name => /^[a-z][a-z0-9]+$/.test(name) && key.startsWith(name) && !/^[a-z0-9]/.test(key.slice(name.length)));
}
export function planFor(data, entity, day) {
  const names = planNames(entity);
  const known = Array.isArray(data?.[day]);
  const rows = (known ? data[day] : []).filter(row => Array.isArray(row) && labelMatches(row[0], names)).map(row => ({
    label: String(row[0] ?? ''),
    time: String(row[1] ?? ''),
    tasks: (Array.isArray(row[3]) ? row[3] : []).map(task => Array.isArray(task) ? String(task[0] ?? '') : String(task ?? '')).filter(Boolean),
  }));
  const states = data?._assign_state?.[day];
  const assign = states && typeof states === 'object'
    ? Object.entries(states).filter(([name]) => labelMatches(name, names)).flatMap(([name, lines]) => (Array.isArray(lines) ? lines : []).map(([text, state]) => ({ name, text: String(text), state: String(state) })))
    : null;
  return { known, rows, assign };
}

export function quickRecipesFor(text, system, inspected = inspectTask(text, system, false)) {
  const trimmed = String(text || '').trim();
  if (!trimmed || !inspected || inspected.mode !== 'unknown') return [];
  const recipes = [];
  const seen = new Set();
  const tryAppend = (label, nextText) => {
    if (seen.has(nextText)) return;
    if (inspectTask(nextText, system, false).mode === 'auto') {
      seen.add(nextText);
      recipes.push({ kind: 'text', label, nextText });
    }
  };
  tryAppend('+30个', trimmed + '30个');
  tryAppend('+50个', trimmed + '50个');
  tryAppend('+1套', trimmed + '一套');
  if (!recipes.some(r => r.label === '+1套')) tryAppend('+1套', trimmed + '1套');
  tryAppend('+5篇', trimmed + '5篇');
  recipes.push({ kind: 'manual', label: '转交老师处理', nextText: '' });
  return recipes;
}

export async function mountRules({ document, client, container, onClose, getToday = todayShanghai }) {
  if (!document.getElementById('wayon-rules-studio-style')) {
    const style = document.createElement('style'); style.id = 'wayon-rules-studio-style'; style.textContent = STYLE + '\n' + STUDIO_REFINED_STYLE;
    document.head.append(style);
  }
  const host = container || document.getElementById('rules') || document.body;
  const root = document.createElement('div'); root.className = 'rules-studio app'; host.replaceChildren(root);
  const q = selector => root.querySelector(selector);
  const state = { owner: null, email: '', nonOwner: false, base: null, draft: null, selected: null, query: '', filter: 'all', busy: false, message: '正在读取规则…', messageHint: '', error: false, editor: null, known: [], pending: null, settings: new Set(), archiveOpen: new Set(), rowErrors: new Map(), showDetail: false, view: 'person', plan: { status: 'idle', data: null, modified: null, rebuilding: false } };
  let dialog, toastTimer, pointerActive = false, deferred = null, pendingCloseAction = null;
  const currentDay = () => getToday();
  const dirty = () => !!state.base && !!state.draft && !same(state.base.payload, state.draft);
  const hasUnsavedChanges = () => dirty() || liveInputDirty();
  const entities = () => buildRuleEntities(state.draft || {});
  const selectedEntity = key => entities().find(entity => entity.key === key) || state.known.find(entity => entity.key === key);
  const items = (entity, scope) => scope === 'attendance' ? attendanceItems(state.draft, entity) : checkinItems(state.draft, entity);
  const statusOf = entity => entityStatus(entity, state.draft, { day: currentDay() });
  const activeRows = entity => activeFrequencyRows(entity, state.draft, currentDay());
  const archivedRows = entity => expiredFrequencyRows(entity, state.draft, currentDay()).sort((a, b) => isoDatePart(b['date:重复截止:start']).localeCompare(isoDatePart(a['date:重复截止:start'])));
  const activeCheckinItems = entity => checkinItems(state.draft, entity, { day: currentDay(), expired: false });
  const archivedCheckinItems = entity => checkinItems(state.draft, entity, { day: currentDay(), expired: true });
  const relatedOverrides = entity => (state.draft?.overrides || []).map((rule, index) => ({ rule, index })).filter(({ rule }) => (!rule.system || rule.system === entity.system) && entity.names.some(name => clean(name) === clean(rule.student)));
  const activeOverrides = entity => relatedOverrides(entity).filter(({ rule }) => !isOverrideExpired(rule, currentDay()));
  const archivedOverrides = entity => relatedOverrides(entity).filter(({ rule }) => isOverrideExpired(rule, currentDay())).sort((a, b) => isoDatePart(b.rule.end).localeCompare(isoDatePart(a.rule.end)));
  const entityArchivedCount = entity => archivedRows(entity).length + archivedOverrides(entity).length;
  const hasArchivedForEntity = entity => entityArchivedCount(entity) > 0;
  const latestArchivedEnd = entity => [
    ...archivedRows(entity).map(row => isoDatePart(row['date:重复截止:start'])),
    ...archivedOverrides(entity).map(({ rule }) => isoDatePart(rule.end)),
  ].sort().at(-1) || '';
  const isArchivedOnlyEntity = entity => entity.attendanceKeys.length === 0 && activeRows(entity).length === 0 && activeOverrides(entity).length === 0 && hasArchivedForEntity(entity);
  const totalArchivedCount = () => {
    const day = currentDay();
    return (state.draft?.frequency_rows || []).filter(row => isFrequencyExpired(row, day)).length +
      (state.draft?.overrides || []).filter(rule => isOverrideExpired(rule, day)).length;
  };
  const unmatchedArchivedOverrides = () => {
    const day = currentDay(), all = entities();
    return (state.draft?.overrides || [])
      .map((rule, index) => ({ rule, index }))
      .filter(({ rule }) => isOverrideExpired(rule, day))
      .filter(({ rule }) => !all.some(entity => (!rule.system || rule.system === entity.system) && entity.names.some(name => clean(name) === clean(rule.student))))
      .sort((a, b) => isoDatePart(b.rule.end).localeCompare(isoDatePart(a.rule.end)));
  };
  const changeCount = () => dirty() ? describeChanges(state.base.payload, state.draft).reduce((sum, group) => sum + group.lines.length, 0) || 1 : 0;
  function liveInputDirty() {
    if (state.rowErrors.size > 0) return true;
    if (state.pending && !state.pending.choosingSubject && state.pending.text.trim()) return true;
    const active = document.activeElement;
    if (active?.dataset?.field === 'task-text' && root.contains(active) && !active.dataset.cancelled) {
      const row = active.closest('[data-task]');
      if (row) {
        if (row.dataset.task === 'new') return !!active.value.trim();
        const { item } = findItem(row);
        if (item && active.value.trim() !== item.text) return true;
      }
    }
    return false;
  }
  function flushActiveInput() {
    const active = document.activeElement;
    if (active?.dataset?.field === 'task-text' && root.contains(active) && !active.dataset.cancelled) {
      const row = active.closest('[data-task]');
      if (row) commitText(row, active.value);
      active.blur?.();
      return;
    }
    if (state.pending && !state.pending.choosingSubject && state.pending.text.trim()) {
      commitNew(state.pending.text);
    }
  }

  // A blur commit must not rebuild the row the pointer is pressing on, or the click is lost.
  const clearPointer = () => {
    if (!pointerActive && !deferred) return;
    pointerActive = false;
    if (deferred) { const run = deferred; deferred = null; setTimeout(run, 0); }
  };
  root.addEventListener('pointerdown', () => { pointerActive = true; }, true);
  document.addEventListener('pointerup', clearPointer, true);
  document.addEventListener('pointercancel', clearPointer, true);
  document.defaultView?.addEventListener('blur', clearPointer);
  root.addEventListener('contextmenu', clearPointer, true);
  const later = fn => { if (pointerActive) deferred = fn; else fn(); };

  function setMessage(text, error = false, hint = '') { state.message = text; state.error = error; state.messageHint = hint; footer(); }
  function footer() {
    const status = q('.save-state');
    if (!status) return;
    const count = changeCount(), live = liveInputDirty(), effective = count || (live ? 1 : 0);
    status.textContent = state.error || !effective ? (state.message || '已读取最新规则') : effective + ' 处修改未保存';
    status.classList.toggle('dirty', !!effective); status.classList.toggle('error', state.error);
    const tipWrap = q('.footer-tip-wrap'), tipBtn = q('[data-role="footer-tip-btn"]'), tipPop = q('[data-role="footer-tip-pop"]');
    if (tipWrap && tipBtn && tipPop) {
      const hint = !effective && !state.error && state.messageHint ? state.messageHint : DEFAULT_SAVE_HINT;
      tipWrap.hidden = !state.owner || !state.draft;
      tipBtn.title = hint;
      tipPop.textContent = hint;
    }
    const diffBadge = q('[data-role="diff-badge"]');
    if (diffBadge) {
      diffBadge.hidden = !effective;
      diffBadge.textContent = effective ? String(effective) : '';
    }
    for (const action of ['save', 'discard', 'diff']) { const button = q(`.footer [data-action="${action}"]`); if (button) button.disabled = state.busy || !effective; }
  }
  function modified() { state.error = false; state.message = ''; state.messageHint = ''; footer(); syncViewTabs(); renderRoster(); }
  function toast(text) {
    const element = q('.toast'); if (!element) return;
    element.textContent = text; element.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { element.hidden = true; }, 2800);
  }
  function setBusy(value) {
    state.busy = value;
    if (value) root.querySelectorAll('button,input,select,textarea').forEach(element => { element.dataset.wasDisabled = String(element.disabled); element.disabled = true; });
    else root.querySelectorAll('[data-was-disabled]').forEach(element => { element.disabled = element.dataset.wasDisabled === 'true'; delete element.dataset.wasDisabled; });
    footer();
  }
  function statusSwitch(entity) {
    const status = statusOf(entity), enabled = status === 'on';
    return `<button type="button" class="status-switch ${enabled ? '' : 'is-off'} ${status === 'mixed' ? 'is-mixed' : ''}" role="switch" aria-checked="${enabled}" data-action="toggle-status" data-person="${escape(entity.key)}" aria-label="${escape(entity.name)}的打卡任务总开关" ${status === 'empty' ? 'disabled title="添加打卡任务后可切换状态"' : status === 'mixed' ? 'title="现有安排中有进行中和暂停；点击统一开启"' : ''}><span class="switch-track" aria-hidden="true"><span class="switch-knob"></span></span><span>${status === 'empty' ? '未设打卡' : status === 'mixed' ? '部分暂停' : enabled ? '正在进行' : '暂停'}</span></button>`;
  }

  // ---- Left: active daily learners by default; expired-only learners auto-archive out of daily view
  // (still reachable via search or the dedicated 已归档 tab).
  function visibleEntities() {
    const query = state.query.trim();
    if (state.view === 'archived') {
      return entities()
        .filter(entity => {
          if (!hasArchivedForEntity(entity)) return false;
          if (!query) return true;
          return entityMatchesQuery(entity, query, [
            ...archivedCheckinItems(entity).map(item => item.text),
            ...archivedOverrides(entity).map(({ rule }) => [rule.subject, rule.reason].filter(Boolean).join(' ')),
          ]);
        })
        .sort((a, b) => latestArchivedEnd(b).localeCompare(latestArchivedEnd(a)) || a.name.localeCompare(b.name, 'zh-CN'));
    }
    return entities().filter(entity => {
      const archivedOnly = isArchivedOnlyEntity(entity);
      const pendingHere = state.pending?.entityKey === entity.key;
      if (archivedOnly && !query && !pendingHere) return false;
      const status = statusOf(entity);
      if (state.filter === 'on' && !['on', 'mixed'].includes(status)) return false;
      if (state.filter === 'off' && !['off', 'mixed'].includes(status)) return false;
      if (!query) return true;
      return entityMatchesQuery(entity, query, [
        ...items(entity, 'attendance').map(item => item.text),
        ...items(entity, 'checkin').map(item => item.text),
        ...relatedOverrides(entity).map(({ rule }) => [rule.subject, rule.reason].filter(Boolean).join(' ')),
      ]);
    });
  }
  function renderRoster() {
    const list = q('.roster-list'); if (!list || !state.draft) return;
    const chips = q('.filter-chips');
    if (chips) chips.hidden = state.view === 'archived';
    const visible = visibleEntities();
    list.innerHTML = visible.length ? visible.map(entity => {
      const active = entity.key === state.selected;
      let badge = '';
      if (state.view === 'archived') {
        badge = `<span class="roster-status is-archived">已归档 ${entityArchivedCount(entity)}</span>`;
      } else if (isArchivedOnlyEntity(entity)) {
        badge = '<span class="roster-status is-archived">已归档</span>';
      } else {
        const status = statusOf(entity);
        if (status === 'off' || status === 'mixed') badge = `<span class="roster-status">${status === 'off' ? '打卡暂停' : '部分暂停'}</span>`;
      }
      return `<li><button type="button" class="roster-item ${active ? 'active' : ''}" data-action="select" data-person="${escape(entity.key)}" aria-current="${active}"><span class="roster-name">${escape(entity.name)}</span><span class="roster-meta">${badge}<span class="system-pill">${escape(entity.systemLabel)}</span></span></button></li>`;
    }).join('') : `<li class="empty-state">${state.view === 'archived' ? '暂无归档' : '无匹配学员'}</li>`;
    const count = q('.roster-count');
    if (count) {
      if (state.view === 'archived') count.textContent = visible.length + ' 位有归档';
      else {
        const activeTotal = entities().filter(entity => !isArchivedOnlyEntity(entity)).length;
        count.textContent = visible.length + ' / ' + activeTotal;
      }
    }
    const archLink = q('.roster-archive-link');
    if (archLink) {
      const archTotal = totalArchivedCount();
      archLink.hidden = state.view === 'archived' || archTotal === 0;
      archLink.textContent = `已归档 ${archTotal} 项 ›`;
    }
  }

  // ---- Right: the selected learner's complete rules, expanded and editable in place.
  // One control shows both the recognition result and the teacher override.
  function handler(text, system, manual, disabled = false) {
    if (disabled) return '<span class="handler-fixed">老师安排</span>';
    const found = inspectTask(text, system, false);
    const label = !String(text).trim() ? '自动识别' : found.mode === 'auto' ? '自动布置' : found.mode === 'manual' ? '老师处理（按内容）' : found.mode === 'invalid' ? '需填写' : '未识别';
    const state = manual ? 'manual' : String(text).trim() ? found.mode : 'empty';
    return `<select class="handler-select state-${state}" data-field="task-handler" aria-label="处理方式" title="识别结果；可改为交老师处理"><option value="system" ${manual ? '' : 'selected'}>${label}</option><option value="teacher" ${manual ? 'selected' : ''}>交老师处理</option></select>`;
  }
  function inputRows(text) { return Math.max(1, String(text).split('\n').length); }
  function recipesHtml(text, system, inspected, { onlyAuto = false } = {}) {
    const list = quickRecipesFor(text, system, inspected).filter(r => !onlyAuto || r.kind === 'text');
    if (!list.length) return '';
    return `<div class="task-recipes" role="group" aria-label="快捷补全">${list.map(r => `<button type="button" class="recipe-pill ${r.kind === 'manual' ? 'is-manual' : ''}" data-action="apply-recipe" data-recipe-kind="${r.kind}" data-recipe-text="${escape(r.nextText)}">${escape(r.label)}</button>`).join('')}</div>`;
  }
  function taskRow(entity, scope, item) {
    const window = item.kind === 'window';
    const pending = state.rowErrors.get(item.ref);
    const text = pending?.text ?? item.text;
    const manual = manualTask(item.rule, item.text);
    const sys = item.rule.system || entity.system;
    const inspected = window ? { mode: 'manual', label: '老师安排' } : inspectTask(text, sys, manual);
    const problem = ['unknown', 'invalid'].includes(inspected.mode);
    const hint = pending?.message || (window ? (item.window.tasks[item.index].weekend ? '老师安排 · 周末完成并汇总' : '老师安排 · 按当天课程') : problem ? inspected.label : '');
    const recipes = !window && !pending && inspected.mode === 'unknown' ? recipesHtml(text, sys, inspected) : '';
    return `<div class="task-row ${pending ? 'has-error' : ''}" data-task="${escape(item.ref)}" data-scope="${scope}" data-person="${escape(entity.key)}">
      <div class="task-main"><textarea class="task-input" data-field="task-text" rows="${inputRows(text)}" aria-label="任务内容" spellcheck="false">${escape(text)}</textarea>${hint ? `<div class="task-hint ${pending || problem ? 'warn' : ''}">${escape(hint)}</div>` : ''}${recipes}</div>
      <div class="task-actions">${item.kind === 'vocab' ? '<span class="task-kind">单词</span>' : ''}${handler(text, sys, manual, window)}<button type="button" class="icon-btn delete-btn" data-action="delete-task" aria-label="删除${escape(item.text)}" data-tip="删除任务" title="删除任务">${CLOSE}</button></div></div>`;
  }
  function pendingRecipesHtml(text, system, manual) {
    const trimmed = String(text || '').trim();
    if (!trimmed) return '';
    const inspected = inspectTask(trimmed, system, manual);
    if (inspected.mode === 'unknown') return recipesHtml(trimmed, system, inspected);
    if (manual) {
      const raw = inspectTask(trimmed, system, false);
      if (raw.mode === 'unknown') return recipesHtml(trimmed, system, raw, { onlyAuto: true });
    }
    return '';
  }
  function pendingRow(entity, scope, subject = '通用', groupKey = '') {
    const pending = state.pending;
    if (!pending || pending.choosingSubject || pending.entityKey !== entity.key || pending.scope !== scope) return '';
    if (scope === 'attendance' && pending.subject !== subject) return '';
    if (scope === 'checkin' && String(pending.groupKey || '') !== String(groupKey || '')) return '';
    const isGroupInline = scope === 'checkin' && !!groupKey;
    const inspected = pending.text.trim() ? inspectTask(pending.text, entity.system, pending.manual) : null;
    const hint = pending.message || (inspected && ['unknown', 'invalid'].includes(inspected.mode) ? inspected.label : '');
    const recipes = pendingRecipesHtml(pending.text, entity.system, pending.manual);
    const placeholder = scope === 'checkin'
      ? (isGroupInline ? '在此频率下添加任务，如：一套听力 / 朗读一篇（回车或点 ✓ 添加）' : '输入打卡任务，如：四级词汇15个 / 阅读两篇（回车或点 ✓ 添加）')
      : '输入随课任务，如：系统内单词30个 / 朗读一篇（回车或点 ✓ 添加）';
    const quick = scope === 'checkin' && !isGroupInline ? `<div class="quick-config" role="group" aria-label="打卡快捷设置">
      <div class="quick-group" role="group" aria-label="频率">
        <button type="button" class="quick-pill ${pending.repeat !== '每周固定几天' ? 'active' : ''}" data-action="pending-repeat" data-value="每天" aria-pressed="${pending.repeat !== '每周固定几天'}">每天</button>
        <button type="button" class="quick-pill ${pending.repeat === '每周固定几天' ? 'active' : ''}" data-action="pending-repeat" data-value="每周固定几天" aria-pressed="${pending.repeat === '每周固定几天'}">每周几天</button>
      </div>
      <div class="quick-group" role="group" aria-label="形式">
        <button type="button" class="quick-pill ${pending.form === '线上' ? 'active' : ''}" data-action="pending-form" data-value="线上" aria-pressed="${pending.form === '线上'}">线上</button>
        <button type="button" class="quick-pill ${pending.form === '自习' ? 'active' : ''}" data-action="pending-form" data-value="自习" aria-pressed="${pending.form === '自习'}">自习</button>
      </div>
      <div class="quick-group" role="group" aria-label="有课安排">
        <button type="button" class="quick-pill ${pending.noclass ? 'active' : ''}" data-action="pending-noclass" data-value="1" aria-pressed="${!!pending.noclass}">仅无课日</button>
        <button type="button" class="quick-pill ${!pending.noclass ? 'active' : ''}" data-action="pending-noclass" data-value="" aria-pressed="${!pending.noclass}">含上课日</button>
      </div>
      <button type="button" class="quick-pill is-toggle ${pending.showDates || pending.start || pending.end ? 'active' : ''}" data-action="pending-dates-toggle" aria-pressed="${!!(pending.showDates || pending.start || pending.end)}">设有效期</button>
      ${pending.repeat === '每周固定几天' ? `<div class="quick-subrow"><div class="weekday-picker" role="group" aria-label="每周执行日">${WEEKDAYS.map(day => `<button type="button" class="${(pending.weekdays || []).includes(day) ? 'active' : ''}" data-action="pending-weekday" data-day="${day}" aria-pressed="${(pending.weekdays || []).includes(day)}">${day.slice(1)}</button>`).join('')}</div></div>` : ''}
      ${pending.showDates || pending.start || pending.end ? `<div class="quick-subrow"><label class="quick-date-field"><span>开始</span><input type="date" data-field="pending-start" value="${escape(pending.start || '')}"></label><label class="quick-date-field"><span>截止（含）</span><input type="date" data-field="pending-end" value="${escape(pending.end || '')}"></label></div>` : ''}
    </div>` : '';
    return `<div class="task-composer is-new ${isGroupInline ? 'is-group-inline' : ''} ${pending.message ? 'has-error' : ''}" data-task="new" data-scope="${scope}" data-person="${escape(entity.key)}"><div class="task-composer-row"><div class="task-main"><textarea class="task-input" data-field="task-text" rows="${inputRows(pending.text)}" aria-label="新任务内容" placeholder="${placeholder}" spellcheck="false">${escape(pending.text)}</textarea>${hint ? `<div class="task-hint warn">${escape(hint)}</div>` : ''}<div class="task-recipes-slot">${recipes}</div></div><div class="task-actions">${handler(pending.text, entity.system, pending.manual)}<button type="button" class="icon-btn confirm-btn" data-action="confirm-new" aria-label="确认添加" data-tip="确认添加" title="确认添加">${CHECK}</button><button type="button" class="icon-btn delete-btn" data-action="cancel-new" aria-label="取消新任务" data-tip="取消" title="取消">${CLOSE}</button></div></div>${quick}</div>`;
  }
  function attendanceBlock(entity, head = `<div class="block-title-row"><h3>随课任务</h3>${infoTip('有课当天，课后布置', '随课任务说明')}</div>`) {
    const list = items(entity, 'attendance');
    const pendingHere = state.pending?.entityKey === entity.key && state.pending.scope === 'attendance' && !state.pending.choosingSubject;
    const subjects = [...new Set(['通用', ...list.map(item => item.subject), ...(pendingHere ? [state.pending.subject] : [])])];
    const groups = subjects.map(subject => {
      const rows = list.filter(item => item.subject === subject).map(item => taskRow(entity, 'attendance', item)).join('') + pendingRow(entity, 'attendance', subject);
      if (!rows && subject !== '通用') return '';
      const isWindow = list.some(item => item.subject === subject && item.kind === 'window');
      const addSubLabel = `添加${subject}课任务`;
      const caption = `<h4 class="group-caption">${subject === '通用' ? '每节课' : escape(subject) + (isWindow ? '' : '课')}</h4>`;
      const groupHead = subject !== '通用' && !isWindow
        ? `<div class="group-head">${caption}<button type="button" class="icon-btn add-inline-btn" data-action="add-task" data-scope="attendance" data-subject="${escape(subject)}" aria-label="${escape(addSubLabel)}" data-tip="${escape(addSubLabel)}" title="${escape(addSubLabel)}">${PLUS}</button></div>`
        : caption;
      return `<div class="task-group" data-subject="${escape(subject)}">${groupHead}${rows || '<p class="empty-line">暂无随课任务，点右上角 + 添加</p>'}</div>`;
    }).join('');
    const choosing = state.pending?.entityKey === entity.key && state.pending.choosingSubject;
    const subjectBar = choosing ? `<div class="subject-picker"><input data-field="new-subject" aria-label="科目名称" list="rules-subjects" placeholder="输入科目，如 听力 / 阅读"><datalist id="rules-subjects">${['听力', '阅读', '写作', '口语', '语法'].map(subject => `<option value="${subject}">`).join('')}</datalist><button type="button" class="button small primary" data-action="confirm-subject"><span>确定</span></button><button type="button" class="button small ghost" data-action="cancel-subject"><span>取消</span></button></div>` : '';
    return `<section class="rule-block" data-scope="attendance" data-person="${escape(entity.key)}"><header class="block-head">${head}<div class="block-head-actions"><button type="button" class="icon-btn add-icon-btn" data-action="choose-subject" aria-label="按科目添加" data-tip="按科目添加" title="按科目添加">${TAG_PLUS}</button><button type="button" class="icon-btn add-icon-btn" data-action="add-task" data-scope="attendance" data-subject="通用" aria-label="添加随课任务" data-tip="添加随课任务" title="添加随课任务">${PLUS}</button></div></header>${subjectBar}${groups}</section>`;
  }
  const options = (values, current) => {
    const rows = values.map(value => Array.isArray(value) ? value : [value, value]);
    if (current && !rows.some(([value]) => value === current)) rows.push([current, current]);
    return rows.map(([value, text]) => `<option value="${escape(value)}" ${current === value ? 'selected' : ''}>${escape(text)}</option>`).join('');
  };
  function rowSettings(row, group = null) {
    const grouped = !!(group && group.rows.length > 1);
    const id = escape(row.id), days = row['周几'] || [];
    const targetAttr = grouped ? `data-row="${id}" data-rows="${escape(group.rowIds.join(','))}"` : `data-row="${id}"`;
    const startVal = grouped ? effectiveStartDate(row, currentDay()) : String(row['date:下次日期:start'] || '').slice(0, 10);
    const sharedFields = `
      <label class="field"><span>频率</span><select data-field="row-repeat" ${targetAttr}>${options([['每天', '每天'], ['每周固定几天', '每周固定几天'], ['随课/每天', '有课日（历史规则）']], row['重复'] || '每天')}</select></label>
      <label class="field"><span>有课安排</span><select data-field="row-noclass" ${targetAttr}>${options([['1', '仅无课日（有课只走随课）'], ['', '有课也执行（含上课日）']], row['仅无课日'] ? '1' : '')}</select></label>
      <div class="field wide" ${row['重复'] === '每周固定几天' ? '' : 'hidden'}><span>执行日</span><div class="weekday-picker" role="group" aria-label="每周执行日">${WEEKDAYS.map(day => `<button type="button" class="${days.includes(day) ? 'active' : ''}" data-action="weekday" ${targetAttr} data-day="${day}" aria-pressed="${days.includes(day)}">${day.slice(1)}</button>`).join('')}</div></div>
      <label class="field"><span>开始日期</span><input type="date" data-field="row-start" ${targetAttr} value="${escape(startVal)}"></label>
      <label class="field"><span>结束日期（含当天）</span><input type="date" data-field="row-end" ${targetAttr} value="${escape(String(row['date:重复截止:start'] || '').slice(0, 10))}"></label>
      <label class="field"><span>形式</span><select data-field="row-form" ${targetAttr}>${options(['线上', '自习'], row['形式'] || '线上')}</select></label>`;
    if (!grouped) {
      return `<div class="row-settings" data-row="${id}">${sharedFields}
        <label class="field"><span>单词方式</span><select data-field="row-vocab" data-row="${id}">${options(['跟随任务内容', '仅听力', '仅阅读', '听读交替', '两科分别布置'], row['单词布置方式'] || '跟随任务内容')}</select></label>
        <label class="field"><span>阅读方式</span><select data-field="row-reading" data-row="${id}">${options(['跟随默认', '完整原卷', '仅同卷P1/P2', '跨卷P1/P2三篇', '老师安排'], row['特殊阅读规则'] || '跟随默认')}</select></label>
        <label class="field wide"><span>备注</span><textarea data-field="row-note" data-row="${id}" rows="2">${escape(row['备注'] || '')}</textarea></label>
        ${completed(row) ? '<p class="small-note wide">本次已人工确认完成；此记录保留。</p>' : ''}</div>`;
    }
    const hasExtras = group.rows.some(r => (r['单词布置方式'] && r['单词布置方式'] !== '跟随任务内容') || (r['特殊阅读规则'] && r['特殊阅读规则'] !== '跟随默认') || String(r['备注'] || '').trim());
    const extraCards = group.rows.map(r => {
      const rid = escape(r.id);
      const title = taskLines(r['任务内容']).join(' / ') || '未命名任务';
      return `<div class="group-extra-card" data-row="${rid}">
        <div class="group-extra-title">${escape(title)}</div>
        <label class="field"><span>单词方式</span><select data-field="row-vocab" data-row="${rid}">${options(['跟随任务内容', '仅听力', '仅阅读', '听读交替', '两科分别布置'], r['单词布置方式'] || '跟随任务内容')}</select></label>
        <label class="field"><span>阅读方式</span><select data-field="row-reading" data-row="${rid}">${options(['跟随默认', '完整原卷', '仅同卷P1/P2', '跨卷P1/P2三篇', '老师安排'], r['特殊阅读规则'] || '跟随默认')}</select></label>
        <label class="field wide"><span>备注</span><textarea data-field="row-note" data-row="${rid}" rows="1">${escape(r['备注'] || '')}</textarea></label>
      </div>`;
    }).join('');
    return `<div class="row-settings" ${targetAttr}>${sharedFields}
      <p class="small-note wide">本组已整合 ${group.rows.length} 条同频规则，修改上方频率、形式或日期会同步应用到本组全部任务。</p>
      <details class="group-row-extras" ${hasExtras ? 'open' : ''}><summary><span class="extras-chevron" aria-hidden="true">▸</span><span>单条高级设置（单词/阅读方式、备注）</span></summary><div class="group-extra-list">${extraCards}</div></details></div>`;
  }
  function checkinBlock(entity, head = `<div class="block-title-row"><h3>打卡任务</h3>${infoTip('按下面的频率布置', '打卡任务说明')}</div>`) {
    const today = currentDay();
    const list = activeCheckinItems(entity);
    const rows = activeRows(entity);
    const grouped = groupActiveCheckinRows(rows, today);
    const mixed = statusOf(entity) === 'mixed';
    const groups = grouped.map(group => {
      const rep = group.rows[0];
      const open = group.rowIds.some(id => state.settings.has(id));
      const rowIdSet = new Set(group.rowIds);
      const units = list.filter(item => rowIdSet.has(String(item.rowId))).map(item => taskRow(entity, 'checkin', item)).join('')
        + pendingRow(entity, 'checkin', '通用', group.key);
      const own = mixed ? ` · <span class="${rep['状态'] === '进行中' ? 'on' : 'off'}">${rep['状态'] === '进行中' ? '本安排进行中' : '本安排暂停'}</span>` : '';
      const gearTip = open ? '收起设置' : '频率与设置';
      const rowsAttr = group.rows.length > 1 ? ` data-rows="${escape(group.rowIds.join(','))}"` : '';
      return `<div class="freq-group" data-row="${escape(group.id)}"${rowsAttr}><div class="freq-head"><span class="freq-summary">${escape(rowSummary(rep, today))}${own}</span><span class="freq-head-actions"><button type="button" class="icon-btn freq-add-btn" data-action="add-group-task" data-row="${escape(group.id)}" data-person="${escape(entity.key)}" aria-label="在此频率下添加任务" data-tip="在此频率下添加任务" title="在此频率下添加任务">${PLUS}</button><span class="rs-tip-wrap rs-gear-wrap"><button type="button" class="icon-btn freq-gear-btn ${open ? 'is-open' : ''}" data-action="toggle-settings" data-row="${escape(group.id)}"${rowsAttr} aria-expanded="${open}" aria-label="${gearTip}" data-tip="${gearTip}" title="${gearTip}">${GEAR}</button><span class="rs-tip-pop" role="tooltip">${gearTip}</span></span></span></div>${open ? rowSettings(rep, group) : ''}${units}</div>`;
    }).join('');
    const pendingHere = state.pending?.scope === 'checkin' && state.pending.entityKey === entity.key;
    const addTip = grouped.length ? '添加新频率 / 打卡任务' : '添加打卡任务';
    return `<section class="rule-block" data-scope="checkin" data-person="${escape(entity.key)}"><header class="block-head">${head}<div class="block-head-actions">${statusSwitch(entity)}<button type="button" class="icon-btn add-icon-btn" data-action="add-task" data-scope="checkin" aria-label="${addTip}" data-tip="${addTip}" title="${addTip}">${PLUS}</button></div></header>${pendingRow(entity, 'checkin', '通用', '')}${groups || (pendingHere ? '' : '<p class="empty-line">暂无打卡任务，点右上角 + 添加</p>')}</section>`;
  }
  function overrideWeekdayText(rule) {
    const wd = Array.isArray(rule?.weekdays) ? [...new Set(rule.weekdays)].sort((a, b) => a - b) : [];
    if (!wd.length) return '';
    if (wd.length === 2 && wd[0] === 5 && wd[1] === 6) return '每周末 · ';
    return '每' + wd.map(i => WEEKDAYS[i]).filter(Boolean).join('、') + ' · ';
  }
  function overrideSummaryText(rule) {
    return overrideWeekdayText(rule) + (rule.subject || (rule.kind === 'vocab' ? '单词' : '自动任务')) + ' · ' + (rule.action === 'pause' ? '暂停' : '交老师处理') + ' · ' + (rule.start || '立即') + ' 至 ' + (rule.end || '另行恢复');
  }
  function specialsBlock(entity) {
    const list = activeOverrides(entity);
    return `<section class="rule-block specials" data-scope="specials"><header class="block-head"><div class="block-title-row"><h3>特殊安排${list.length ? `<span class="count-badge">${list.length}</span>` : ''}</h3>${infoTip('某段时间暂停或改交老师处理', '特殊安排说明')}</div><div class="block-head-actions"><button type="button" class="icon-btn add-icon-btn" data-action="new-override" data-person="${escape(entity.key)}" aria-label="添加特殊安排" data-tip="添加特殊安排" title="添加特殊安排">${PLUS}</button></div></header>${list.length ? list.map(({ rule, index }) => `<div class="special-note"><span>${escape(overrideSummaryText(rule))}${rule.reason ? '<br>' + escape(rule.reason) : ''}</span><button type="button" class="icon-btn" data-action="edit-override" data-index="${index}" aria-label="编辑特殊安排" data-tip="编辑特殊安排" title="编辑特殊安排">${EDIT}</button></div>`).join('') : '<p class="empty-line">暂无特殊安排，点右上角 + 添加</p>'}</section>`;
  }
  function expiredFreqGroupHtml(entity, row) {
    const id = escape(row.id);
    const open = state.settings.has(String(row.id));
    const units = archivedCheckinItems(entity).filter(item => item.rowId === row.id).map(item => taskRow(entity, 'checkin', item)).join('');
    const endTag = dateLabel(row['date:重复截止:start']);
    const gearTip = open ? '收起设置' : '日期与设置';
    return `<div class="freq-group is-archived" data-row="${id}" data-archived="true"><div class="freq-head"><span class="archive-head-left"><span class="archive-date-pill">已于 ${escape(endTag)} 到期</span><span class="freq-summary">${escape(rowSummary(row))}</span></span><span class="archive-head-actions"><button type="button" class="icon-btn archive-restore-btn" data-action="restore-row" data-row="${id}" data-person="${escape(entity.key)}" aria-label="延期恢复" data-tip="延期恢复" title="延期恢复">${RESTORE}</button><span class="rs-tip-wrap rs-gear-wrap"><button type="button" class="icon-btn freq-gear-btn ${open ? 'is-open' : ''}" data-action="toggle-settings" data-row="${id}" aria-expanded="${open}" aria-label="${gearTip}" data-tip="${gearTip}" title="${gearTip}">${GEAR}</button><span class="rs-tip-pop" role="tooltip">${gearTip}</span></span></span></div>${open ? rowSettings(row) : ''}${units}</div>`;
  }
  function expiredOverrideHtml({ rule, index }) {
    const endTag = dateLabel(rule.end);
    return `<div class="special-note is-archived" data-archived="true"><span><span class="archive-date-pill">已于 ${escape(endTag)} 到期</span>${escape(overrideSummaryText(rule))}${rule.reason ? '<br>' + escape(rule.reason) : ''}</span><button type="button" class="icon-btn" data-action="edit-override" data-index="${index}" aria-label="编辑或删除已过期特殊安排" data-tip="延期恢复或删除" title="延期恢复或删除">${EDIT}</button></div>`;
  }
  function archivedItemsHtml(entity) {
    const rows = archivedRows(entity), overrides = archivedOverrides(entity);
    const parts = [];
    if (rows.length) {
      parts.push(`<div class="archive-section-label">已过期打卡任务（${rows.length}）</div>${rows.map(row => expiredFreqGroupHtml(entity, row)).join('')}`);
    }
    if (overrides.length) {
      parts.push(`<div class="archive-section-label">已过期特殊安排（${overrides.length}）</div>${overrides.map(expiredOverrideHtml).join('')}`);
    }
    return parts.join('');
  }
  function archivedBlock(entity) {
    const count = entityArchivedCount(entity);
    if (!count) return '';
    const open = state.archiveOpen.has(entity.key);
    return `<details class="archive-disclosure" data-scope="archived" data-person="${escape(entity.key)}" ${open ? 'open' : ''}><summary class="archive-summary"><span class="archive-summary-main"><span class="archive-chevron" aria-hidden="true">▸</span><span>已过期归档</span><span class="count-badge">${count}</span></span><span class="archive-toggle-hint"><span class="archive-toggle-open">展开</span><span class="archive-toggle-close">收起</span></span></summary><div class="archive-body">${archivedItemsHtml(entity)}</div></details>`;
  }
  const dayLabel = day => { const date = new Date(day + 'T12:00:00Z'); return (date.getUTCMonth() + 1) + '月' + date.getUTCDate() + '日 ' + ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][date.getUTCDay()]; };
  const timeLabel = value => { const date = new Date(value); return Number.isFinite(date.valueOf()) ? date.toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : ''; };
  function planDay(entity, day, title) {
    const { known, rows, assign } = planFor(state.plan.data, entity, day);
    const visits = rows.map(row => `<div class="plan-visit"><div class="plan-when">${escape(row.time === '自习' ? '来校自习' : row.time + ' 有课')}${planKey(row.label) !== planKey(entity.name) ? ` <span class="plan-source">（${escape(ruleEntityDisplayName(row.label))}）</span>` : ''}</div><ul>${row.tasks.map(task => '<li>' + escape(task) + '</li>').join('') || '<li class="muted">无任务</li>'}</ul></div>`).join('');
    const system = assign === null ? '' : assign.length ? `<div class="plan-visit"><div class="plan-when">系统作业</div><ul>${assign.map(item => `<li><span>${escape(item.text)}</span><span class="assign-state state-${escape(item.state)}">${escape(ASSIGN_LABELS[item.state] || item.state)}</span></li>`).join('')}</ul></div>` : '';
    const empty = !known ? '计划未生成' : !rows.length && !system ? (assign === null ? '无到校课，线上作业早班编排' : '暂无安排') : '';
    return `<div class="plan-day"><h4>${escape(title)} · ${escape(dayLabel(day))}</h4>${visits}${system}${empty ? `<p class="empty-line">${escape(empty)}</p>` : ''}</div>`;
  }
  function planBlock(entity) {
    const plan = state.plan, today = currentDay();
    let body;
    if (plan.status === 'loading' && !plan.data) body = '<p class="empty-line">读取中…</p>';
    else if (plan.status === 'error' && !plan.data) body = '<p class="empty-line">计划未读到 <button type="button" class="link-btn" data-action="reload-plan"><span>重试</span></button></p>';
    else if (!plan.data) body = '';
    else body = `<div class="plan-days">${planDay(entity, today, '今天')}${planDay(entity, addDays(today, 1), '明天')}</div>`;
    const notes = [];
    if (plan.rebuilding) notes.push('<p class="plan-note is-rebuilding">重编中…</p>');
    else if (dirty()) notes.push('<p class="plan-note">保存后自动重编</p>');
    const stamp = plan.modified ? timeLabel(plan.modified) + ' 更新' : '';
    return `<section class="rule-block plan-block" data-scope="plan"><header class="block-head"><div class="block-title-row"><h3>今天和明天的计划</h3>${infoTip('按规则排出的结果，计划不等于已布置', '计划说明')}</div><div class="plan-head-meta">${stamp ? `<span class="plan-stamp">${escape(stamp)}</span>` : ''}<button type="button" class="icon-btn rs-plan-reload ${plan.status === 'loading' ? 'is-loading' : ''}" data-action="reload-plan" aria-label="重新读取计划" data-tip="重新读取计划" title="重新读取计划" ${plan.status === 'loading' ? 'disabled' : ''}>${RELOAD}</button></div></header>${notes.join('')}${body}</section>`;
  }
  async function loadPlan() {
    if (state.plan.status === 'loading') return;
    state.plan.status = 'loading'; renderDetail();
    try {
      const response = await fetch('./workspace-source.html?rules-plan=' + Date.now(), { cache: 'no-store', credentials: 'omit' });
      if (!response.ok) throw Error('PLAN_UNAVAILABLE');
      const text = await response.text();
      state.plan.data = publicData(text);
      state.plan.modified = response.headers.get('last-modified') || null;
      state.plan.status = 'ready';
    } catch { state.plan.status = 'error'; }
    renderDetail();
  }
  function focusKey(element) {
    if (!element || !root.contains(element) || !element.closest('.detail-pane')) return null;
    const row = element.closest('[data-task]');
    return { task: row?.dataset.task, person: row?.dataset.person, field: element.dataset.field, action: element.dataset.action, rowId: element.dataset.row, start: element.selectionStart, end: element.selectionEnd };
  }
  function restoreFocus(key) {
    if (!key) return;
    let element = null;
    if (key.task) element = [...root.querySelectorAll('.detail-pane [data-task]')].find(row => row.dataset.task === key.task && row.dataset.person === key.person)?.querySelector(key.field ? `[data-field="${key.field}"]` : `[data-action="${key.action}"]`);
    else if (key.field) element = [...root.querySelectorAll(`.detail-pane [data-field="${key.field}"]`)].find(item => item.dataset.row === key.rowId);
    else if (key.action) element = [...root.querySelectorAll(`.detail-pane [data-action="${key.action}"]`)].find(item => item.dataset.row === key.rowId);
    if (!element) return;
    element.focus({ preventScroll: true });
    if (typeof key.start === 'number' && element.setSelectionRange) try { element.setSelectionRange(key.start, key.end); } catch {}
  }
  // Cross-learner views: every learner with tasks of one kind, expanded and editable in place.
  function hasTasks(entity, scope) {
    if (state.pending?.entityKey === entity.key && state.pending.scope === scope) return true;
    return scope === 'attendance' ? items(entity, 'attendance').length > 0 : activeRows(entity).length > 0;
  }
  function archivedOverviewHtml() {
    const visible = visibleEntities();
    const query = state.query.trim();
    const orphan = unmatchedArchivedOverrides().filter(({ rule }) => !query || normSearch([rule.student, rule.subject, rule.reason].filter(Boolean).join(' ')).includes(normSearch(query)));
    const itemCount = visible.reduce((sum, entity) => sum + entityArchivedCount(entity), 0) + orphan.length;
    const head = entity => `<div class="ov-name"><button type="button" class="ov-open" data-action="open-person" data-person="${escape(entity.key)}" title="查看${escape(entity.name)}的全部规则">${escape(entity.name)} ›</button><span class="system-pill">${escape(entity.systemLabel)}</span></div><span class="detail-stat">已归档 ${entityArchivedCount(entity)}</span>`;
    const cards = visible.map(entity => `<article class="ov-card archive-card ${entity.key === state.selected ? 'is-current' : ''}" data-entity="${escape(entity.key)}"><section class="rule-block" data-scope="archived" data-person="${escape(entity.key)}"><header class="block-head">${head(entity)}</header>${archivedItemsHtml(entity)}</section></article>`).join('');
    const orphanCard = orphan.length ? `<article class="ov-card archive-card" data-entity="orphan-overrides"><section class="rule-block" data-scope="archived"><header class="block-head"><div class="ov-name"><strong>其他已过期特殊安排</strong></div><span class="detail-stat">已归档 ${orphan.length}</span></header>${orphan.map(({ rule, index }) => `<div class="special-note is-archived" data-archived="true"><span><span class="archive-date-pill">已于 ${escape(dateLabel(rule.end))} 到期</span><strong>${escape(rule.student)}</strong> · ${escape(overrideSummaryText(rule))}${rule.reason ? '<br>' + escape(rule.reason) : ''}</span><button type="button" class="icon-btn" data-action="edit-override" data-index="${index}" aria-label="编辑或删除已过期特殊安排" data-tip="延期恢复或删除" title="延期恢复或删除">${EDIT}</button></div>`).join('')}</section></article>` : '';
    return `<div class="detail-head"><button type="button" class="back-btn" data-action="back">‹ 名单</button><h2 class="detail-title">已过期归档<span class="system-pill">${itemCount} 项</span></h2></div>${cards}${orphanCard}${!cards && !orphanCard ? '<div class="empty-state">暂无归档</div>' : ''}`;
  }
  function overviewHtml(scope) {
    if (scope === 'archived') return archivedOverviewHtml();
    const visible = visibleEntities(), shown = visible.filter(entity => hasTasks(entity, scope));
    const head = entity => `<div class="ov-name"><button type="button" class="ov-open" data-action="open-person" data-person="${escape(entity.key)}" title="查看${escape(entity.name)}的全部规则">${escape(entity.name)} ›</button><span class="system-pill">${escape(entity.systemLabel)}</span></div>`;
    const cards = shown.map(entity => `<article class="ov-card ${entity.key === state.selected ? 'is-current' : ''}" data-entity="${escape(entity.key)}">${scope === 'attendance' ? attendanceBlock(entity, head(entity)) : checkinBlock(entity, head(entity))}</article>`).join('');
    const hidden = visible.length - shown.length;
    const kind = scope === 'attendance' ? '随课' : '打卡';
    const archivedCheckins = scope === 'checkin' ? (state.draft?.frequency_rows || []).filter(row => isFrequencyExpired(row, currentDay())).length : 0;
    const archivedHint = archivedCheckins > 0 ? `<p class="ov-hidden">另有 ${archivedCheckins} 条已过期打卡任务已自动归档，<button type="button" class="link-btn" data-action="view" data-view="archived">查看已归档 ›</button></p>` : '';
    return `<div class="detail-head"><button type="button" class="back-btn" data-action="back">‹ 名单</button><h2 class="detail-title">全部${kind}任务<span class="system-pill">${shown.length} 个</span></h2></div>${cards || `<div class="empty-state">暂无${kind}任务</div>`}${hidden > 0 ? `<p class="ov-hidden">另有 ${hidden} 人无${kind}任务</p>` : ''}${archivedHint}`;
  }
  function detailSummary(entity) {
    const attCount = items(entity, 'attendance').length;
    const chkCount = activeCheckinItems(entity).length;
    const archCount = entityArchivedCount(entity);
    const status = statusOf(entity);
    const parts = [
      `<span class="detail-stat">随课 ${attCount}</span>`,
      `<span class="detail-stat">打卡 ${chkCount}</span>`,
    ];
    if (status === 'on') parts.push('<span class="detail-badge is-on">打卡中</span>');
    else if (status === 'mixed') parts.push('<span class="detail-badge is-mixed">部分暂停</span>');
    else if (status === 'off') parts.push('<span class="detail-badge is-off">打卡暂停</span>');
    if (archCount > 0) parts.push(`<button type="button" class="detail-stat is-archived-jump" data-action="open-archive" data-person="${escape(entity.key)}" title="展开查看已过期归档">已归档 ${archCount}</button>`);
    return `<div class="detail-meta" aria-label="规则概览">${parts.join('')}</div>`;
  }
  function renderDetail() {
    const pane = q('.detail-pane'); if (!pane || !state.draft) return;
    const scroll = pane.scrollTop, focus = focusKey(document.activeElement);
    if (state.view !== 'person') {
      pane.innerHTML = overviewHtml(state.view);
      pane.scrollTop = scroll;
      restoreFocus(focus);
      const fresh = pane.querySelector('[data-task="new"] textarea');
      if (state.pending?.focus && fresh) { fresh.focus(); state.pending.focus = false; }
      return;
    }
    const entity = state.selected && selectedEntity(state.selected);
    if (!entity) { pane.innerHTML = '<div class="empty-state">选择学员</div>'; return; }
    pane.innerHTML = `<div class="detail-head"><div class="detail-head-main"><button type="button" class="back-btn" data-action="back">‹ 名单</button><h2 class="detail-title">${escape(entity.name)}<span class="system-pill">${escape(entity.systemLabel)}</span></h2></div>${detailSummary(entity)}</div>${attendanceBlock(entity)}${checkinBlock(entity)}${specialsBlock(entity)}${planBlock(entity)}${archivedBlock(entity)}`;
    pane.scrollTop = scroll;
    restoreFocus(focus);
    const fresh = pane.querySelector('[data-task="new"] textarea');
    if (state.pending?.focus && fresh) { fresh.focus(); state.pending.focus = false; }
  }
  function renderAll() { syncViewTabs(); renderRoster(); renderDetail(); footer(); }
  function selectEntity(key, { focusRoster = false } = {}) {
    if (state.pending && !state.pending.text.trim()) state.pending = null;
    state.selected = key; state.showDetail = true;
    if (state.view !== 'person') {
      const card = [...root.querySelectorAll('.ov-card')].find(item => item.dataset.entity === key);
      if (card) {
        q('.studio-body')?.classList.add('show-detail');
        root.querySelectorAll('.ov-card').forEach(item => item.classList.toggle('is-current', item === card));
        renderRoster(); card.scrollIntoView?.({ block: 'start' });
        if (focusRoster) [...root.querySelectorAll('.roster-item')].find(item => item.dataset.person === key)?.focus();
        return;
      }
      state.view = 'person'; syncViewTabs();  // no card of this kind: show the learner's full rules
    }
    q('.studio-body')?.classList.add('show-detail');
    renderRoster(); renderDetail();
    q('.detail-pane')?.scrollTo?.(0, 0);
    if (focusRoster) [...root.querySelectorAll('.roster-item')].find(item => item.dataset.person === key)?.focus();
  }
  function syncViewTabs() {
    const archCount = totalArchivedCount();
    root.querySelectorAll('.view-seg button').forEach(button => {
      const key = button.dataset.view, on = key === state.view;
      button.classList.toggle('active', on);
      button.setAttribute('aria-pressed', String(on));
      if (key === 'archived') {
        const label = VIEWS.find(([v]) => v === 'archived')?.[1] || '已归档';
        button.innerHTML = `${VIEW_ICONS.archived || ''}<span>${label}</span>${archCount > 0 ? `<span class="tab-count">${archCount}</span>` : ''}`;
      }
    });
  }
  function render() {
    const ready = !!state.owner && !!state.draft;
    if (ready && !(state.selected && selectedEntity(state.selected))) state.selected = visibleEntities()[0]?.key || entities()[0]?.key || null;
    const archCount = ready ? totalArchivedCount() : 0;
    root.innerHTML = `<header class="topbar"><span class="brand">${BRAND_ICON}<span>Wayon</span></span>${ready ? `<div class="view-seg" role="group" aria-label="视图">${VIEWS.map(([key, text]) => `<button type="button" class="${state.view === key ? 'active' : ''}" data-action="view" data-view="${key}" aria-pressed="${state.view === key}">${VIEW_ICONS[key] || ''}<span>${text}</span>${key === 'archived' && archCount > 0 ? `<span class="tab-count">${archCount}</span>` : ''}</button>`).join('')}</div>` : ''}<div class="header-actions"><button type="button" class="icon-btn" data-action="reload" title="重新读取规则" data-tip="重新读取规则" aria-label="重新读取规则">${RELOAD}</button>${ready ? `<button type="button" class="icon-btn" data-action="specials" title="全部特殊安排" data-tip="全部特殊安排" aria-label="管理全部特殊安排">${SPECIALS}</button>` : ''}<span class="ribbon-divider" aria-hidden="true"></span><button type="button" class="icon-btn" data-action="close" title="关闭" data-tip="关闭" aria-label="关闭任务规则">${CLOSE}</button></div></header>
      ${ready ? `<div class="studio-body ${state.showDetail ? 'show-detail' : ''}"><aside class="roster-pane" aria-label="学员和班级"><div class="roster-search-row"><search class="roster-search"><label class="search"><span class="sr-only">搜索</span><input type="search" data-field="search" aria-label="搜索姓名或任务" placeholder="搜索姓名、拼音或任务" autocorrect="off" autocapitalize="none" autocomplete="off" spellcheck="false" value="${escape(state.query)}"></label></search><button type="button" class="icon-btn roster-add-btn" data-action="new-student" aria-label="添加学员或班级" data-tip="添加学员或班级" title="添加学员或班级">${USER_PLUS}</button></div><div class="filter-chips" role="group" aria-label="筛选">${FILTERS.map(([key, text]) => `<button type="button" class="chip ${state.filter === key ? 'active' : ''}" data-action="filter" data-filter="${key}" aria-pressed="${state.filter === key}">${text}</button>`).join('')}</div><div class="roster-bar"><div class="roster-count" aria-live="polite"></div><button type="button" class="roster-archive-link" data-action="view" data-view="archived" hidden></button></div><ul class="roster-list"></ul></aside><main class="detail-pane content" aria-label="规则内容"></main></div>`
        : `<main class="content" aria-label="规则内容">${state.owner ? `<div class="empty-state"><p>${state.nonOwner ? `当前账号${state.email ? '（' + escape(state.email) + '）' : ''}无权限，请切换本人账号。` : '规则未能读取。'}</p><div style="display:inline-flex;gap:8px;margin-top:8px;justify-content:center"><button type="button" class="button" data-action="reload"><span>重试</span></button><button type="button" class="button ghost" data-action="signout"><span>退出</span></button></div></div>` : '<form class="login-form"><h2>登录</h2><label class="field">邮箱<input name="email" type="email" autocomplete="username" required></label><label class="field">密码<input name="password" type="password" autocomplete="current-password" required></label><button type="submit" class="button primary"><span>登录</span></button></form>'}</main>`}
      <footer class="footer"><div class="footer-status"><span class="save-state" role="status" aria-live="polite"></span><span class="rs-tip-wrap footer-tip-wrap" ${ready ? '' : 'hidden'}><button type="button" class="rs-info-tip" data-role="footer-tip-btn" aria-label="保存说明" title="${escape(DEFAULT_SAVE_HINT)}"><span aria-hidden="true">ⓘ</span></button><span class="rs-tip-pop" data-role="footer-tip-pop" role="tooltip">${escape(DEFAULT_SAVE_HINT)}</span></span></div><div class="footer-actions">${ready ? `<button type="button" class="button ghost" data-action="diff" aria-label="查看变更" title="查看变更">${DIFF_ICON}<span>变更</span><span class="diff-badge" data-role="diff-badge" hidden></span></button><button type="button" class="button ghost" data-action="discard">${RESTORE}<span>放弃</span></button><button type="button" class="button primary" data-action="save" title="保存修改（⌘/Ctrl+S）">${SAVE_ICON}<span>保存</span></button>` : ''}</div></footer><dialog class="drawer-backdrop" aria-labelledby="rules-drawer-title"></dialog><div class="toast" role="status" aria-live="polite" hidden></div>`;
    dialog = q('dialog');
    dialog.addEventListener('close', () => { state.editor = null; pendingCloseAction = null; });
    dialog.addEventListener('click', event => { if (event.target === dialog) closeDrawer(); });
    if (ready) renderAll(); else footer();
  }
  function closeDrawer() { if (dialog?.open) dialog.close(); state.editor = null; pendingCloseAction = null; }
  function showDrawer(title, body, buttons = '<button type="button" class="button primary" data-action="close-drawer"><span>关闭</span></button>') {
    dialog.innerHTML = `<section class="drawer"><header class="drawer-head"><h2 id="rules-drawer-title">${escape(title)}</h2><button type="button" class="icon-btn" data-action="close-drawer" aria-label="关闭" data-tip="关闭" title="关闭">${CLOSE}</button></header><div class="drawer-body">${body}</div><footer class="drawer-foot">${buttons}</footer></section>`;
    if (!dialog.open) dialog.showModal();
  }
  function requestClose(proceed = onClose) {
    if (!hasUnsavedChanges()) { proceed?.(); return; }
    pendingCloseAction = proceed || onClose;
    const count = changeCount() || 1;
    showDrawer(
      '还有未保存的修改',
      `<p>当前有 ${count} 处规则修改尚未保存，直接关闭将会丢失这些修改。</p>`,
      '<button type="button" class="button danger delete-task-button" data-action="force-close"><span>不保存并关闭</span></button><button type="button" class="button" data-action="close-drawer"><span>继续编辑</span></button><button type="button" class="button primary" data-action="save-and-close"><span>保存并关闭</span></button>'
    );
  }
  const field = (label, control, full = false) => `<label class="field ${full ? 'full' : ''}"><span>${label}</span>${control}</label>`;
  function formError(message) { const error = q('.editor-error'); error.textContent = message; error.hidden = false; }

  // ---- In-place edits. Each writes the draft only; nothing is saved here.
  function findItem(row) {
    const entity = selectedEntity(row.dataset.person);
    if (!entity) return {};
    return { entity, item: items(entity, row.dataset.scope).find(item => item.ref === row.dataset.task) };
  }
  function rowError(row, text, message) {
    state.rowErrors.set(row.dataset.task, { text, message, person: row.dataset.person, scope: row.dataset.scope });
    row.classList.add('has-error');
    let hint = row.querySelector('.task-hint');
    if (!hint) { hint = document.createElement('div'); row.querySelector('.task-main').append(hint); }
    hint.className = 'task-hint warn'; hint.textContent = message;
    footer();
  }
  function commitText(row, value) {
    if (row.dataset.task === 'new') return commitNew(value);
    const { item } = findItem(row); if (!item) return;
    const text = value.trim();
    if (text === item.text) { if (state.rowErrors.delete(item.ref)) later(renderDetail); return; }
    if (!text) return rowError(row, value, '内容不能为空；要删除这项请点右侧 ×。');
    if (taskLines(text).length !== 1) return rowError(row, value, ONE_TASK);
    const manual = manualTask(item.rule, item.text);
    if (row.dataset.scope === 'attendance') {
      const rule = item.rule;
      if (item.kind === 'vocab') rule.vocab_task = text;
      else if (item.kind === 'common') rule.attendance_tasks[item.index] = text;
      else if (item.kind === 'window') item.window.tasks[item.index].text = text;
      else rule.subject_rules[item.subject][item.index] = text;
    } else {
      const before = parseTaskUnits(item.rule['任务内容']), next = replaceTaskUnit(item.rule['任务内容'], item.index, text), after = parseTaskUnits(next);
      if (after.length !== before.length || after[item.index]?.text !== text) return rowError(row, value, '这样写会和相邻任务连成一项，请换个写法。');
      item.rule['任务内容'] = next;
    }
    updateManual(item.rule, row.dataset.scope, item.text, text, manual);
    state.rowErrors.delete(item.ref);
    modified(); later(renderDetail);
  }
  function addAttendance(entity, text, subject) {
    const key = entity.attendanceKeys[0] || entity.rawLabels[0];
    if (!key) throw Error('规则缺少原身份，请重新读取。');
    state.draft.attendance_rules ??= {};
    const rule = state.draft.attendance_rules[key] ||= { name: key, system: entity.system, vocab_task: '', attendance_tasks: [], subject_rules: {} };
    if (subject === '通用') { rule.attendance_tasks ??= []; rule.attendance_tasks.push(text); }
    else { rule.subject_rules ??= {}; rule.subject_rules[subject] ??= []; rule.subject_rules[subject].push(text); }
    return rule;
  }
  function defaultCheckinConfig(entity) {
    const existing = activeRows(entity);
    const forms = existing.map(row => row['形式']).filter(form => form === '线上' || form === '自习');
    return {
      repeat: '每天',
      weekdays: [],
      form: forms.length && forms.every(form => form === forms[0]) ? forms[0] : '线上',
      noclass: true,
      showDates: false,
      start: '',
      end: '',
    };
  }
  function commitNew(value) {
    const pending = state.pending; if (!pending || pending.choosingSubject) return;
    const entity = selectedEntity(pending.entityKey), text = value.trim();
    pending.text = value;
    if (!text) { state.pending = null; later(renderDetail); footer(); return; }
    if (taskLines(text).length !== 1) { pending.message = ONE_TASK; later(renderDetail); footer(); return; }
    let rule;
    if (pending.scope === 'attendance') rule = addAttendance(entity, text, pending.subject);
    else {
      const repeat = pending.repeat === '每周固定几天' ? '每周固定几天' : pending.repeat === '随课/每天' ? '随课/每天' : '每天';
      const weekdays = repeat === '每周固定几天' ? WEEKDAYS.filter(day => (pending.weekdays || []).includes(day)) : [];
      if (repeat === '每周固定几天' && !weekdays.length) {
        pending.message = '请先选择至少一天执行日。';
        later(renderDetail); footer(); return;
      }
      if (pending.start && pending.end && pending.start > pending.end) {
        pending.message = '截止日期不能早于开始日期。';
        later(renderDetail); footer(); return;
      }
      const form = pending.form === '自习' ? '自习' : pending.form === '线下' ? '线下' : '线上';
      rule = {
        id: uuid(),
        学员: entity.rawLabels.find(label => (state.draft.frequency_rows || []).some(row => row['学员'] === label)) || entity.rawLabels[0],
        system: entity.system,
        任务: entity.name + '-打卡任务',
        任务内容: text,
        状态: pending.groupStatus || (statusOf(entity) === 'off' ? '暂停' : '进行中'),
        _canonical_state: true,
        形式: form,
        重复: repeat,
        周几: weekdays,
        仅无课日: pending.noclass !== false,
      };
      if (pending.start) rule['date:下次日期:start'] = pending.start;
      if (pending.end) rule['date:重复截止:start'] = pending.end;
      state.draft.frequency_rows ??= [];
      state.draft.frequency_rows.push(rule);
    }
    updateManual(rule, pending.scope, undefined, text, pending.manual);
    state.pending = null;
    modified(); later(renderDetail);
  }
  function startNew(entity, scope, subject = '通用') {
    if (!entity) return;
    const extra = scope === 'checkin' ? defaultCheckinConfig(entity) : {};
    state.pending = { entityKey: entity.key, scope, subject, groupKey: '', text: '', manual: true, handlerTouched: false, focus: true, message: '', ...extra };
    renderDetail();
  }
  function startNewGroup(entity, rowId) {
    if (!entity || !rowId) return;
    const today = currentDay();
    const group = groupActiveCheckinRows(activeRows(entity), today).find(g => g.rowIds.includes(String(rowId)));
    const rep = group?.rows[0] || rowById(rowId);
    if (!group || !rep) return;
    const repeat = rep['重复'] === '每周固定几天' ? '每周固定几天' : rep['重复'] === '随课/每天' ? '随课/每天' : '每天';
    const weekdays = repeat === '每周固定几天' ? WEEKDAYS.filter(day => (rep['周几'] || []).includes(day)) : [];
    state.pending = {
      entityKey: entity.key,
      scope: 'checkin',
      subject: '通用',
      groupKey: group.key,
      groupStatus: rep['状态'] || '进行中',
      text: '',
      manual: true,
      handlerTouched: false,
      focus: true,
      message: '',
      repeat,
      weekdays,
      form: rep['形式'] === '自习' ? '自习' : rep['形式'] === '线下' ? '线下' : '线上',
      noclass: Boolean(rep['仅无课日']),
      showDates: false,
      start: effectiveStartDate(rep, today),
      end: isoDatePart(rep['date:重复截止:start']),
    };
    renderDetail();
  }
  function setHandler(row, manual) {
    if (row.dataset.task === 'new') { if (state.pending) { state.pending.manual = manual; state.pending.handlerTouched = true; } return later(renderDetail); }
    const { item } = findItem(row); if (!item || item.kind === 'window') return;
    updateManual(item.rule, row.dataset.scope, item.text, item.text, manual);
    modified(); later(renderDetail);
  }
  function removeAttendance(item) {
    if (item.kind === 'vocab') item.rule.vocab_task = '';
    else if (item.kind === 'common') item.rule.attendance_tasks.splice(item.index, 1);
    else if (item.kind === 'window') item.window.tasks.splice(item.index, 1);
    else item.rule.subject_rules[item.subject].splice(item.index, 1);
  }
  function deleteTask(row) {
    const { item } = findItem(row); if (!item) return;
    if (row.dataset.scope === 'attendance') removeAttendance(item);
    else { const remaining = removeTaskUnit(item.rule['任务内容'], item.index); if (taskLines(remaining).length) item.rule['任务内容'] = remaining; else state.draft.frequency_rows = state.draft.frequency_rows.filter(rule => rule !== item.rule); }
    updateManual(item.rule, row.dataset.scope, item.text, null, false);
    for (const [k, v] of state.rowErrors) {
      if (k === row.dataset.task || (v.person === row.dataset.person && v.scope === row.dataset.scope)) state.rowErrors.delete(k);
    }
    modified(); renderDetail();
  }
  const rowById = id => (state.draft.frequency_rows || []).find(row => String(row.id) === id);
  const rowsForControl = element => (element.dataset.rows ? element.dataset.rows.split(',') : [element.dataset.row]).map(rowById).filter(Boolean);
  function setRowField(element) {
    const targets = rowsForControl(element); if (!targets.length) return;
    const value = element.value, kind = element.dataset.field, today = currentDay();
    let changed = false, newlyExpired = false, newlyRestored = false;
    for (const row of targets) {
      const wasExpired = isFrequencyExpired(row, today);
      if (kind === 'row-repeat') {
        if (value === row['重复']) continue;
        row['重复'] = value;
        if (value !== '每周固定几天') row['周几'] = [];
        if (value !== '每天') delete row.every_n_days;
        if (value !== '随课/每天') delete row.every_n_lessons;
        changed = true;
      } else if (kind === 'row-start' || kind === 'row-end') {
        const key = kind === 'row-start' ? 'date:下次日期:start' : 'date:重复截止:start';
        if (String(row[key] || '').slice(0, 10) === value) continue;
        if (value) row[key] = value; else delete row[key];
        changed = true;
      } else if (kind === 'row-noclass') {
        const next = value === '1';
        if (Boolean(row['仅无课日']) === next) continue;
        if (next) { row['仅无课日'] = true; delete row.every_n_lessons; } else delete row['仅无课日'];
        changed = true;
      } else if (kind === 'row-form') {
        if (value === row['形式']) continue;
        row['形式'] = value; changed = true;
      } else if (kind === 'row-vocab') {
        if (value === (row['单词布置方式'] || '跟随任务内容')) continue;
        if (value === '跟随任务内容') delete row['单词布置方式']; else row['单词布置方式'] = value;
        changed = true;
      } else if (kind === 'row-reading') {
        if (value === (row['特殊阅读规则'] || '跟随默认')) continue;
        if (value === '跟随默认') delete row['特殊阅读规则']; else row['特殊阅读规则'] = value;
        changed = true;
      } else if (kind === 'row-note') {
        if (value === String(row['备注'] || '')) continue;
        row['备注'] = value; changed = true;
      }
      const nowExpired = isFrequencyExpired(row, today);
      if (!wasExpired && nowExpired) newlyExpired = true;
      else if (wasExpired && !nowExpired) newlyRestored = true;
    }
    if (!changed) return;
    if (newlyExpired) toast('已自动归档至「已过期归档」（记得保存修改）');
    else if (newlyRestored) toast('已移回日常打卡视图（记得保存修改）');
    modified(); later(renderDetail);
  }

  function diff() {
    const groups = describeChanges(state.base.payload, state.draft);
    showDrawer('查看变更', groups.length ? `<div class="diff-list">${groups.map(group => `<article class="diff-item"><h4>${escape(group.name)}</h4><ul>${group.lines.map(line => '<li>' + escape(line) + '</li>').join('')}</ul></article>`).join('')}</div>` : '<p class="small-note">暂无修改</p>', '<button type="button" class="button primary" data-action="close-drawer"><span>关闭</span></button>');
  }
  function listOverrides() {
    const day = currentDay();
    const all = (state.draft.overrides || []).map((rule, index) => ({ rule, index }));
    const active = all.filter(({ rule }) => !isOverrideExpired(rule, day));
    const expired = all.filter(({ rule }) => isOverrideExpired(rule, day)).sort((a, b) => isoDatePart(b.rule.end).localeCompare(isoDatePart(a.rule.end)));
    const card = ({ rule, index }, archived = false) => `<article class="diff-item"><strong>${escape(rule.student)}</strong>${archived ? ` <span class="archive-date-pill">已于 ${escape(dateLabel(rule.end))} 到期</span>` : ''}<p>${escape(overrideWeekdayText(rule) + (rule.subject || (rule.kind === 'vocab' ? '单词' : '自动任务')) + ' · ' + (rule.action === 'pause' ? '暂停' : '交老师处理'))}</p><p class="small-note">${escape((rule.start || '立即') + ' 至 ' + (rule.end || '另行恢复'))}${rule.reason ? ' · ' + escape(rule.reason) : ''}</p><button type="button" class="button small" data-action="edit-override" data-index="${index}"><span>编辑</span></button></article>`;
    const archivedSection = expired.length
      ? `<details class="archive-disclosure drawer-archive"><summary class="archive-summary"><span class="archive-summary-main"><span class="archive-chevron" aria-hidden="true">▸</span><span>已过期特殊安排</span><span class="count-badge">${expired.length}</span></span><span class="archive-toggle-hint"><span class="archive-toggle-open">展开</span><span class="archive-toggle-close">收起</span></span></summary><div class="archive-body"><div class="diff-list">${expired.map(entry => card(entry, true)).join('')}</div></div></details>`
      : '';
    showDrawer('全部特殊安排', `<div class="diff-list">${active.map(entry => card(entry, false)).join('') || '<p class="small-note">暂无特殊安排</p>'}</div>${archivedSection}`, '<button type="button" class="button" data-action="close-drawer"><span>关闭</span></button><button type="button" class="button primary" data-action="new-override"><span>添加</span></button>');
  }
  function editOverride(index, student = '') {
    const rule = state.draft.overrides?.[index] || { student, kind: 'automatic', action: 'pause', start: currentDay(), end: '', reason: '' };
    const scope = rule.kind === 'suite' ? rule.subject : rule.kind || 'automatic';
    state.editor = { type: 'override', index, originalScope: scope };
    showDrawer(index === undefined ? '添加特殊安排' : '编辑特殊安排', `<form id="rules-override-form"><div class="field-grid">${field('确切学员／班级', `<input data-field="override-student" required ${index !== undefined ? 'readonly' : ''} value="${escape(rule.student)}">`, true)}${field('任务范围', `<select data-field="override-scope">${options([['automatic', '自动任务'], ['vocab', '单词'], ...['听力', '口语', '阅读', '写作'].map(subject => [subject, subject])], scope)}</select>`)}${field('处理方式', `<select data-field="override-action">${options([['pause', '暂停'], ['teacher', '交老师处理']], rule.action)}</select>`)}${field('开始日期', `<input type="date" data-field="override-start" value="${escape(String(rule.start || '').slice(0, 10))}">`)}${field('结束日期（含当天）', `<input type="date" data-field="override-end" value="${escape(String(rule.end || '').slice(0, 10))}">`)}${field('说明', `<textarea data-field="override-reason">${escape(rule.reason || '')}</textarea>`, true)}</div><p class="editor-error" role="alert" hidden></p></form>`, `${index !== undefined ? '<button type="button" class="button danger delete-task-button" data-action="delete-override"><span>删除</span></button>' : ''}<button type="button" class="button" data-action="close-drawer"><span>取消</span></button><button type="submit" form="rules-override-form" class="button primary"><span>确定</span></button>`);
  }
  function submitOverride(event) {
    event.preventDefault(); const editor = state.editor; if (editor?.type !== 'override') return;
    const student = q('[data-field="override-student"]').value.trim(), start = q('[data-field="override-start"]').value, end = q('[data-field="override-end"]').value;
    if (!student) return formError('请填写确切学员或班级。'); if (start && end && start > end) return formError('结束日期不能早于开始日期。');
    const scope = q('[data-field="override-scope"]').value, previous = state.draft.overrides?.[editor.index];
    const wasExpired = previous ? isOverrideExpired(previous, currentDay()) : false;
    const rule = { ...(previous || {}), student, action: q('[data-field="override-action"]').value };
    for (const [key, value] of [['start', start], ['end', end]]) if (!previous || String(previous[key] || '').slice(0, 10) !== value) rule[key] = value || null;
    const reason = q('[data-field="override-reason"]').value.trim();
    if (!previous || reason !== String(previous.reason || '')) rule.reason = reason;
    if (!previous || scope !== editor.originalScope) {
      if (['automatic', 'vocab'].includes(scope)) { rule.kind = scope; delete rule.subject; } else { rule.kind = 'suite'; rule.subject = scope; }
    }
    state.draft.overrides ??= []; if (previous) state.draft.overrides[editor.index] = rule; else state.draft.overrides.push(rule);
    const nowExpired = isOverrideExpired(rule, currentDay());
    closeDrawer(); renderDetail(); modified();
    if (!wasExpired && nowExpired) toast('已自动归档至「已过期归档」（记得保存修改）');
    else if (wasExpired && !nowExpired) toast('已移回当前特殊安排（记得保存修改）');
  }
  function newStudent() {
    state.editor = { type: 'student', system: 'ielts' };
    const pills = Object.entries(SYSTEMS).map(([key, label]) => `<button type="button" class="system-option ${key === 'ielts' ? 'active' : ''}" data-action="pick-system" data-system="${escape(key)}" aria-pressed="${key === 'ielts'}">${escape(label)}</button>`).join('');
    showDrawer('添加学员 / 班级', `<form id="rules-student-form"><div class="field-grid">${field('学员或班级名称', '<input data-field="student-name" required placeholder="如：张三 或 张三 &amp; 李四" autocomplete="off">', true)}<div class="field full"><span>课程体系</span><div class="system-picker" role="group" aria-label="选择课程体系">${pills}</div></div><p class="small-note full">添加后即可为其配置随课任务、打卡任务和特殊安排，点底部「保存」生效。</p></div><p class="editor-error" role="alert" hidden></p></form>`, '<button type="button" class="button" data-action="close-drawer"><span>取消</span></button><button type="submit" form="rules-student-form" class="button primary"><span>确定</span></button>');
    q('[data-field="student-name"]')?.focus();
  }
  function submitStudent(event) {
    event.preventDefault();
    if (state.editor?.type !== 'student') return;
    const name = (q('[data-field="student-name"]')?.value || '').trim();
    const system = Object.hasOwn(SYSTEMS, state.editor.system) ? state.editor.system : 'ielts';
    if (!name || ['__proto__', 'prototype', 'constructor'].includes(name)) return formError('请填写有效的学员或班级名称。');
    const duplicate = entities().find(entity => entity.system === system && entity.names.some(item => clean(item) === clean(name)));
    if (duplicate) return formError(`该体系下已存在「${duplicate.name}」，请直接搜索选择。`);
    state.draft.attendance_rules ??= {};
    if (Object.hasOwn(state.draft.attendance_rules, name)) return formError(`已存在同名规则「${name}」，请换一个区分名称。`);
    state.draft.attendance_rules[name] = { name, system, vocab_task: '', attendance_tasks: [], subject_rules: {} };
    closeDrawer();
    state.query = ''; state.filter = 'all'; state.view = 'person'; state.selected = 'attendance:' + name; state.showDetail = true;
    const searchInput = q('[data-field="search"]'); if (searchInput) searchInput.value = '';
    root.querySelectorAll('.chip').forEach(chip => { const on = chip.dataset.filter === 'all'; chip.classList.toggle('active', on); chip.setAttribute('aria-pressed', String(on)); });
    q('.studio-body')?.classList.add('show-detail');
    modified(); renderAll();
    toast(`已添加「${name}」，请继续添加规则并保存`);
  }
  function applyRecipe(row, kind, nextText) {
    if (!row) return;
    if (kind === 'manual') {
      setHandler(row, true);
      return;
    }
    if (!nextText) return;
    if (row.dataset.task === 'new' && state.pending) {
      state.pending.text = nextText;
      state.pending.manual = false;
      state.pending.handlerTouched = false;
      state.pending.message = '';
      state.pending.focus = true;
      renderDetail();
      footer();
      return;
    }
    const { item } = findItem(row);
    if (!item) return;
    commitText(row, nextText);
    const updated = findItem(row).item;
    if (updated && updated.kind !== 'window') {
      updateManual(updated.rule, row.dataset.scope, updated.text, updated.text, false);
      modified();
      later(renderDetail);
    }
  }
  let lastSaveSucceeded = false;
  async function save() {
    lastSaveSucceeded = false;
    if (state.busy) return;
    flushActiveInput();
    if (state.rowErrors.size || state.pending?.message) {
      let targetKey = null, targetTask = null;
      if (state.rowErrors.size) {
        const [taskRef, errInfo] = state.rowErrors.entries().next().value;
        targetTask = taskRef;
        targetKey = errInfo.person;
      } else if (state.pending?.message) {
        targetTask = 'new';
        targetKey = state.pending.entityKey;
      }
      const targetEntity = targetKey && selectedEntity(targetKey);
      const who = targetEntity?.name ? `「${targetEntity.name}」` : '';
      if (targetEntity) {
        if (!visibleEntities().some(e => e.key === targetEntity.key)) {
          state.query = ''; state.filter = 'all';
          const searchInput = q('[data-field="search"]'); if (searchInput) searchInput.value = '';
          root.querySelectorAll('.chip').forEach(chip => { const on = chip.dataset.filter === 'all'; chip.classList.toggle('active', on); chip.setAttribute('aria-pressed', String(on)); });
        }
        if (state.selected !== targetEntity.key || (state.view !== 'person' && ![...root.querySelectorAll('.ov-card')].some(c => c.dataset.entity === targetEntity.key))) {
          state.view = 'person'; syncViewTabs();
        }
        if (archivedCheckinItems(targetEntity).some(item => item.ref === targetTask)) {
          state.archiveOpen.add(targetEntity.key);
        }
        state.selected = targetEntity.key; state.showDetail = true;
        q('.studio-body')?.classList.add('show-detail');
        renderRoster(); renderDetail();
        const errRow = [...root.querySelectorAll('.detail-pane [data-task]')].find(r => r.dataset.task === targetTask && r.dataset.person === targetEntity.key)
          || root.querySelector('.detail-pane .task-row.has-error');
        errRow?.scrollIntoView?.({ block: 'center' });
        errRow?.querySelector('textarea')?.focus({ preventScroll: true });
      }
      setMessage(`${who}有任务还没改好（标红的行），请先改好或放弃。`, true);
      return;
    }
    if (!dirty()) return;
    const submitted = clone(state.draft), errors = validateDraft(submitted, state.base.payload);
    if (errors.length) { setMessage('规则尚未保存，请核对提示。', true); showDrawer('请先完善规则', `<div class="error-copy">${errors.map(error => '<p>' + escape(error) + '</p>').join('')}</div>`); return; }
    setBusy(true); setMessage('正在保存规则…');
    try { const result = await saveCatalog(client, state.owner, state.base, submitted); state.base = clone(result); state.draft = clone(result.payload); state.known = entities(); state.pending = null; const refreshing = globalThis.wayonRefreshAPI?.enabled === true;
      setMessage(
        refreshing ? '规则已保存，正在重编计划 · 保存不等于已布置' : '规则已保存 · 保存不等于已布置',
        false,
        refreshing
          ? '正在按新规则重编今天和明天的计划；今天已发的作业不变，需要补发请用「指定学员补布置」。'
          : '今天的计划要在工作台点「刷新」后才更新；今天已发的作业不变，需要补发请用「指定学员补布置」。'
      );
      lastSaveSucceeded = true;
      state.plan.rebuilding = refreshing; try { globalThis.dispatchEvent?.(new Event('wayon-rules-saved')); } catch {} setBusy(false); renderAll(); toast('规则已保存'); }
    catch (error) { setMessage(error.message === 'CONFLICT' ? '版本冲突，修改已保留。请核对最新规则后再保存。' : error.message === 'READBACK_FAILED' ? '保存结果尚未核实，修改已保留。请重新读取核对。' : '保存未成功，修改已保留，请稍后重试。', true); }
    finally { setBusy(false); }
  }
  async function load() {
    if (state.busy) return;
    setBusy(true); setMessage('正在读取规则…');
    try {
      const result = await client.auth.getSession(), session = result.data?.session;
      if (!session) { state.owner = null; state.email = ''; state.nonOwner = false; state.base = null; state.draft = null; state.message = '登录后查看本人规则。'; render(); return; }
      if (state.owner !== session.user.id) { state.base = null; state.draft = null; state.selected = null; }
      state.owner = session.user.id; state.email = session.user.email || '';
      const read = await client.from('wayon_rule_catalog').select('revision,payload').eq('owner_id', state.owner).maybeSingle();
      if (read.error) throw Error('READ_FAILED');
      if (!read.data) { state.nonOwner = true; state.base = null; state.draft = null; setMessage('当前账号没有本人规则库权限，请退出后用本人账号登录。', true); render(); return; }
      state.nonOwner = false;
      state.base = clone(read.data); state.draft = clone(read.data.payload); state.known = entities(); state.pending = null; state.rowErrors.clear(); state.error = false; state.message = '已读取最新规则。'; state.messageHint = ''; render();
      void loadPlan();
    } catch { state.nonOwner = false; setMessage('规则未能读取，当前修改已保留，请稍后重试。', true); if (!state.draft) render(); }
    finally { setBusy(false); }
  }
  async function refreshIfClean() {
    if (state.busy) return { refreshed: false, reason: 'busy' };
    try {
      const auth = await client.auth.getSession();
      if (auth.error) throw Error('AUTH_UNKNOWN');
      const owner = auth.data?.session?.user?.id || null;
      if (owner !== state.owner) {
        closeDrawer(); state.owner = null; state.email = ''; state.nonOwner = false; state.base = null; state.draft = null; state.known = []; state.selected = null;
        render(); await load(); return { refreshed: !!state.draft, reason: 'account-changed' };
      }
    } catch { setMessage('登录状态未能核实，当前修改已保留，请稍后重试。', true); return { refreshed: false, reason: 'auth-unknown' }; }
    if (dirty() || dialog?.open || state.pending || state.rowErrors.size) {
      if (state.draft && (state.plan.status === 'idle' || state.plan.status === 'error')) void loadPlan();
      return { refreshed: false, reason: 'draft-preserved' };
    }
    await load(); return { refreshed: !!state.draft };
  }

  root.addEventListener('toggle', event => {
    const details = event.target;
    if (details?.classList?.contains('archive-disclosure') && details.dataset?.person) {
      if (details.open) state.archiveOpen.add(details.dataset.person);
      else state.archiveOpen.delete(details.dataset.person);
    }
  }, true);
  root.addEventListener('click', event => {
    const button = event.target.closest('[data-action]'); if (!button || !root.contains(button) || state.busy) return;
    const action = button.dataset.action, row = button.closest('[data-task]');
    const current = () => selectedEntity(button.closest('[data-person]')?.dataset.person || state.pending?.entityKey || state.selected);
    if (action === 'select') selectEntity(button.dataset.person);
    else if (action === 'view') { if (state.pending && !state.pending.text.trim()) state.pending = null; state.view = button.dataset.view; state.showDetail = true; q('.studio-body')?.classList.add('show-detail'); syncViewTabs(); renderRoster(); renderDetail(); q('.detail-pane')?.scrollTo?.(0, 0); if (state.view !== 'person') [...root.querySelectorAll('.ov-card')].find(item => item.dataset.entity === state.selected)?.scrollIntoView?.({ block: 'start' }); }
    else if (action === 'open-person') { state.view = 'person'; syncViewTabs(); selectEntity(button.dataset.person); }
    else if (action === 'open-archive') { const key = button.dataset.person || state.selected; if (key) state.archiveOpen.add(key); renderDetail(); root.querySelector('.detail-pane .archive-disclosure')?.scrollIntoView?.({ block: 'start' }); }
    else if (action === 'restore-row') {
      const id = button.dataset.row, personKey = button.dataset.person || state.selected;
      if (id) state.settings.add(id);
      if (personKey) state.archiveOpen.add(personKey);
      renderDetail();
      const endInput = [...root.querySelectorAll('.detail-pane [data-field="row-end"]')].find(el => el.dataset.row === id);
      endInput?.scrollIntoView?.({ block: 'center' });
      endInput?.focus?.({ preventScroll: true });
    }
    else if (action === 'filter') { state.filter = button.dataset.filter; root.querySelectorAll('.chip').forEach(chip => { const on = chip.dataset.filter === state.filter; chip.classList.toggle('active', on); chip.setAttribute('aria-pressed', String(on)); }); renderRoster(); if (state.view !== 'person') renderDetail(); }
    else if (action === 'back') { state.showDetail = false; q('.studio-body')?.classList.remove('show-detail'); }
    else if (action === 'toggle-status') { const entity = selectedEntity(button.dataset.person); setEntityStatus(state.draft, entity, statusOf(entity) !== 'on', { day: currentDay() }); modified(); renderDetail(); [...root.querySelectorAll('.detail-pane [data-action="toggle-status"]')].find(item => item.dataset.person === entity.key)?.focus({ preventScroll: true }); }
    else if (action === 'add-task') startNew(current(), button.dataset.scope, button.dataset.subject || '通用');
    else if (action === 'add-group-task') startNewGroup(current(), button.dataset.row);
    else if (action === 'confirm-new') {
      const textEl = q('[data-task="new"] [data-field="task-text"]');
      commitNew(textEl ? textEl.value : (state.pending?.text || ''));
    }
    else if (action === 'pending-repeat' && state.pending) {
      state.pending.repeat = button.dataset.value === '每周固定几天' ? '每周固定几天' : '每天';
      if (state.pending.repeat !== '每周固定几天') state.pending.weekdays = [];
      state.pending.message = '';
      renderDetail();
    }
    else if (action === 'pending-form' && state.pending) {
      state.pending.form = button.dataset.value === '自习' ? '自习' : '线上';
      renderDetail();
    }
    else if (action === 'pending-noclass' && state.pending) {
      state.pending.noclass = button.dataset.value === '1';
      renderDetail();
    }
    else if (action === 'pending-dates-toggle' && state.pending) {
      if (state.pending.showDates || state.pending.start || state.pending.end) {
        state.pending.showDates = false; state.pending.start = ''; state.pending.end = '';
      } else {
        state.pending.showDates = true;
      }
      state.pending.message = '';
      renderDetail();
    }
    else if (action === 'pending-weekday' && state.pending) {
      const days = new Set(state.pending.weekdays || []), day = button.dataset.day;
      days.has(day) ? days.delete(day) : days.add(day);
      state.pending.weekdays = WEEKDAYS.filter(item => days.has(item));
      state.pending.message = '';
      renderDetail();
    }
    else if (action === 'new-student') newStudent();
    else if (action === 'pick-system' && state.editor?.type === 'student') {
      state.editor.system = button.dataset.system;
      root.querySelectorAll('.system-option').forEach(opt => {
        const on = opt.dataset.system === state.editor.system;
        opt.classList.toggle('active', on);
        opt.setAttribute('aria-pressed', String(on));
      });
    }
    else if (action === 'choose-subject') { state.pending = { entityKey: current()?.key || state.selected, choosingSubject: true, scope: 'attendance', subject: '', text: '', manual: true }; renderDetail(); q('[data-field="new-subject"]')?.focus(); }
    else if (action === 'cancel-subject' || action === 'cancel-new') { state.pending = null; renderDetail(); footer(); }
    else if (action === 'confirm-subject') {
      const subject = (q('[data-field="new-subject"]')?.value || '').trim().replace(/课$/, '');
      if (!subject || subject === '通用' || ['__proto__', 'prototype', 'constructor'].includes(subject)) { toast('请填写有效的科目名称'); return; }
      startNew(current(), 'attendance', subject);
    }
    else if (action === 'delete-task' && row) deleteTask(row);
    else if (action === 'apply-recipe' && row) applyRecipe(row, button.dataset.recipeKind, button.dataset.recipeText);
    else if (action === 'toggle-settings') {
      const ids = (button.dataset.rows ? button.dataset.rows.split(',') : [button.dataset.row]).filter(Boolean);
      const wasOpen = ids.some(id => state.settings.has(id));
      if (wasOpen) ids.forEach(id => state.settings.delete(id));
      else if (button.dataset.row) state.settings.add(button.dataset.row);
      renderDetail();
    }
    else if (action === 'weekday') {
      const targets = rowsForControl(button); if (!targets.length) return;
      const values = new Set(targets[0]['周几'] || []), day = button.dataset.day;
      values.has(day) ? values.delete(day) : values.add(day);
      const nextDays = WEEKDAYS.filter(item => values.has(item));
      for (const rule of targets) rule['周几'] = [...nextDays];
      modified(); renderDetail();
    }
    else if (action === 'close-drawer') closeDrawer();
    else if (action === 'diff') { flushActiveInput(); diff(); }
    else if (action === 'discard') {
      const active = document.activeElement;
      if (active?.dataset?.field === 'task-text' && root.contains(active)) { active.dataset.cancelled = '1'; active.blur?.(); }
      state.draft = clone(state.base.payload); state.pending = null; state.rowErrors.clear(); state.error = false; state.message = '已恢复到上次读取或保存的规则。'; state.messageHint = ''; closeDrawer(); renderAll();
    }
    else if (action === 'save') void save();
    else if (action === 'signout') {
      void (async () => {
        setBusy(true);
        try { await client.auth?.signOut?.(); } catch {}
        state.owner = null; state.email = ''; state.nonOwner = false; state.base = null; state.draft = null; state.known = []; state.selected = null; state.pending = null; state.rowErrors.clear(); state.error = false; state.message = '已退出登录，请用本人账号登录。'; state.messageHint = '';
        setBusy(false); render();
      })();
    }
    else if (action === 'reload') { if (dirty()) showDrawer('重新读取规则', '<p>未保存的修改将会丢失，确认重新读取？</p>', '<button type="button" class="button" data-action="close-drawer"><span>取消</span></button><button type="button" class="button primary" data-action="confirm-reload"><span>重载</span></button>'); else void load(); }
    else if (action === 'confirm-reload') { closeDrawer(); void load(); }
    else if (action === 'specials') listOverrides();
    else if (action === 'edit-override') editOverride(Number(button.dataset.index));
    else if (action === 'new-override') editOverride(undefined, button.dataset.person ? (selectedEntity(button.dataset.person)?.rawLabels[0] || '') : '');
    else if (action === 'delete-override' && state.editor?.type === 'override') { state.draft.overrides.splice(state.editor.index, 1); closeDrawer(); renderDetail(); modified(); }
    else if (action === 'reload-plan') void loadPlan();
    else if (action === 'force-close') {
      const go = pendingCloseAction || onClose;
      const active = document.activeElement;
      if (active?.dataset?.field === 'task-text' && root.contains(active)) { active.dataset.cancelled = '1'; active.blur?.(); }
      if (state.base) state.draft = clone(state.base.payload);
      state.pending = null; state.rowErrors.clear(); state.error = false;
      closeDrawer();
      renderAll();
      go?.();
    }
    else if (action === 'save-and-close') {
      const go = pendingCloseAction || onClose;
      closeDrawer();
      void save().then(() => { if (lastSaveSucceeded || !hasUnsavedChanges()) go?.(); });
    }
    else if (action === 'close') requestClose();
  });
  root.addEventListener('focusout', event => {
    const target = event.target;
    if (state.busy || target.dataset?.field !== 'task-text' || target.dataset.cancelled) return;
    const row = target.closest('[data-task]');
    if (!row || row.dataset.task === 'new') return;
    commitText(row, target.value);
  });
  root.addEventListener('keydown', event => {
    const target = event.target;
    if (target.dataset?.field === 'task-text') {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
        event.preventDefault();
        const row = target.closest('[data-task]');
        if (row?.dataset.task === 'new') commitNew(target.value);
        else target.blur();
      }
      else if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation();
        const row = target.closest('[data-task]');
        target.dataset.cancelled = '1';
        if (row.dataset.task === 'new') state.pending = null;
        else state.rowErrors.delete(row.dataset.task);
        target.blur(); renderDetail(); footer();
      }
      return;
    }
    if (target.dataset?.field === 'new-subject' && event.key === 'Enter' && !event.isComposing && event.keyCode !== 229) { event.preventDefault(); q('[data-action="confirm-subject"]')?.click(); return; }
    if (target.classList?.contains('roster-item') && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      const buttons = [...root.querySelectorAll('.roster-item')], at = buttons.indexOf(target), next = buttons[at + (event.key === 'ArrowDown' ? 1 : -1)];
      if (next) selectEntity(next.dataset.person, { focusRoster: true });
    }
    if (target.dataset?.field === 'search' && event.key === 'ArrowDown') { event.preventDefault(); root.querySelector('.roster-item')?.focus(); }
  });
  root.addEventListener('search', event => {
    if (state.busy) return;
    if (event.target?.dataset?.field === 'search' && state.query !== event.target.value) {
      state.query = event.target.value; renderRoster(); if (state.view !== 'person') renderDetail();
    }
  });
  root.addEventListener('input', event => {
    if (state.busy) return;
    const target = event.target;
    if (target.dataset.field === 'search') { state.query = target.value; renderRoster(); if (state.view !== 'person') renderDetail(); }
    else if (target.dataset.field === 'task-text') {
      target.rows = inputRows(target.value);
      const row = target.closest('[data-task]');
      if (row?.dataset.task === 'new' && state.pending) {
        state.pending.text = target.value; state.pending.message = '';
        const entity = selectedEntity(state.pending.entityKey);
        if (!state.pending.handlerTouched) state.pending.manual = inspectTask(target.value, entity?.system, false).mode !== 'auto';
        const select = row.querySelector('[data-field="task-handler"]');
        if (select) select.outerHTML = handler(target.value, entity?.system, state.pending.manual);
        const recSlot = row.querySelector('.task-recipes-slot');
        if (recSlot) recSlot.innerHTML = pendingRecipesHtml(target.value, entity?.system, state.pending.manual);
      }
      footer();
    }
  });
  root.addEventListener('change', event => {
    if (state.busy) return;
    const target = event.target, kind = target.dataset.field;
    if (kind === 'task-handler') setHandler(target.closest('[data-task]'), target.value === 'teacher');
    else if (kind === 'pending-start' && state.pending) { state.pending.start = target.value; state.pending.message = ''; }
    else if (kind === 'pending-end' && state.pending) { state.pending.end = target.value; state.pending.message = ''; }
    else if (kind?.startsWith('row-')) setRowField(target);
  });
  root.addEventListener('submit', async event => {
    if (event.target.id === 'rules-override-form') submitOverride(event);
    else if (event.target.id === 'rules-student-form') submitStudent(event);
    else if (event.target.classList.contains('login-form')) {
      event.preventDefault(); if (state.busy) return;
      const email = event.target.elements.email.value, password = event.target.elements.password.value; event.target.elements.password.value = '';
      setBusy(true); try { const result = await client.auth.signInWithPassword({ email, password }); if (result.error) setMessage('登录未成功，请核对账号。', true); else { state.busy = false; await load(); } } catch { setMessage('登录未成功，请稍后重试。', true); } finally { setBusy(false); }
    }
  });
  const onDocKeydown = event => {
    if (!root.isConnected) { document.removeEventListener?.('keydown', onDocKeydown); return; }
    if (!(event.metaKey || event.ctrlKey) || event.altKey || (event.key !== 's' && event.key !== 'S')) return;
    const hostDialog = root.closest?.('dialog');
    if (hostDialog && !hostDialog.open) return;
    if (!state.owner || !state.draft) return;
    event.preventDefault();
    if (state.busy) return;
    flushActiveInput();
    if (state.rowErrors.size || state.pending?.message || dirty()) void save();
    else toast('当前规则已是最新，无需保存');
  };
  document.addEventListener?.('keydown', onDocKeydown);
  document.defaultView?.addEventListener('beforeunload', event => { if (hasUnsavedChanges()) { event.preventDefault(); event.returnValue = ''; } });
  // The workbench announces a finished refresh; re-read the plan it just published.
  const onRefreshed = () => { if (!root.isConnected) { document.defaultView?.removeEventListener('wayon-refresh-updated', onRefreshed); return; } state.plan.rebuilding = false; void loadPlan(); };
  document.defaultView?.addEventListener('wayon-refresh-updated', onRefreshed);
  render(); await load();
  if (state.draft) void loadPlan();
  return { getDraft: () => clone(state.draft), getBase: () => clone(state.base), reload: () => load(), refreshIfClean, hasUnsavedChanges, requestClose };
}
