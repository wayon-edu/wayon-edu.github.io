// Presentation only: keep original nodes, event handlers, state keys and accessible action names.
// Microsoft Word for Mac (Fluent 2 Office Ribbon) duotone SVG iconification — zero raw emojis.
(() => {
  if (typeof document === 'undefined' || globalThis.wayonIconControls) return;
  globalThis.wayonIconControls = true;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const BLUE = 'currentColor';
  const TINT = 'currentColor';
  const GREEN = 'var(--wayon-ico-green, #107C41)';
  const RED = 'var(--wayon-ico-red, #D13438)';
  const AMBER = 'var(--wayon-ico-amber, #B45309)';

  // Multi-element 24x24 Fluent 2 duotone icon definitions: [tag, attrs].
  // Monochrome quiet icons use currentColor + fill-opacity so both light/dark and solid buttons stay crisp;
  // semantic status hues use theme-adaptive CSS vars that revert to currentColor on inverted solid buttons.
  const icons = {
    pending: [
      ['circle', { cx: '12', cy: '12', r: '8.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['circle', { cx: '12', cy: '12', r: '2.25', fill: TINT, 'fill-opacity': '0.14', stroke: BLUE, 'stroke-width': '1.5' }]
    ],
    clock: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 7v5l3.2 2', stroke: BLUE, 'stroke-width': '1.8' }]
    ],
    books: [
      ['rect', { x: '3.5', y: '4', width: '4.5', height: '16', rx: '1', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['rect', { x: '9.75', y: '4', width: '4.5', height: '16', rx: '1', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M16.25 4.8l3.5-.8 1.25 15.2-3.5.8z', fill: TINT, 'fill-opacity': '0.14', stroke: 'currentColor' }]
    ],
    copy: [
      ['rect', { x: '4', y: '4', width: '11', height: '13', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '9', y: '8', width: '11', height: '13', rx: '2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE }],
      ['path', { d: 'M12.5 12.5h4M12.5 16h3', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    edit: [
      ['path', { d: 'M4.5 19.5l3.8-.9L19.2 7.7a1.5 1.5 0 0 0 0-2.1l-.8-.8a1.5 1.5 0 0 0-2.1 0L5.4 15.7z', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['path', { d: 'M14 7.2l2.8 2.8', stroke: BLUE, 'stroke-width': '1.75' }],
      ['path', { d: 'M4.5 19.5h15', stroke: BLUE, 'stroke-width': '1.4', 'stroke-opacity': '0.6' }]
    ],
    trash: [
      ['path', { d: 'M6 7h12l-.9 12.2a2 2 0 0 1-2 1.8H8.9a2 2 0 0 1-2-1.8z', fill: RED, 'fill-opacity': '0.14', stroke: 'currentColor' }],
      ['path', { d: 'M4 7h16M9.5 7V4.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1V7', stroke: 'currentColor' }],
      ['path', { d: 'M10 11v6M14 11v6', stroke: RED, 'stroke-width': '1.6' }]
    ],
    plus: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.10', stroke: 'none' }],
      ['path', { d: 'M12 6.5v11M6.5 12h11', stroke: BLUE, 'stroke-width': '1.9' }]
    ],
    down: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '4', fill: TINT, 'fill-opacity': '0.08', stroke: 'none' }],
      ['path', { d: 'M7 10l5 5 5-5', stroke: 'currentColor', 'stroke-width': '1.85' }]
    ],
    up: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '4', fill: TINT, 'fill-opacity': '0.08', stroke: 'none' }],
      ['path', { d: 'M7 14l5-5 5 5', stroke: 'currentColor', 'stroke-width': '1.85' }]
    ],
    assigned: [
      ['rect', { x: '4', y: '4.5', width: '16', height: '16.5', rx: '2.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '8', y: '2.5', width: '8', height: '3.5', rx: '1.2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE }],
      ['path', { d: 'M8 13.2l2.6 2.6 5.4-5.6', stroke: 'currentColor', 'stroke-width': '1.9' }]
    ],
    chevronRight:'M9 6l6 6-6 6',
    note: [
      ['path', { d: 'M4.5 6a2.5 2.5 0 0 1 2.5-2.5h10a2.5 2.5 0 0 1 2.5 2.5v8.5a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V17A2.5 2.5 0 0 1 4.5 14.5z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M8.5 8.5h7M8.5 12h4.5', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    settings: [
      ['path', { d: 'M10.2 3.2h3.6l.6 2.3a6.9 6.9 0 0 1 1.7.7l2.1-1.1 2.5 2.5-1.1 2.1c.3.5.5 1.1.7 1.7l2.3.6v3.6l-2.3.6a6.9 6.9 0 0 1-.7 1.7l1.1 2.1-2.5 2.5-2.1-1.1a6.9 6.9 0 0 1-1.7.7l-.6 2.3h-3.6l-.6-2.3a6.9 6.9 0 0 1-1.7-.7l-2.1 1.1-2.5-2.5 1.1-2.1a6.9 6.9 0 0 1-.7-1.7l-2.3-.6v-3.6l2.3-.6c.2-.6.4-1.2.7-1.7L3.7 7.6l2.5-2.5 2.1 1.1c.5-.3 1.1-.5 1.7-.7z', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor', 'stroke-width': '1.5' }],
      ['circle', { cx: '12', cy: '12', r: '3.2', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE, 'stroke-width': '1.7' }]
    ],
    undo: [
      ['path', { d: 'M5 10h9.5a5.5 5.5 0 0 1 0 11H11', stroke: 'currentColor' }],
      ['path', { d: 'M9 5.5L4.5 10 9 14.5', fill: TINT, 'fill-opacity': '0.12', stroke: BLUE, 'stroke-width': '1.8' }]
    ],
    check: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor', 'stroke-width': '1.5' }],
      ['path', { d: 'M8 12.2l2.8 2.8 5.4-5.8', stroke: 'currentColor', 'stroke-width': '1.9' }]
    ],
    close: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor', 'stroke-width': '1.4' }],
      ['path', { d: 'M8.8 8.8l6.4 6.4M15.2 8.8l-6.4 6.4', stroke: 'currentColor', 'stroke-width': '1.8' }]
    ],
    refresh: [
      ['path', { d: 'M19.5 12a7.5 7.5 0 1 1-2.1-5.2L19.5 9', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M19.5 4.5V9H15', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    login: [
      ['path', { d: 'M13.5 3.5h4.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-4.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M4 12h11M11 8l4 4-4 4', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    download: [
      ['path', { d: 'M4.5 16.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v11.5M7.5 10.5L12 15l4.5-4.5', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    calendar: [
      ['rect', { x: '3.5', y: '5', width: '17', height: '15.5', rx: '2.5', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M3.5 9.5h17V7.5A2.5 2.5 0 0 0 18 5H6a2.5 2.5 0 0 0-2.5 2.5z', fill: TINT, 'fill-opacity': '0.14', stroke: 'none' }],
      ['path', { d: 'M3.5 9.5h17M8 3.2v3.6M16 3.2v3.6', stroke: 'currentColor' }],
      ['rect', { x: '8', y: '13', width: '3', height: '3', rx: '0.6', fill: BLUE, stroke: 'none' }]
    ],
    room: [
      ['rect', { x: '3.5', y: '3.5', width: '17', height: '17', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '3.5', y: '3.5', width: '17', height: '6', rx: '1.5', fill: TINT, 'fill-opacity': '0.14', stroke: 'none' }],
      ['path', { d: 'M3.5 9.5h17M9.5 9.5v11', stroke: 'currentColor' }],
      ['path', { d: 'M13.5 14h3.5', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    bell: [
      ['path', { d: 'M6 9.5a6 6 0 0 1 12 0c0 5.5 2.5 7.5 2.5 7.5h-17S6 15 6 9.5z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M9.8 19.8a2.4 2.4 0 0 0 4.4 0', stroke: 'currentColor', 'stroke-width': '1.75' }]
    ],
    list: [
      ['rect', { x: '3.5', y: '4', width: '17', height: '16', rx: '2', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['path', { d: 'M9.5 8.5h7.5M9.5 12h7.5M9.5 15.5h5.5', stroke: 'currentColor' }],
      ['circle', { cx: '6.8', cy: '8.5', r: '1', fill: BLUE, stroke: 'none' }],
      ['circle', { cx: '6.8', cy: '12', r: '1', fill: BLUE, stroke: 'none' }],
      ['circle', { cx: '6.8', cy: '15.5', r: '1', fill: BLUE, stroke: 'none' }]
    ],
    before: [
      ['path', { d: 'M4.5 16.5h15M6 16.5a6 6 0 0 1 12 0', fill: AMBER, 'fill-opacity': '0.14', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v3M5.5 7.5l2 2M18.5 7.5l-2 2', stroke: AMBER, 'stroke-width': '1.7' }],
      ['path', { d: 'M9.5 12.5L12 10l2.5 2.5M12 10v6', stroke: BLUE, 'stroke-width': '1.6' }]
    ],
    after: [
      ['path', { d: 'M4.5 16.5h15M6 16.5a6 6 0 0 1 12 0', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['path', { d: 'M12 3.5v3M5.5 7.5l2 2M18.5 7.5l-2 2', stroke: 'currentColor', 'stroke-width': '1.6' }],
      ['path', { d: 'M9.5 13l2.5 2.5 2.5-2.5M12 9.5v6', stroke: BLUE, 'stroke-width': '1.65' }]
    ],
    play: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.5' }],
      ['path', { d: 'M10 8.5l6.5 3.5-6.5 3.5z', fill: GREEN, stroke: GREEN, 'stroke-width': '1.3' }]
    ],
    globe: [
      ['circle', { cx: '12', cy: '12', r: '9.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M2.5 12h19', stroke: BLUE, 'stroke-width': '1.5' }],
      ['path', { d: 'M12 2.5a14.5 14.5 0 0 1 3.8 9.5A14.5 14.5 0 0 1 12 21.5 14.5 14.5 0 0 1 8.2 12 14.5 14.5 0 0 1 12 2.5z', stroke: BLUE, 'stroke-width': '1.45' }]
    ],
    // Semantic Fluent 2 duotone replacements for legacy raw emojis (⚠️, ✅, ❌, ✋)
    warning: [
      ['path', { d: 'M10.4 4.3a1.8 1.8 0 0 1 3.2 0l7.1 12.6A1.8 1.8 0 0 1 19.1 19.5H4.9a1.8 1.8 0 0 1-1.6-2.6z', fill: AMBER, 'fill-opacity': '0.14', stroke: AMBER, 'stroke-width': '1.65' }],
      ['path', { d: 'M12 9v4.5', stroke: AMBER, 'stroke-width': '1.9' }],
      ['circle', { cx: '12', cy: '16.5', r: '1.05', fill: AMBER, stroke: 'none' }]
    ],
    done: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.65' }],
      ['path', { d: 'M8 12.3l2.7 2.7 5.5-5.7', stroke: GREEN, 'stroke-width': '1.95' }]
    ],
    doneAll: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '3', fill: GREEN, 'fill-opacity': '0.14', stroke: GREEN, 'stroke-width': '1.6' }],
      ['path', { d: 'M7 12.4l2.2 2.2 4.3-4.6M11.6 14.6l1.2 1.2 4.6-5', stroke: GREEN, 'stroke-width': '1.75' }]
    ],
    notDone: [
      ['circle', { cx: '12', cy: '12', r: '9', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.65' }],
      ['path', { d: 'M9 9l6 6M15 9l-6 6', stroke: RED, 'stroke-width': '1.9' }]
    ],
    notDoneAll: [
      ['rect', { x: '3.5', y: '4.5', width: '17', height: '15', rx: '3', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.6' }],
      ['path', { d: 'M8.8 9.2l6.4 5.6M15.2 9.2l-6.4 5.6', stroke: RED, 'stroke-width': '1.8' }]
    ],
    stopHand: [
      ['path', { d: 'M8 11V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V5a1.5 1.5 0 0 1 3 0v5.5M14 10.5V6.5a1.5 1.5 0 0 1 3 0V13a6 6 0 0 1-6 6h-1a5.5 5.5 0 0 1-4.8-2.9L3.5 13a1.5 1.5 0 0 1 2.4-1.8L8 13.5z', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.55' }],
      ['path', { d: 'M17 10.2a1.4 1.4 0 0 1 2.8 0V14a6.5 6.5 0 0 1-2 4.7', stroke: RED, 'stroke-width': '1.45' }]
    ],
    // Additional Word Ribbon command icons
    expand: [
      ['rect', { x: '4', y: '4', width: '16', height: '16', rx: '2.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M9 10l3 3 3-3M9 14l3 3 3-3', stroke: BLUE, 'stroke-width': '1.7' }]
    ],
    removeHall: [
      ['path', { d: 'M4.5 5.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a1.5 1.5 0 0 1-1.5-1.5v-12a1.5 1.5 0 0 1 1.5-1.5z', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['circle', { cx: '17', cy: '16.5', r: '4.2', fill: RED, 'fill-opacity': '0.14', stroke: RED, 'stroke-width': '1.5' }],
      ['path', { d: 'M15.4 14.9l3.2 3.2M18.6 14.9l-3.2 3.2', stroke: RED, 'stroke-width': '1.5' }]
    ],
    print: [
      ['path', { d: 'M7 8V4h10v4', fill: TINT, 'fill-opacity': '0.08', stroke: 'currentColor' }],
      ['rect', { x: '4', y: '8', width: '16', height: '8', rx: '2', fill: TINT, 'fill-opacity': '0.12', stroke: 'currentColor' }],
      ['rect', { x: '7', y: '13.5', width: '10', height: '6.5', rx: '1', fill: '#fff', stroke: 'currentColor' }],
      ['path', { d: 'M9.5 16.8h5', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    export: [
      ['path', { d: 'M4.5 13.5V19a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-5.5', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M12 14.5V4M7.5 8.5L12 4l4.5 4.5', stroke: BLUE, 'stroke-width': '1.85' }]
    ],
    filter: [
      ['path', { d: 'M4 5.5h16l-6.2 7.2v5.3l-3.6 1.8v-7.1z', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M7.5 8.5h9', stroke: BLUE, 'stroke-width': '1.4' }]
    ],
    search: [
      ['circle', { cx: '10.8', cy: '10.8', r: '6.3', fill: TINT, 'fill-opacity': '0.10', stroke: 'currentColor' }],
      ['path', { d: 'M15.6 15.6L20 20', stroke: BLUE, 'stroke-width': '2' }]
    ]
  };

  const actions = new Map([
    ['Retry Copy', ['warning', 'Retry Copy']],
    ['复制失败，请重试', ['warning', 'Retry Copy']],
    ['Copy Manually', ['copy', 'Copy Manually']],
    ['Unmarked', ['pending', 'Unmarked']],
    ['未标', ['pending', 'Unmarked']],
    ['✅ Done', ['done', 'Done']],
    ['✅', ['done', 'Done']],
    ['Done', ['done', 'Done']],
    ['❌ Not Done', ['notDone', 'Not Done']],
    ['❌', ['notDone', 'Not Done']],
    ['Not Done', ['notDone', 'Not Done']],
    ['All Done', ['doneAll', 'All Done']],
    ['全部完成', ['doneAll', 'All Done']],
    ['全部✅', ['doneAll', 'All Done']],
    ['All Not Done', ['notDoneAll', 'All Not Done']],
    ['全部未完成', ['notDoneAll', 'All Not Done']],
    ['Stop Reminders', ['stopHand', 'Stop Reminders']],
    ['停止催缴', ['stopHand', 'Stop Reminders']],
    ['Resume Reminders', ['play', 'Resume Reminders']],
    ['恢复催缴', ['play', 'Resume Reminders']],
    ['Copy', ['copy', 'Copy']],
    ['复制', ['copy', 'Copy']],
    ['Copy Again', ['copy', 'Copy Again']],
    ['再次复制', ['copy', 'Copy Again']],
    ['再复制一次', ['copy', 'Copy Again']],
    ['Copy Reminder', ['copy', 'Copy Reminder']],
    ['复制催交信息', ['copy', 'Copy Reminder']],
    ['Edit Tasks', ['edit', 'Edit Tasks']],
    ['✎ 编辑/粘贴任务', ['edit', 'Edit Tasks']],
    ['Remove', ['trash', 'Remove']],
    ['移除', ['trash', 'Remove']],
    ['+ Add Task', ['plus', 'Add Task']],
    ['+ 添加一项任务', ['plus', 'Add Task']],
    ['+ Self-study Task', ['plus', 'Add Self-study Task']],
    ['＋ 新增自习任务', ['plus', 'Add Self-study Task']],
    ['Collapse', ['up', 'Collapse']],
    ['收起', ['up', 'Collapse']],
    ['收起 ▴', ['up', 'Collapse']],
    ['Expand', ['expand', 'Expand']],
    ['展开', ['expand', 'Expand']],
    ['Copied · Expand', ['expand', 'Copied · Expand']],
    ['已复制并收纳 · 展开', ['expand', 'Copied · Expand']],
    ['Add Note',['chevronRight','Add Note']],
    ['添加备注', ['chevronRight', 'Add Note']],
    ['Edit Note',['chevronRight','Edit Note']],
    ['查看 / 编辑备注', ['chevronRight', 'Edit Note']],
    ['Settings & Account', ['settings', 'Settings & Account']],
    ['设置与账户', ['settings', 'Settings & Account']],
    ['Reset Copy', ['undo', 'Reset Copy']],
    ['重置复制标记', ['undo', 'Reset Copy']],
    ['Undo', ['undo', 'Undo']],
    ['撤销', ['undo', 'Undo']]
  ]);

  const aliases = [
    ['check', 'Save', ['保存', 'Save', '保存到今日任务', 'Save to Today', 'Save Tasks', '⚡ 识别并应用任务', 'Apply Tasks', 'Apply Progress', '⚡ 识别并替换完成情况']],
    ['close', 'Cancel', ['取消', 'Cancel', '关闭', 'Close', 'Close Editor', '收起编辑']],
    ['trash', 'Clear', ['清空', 'Clear']],
    ['removeHall', 'Remove from Hall', ['Remove from Hall', '从大厅删除']],
    ['refresh', 'Restore Default', ['恢复默认任务', 'Restore Default', '恢复课表原样', 'Restore Schedule']],
    ['refresh', 'Reconnect', ['重新连接', 'Reconnect']],
    ['edit', 'Resolve Conflict', ['处理冲突', 'Resolve Conflict']],
    ['download', 'Download Backup', ['下载旧本机记录', 'Download Backup']],
    ['login', 'Sign In', ['登录', 'Sign In']],
    ['login', 'Sign Out', ['退出', 'Sign Out']],
    ['undo', 'Reset View', ['重置当前板块记录', 'Reset View']],
    ['calendar', '⟲ Back to Today', ['⟲ 回到今天', '⟲ Back to Today']],
    ['calendar', '⟲ Back to Tomorrow', ['⟲ 回到明天', '⟲ Back to Tomorrow']],
    ['settings', 'Account & Connection', ['账户与连接', 'Account & Connection']],
    ['print', 'Print', ['打印', 'Print']],
    ['export', 'Export', ['导出', 'Export']],
    ['filter', 'Filter', ['筛选', 'Filter']],
    ['search', 'Search', ['搜索', 'Search']]
  ];
  for (const [kind, label, keys] of aliases) for (const key of keys) actions.set(key, [kind, label]);

  const byId = {
    'nav-today': ['calendar', 'Today'],
    'nav-notice': ['bell', 'Class Notices'],
    'nav-rooms': ['room', 'Rooms'],
    'tab-plan': ['list', 'Tasks'],
    'tab-done': ['check', 'Progress'],
    'tab-quiz': ['books', 'Vocabulary Check'],
    'tab-assigned': ['assigned', '今日已布置'],
    'tab-chasing': ['clock', 'Reminders']
  };

  // User-facing Chinese labels (data-icon-action keeps stable English keys for CSS/test contracts).
  const ZH_LABELS = {
    'Retry Copy': '重试复制',
    'Copy Manually': '手动复制',
    'Unmarked': '标为完成',
    'Done': '已完成',
    'Not Done': '未完成',
    'All Done': '全部完成',
    'All Not Done': '全部未完成',
    'Stop Reminders': '停止催缴',
    'Resume Reminders': '恢复催缴',
    'Copy': '复制',
    'Copy Again': '再次复制',
    'Copy Reminder': '复制催交',
    'Edit Tasks': '编辑任务',
    'Remove': '移除',
    'Add Task': '添加任务',
    'Add Self-study Task': '新增自习任务',
    'Collapse': '收起',
    'Expand': '展开',
    'Copied · Expand': '已复制 · 展开',
    'Add Note': '添加备注',
    'Edit Note': '编辑备注',
    'Settings & Account': '设置与账户',
    'Reset Copy': '重置复制标记',
    'Undo': '撤销',
    'Delete Task': '删除此任务',
    'Save': '保存',
    'Cancel': '取消',
    'Clear': '清空',
    'Remove from Hall': '从大厅删除',
    'Restore Default': '恢复默认',
    'Reconnect': '重新连接',
    'Resolve Conflict': '处理冲突',
    'Download Backup': '下载本机备份',
    'Sign In': '登录',
    'Sign Out': '退出登录',
    'Reset View': '重置当前板块记录',
    '⟲ Back to Today': '回到今天',
    '⟲ Back to Tomorrow': '回到明天',
    'Account & Connection': '账户与连接',
    'Print': '打印',
    'Export': '导出',
    'Filter': '筛选',
    'Search': '搜索',
    'Today': '今天',
    'Class Notices': '课程通知',
    'Rooms': '教室',
    'Tasks': '任务安排',
    'Progress': '完成记录',
    'Vocabulary Check': '课前 / 课后抽背',
    '今日已布置': '今日已布置',
    'Reminders': '待催',
    'Before Class': '课前抽背',
    'Before Class ✓': '课前抽背（已完成）',
    'After Class': '课后抽背',
    'After Class ✓': '课后抽背（已完成）'
  };
  const ZH_VALUES = new Set(Object.values(ZH_LABELS));

  const renderSvg = kind => {
    const def = icons[kind] || icons.pending;
    const shapes = typeof def === 'string' ? [['path', { d: def, stroke: 'currentColor', 'stroke-width': '1.95' }]] : def;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width','1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    for (const [tag, attrs] of shapes) {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      svg.append(node);
    }
    return svg;
  };

  const style = document.createElement('style');
  style.id = 'wayon-icon-controls-style';
  style.textContent = `
    :root{--wayon-ico-green:#15803D;--wayon-ico-red:#DC2626;--wayon-ico-amber:#B45309}
    .wayon-icon-control.wayon-icon-control{display:inline-flex;align-items:center;justify-content:center;position:relative;width:34px!important;min-width:34px!important;height:34px!important;min-height:34px!important;padding:0!important;line-height:1!important;flex-shrink:0;vertical-align:middle;border-radius:var(--wayon-r-btn,999px);list-style:none;transition:background-color .15s cubic-bezier(.23,1,.32,1),color .15s cubic-bezier(.23,1,.32,1),border-color .15s cubic-bezier(.23,1,.32,1),box-shadow .15s cubic-bezier(.23,1,.32,1),transform .12s cubic-bezier(.23,1,.32,1)}
    .wayon-icon-control:is(.copy,.pri,#bs,button.mark,[data-icon-action="Save"]){--wayon-ico-green:currentColor;--wayon-ico-red:currentColor;--wayon-ico-amber:currentColor}
    .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
    .wayon-icon-control:active{transform:scale(0.96)}
    .del-btn.wayon-icon-control.wayon-icon-control{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important;border-radius:999px}
    .del-btn.wayon-icon-control svg{width:14px;height:14px}
    .wayon-icon-control[data-icon-action="Retry Copy"]{width:auto!important;min-width:54px!important;padding:0 10px!important;gap:5px;background:rgba(217,119,6,0.10)!important;color:#B45309!important;border:1px solid rgba(217,119,6,0.34)!important;border-radius:999px}
    .wayon-icon-control[data-icon-action="Retry Copy"]:hover{background:rgba(217,119,6,0.16)!important}
    .wayon-icon-control .wayon-status-text{font-size:12px;font-weight:600;white-space:nowrap}
    #tabs button.wayon-icon-control:before{display:none}
    .wayon-icon-control:focus-visible{outline:2px solid var(--wayon-skin-accent,#181C24);outline-offset:2px}
    .wayon-icon-control svg{width:17px;height:17px;flex:none;pointer-events:none}
    .wayon-icon-control svg rect[fill="#fff"]{fill:var(--card,#fff)}
    summary.wayon-icon-control::-webkit-details-marker{display:none}
    .note-disclosure>summary.wayon-icon-control svg{transition:transform .18s cubic-bezier(.23,1,.32,1);transform:rotate(0deg);stroke-width:2}
    .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(20,23,31,0.065));color:var(--wayon-skin-ink,#14171F)}
    .note-disclosure[open]>summary.wayon-icon-control svg{transform:rotate(90deg)}
    .wayon-icon-control.has-note:after{content:'';position:absolute;right:5px;top:5px;width:5px;height:5px;border-radius:50%;background:var(--wayon-skin-accent,#181C24)}
    @media(prefers-color-scheme:dark){
      :root:not([data-theme="light"]){--wayon-ico-green:#4ADE80;--wayon-ico-red:#F87171;--wayon-ico-amber:#FBBF24}
      :root:not([data-theme="light"]) .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-icon-control:focus-visible{outline-color:var(--wayon-skin-accent,#E8EEF8)}
      :root:not([data-theme="light"]) .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
      :root:not([data-theme="light"]) .wayon-icon-control.has-note:after{background:var(--wayon-skin-accent,#E8EEF8)}
      :root:not([data-theme="light"]) .wayon-icon-control[data-icon-action="Retry Copy"]{background:rgba(245,158,11,0.16)!important;color:#FBBF24!important;border-color:rgba(245,158,11,0.35)!important}
    }
    :root[data-theme="dark"]{--wayon-ico-green:#4ADE80;--wayon-ico-red:#F87171;--wayon-ico-amber:#FBBF24}
    :root[data-theme="dark"] .wayon-icon-control:hover{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-icon-control:focus-visible{outline-color:var(--wayon-skin-accent,#E8EEF8)}
    :root[data-theme="dark"] .note-disclosure[open]>summary.wayon-icon-control{background:var(--wayon-skin-accent-soft,rgba(232,238,248,0.10));color:var(--wayon-skin-ink,#F2F5F9)}
    :root[data-theme="dark"] .wayon-icon-control.has-note:after{background:var(--wayon-skin-accent,#E8EEF8)}
    :root[data-theme="dark"] .wayon-icon-control[data-icon-action="Retry Copy"]{background:rgba(245,158,11,0.16)!important;color:#FBBF24!important;border-color:rgba(245,158,11,0.35)!important}
    @media(prefers-reduced-motion:reduce){.note-disclosure>summary.wayon-icon-control svg{transition:none}}
    @media(prefers-reduced-motion:reduce){.wayon-icon-control{transition:none}}
    @media(max-width:599px){.wayon-icon-control.wayon-icon-control{width:38px!important;min-width:38px!important;height:38px!important;min-height:38px!important}.del-btn.wayon-icon-control.wayon-icon-control{width:28px!important;min-width:28px!important;height:28px!important;min-height:28px!important}.wayon-icon-control[data-icon-action="Retry Copy"]{width:auto!important;min-width:54px!important;padding:0 10px!important}.wayon-workbench .head>.study-actions{gap:5px}}
  `;
  document.head.append(style);

  const refresh = () => {
    for (const e of document.querySelectorAll('button,summary')) {
      if (e.dataset?.iconLock === '1' || e.getAttribute?.('data-icon-lock') === '1' || e.closest?.('[data-icon-lock="1"]')) continue;
      if (e.closest?.('#wayon-rules-dialog, #feedback-panel, #library-panel, .mr-dialog, .sp-dialog, .is-dialog, .vx-overlay, .vx-toast, #tlsh, #tlhall, #memo-panel, #mocks-panel, #ledger-panel, .ldg-dialog, .cloud-panel, .cloud-auth, .wayon-sync-notice, #wayon-cloud-dialog, .vq-card, .vq, .ux-plan-quiz, .ux-notice-prequiz, .ux-past > summary, #workflow-guide, #wayon-targeted-dialog, #ux-student, #ux-cmdk, .wayon-vshare-toast') || e.classList?.contains?.('wayon-icon-btn') || e.id === 'reset') continue;
      // Source renderers replace text when an action changes; reapply only to known action labels.
      const raw = e.textContent.trim();
      const quiz = /^(?:Before Class|After Class)(?: ✓)?$/.test(raw) ? [raw.startsWith('Before') ? 'before' : 'after', raw] : null;
      const delAct = e.classList?.contains?.('del-btn') && (raw === '×' || e.dataset?.iconKind === 'trash') ? ['trash','Delete Task'] : null;
      const action = byId[e.id] || delAct || actions.get(raw) || quiz;
      if (!action) {
        const aria = e.getAttribute('aria-label');
        if (aria && !e.title && !e.dataset?.wayonSavedTitle) e.title = ZH_LABELS[aria] || aria;
        continue;
      }
      const hasIcon = e.querySelector(':scope > span[aria-hidden]');
      if (e.dataset.iconAction === action[1] && hasIcon) continue;
      const [kind, label] = action;
      const zhLabel = ZH_LABELS[label] || label;
      const curTitle = e.title || '';
      const keepCustomTitle = Boolean(curTitle && /[\u4e00-\u9fff]/.test(curTitle) && !ZH_VALUES.has(curTitle) && curTitle !== e.dataset.iconTitle);
      if (!e.dataset?.wayonSavedTitle && !keepCustomTitle) {
        const nextTitle = label === 'Retry Copy' ? label : zhLabel;
        e.title = nextTitle;
        e.dataset.iconTitle = nextTitle;
      }
      if (label === 'Retry Copy') e.setAttribute('data-tip', zhLabel);
      else if (e.getAttribute('data-tip') === '重试复制') e.removeAttribute?.('data-tip');
      const curAria = e.getAttribute('aria-label');
      const keepCustomAria = Boolean(curAria && /[\u4e00-\u9fff]/.test(curAria) && !ZH_VALUES.has(curAria) && curAria !== e.dataset.iconAria);
      if (!keepCustomAria) {
        e.setAttribute('aria-label', zhLabel);
        e.dataset.iconAria = zhLabel;
      }
      const input = e.closest('.note-disclosure')?.querySelector('input');
      if (kind === 'chevronRight' && e.dataset.iconKind === 'chevronRight' && hasIcon) {
        e.dataset.iconAction=label;
        e.classList.toggle('has-note', Boolean(input?.value));
        continue;
      }
      const icon = document.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      icon.append(renderSvg(kind));
      if (label === 'Retry Copy') {
        const msg = document.createElement('span');
        msg.className = 'wayon-status-text wayon-status-retry';
        msg.textContent = '重试';
        e.replaceChildren(icon, msg);
      } else {
        e.replaceChildren(icon);
      }
      e.classList.add('wayon-icon-control');
      e.dataset.iconAction=label;
      e.dataset.iconKind = kind;
      e.classList.toggle('has-note', Boolean(input?.value));
    }
  };

  const ICON_IGNORE_SEL = '#wayon-hover-tip, #wayon-rules-dialog, #feedback-panel, #library-panel, .mr-dialog, .sp-dialog, .is-dialog, .vx-overlay, .vx-toast, #tlsh, #tlhall, #memo-panel, #mocks-panel, #ledger-panel, .ldg-dialog, .cloud-panel, .cloud-auth, .wayon-sync-notice, #wayon-cloud-dialog, .vq-card, .vq, .ux-plan-quiz, .ux-notice-prequiz, .ux-past > summary, #workflow-guide, #wayon-targeted-dialog, #ux-student, #ux-cmdk, .wayon-vshare-toast';
  let queued = false;
  const schedule = records => {
    if (Array.isArray(records) && records.length && records.every(r => {
      if (r?.type === 'childList' && r.target === document.body) {
        const nodes = [...(r.addedNodes || []), ...(r.removedNodes || [])].filter(n => n && n.nodeType === 1);
        if (nodes.length > 0 && nodes.every(n => Boolean(n.matches?.(ICON_IGNORE_SEL) || n.closest?.(ICON_IGNORE_SEL)))) return true;
      }
      const el = r.target?.nodeType === 1 ? r.target : r.target?.parentElement;
      return Boolean(el?.closest?.(ICON_IGNORE_SEL));
    })) return;
    if (queued) return;
    queued = true;
    const run = () => { queued = false; refresh(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run); else run();
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
  refresh();
})();
