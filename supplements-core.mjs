// Pure helpers for Wayon「资料 › 补充」(Lightweight Spot-Check & Worksheet Library).
// Zero DOM / browser globals required so every parser, print generator, and validator runs in Node tests.

export const DEFAULT_CATEGORIES = ['教材单元', '专项抽查', '学员专属'];
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB hard lightweight cap
export const WARN_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB gentle reminder

const HAS_CJK_RE = /[\u4e00-\u9fff]/;
const POS_TOKEN_RE = /^(?:(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|interj|aux|phr|det|abbr|pl)\.(?:\/(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|interj|aux|phr|det|abbr|pl)\.)*)$/i;
const CLOZE_RE = /\[\[([^\[\]]+?)\]\]/g;

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatByteSize(bytes) {
  const n = Math.max(0, Number(bytes) || 0);
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

export function estimatePayloadBytes(payload) {
  const json = JSON.stringify(payload || {});
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(json).length;
  if (typeof Buffer !== 'undefined') return Buffer.byteLength(json, 'utf8');
  return json.length;
}

export function slugifySupplement(title, series = '') {
  const base = [String(series || '').trim(), String(title || '').trim()].filter(Boolean).join('_');
  const cleaned = base
    .replace(/\s+/g, '-')
    .replace(/[\\/:*?"<>|#%&+=`~^]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return (cleaned || `sheet-${Date.now()}`).slice(0, 140);
}

export function normalizeStorageKey(slug, role = 'student', ext = 'pdf') {
  const safeExt = String(ext || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '') || 'pdf';
  const safeRole = String(role || 'student').toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'student';
  let h = 2166136261;
  const s = String(slug || 'sheet');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const hash = (h >>> 0).toString(36);
  const ascii = s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  return `sheets/${ascii ? `${ascii}-` : ''}${hash}-${safeRole}.${safeExt}`;
}

function splitVocabRow(line) {
  const trimmed = line.replace(/^\s*\d+\s*[.、)\]]\s*/, '').trim();
  if (!trimmed) return null;

  // 1. Tab or pipe separated (Excel copy-paste or markdown table)
  let cols = null;
  if (trimmed.includes('\t')) {
    cols = trimmed.split('\t').map((c) => c.trim()).filter(Boolean);
  } else if (trimmed.includes('|')) {
    cols = trimmed.replace(/^\|+|\|+$/g, '').split('|').map((c) => c.trim()).filter(Boolean);
  }
  if (cols && cols.length >= 2) {
    // Strip leading numeric index column if present
    if (/^\d+$/.test(cols[0]) && cols.length >= 3) cols.shift();
    if (cols.length >= 4 && POS_TOKEN_RE.test(cols[1])) {
      return { en: cols[0], pos: cols[1], zh: cols[2], abbr: cols[3] };
    }
    if (cols.length >= 3 && POS_TOKEN_RE.test(cols[1])) {
      return { en: cols[0], pos: cols[1], zh: cols.slice(2).join('；') };
    }
    if (cols.length >= 3 && POS_TOKEN_RE.test(cols[0])) {
      // [pos, zh, en] or [pos, en, zh]
      if (HAS_CJK_RE.test(cols[1]) && !HAS_CJK_RE.test(cols[2])) {
        return { en: cols[2], pos: cols[0], zh: cols[1] };
      }
      return { en: cols[1], pos: cols[0], zh: cols.slice(2).join('；') };
    }
    if (cols.length >= 3 && HAS_CJK_RE.test(cols[0]) && !HAS_CJK_RE.test(cols[1])) {
      return { en: cols[1], pos: '', zh: cols[0], abbr: cols[2] };
    }
    // Two columns: auto-detect zh vs en order
    const [a, b] = cols;
    if (HAS_CJK_RE.test(a) && !HAS_CJK_RE.test(b)) {
      return { en: b, pos: '', zh: a };
    }
    const posM = /^([a-z./]+\.)\s+(.+)$/i.exec(b);
    if (posM && POS_TOKEN_RE.test(posM[1])) {
      return { en: a, pos: posM[1], zh: posM[2].trim() };
    }
    return { en: a, pos: '', zh: cols.slice(1).join('；') };
  }

  // 2. Delimited by ` - `, ` — `, ` : `, `：`
  const dashM = /^(.+?)\s*(?:—|–| - |：|:)\s*(.+)$/.exec(trimmed);
  if (dashM) {
    const left = dashM[1].trim();
    const right = dashM[2].trim();
    if (HAS_CJK_RE.test(left) && !HAS_CJK_RE.test(right)) {
      return { en: right, pos: '', zh: left };
    }
    const posM = /^([a-z./]+\.)\s+(.+)$/i.exec(right);
    if (posM && POS_TOKEN_RE.test(posM[1])) {
      return { en: left, pos: posM[1], zh: posM[2].trim() };
    }
    return { en: left, pos: '', zh: right };
  }

  // 3. Space-separated: `word n. 中文释义` or `word 中文释义`
  const spPos = /^([A-Za-z][A-Za-z0-9\s'’\-/().]*?)\s+((?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|interj|aux|phr|det|abbr|pl)\.(?:\/(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|interj|aux|phr|det|abbr|pl)\.)*)\s+(.+)$/i.exec(trimmed);
  if (spPos) {
    return { en: spPos[1].trim(), pos: spPos[2].trim(), zh: spPos[3].trim() };
  }
  const spCjk = /^([A-Za-z][A-Za-z0-9\s'’\-/().]*?)\s+([\u4e00-\u9fff（(].+)$/.exec(trimmed);
  if (spCjk) {
    return { en: spCjk[1].trim(), pos: '', zh: spCjk[2].trim() };
  }

  return null;
}

export function parseVocabLines(rawText) {
  const sections = [];
  let cur = { title: '', show_abbr: false, items: [] };
  const lines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    // Skip markdown table divider rows
    if (/^\|?[\s:-]+(?:\|[\s:-]+)+\|?$/.test(line)) continue;
    if (/^#{1,3}\s+/.test(line)) {
      if (cur.items.length || cur.title) sections.push(cur);
      cur = { title: line.replace(/^#{1,3}\s+/, '').trim(), show_abbr: false, items: [] };
      continue;
    }
    const row = splitVocabRow(line);
    if (!row || !row.en || !row.zh) continue;
    // Skip header row pasted from Excel
    if (/^(?:英文|单词|word|english)/i.test(row.en) && /^(?:中文|释义|meaning)/i.test(row.zh)) continue;
    const item = { en: row.en, pos: row.pos || '', zh: row.zh };
    if (row.abbr) {
      item.abbr = row.abbr;
      cur.show_abbr = true;
    }
    cur.items.push(item);
  }
  if (cur.items.length) sections.push(cur);
  const total = sections.reduce((sum, s) => sum + s.items.length, 0);
  return { sections, item_count: total };
}

export function parseClozeText(rawText) {
  const blocks = [];
  let cur = { title: '', lines: [] };
  let blankCount = 0;
  const rawLines = String(rawText || '').replace(/\r\n?/g, '\n').split('\n');
  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^#{1,3}\s+/.test(line)) {
      if (cur.lines.length || cur.title) blocks.push(cur);
      cur = { title: line.replace(/^#{1,3}\s+/, '').trim(), lines: [] };
      continue;
    }
    const matches = [...line.matchAll(CLOZE_RE)];
    blankCount += matches.length;
    let label = '';
    let text = line;
    const lblM = /^【([^】]{1,40})】\s*(.+)$/.exec(line);
    if (lblM) {
      label = lblM[1].trim();
      text = lblM[2].trim();
    }
    cur.lines.push({ label, text });
  }
  if (cur.lines.length) blocks.push(cur);
  const lineTotal = blocks.reduce((sum, b) => sum + b.lines.length, 0);
  return { blocks, item_count: blankCount || lineTotal };
}

export function serializeVocabToText(payload) {
  const sections = Array.isArray(payload?.sections) ? payload.sections : [];
  const out = [];
  sections.forEach((sec, idx) => {
    if (sec.title) out.push(`${idx > 0 ? '\n' : ''}## ${sec.title}`);
    for (const it of sec.items || []) {
      const parts = [it.en || ''];
      if (it.pos) parts.push(it.pos);
      parts.push(it.zh || '');
      if (it.abbr) parts.push(it.abbr);
      out.push(parts.join('\t'));
    }
  });
  return out.join('\n').trim();
}

export function serializeClozeToText(payload) {
  const blocks = Array.isArray(payload?.blocks) ? payload.blocks : [];
  const out = [];
  blocks.forEach((blk, idx) => {
    if (blk.title) out.push(`${idx > 0 ? '\n' : ''}## ${blk.title}`);
    for (const ln of blk.lines || []) {
      out.push(ln.label ? `【${ln.label}】${ln.text || ''}` : (ln.text || ''));
    }
  });
  return out.join('\n').trim();
}

export function shuffleArray(list, rng = Math.random) {
  const arr = [...(list || [])];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function prepareSupplementRow(raw, ownerId) {
  const title = String(raw?.title || '').trim();
  if (!title) throw new Error('请填写抽查卷标题');
  const category = String(raw?.category || '专项抽查').trim().slice(0, 60) || '专项抽查';
  const series = String(raw?.series || '').trim().slice(0, 100);
  const subtitle = String(raw?.subtitle || '').trim().slice(0, 240);
  const kind = ['vocab_sheet', 'cloze_sheet', 'file_sheet'].includes(raw?.kind) ? raw.kind : 'vocab_sheet';
  const slug = String(raw?.slug || '').trim().slice(0, 160) || slugifySupplement(title, series);

  let payload = raw?.payload && typeof raw.payload === 'object' ? raw.payload : {};
  let itemCount = Number(raw?.item_count) || 0;

  if (kind === 'vocab_sheet') {
    const sections = Array.isArray(payload.sections)
      ? payload.sections
        .map((s) => ({
          title: String(s?.title || '').trim(),
          show_abbr: Boolean(s?.show_abbr),
          items: Array.isArray(s?.items)
            ? s.items
              .map((it) => {
                const obj = {
                  en: String(it?.en || '').trim(),
                  pos: String(it?.pos || '').trim(),
                  zh: String(it?.zh || '').trim(),
                };
                if (it?.abbr) obj.abbr = String(it.abbr).trim();
                return obj;
              })
              .filter((it) => it.en && it.zh)
            : [],
        }))
        .filter((s) => s.items.length > 0)
      : [];
    if (!sections.length) throw new Error(`「${title}」没有有效的词条数据`);
    payload = {
      header_title: String(payload.header_title || series || category).trim(),
      unit_title: String(payload.unit_title || title).trim(),
      columns: payload.columns === 1 ? 1 : 2,
      sections,
    };
    itemCount = sections.reduce((sum, s) => sum + s.items.length, 0);
  } else if (kind === 'cloze_sheet') {
    const blocks = Array.isArray(payload.blocks)
      ? payload.blocks
        .map((b) => ({
          title: String(b?.title || '').trim(),
          lines: Array.isArray(b?.lines)
            ? b.lines
              .map((ln) => ({
                label: String(ln?.label || '').trim(),
                text: String(ln?.text || '').trim(),
                tip: String(ln?.tip || '').trim(),
              }))
              .filter((ln) => ln.text)
            : [],
        }))
        .filter((b) => b.lines.length > 0)
      : [];
    if (!blocks.length) throw new Error(`「${title}」没有有效的挖空内容`);
    payload = {
      header_title: String(payload.header_title || title).trim(),
      subject: String(payload.subject || series || category).trim(),
      blocks,
    };
    let blanks = 0;
    let linesCnt = 0;
    for (const b of blocks) {
      for (const ln of b.lines) {
        linesCnt++;
        blanks += [...ln.text.matchAll(CLOZE_RE)].length;
      }
    }
    itemCount = blanks || linesCnt;
  }

  const studentFile = String(raw?.student_file_path || '').trim().slice(0, 260);
  const answerFile = String(raw?.answer_file_path || '').trim().slice(0, 260);
  const docxFile = String(raw?.docx_file_path || '').trim().slice(0, 260);
  const byteSize = kind === 'file_sheet'
    ? Math.max(0, Number(raw?.byte_size) || 0)
    : estimatePayloadBytes(payload);

  const row = {
    slug,
    title: title.slice(0, 200),
    category,
    series,
    kind,
    item_count: itemCount,
    subtitle,
    payload,
    student_file_path: studentFile,
    answer_file_path: answerFile,
    docx_file_path: docxFile,
    byte_size: byteSize,
    sort_order: Number.isFinite(Number(raw?.sort_order)) ? Number(raw.sort_order) : 0,
  };
  if (ownerId) row.owner_id = ownerId;
  return row;
}

export function pairUploadedFiles(files) {
  const groups = new Map();
  const list = Array.from(files || []);
  for (const f of list) {
    const rawName = String(f?.name || f || '').trim();
    if (!rawName) continue;
    const extM = /\.([a-z0-9]+)$/i.exec(rawName);
    const ext = extM ? extM[1].toLowerCase() : '';
    if (!['pdf', 'docx', 'png', 'jpg', 'jpeg', 'webp'].includes(ext)) continue;
    const stem = rawName.slice(0, rawName.length - (ext.length + 1));
    const isAnswer = /(?:教师答案版|答案版|答案表|答案|answer|key)\s*[)）]?$/i.test(stem);
    const isStudent = /(?:学生版|学生打印版|默写版|student)\s*[)）]?$/i.test(stem);
    const baseName = stem
      .replace(/[\s_-]*[(（]?(?:教师答案版|答案版|答案表|学生打印版|学生版|默写版|全册可编辑版|答案|student|answer|key)[)）]?$/gi, '')
      .replace(/[\s_-]+$/g, '')
      .trim() || stem;

    const entry = groups.get(baseName) || { baseName, student: null, answer: null, docx: null };
    if (ext === 'docx') {
      entry.docx = f;
    } else if (isAnswer) {
      entry.answer = f;
    } else if (isStudent || !entry.student) {
      entry.student = f;
    } else if (!entry.answer) {
      entry.answer = f;
    }
    groups.set(baseName, entry);
  }
  return [...groups.values()];
}

function renderClozeLineHtml(text, mode) {
  const raw = String(text || '');
  let out = '';
  let last = 0;
  for (const m of raw.matchAll(CLOZE_RE)) {
    out += escapeHtml(raw.slice(last, m.index));
    const ans = m[1].trim();
    if (mode === 'answer') {
      out += `<span class="sp-ans-blank">${escapeHtml(ans)}</span>`;
    } else {
      const ch = Math.max(8, Math.min(28, Math.round(ans.length * 1.15)));
      out += `<span class="sp-blank" style="min-width:${ch}ch">&nbsp;</span>`;
    }
    last = m.index + m[0].length;
  }
  out += escapeHtml(raw.slice(last));
  return out;
}

function renderSingleVocabSheetHtml(sheet, { mode, shuffle, rng }) {
  const payload = sheet?.payload || {};
  const sections = Array.isArray(payload.sections) ? payload.sections : [];
  const totalItems = sections.reduce((sum, s) => sum + (s.items?.length || 0), 0);
  const headerTitle = payload.header_title || sheet.series || sheet.category || '词汇默写';
  const unitTitle = payload.unit_title || sheet.title || '词汇专项测试';
  const modeSuffix = mode === 'answer' ? '教师答案版' : (shuffle ? '学生默写版 · 乱序' : '学生默写版');
  const density = totalItems > 66 ? 'dense' : totalItems > 44 ? 'compact' : 'normal';

  const infoBar = mode === 'answer'
    ? `<div class="sp-info"><span>共 <b>${totalItems}</b> 题</span><span><b>教师标准答案对照版</b></span></div>`
    : `<div class="sp-info"><span>姓名：__________________</span><span>日期：____年____月____日</span><span>得分：______ / ${totalItems}</span><span>用时：________</span></div>`;

  const secHtml = sections.map((sec) => {
    const items = shuffle ? shuffleArray(sec.items || [], rng) : [...(sec.items || [])];
    const secHead = sec.title ? `<div class="sp-sec-title">${escapeHtml(sec.title)}</div>` : '';
    const useSingle = sec.show_abbr || payload.columns === 1 || items.length < 10;

    if (sec.show_abbr) {
      const rows = items.map((it, idx) => (
        `<tr>`
        + `<td class="c-num">${idx + 1}</td>`
        + `<td class="c-zh">${escapeHtml(it.zh)}</td>`
        + `<td class="c-en">${mode === 'answer' ? `<b>${escapeHtml(it.en)}</b>` : ''}</td>`
        + `<td class="c-abbr">${mode === 'answer' ? escapeHtml(it.abbr || '') : ''}</td>`
        + `</tr>`
      )).join('');
      return `${secHead}<table class="sp-tbl is-abbr"><thead><tr><th style="width:9%">序号</th><th style="width:24%">中文</th><th style="width:41%">英文完整拼写</th><th style="width:26%">常用缩写</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    if (useSingle) {
      const rows = items.map((it, idx) => (
        `<tr>`
        + `<td class="c-num">${idx + 1}</td>`
        + `<td class="c-en">${mode === 'answer' ? `<b>${escapeHtml(it.en)}</b>` : ''}</td>`
        + `<td class="c-pos">${escapeHtml(it.pos || '')}</td>`
        + `<td class="c-zh">${escapeHtml(it.zh)}</td>`
        + `</tr>`
      )).join('');
      return `${secHead}<table class="sp-tbl is-one"><thead><tr><th style="width:8%">序号</th><th style="width:34%">英文默写</th><th style="width:12%">词性</th><th style="width:46%">中文释义</th></tr></thead><tbody>${rows}</tbody></table>`;
    }

    // Standard 2-column A4 dictation table (left 1..half, right half+1..N)
    const half = Math.ceil(items.length / 2);
    const rows = [];
    for (let i = 0; i < half; i++) {
      const left = items[i];
      const right = items[i + half];
      rows.push(
        `<tr>`
        + `<td class="c-num">${i + 1}</td>`
        + `<td class="c-en">${mode === 'answer' ? `<b>${escapeHtml(left.en)}</b>` : ''}</td>`
        + `<td class="c-pos">${escapeHtml(left.pos || '')}</td>`
        + `<td class="c-zh">${escapeHtml(left.zh)}</td>`
        + (right
          ? `<td class="c-num c-mid">${i + half + 1}</td>`
            + `<td class="c-en">${mode === 'answer' ? `<b>${escapeHtml(right.en)}</b>` : ''}</td>`
            + `<td class="c-pos">${escapeHtml(right.pos || '')}</td>`
            + `<td class="c-zh">${escapeHtml(right.zh)}</td>`
          : `<td class="c-num c-mid"></td><td class="c-en"></td><td class="c-pos"></td><td class="c-zh"></td>`)
        + `</tr>`
      );
    }
    return (
      `${secHead}<table class="sp-tbl is-two">`
      + `<thead><tr>`
      + `<th style="width:5.5%">序号</th><th style="width:18.5%">英文默写</th><th style="width:6.5%">词性</th><th style="width:19.5%">中文释义</th>`
      + `<th class="c-mid" style="width:5.5%">序号</th><th style="width:18.5%">英文默写</th><th style="width:6.5%">词性</th><th style="width:19.5%">中文释义</th>`
      + `</tr></thead><tbody>${rows.join('')}</tbody></table>`
    );
  }).join('');

  return (
    `<section class="sp-page is-${density}">`
    + `<header class="sp-head">`
    + (headerTitle && headerTitle !== unitTitle ? `<div class="sp-series">${escapeHtml(headerTitle)}</div>` : '')
    + `<h1>${escapeHtml(unitTitle)} <span class="sp-mode-tag">(${escapeHtml(modeSuffix)})</span></h1>`
    + infoBar
    + `</header>`
    + secHtml
    + `</section>`
  );
}

function renderSingleClozeSheetHtml(sheet, { mode }) {
  const payload = sheet?.payload || {};
  const blocks = Array.isArray(payload.blocks) ? payload.blocks : [];
  const headerTitle = payload.header_title || sheet.title || '专项挖空默写卷';
  const modeSuffix = mode === 'answer' ? '教师答案版' : '学生默写版';
  const infoBar = mode === 'answer'
    ? `<div class="sp-info"><span>共 <b>${sheet.item_count || 0}</b> 空</span><span><b>教师标准答案对照版</b></span></div>`
    : `<div class="sp-info"><span>姓名：__________________</span><span>日期：____年____月____日</span><span>得分：______ / ${sheet.item_count || 100}</span></div>`;

  const blocksHtml = blocks.map((blk) => {
    const titleHtml = blk.title ? `<div class="sp-blk-head">${escapeHtml(blk.title)}</div>` : '';
    const linesHtml = (blk.lines || []).map((ln) => (
      `<div class="sp-cloze-row">`
      + (ln.label ? `<span class="sp-cloze-lbl">${escapeHtml(ln.label)}</span>` : '')
      + `<span class="sp-cloze-txt">${renderClozeLineHtml(ln.text, mode)}</span>`
      + (ln.tip ? `<span class="sp-cloze-tip">${escapeHtml(ln.tip)}</span>` : '')
      + `</div>`
    )).join('');
    return `<div class="sp-cloze-blk">${titleHtml}<div class="sp-cloze-body">${linesHtml}</div></div>`;
  }).join('');

  return (
    `<section class="sp-page is-cloze">`
    + `<header class="sp-head">`
    + `<h1>${escapeHtml(headerTitle)} <span class="sp-mode-tag">(${escapeHtml(modeSuffix)})</span></h1>`
    + infoBar
    + `</header>`
    + blocksHtml
    + `</section>`
  );
}

export function buildSupplementPrintHtml(sheets, opts = {}) {
  const list = Array.isArray(sheets) ? sheets : [sheets];
  const mode = opts.mode === 'answer' ? 'answer' : 'student';
  const shuffle = Boolean(opts.shuffle);
  const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;

  const pagesHtml = list
    .filter(Boolean)
    .map((sheet) => (sheet.kind === 'cloze_sheet'
      ? renderSingleClozeSheetHtml(sheet, { mode })
      : renderSingleVocabSheetHtml(sheet, { mode, shuffle, rng })))
    .join('');

  const docTitle = list.length === 1
    ? `${list[0].title || '抽查卷'} (${mode === 'answer' ? '教师答案版' : '学生版'})`
    : `批量打印抽查卷 (${list.length} 份)`;

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${escapeHtml(docTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 9mm 11mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif;
    color: #111111;
    background: #ffffff;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sp-page + .sp-page { page-break-before: always; break-before: page; }
  .sp-head {
    text-align: center;
    border-bottom: 1.6pt solid #111111;
    padding-bottom: 5pt;
    margin-bottom: 7pt;
  }
  .sp-series {
    font-size: 9pt;
    color: #444444;
    letter-spacing: 0.04em;
    margin-bottom: 2pt;
  }
  .sp-head h1 {
    font-size: 14pt;
    font-weight: 700;
    color: #111111;
    margin-bottom: 5pt;
  }
  .sp-mode-tag { font-size: 10.5pt; font-weight: 500; color: #333333; }
  .sp-info {
    display: flex;
    justify-content: space-between;
    gap: 10pt;
    font-size: 9pt;
    color: #222222;
    padding: 0 2pt;
  }
  .sp-sec-title {
    font-size: 10pt;
    font-weight: 700;
    margin: 7pt 0 4pt;
  }
  .sp-tbl {
    width: 100%;
    border-collapse: collapse;
    border: 1.1pt solid #111111;
    table-layout: fixed;
    margin-bottom: 6pt;
  }
  .sp-tbl th, .sp-tbl td {
    border: 0.6pt solid #222222;
    padding: 3.5pt 4pt;
    vertical-align: middle;
    word-break: break-word;
  }
  .sp-tbl th {
    background: #f2f2f2;
    font-weight: 700;
    font-size: 8.8pt;
    text-align: center;
  }
  .sp-tbl td { font-size: 8.8pt; line-height: 1.25; }
  .sp-tbl .c-num { text-align: center; font-variant-numeric: tabular-nums; color: #333333; }
  .sp-tbl .c-pos { text-align: center; font-style: italic; color: #333333; font-size: 8.2pt; }
  .sp-tbl .c-en { font-family: "Helvetica Neue", Arial, sans-serif; font-size: 9.2pt; }
  .sp-tbl .c-mid { border-left: 1.2pt solid #111111; }
  .sp-page.is-normal .sp-tbl tbody tr { height: 7.4mm; }
  .sp-page.is-compact .sp-tbl tbody tr { height: 6.3mm; }
  .sp-page.is-compact .sp-tbl td { font-size: 8.3pt; padding: 2.3pt 3.5pt; }
  .sp-page.is-dense .sp-tbl tbody tr { height: 5.3mm; }
  .sp-page.is-dense .sp-tbl td { font-size: 7.7pt; padding: 1.6pt 3pt; line-height: 1.15; }
  .sp-page.is-dense .sp-tbl th { font-size: 8pt; padding: 2.2pt 3pt; }
  .sp-tbl.is-abbr tbody tr, .sp-tbl.is-one tbody tr { height: 8.2mm; }

  .sp-cloze-blk {
    border: 0.9pt solid #222222;
    margin-bottom: 7pt;
  }
  .sp-blk-head {
    background: #f2f2f2;
    border-bottom: 0.8pt solid #222222;
    padding: 4pt 7pt;
    font-size: 9.8pt;
    font-weight: 700;
  }
  .sp-cloze-body { padding: 5pt 8pt; }
  .sp-cloze-row {
    font-size: 9.4pt;
    line-height: 1.75;
    padding: 2pt 0;
    border-bottom: 0.4pt dashed #d4d4d8;
  }
  .sp-cloze-row:last-child { border-bottom: none; }
  .sp-cloze-lbl {
    display: inline-block;
    font-weight: 700;
    background: #f4f4f5;
    padding: 0 4.5pt;
    margin-right: 5pt;
    font-size: 8.8pt;
  }
  .sp-cloze-tip { color: #555555; font-size: 8.4pt; margin-left: 4pt; }
  .sp-blank {
    display: inline-block;
    border-bottom: 0.9pt solid #111111;
    margin: 0 2pt;
    line-height: 1.1;
  }
  .sp-ans-blank {
    font-weight: 700;
    color: #b91c1c;
    border-bottom: 0.9pt solid #b91c1c;
    padding: 0 2pt;
  }
</style>
</head>
<body>${pagesHtml}</body>
</html>`;
}

export function isChoiceSheet(sheet) {
  const qs = sheet?.payload?.questions;
  if (!Array.isArray(qs) || qs.length === 0) return false;
  if (sheet?.payload?.quiz_mode === 'choice') return true;
  const first = qs[0];
  return Boolean(first && typeof first === 'object' && first.options && first.answer);
}

export function buildAnswerCopyText(sheet) {
  if (!sheet) return '';
  const lines = [`【${sheet.title || '参考答案'}】`];
  if (isChoiceSheet(sheet)) {
    const items = extractCheckItems(sheet);
    const groups = [];
    for (let i = 0; i < items.length; i += 5) {
      const slice = items.slice(i, i + 5);
      const start = String(slice[0].num).padStart(2, '0');
      const end = String(slice[slice.length - 1].num).padStart(2, '0');
      groups.push(`${start}-${end}: ${slice.map((it) => it.answer || '?').join('')}`);
    }
    if (groups.length) lines.push(groups.join(' ｜ '));
    lines.push('');
    for (const it of items) {
      const numStr = String(it.num).padStart(2, '0');
      const ansWord = it.en ? `${it.answer}) ${it.en}` : it.answer;
      lines.push(`${numStr}. ${ansWord}${it.zh ? ` — ${it.zh}` : ''}`);
    }
    return lines.join('\n').trim();
  }
  if (sheet.kind === 'vocab_sheet') {
    const sections = sheet.payload?.sections || [];
    for (const sec of sections) {
      if (sec.title) lines.push(`\n${sec.title}`);
      (sec.items || []).forEach((it, idx) => {
        const parts = [`${idx + 1}. ${it.en}`];
        if (it.abbr) parts.push(`(${it.abbr})`);
        if (it.pos) parts.push(it.pos);
        parts.push(it.zh);
        lines.push(parts.join(' '));
      });
    }
  } else if (sheet.kind === 'cloze_sheet') {
    for (const blk of sheet.payload?.blocks || []) {
      if (blk.title) lines.push(`\n${blk.title}`);
      (blk.lines || []).forEach((ln) => {
        const plain = String(ln.text || '').replace(CLOZE_RE, (_, a) => `【${a.trim()}】`);
        lines.push(ln.label ? `${ln.label}：${plain}` : plain);
      });
    }
  }
  return lines.join('\n').trim();
}

// ---------- Online Check & Redesigned Web Check Report ----------

export const CHECK_MODES = {
  dictation: { key: 'dictation', label: '默写检查', blankText: '未写' },
  oral: { key: 'oral', label: '口头抽查', blankText: '未背出' },
  retest: { key: 'retest', label: '错词重测', blankText: '未掌握' },
  choice: { key: 'choice', label: '选择题批改', blankText: '未选' },
};

export const REPORT_LAYOUTS = {
  full_focus: { key: 'full_focus', label: '错词置顶 + 完整明细' },
  wrong_only: { key: 'wrong_only', label: '仅错词精简卡' },
  table_only: { key: 'table_only', label: '仅完整对照表' },
};

export function formatLocalDateISO(date = new Date()) {
  const d = date instanceof Date && !Number.isNaN(date.getTime()) ? date : new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function extractCheckItems(sheet) {
  if (!sheet) return [];
  const items = [];
  if (isChoiceSheet(sheet)) {
    const qs = Array.isArray(sheet.payload?.questions) ? sheet.payload.questions : [];
    qs.forEach((q, idx) => {
      const rawOpts = q?.options && typeof q.options === 'object' ? q.options : {};
      const options = {};
      const optionKeys = [];
      for (const k of ['A', 'B', 'C', 'D', 'E', 'F']) {
        const v = rawOpts[k] ?? rawOpts[k.toLowerCase()];
        if (v != null && String(v).trim() !== '') {
          options[k] = String(v).trim();
          optionKeys.push(k);
        }
      }
      const answer = String(q?.answer || '').trim().toUpperCase();
      const word = String(q?.word || options[answer] || '').trim();
      items.push({
        num: Number(q?.num) || idx + 1,
        en: word,
        pos: String(q?.pos || '').trim(),
        zh: String(q?.zh || '').trim(),
        abbr: '',
        show_abbr: false,
        stem: String(q?.stem || '').trim(),
        options,
        optionKeys: optionKeys.length ? optionKeys : ['A', 'B', 'C', 'D'],
        answer,
        isChoice: true,
      });
    });
    return items;
  }
  if (sheet.kind === 'vocab_sheet') {
    let num = 1;
    const sections = Array.isArray(sheet.payload?.sections) ? sheet.payload.sections : [];
    sections.forEach((sec, sectionIndex) => {
      const showAbbr = Boolean(sec?.show_abbr);
      for (const it of sec?.items || []) {
        items.push({
          num: num++,
          sectionIndex,
          sectionTitle: String(sec?.title || '').trim(),
          en: String(it?.en || '').trim(),
          pos: String(it?.pos || '').trim(),
          zh: String(it?.zh || '').trim(),
          abbr: String(it?.abbr || '').trim(),
          show_abbr: showAbbr,
        });
      }
    });
    return items;
  }
  if (sheet.kind === 'cloze_sheet') {
    let num = 1;
    const blocks = Array.isArray(sheet.payload?.blocks) ? sheet.payload.blocks : [];
    blocks.forEach((blk, blockIndex) => {
      const blockTitle = String(blk?.title || '').trim();
      (blk?.lines || []).forEach((ln, lineIndex) => {
        const raw = String(ln?.text || '');
        const lineLabel = String(ln?.label || '').trim();
        for (const m of raw.matchAll(CLOZE_RE)) {
          const ans = m[1].trim();
          const before = raw.slice(Math.max(0, m.index - 24), m.index).replace(CLOZE_RE, '$1').trim();
          const after = raw.slice(m.index + m[0].length, m.index + m[0].length + 24).replace(CLOZE_RE, '$1').trim();
          const ctxParts = [lineLabel, blockTitle].filter(Boolean);
          const snippet = `${before ? `…${before} ` : ''}[____]${after ? ` ${after}…` : ''}`;
          items.push({
            num: num++,
            blockIndex,
            blockTitle,
            lineIndex,
            lineLabel,
            en: ans,
            pos: '',
            zh: ctxParts.length ? `${ctxParts[0]} · ${snippet}` : snippet,
            abbr: '',
            show_abbr: false,
          });
        }
      });
    });
    return items;
  }
  return items;
}

export function gradeChoiceSelection(item, choiceLetter) {
  const choice = String(choiceLetter || '').trim().toUpperCase();
  if (!choice) {
    return { status: 'pending', studentChoice: '', studentInput: '' };
  }
  const answer = String(item?.answer || '').trim().toUpperCase();
  if (answer && choice === answer) {
    return { status: 'correct', studentChoice: choice, studentInput: '' };
  }
  const optWord = String(item?.options?.[choice] || '').trim();
  return {
    status: 'wrong',
    studentChoice: choice,
    studentInput: optWord ? `${choice}) ${optWord}` : choice,
  };
}

export function parseQuickChoiceInput(rawInput, itemsOrCount = 20) {
  const text = String(rawInput || '').trim();
  const maxNum = Array.isArray(itemsOrCount) ? itemsOrCount.length : Math.max(0, Number(itemsOrCount) || 0);
  const entries = [];
  const ignored = [];
  if (!text || !maxNum) return { entries, ignored };

  // Targeted mode when input includes digits (e.g. "5:C 8:C 14:C" or "5C, 8C")
  if (/\d/.test(text)) {
    const seen = new Map();
    const chunks = text.replace(/\r\n?/g, '\n').split(/[\n,;；、，\s]+/).filter(Boolean);
    for (const tok of chunks) {
      const m = /^#?(\d+)\s*[:：=]?\s*([A-Fa-f_?-])$/.exec(tok);
      if (!m) {
        ignored.push(tok);
        continue;
      }
      const num = Number(m[1]);
      const rawCh = m[2].toUpperCase();
      if (!Number.isInteger(num) || num < 1 || num > maxNum) {
        ignored.push(tok);
        continue;
      }
      seen.set(num, /^[A-F]$/.test(rawCh) ? rawCh : '');
    }
    for (const [num, choice] of [...seen.entries()].sort((a, b) => a[0] - b[0])) {
      entries.push({ num, choice });
    }
    return { entries, ignored };
  }

  // Sequential letters mode (e.g. "CCDBC ADCCC DDBCC AABCD")
  const letters = [];
  for (const ch of text) {
    if (/[\s,;；、，|/\-]/.test(ch)) continue;
    const up = ch.toUpperCase();
    if (/^[A-F]$/.test(up)) {
      letters.push(up);
    } else if (up === '_' || up === '?') {
      letters.push('');
    } else {
      ignored.push(ch);
    }
  }
  for (let i = 0; i < letters.length; i++) {
    if (i + 1 > maxNum) {
      ignored.push(`#${i + 1}:${letters[i]}`);
      continue;
    }
    entries.push({ num: i + 1, choice: letters[i] });
  }
  return { entries, ignored };
}

const BLANK_SENTINELS = new Set(['空白', '（空白）', '(空白)', 'blank', '-', '未写', '未背出']);

export function parseQuickWrongInput(rawInput, maxNum = 9999) {
  const text = String(rawInput || '').trim();
  const entries = [];
  const ignored = [];
  if (!text) return { entries, ignored };

  // Split by newlines, semicolons, Chinese commas/dunhao, commas before a number, whitespace before `num:`, or whitespace before standalone integer/range tokens
  const rawChunks = text
    .replace(/\r\n?/g, '\n')
    .split(/[\n;；、，]+|,(?=\s*#?\d+)|\s+(?=#?\d+\s*[:：])|\s+(?=#?\d+(?:\s*[-~～]\s*#?\d+)?(?:[\s,;；、，]|$))/)
    .map((s) => s.trim())
    .filter(Boolean);

  const seen = new Map();
  const pushEntry = (num, studentInput = '') => {
    if (!Number.isInteger(num) || num < 1 || num > maxNum) {
      ignored.push(String(num));
      return;
    }
    const cleanVal = BLANK_SENTINELS.has(studentInput.trim().toLowerCase()) || BLANK_SENTINELS.has(studentInput.trim())
      ? ''
      : studentInput.trim();
    seen.set(num, cleanVal);
  };

  for (const chunk of rawChunks) {
    // Check `num:wrong spelling` (preserve spaces inside English phrases like `6:switch off`)
    const kv = /^#?(\d+)\s*[:：]\s*(.*)$/.exec(chunk);
    if (kv) {
      pushEntry(Number(kv[1]), kv[2] || '');
      continue;
    }
    // Otherwise allow space-separated numbers or ranges like `7 8 17-19 25`
    const tokens = chunk.split(/\s+/).filter(Boolean);
    for (const tok of tokens) {
      const rangeM = /^#?(\d+)\s*[-~～]\s*#?(\d+)$/.exec(tok);
      if (rangeM) {
        const a = Number(rangeM[1]);
        const b = Number(rangeM[2]);
        if (a <= b && b - a <= 200) {
          for (let n = a; n <= b; n++) pushEntry(n, '');
        } else {
          ignored.push(tok);
        }
        continue;
      }
      const numM = /^#?(\d+)$/.exec(tok);
      if (numM) {
        pushEntry(Number(numM[1]), '');
        continue;
      }
      const inlineKv = /^#?(\d+)[:：](.+)$/.exec(tok);
      if (inlineKv) {
        pushEntry(Number(inlineKv[1]), inlineKv[2]);
        continue;
      }
      ignored.push(tok);
    }
  }

  for (const [num, studentInput] of [...seen.entries()].sort((a, b) => a[0] - b[0])) {
    entries.push({ num, studentInput });
  }
  return { entries, ignored };
}

export function summarizeCheckSession(items, marks = {}, opts = {}) {
  const list = Array.isArray(items) ? items : [];
  const defaultStatus = opts.defaultStatus === 'pending' ? 'pending' : 'correct';
  const getMark = (num) => {
    if (marks instanceof Map) return marks.get(num) || null;
    return marks && typeof marks === 'object' ? (marks[num] || marks[String(num)] || null) : null;
  };

  let correctCount = 0;
  let wrongCount = 0;
  let pendingCount = 0;
  const gradedItems = [];
  const wrongItems = [];

  for (const it of list) {
    const m = getMark(it.num);
    const status = (m?.status === 'correct' || m?.status === 'wrong' || m?.status === 'pending')
      ? m.status
      : defaultStatus;
    const studentInput = String(m?.studentInput || '').trim();
    const studentChoice = String(m?.studentChoice || '').trim().toUpperCase();
    if (status === 'correct') correctCount++;
    else if (status === 'wrong') wrongCount++;
    else pendingCount++;
    const enriched = { ...it, status, studentInput, studentChoice };
    gradedItems.push(enriched);
    if (status === 'wrong') wrongItems.push(enriched);
  }

  const total = list.length;
  const checkedCount = correctCount + wrongCount;
  const denom = checkedCount > 0 ? checkedCount : total;
  const accuracyPct = denom > 0 ? Math.round((correctCount / denom) * 1000) / 10 : 0;
  const accuracyText = Number.isInteger(accuracyPct) ? `${accuracyPct}%` : `${accuracyPct.toFixed(1)}%`;

  return {
    total,
    checkedCount,
    correctCount,
    wrongCount,
    pendingCount,
    accuracyPct,
    accuracyText,
    gradedItems,
    wrongItems,
  };
}

export function buildWrongRetestSheet(sheet, wrongItems, studentName = '') {
  const list = Array.isArray(wrongItems) ? wrongItems : [];
  const stu = String(studentName || '').trim();
  const baseTitle = String(sheet?.title || '抽查卷').trim();
  const retestTitle = `${stu ? `${stu} · ` : ''}${baseTitle} 错词重测`;

  if (sheet?.kind === 'cloze_sheet') {
    const wrongLineSet = new Set(list.map((it) => `${it.blockIndex}:${it.lineIndex}`));
    const blocks = [];
    (sheet.payload?.blocks || []).forEach((blk, bIdx) => {
      const keptLines = (blk.lines || []).filter((_, lIdx) => wrongLineSet.has(`${bIdx}:${lIdx}`));
      if (keptLines.length) blocks.push({ title: blk.title || '', lines: keptLines });
    });
    if (blocks.length) {
      return {
        ...sheet,
        title: retestTitle,
        kind: 'cloze_sheet',
        item_count: list.length,
        payload: {
          header_title: retestTitle,
          subject: sheet.payload?.subject || sheet.series || sheet.category || '',
          blocks,
        },
      };
    }
  }

  const showAbbr = list.some((it) => it.show_abbr || it.abbr);
  return {
    title: retestTitle,
    category: sheet?.category || '专项抽查',
    series: sheet?.series || '',
    kind: 'vocab_sheet',
    item_count: list.length,
    payload: {
      header_title: sheet?.payload?.header_title || sheet?.series || '错词巩固重测',
      unit_title: retestTitle,
      columns: list.length >= 10 && !showAbbr ? 2 : 1,
      sections: [
        {
          title: '',
          show_abbr: showAbbr,
          items: list.map((it) => {
            const row = { en: it.en, pos: it.pos || '', zh: it.zh };
            if (it.abbr) row.abbr = it.abbr;
            return row;
          }),
        },
      ],
    },
  };
}

export function buildCheckReportModel(sheet, session = {}) {
  const items = Array.isArray(session.items) ? session.items : extractCheckItems(sheet);
  const isChoice = isChoiceSheet(sheet) || items.some((it) => it?.isChoice);
  const summary = summarizeCheckSession(items, session.marks || {}, {
    defaultStatus: session.defaultStatus || (isChoice ? 'pending' : 'correct'),
  });
  const modeDef = CHECK_MODES[session.checkMode] || (isChoice ? CHECK_MODES.choice : CHECK_MODES.dictation);
  const layoutDef = REPORT_LAYOUTS[session.layout] || REPORT_LAYOUTS.full_focus;
  const studentName = String(session.studentName || '').trim();
  const dateStr = String(session.dateStr || '').trim() || formatLocalDateISO();
  const series = String((isChoice && sheet?.payload?.header_title) || sheet?.series || sheet?.category || '').trim();
  const rawTitle = String(sheet?.title || sheet?.payload?.unit_title || '词汇抽查').trim();
  const unitTitle = isChoice && sheet?.payload?.unit_title
    ? String(sheet.payload.unit_title).trim()
    : (series && rawTitle.startsWith(`${series} · `)
      ? rawTitle.slice(series.length + 3).trim()
      : rawTitle);
  const kind = isChoice ? 'choice_sheet' : (sheet?.kind === 'cloze_sheet' ? 'cloze_sheet' : 'vocab_sheet');

  let clozeBlocks = [];
  if (kind === 'cloze_sheet') {
    const byNum = new Map(summary.gradedItems.map((it) => [it.num, it]));
    let num = 1;
    clozeBlocks = (sheet?.payload?.blocks || []).map((blk) => ({
      title: String(blk?.title || '').trim(),
      lines: (blk?.lines || []).map((ln) => {
        const raw = String(ln?.text || '');
        const segments = [];
        let last = 0;
        for (const m of raw.matchAll(CLOZE_RE)) {
          if (m.index > last) segments.push({ type: 'text', text: raw.slice(last, m.index) });
          const g = byNum.get(num) || { num, en: m[1].trim(), status: 'correct', studentInput: '' };
          segments.push({
            type: 'blank',
            num: g.num,
            en: g.en,
            status: g.status,
            studentInput: g.studentInput,
          });
          num++;
          last = m.index + m[0].length;
        }
        if (last < raw.length) segments.push({ type: 'text', text: raw.slice(last) });
        return {
          label: String(ln?.label || '').trim(),
          tip: String(ln?.tip || '').trim(),
          segments,
        };
      }),
    }));
  }

  const safePart = (s) => String(s || '').replace(/[\\/:*?"<>|\s]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '');
  const reportSuffix = kind === 'choice_sheet' ? '批改报告' : '检查报告';
  const filenameBase = [safePart(studentName || '学员'), safePart(rawTitle), reportSuffix].filter(Boolean).join('_').slice(0, 100);

  return {
    title: rawTitle,
    unitTitle,
    series,
    kind,
    studentName,
    dateStr,
    checkMode: modeDef.key,
    checkModeLabel: modeDef.label,
    blankLabel: modeDef.blankText,
    layout: layoutDef.key,
    layoutLabel: layoutDef.label,
    summary,
    items: summary.gradedItems,
    wrongItems: summary.wrongItems,
    clozeBlocks,
    filenameBase,
  };
}

export function buildCheckReportCopyText(sheet, session = {}) {
  const m = buildCheckReportModel(sheet, session);
  const { summary } = m;
  const stuPrefix = m.studentName ? `【${m.studentName}】` : '';
  const unitWord = m.kind === 'cloze_sheet' ? '空' : (m.kind === 'choice_sheet' ? '题' : '词');
  const scorePart = summary.pendingCount > 0
    ? `已检 ${summary.checkedCount}/${summary.total} ${unitWord}，正确 ${summary.correctCount}（正确率 ${summary.accuracyText}）`
    : `${summary.correctCount} / ${summary.total}（正确率 ${summary.accuracyText}）`;

  const lines = [
    `${stuPrefix}${m.title}（${m.checkModeLabel}）`,
    `日期：${m.dateStr} ｜ 成绩：${scorePart}`,
  ];

  if (m.wrongItems.length === 0) {
    lines.push(summary.pendingCount > 0 ? '\n当前已检查部分全部正确。' : `\n全部掌握，零错${unitWord}！`);
    return lines.join('\n');
  }

  lines.push(`\n需巩固错${unitWord}（${m.wrongItems.length} ${unitWord}）：`);
  m.wrongItems.forEach((it, idx) => {
    if (m.kind === 'choice_sheet') {
      const numStr = String(it.num).padStart(2, '0');
      const ansText = it.answer ? `${it.answer}) ${it.en}` : it.en;
      const wrongNote = it.studentInput ? ` — 选：${it.studentInput}` : '';
      lines.push(`${idx + 1}. #${numStr} ${ansText}${it.zh ? `（${it.zh}）` : ''}${wrongNote}`);
      return;
    }
    const meta = [it.pos, it.zh].filter(Boolean).join(' ');
    const ansText = it.abbr ? `${it.en} (${it.abbr})` : it.en;
    const wrongNote = it.studentInput ? ` — 误写：${it.studentInput}` : '';
    lines.push(`${idx + 1}. #${it.num} ${ansText}${meta ? `（${meta}）` : ''}${wrongNote}`);
  });
  return lines.join('\n');
}

function renderReportClozeSegmentsHtml(segments) {
  return segments.map((seg) => {
    if (seg.type === 'text') return escapeHtml(seg.text);
    if (seg.status === 'wrong') {
      const wrongPart = seg.studentInput
        ? `<del class="rp-c-del">${escapeHtml(seg.studentInput)}</del>`
        : '';
      return `<span class="rp-c-tok is-wrong"><sup>#${seg.num}</sup>${wrongPart}<strong class="rp-c-fix">${escapeHtml(seg.en)}</strong></span>`;
    }
    if (seg.status === 'pending') {
      return `<span class="rp-c-tok is-pending"><sup>#${seg.num}</sup>${escapeHtml(seg.en)}</span>`;
    }
    return `<span class="rp-c-tok is-ok"><sup>#${seg.num}</sup>${escapeHtml(seg.en)}</span>`;
  }).join('');
}

export function buildCheckReportInnerHtml(model) {
  const m = model;
  const { summary } = m;
  const isChoice = m.kind === 'choice_sheet';
  const unitWord = m.kind === 'cloze_sheet' ? '空' : (isChoice ? '题' : '词');
  const accTone = summary.accuracyPct >= 90 ? 'good' : summary.accuracyPct >= 75 ? 'mid' : 'low';
  const pctWidth = Math.max(0, Math.min(100, summary.accuracyPct));
  const stuDisplay = m.studentName || '未填写姓名';
  const scoreDenom = summary.pendingCount > 0 ? summary.checkedCount : summary.total;
  const scoreSub = summary.pendingCount > 0
    ? `已检 ${summary.checkedCount}/${summary.total} ${unitWord} · 错 ${summary.wrongCount}`
    : (summary.wrongCount > 0 ? `正确率 ${summary.accuracyText} · 错 ${summary.wrongCount} ${unitWord}` : `正确率 ${summary.accuracyText} · 全对`);

  const headHtml = `
    <header class="rp-head">
      <div class="rp-head-left">
        <div class="rp-eyebrow">
          ${m.series ? `<span>${escapeHtml(m.series)}</span><span class="rp-sep">/</span>` : ''}
          <span>${escapeHtml(m.checkModeLabel)}</span>
        </div>
        <h1 class="rp-title">${escapeHtml(m.unitTitle || m.title)}</h1>
        <div class="rp-meta">
          <span>学员 <strong>${escapeHtml(stuDisplay)}</strong></span>
          <span class="rp-dot">·</span>
          <span>${escapeHtml(m.dateStr)}</span>
        </div>
      </div>
      <div class="rp-score-box is-${accTone}">
        <div class="rp-score-num"><b>${summary.correctCount}</b><span>/ ${scoreDenom}</span></div>
        <div class="rp-score-sub">${escapeHtml(scoreSub)}</div>
        <div class="rp-bar"><i style="width:${pctWidth}%"></i></div>
      </div>
    </header>
  `;

  let focusHtml = '';
  if (m.layout !== 'table_only') {
    if (m.wrongItems.length > 0) {
      const singleCol = m.wrongItems.length <= 3 || m.kind === 'cloze_sheet';
      const renderWrongRow = (it) => {
        const wrongRight = it.studentInput
          ? `<span class="rp-w-right"><del class="rp-w-del">${escapeHtml(it.studentInput)}</del></span>`
          : '';
        const ansDisplay = isChoice
          ? (it.answer ? `${it.answer}) ${it.en}` : it.en)
          : (it.abbr ? `${it.en} (${it.abbr})` : it.en);
        const numLabel = isChoice ? `${String(it.num).padStart(2, '0')}.` : `${it.num}.`;
        return (
          `<div class="rp-w-item">`
          + `<div class="rp-w-main">`
          + `<span class="rp-w-num">${numLabel}</span>`
          + `<strong class="rp-w-en">${escapeHtml(ansDisplay)}</strong>`
          + wrongRight
          + `</div>`
          + `<div class="rp-w-zh">${!isChoice && it.pos ? `<em>${escapeHtml(it.pos)}</em>` : ''}${escapeHtml(it.zh)}</div>`
          + `</div>`
        );
      };
      let listHtml = '';
      if (singleCol) {
        listHtml = `<div class="rp-w-cols is-one"><div class="rp-w-col">${m.wrongItems.map(renderWrongRow).join('')}</div></div>`;
      } else {
        const wHalf = Math.ceil(m.wrongItems.length / 2);
        listHtml = `<div class="rp-w-cols"><div class="rp-w-col">${m.wrongItems.slice(0, wHalf).map(renderWrongRow).join('')}</div><div class="rp-w-col">${m.wrongItems.slice(wHalf).map(renderWrongRow).join('')}</div></div>`;
      }
      focusHtml = (
        `<section class="rp-focus">`
        + `<div class="rp-sec-head"><span class="rp-sec-dot bad"></span><h2>待巩固错${unitWord}</h2><span class="rp-sec-cnt">${m.wrongItems.length} ${unitWord}</span></div>`
        + listHtml
        + `</section>`
      );
    } else if (summary.pendingCount === 0 && summary.total > 0) {
      focusHtml = `<section class="rp-perfect"><span>✓</span> 本次全部掌握，零错${unitWord}（${summary.correctCount} / ${summary.total}）</section>`;
    }
  }

  let detailHtml = '';
  if (m.layout !== 'wrong_only') {
    if (m.kind === 'cloze_sheet') {
      const blocksHtml = m.clozeBlocks.map((blk) => {
        const linesHtml = blk.lines.map((ln) => (
          `<div class="rp-cloze-line">`
          + (ln.label ? `<span class="rp-cloze-lbl">${escapeHtml(ln.label)}</span>` : '')
          + `<span class="rp-cloze-txt">${renderReportClozeSegmentsHtml(ln.segments)}</span>`
          + (ln.tip ? `<span class="rp-cloze-tip">${escapeHtml(ln.tip)}</span>` : '')
          + `</div>`
        )).join('');
        return `<div class="rp-cloze-blk">${blk.title ? `<div class="rp-cloze-bh">${escapeHtml(blk.title)}</div>` : ''}${linesHtml}</div>`;
      }).join('');
      detailHtml = (
        `<section class="rp-detail">`
        + `<div class="rp-sec-head"><span class="rp-sec-dot"></span><h2>核对明细</h2><span class="rp-sec-cnt">共 ${summary.total} 空</span></div>`
        + blocksHtml
        + `</section>`
      );
    } else if (isChoice) {
      const items = m.items;
      const half = Math.ceil(items.length / 2);
      const useSingle = items.length < 10;

      const renderChoiceRow = (it) => {
        const ansText = it.answer ? `${it.answer}) ${it.en}` : it.en;
        let ansCell = '';
        let markHtml = '';
        if (it.status === 'correct') {
          ansCell = `<span class="rp-t-ok">${escapeHtml(ansText)}</span>`;
          markHtml = '<span class="rp-mk ok">✓</span>';
        } else if (it.status === 'wrong') {
          const left = it.studentInput
            ? `<del class="rp-t-del">${escapeHtml(it.studentInput)}</del>`
            : '';
          ansCell = `${left}<strong class="rp-t-pill">${escapeHtml(ansText)}</strong>`;
          markHtml = '<span class="rp-mk bad">✗</span>';
        } else {
          ansCell = `<span class="rp-t-pend">${escapeHtml(ansText)}</span>`;
          markHtml = '<span class="rp-mk pend">—</span>';
        }
        return (
          `<tr class="is-${it.status}">`
          + `<td class="c-n">${String(it.num).padStart(2, '0')}</td>`
          + `<td class="c-ca">${ansCell}</td>`
          + `<td class="c-cz">${escapeHtml(it.zh)}</td>`
          + `<td class="c-m">${markHtml}</td>`
          + `</tr>`
        );
      };

      const renderChoiceTable = (list, padTo = 0) => {
        let rows = list.map(renderChoiceRow).join('');
        for (let i = list.length; i < padTo; i++) {
          rows += '<tr class="is-pad"><td colspan="4">&nbsp;</td></tr>';
        }
        return (
          `<table class="rp-tbl is-choice">`
          + `<thead><tr><th class="c-n" scope="col">#</th><th class="c-ca" scope="col">作答与订正</th><th class="c-cz" scope="col">正解词义</th><th class="c-m" scope="col">批</th></tr></thead>`
          + `<tbody>${rows}</tbody></table>`
        );
      };

      const tablesHtml = useSingle
        ? `<div class="rp-cols is-one">${renderChoiceTable(items)}</div>`
        : `<div class="rp-cols"><div class="rp-col">${renderChoiceTable(items.slice(0, half))}</div><div class="rp-col">${renderChoiceTable(items.slice(half), half)}</div></div>`;

      detailHtml = (
        `<section class="rp-detail is-normal">`
        + `<div class="rp-sec-head"><span class="rp-sec-dot"></span><h2>核对明细</h2><span class="rp-sec-cnt">共 ${summary.total} 题</span></div>`
        + tablesHtml
        + `</section>`
      );
    } else {
      const items = m.items;
      const half = Math.ceil(items.length / 2);
      const useSingle = items.length < 10;
      const density = half > 28 ? 'dense' : half > 21 ? 'compact' : 'normal';

      const renderRow = (it) => {
        const ansText = it.abbr ? `${it.en} (${it.abbr})` : it.en;
        let ansCell = '';
        let markHtml = '';
        if (it.status === 'correct') {
          ansCell = `<span class="rp-t-ok">${escapeHtml(ansText)}</span>`;
          markHtml = '<span class="rp-mk ok">✓</span>';
        } else if (it.status === 'wrong') {
          const left = it.studentInput
            ? `<del class="rp-t-del">${escapeHtml(it.studentInput)}</del>`
            : '';
          ansCell = `${left}<strong class="rp-t-fix">${escapeHtml(ansText)}</strong>`;
          markHtml = '<span class="rp-mk bad">✗</span>';
        } else {
          ansCell = `<span class="rp-t-pend">${escapeHtml(ansText)}</span>`;
          markHtml = '<span class="rp-mk pend">—</span>';
        }
        return (
          `<tr class="is-${it.status}">`
          + `<td class="c-n">${it.num}</td>`
          + `<td class="c-p">${escapeHtml(it.pos || '')}</td>`
          + `<td class="c-z">${escapeHtml(it.zh)}</td>`
          + `<td class="c-a">${ansCell}</td>`
          + `<td class="c-m">${markHtml}</td>`
          + `</tr>`
        );
      };

      const renderTable = (list, padTo = 0) => {
        let rows = list.map(renderRow).join('');
        for (let i = list.length; i < padTo; i++) {
          rows += '<tr class="is-pad"><td colspan="5">&nbsp;</td></tr>';
        }
        return (
          `<table class="rp-tbl">`
          + `<thead><tr><th class="c-n">#</th><th class="c-p">词性</th><th class="c-z">释义</th><th class="c-a">结果</th><th class="c-m"></th></tr></thead>`
          + `<tbody>${rows}</tbody></table>`
        );
      };

      const tablesHtml = useSingle
        ? `<div class="rp-cols is-one">${renderTable(items)}</div>`
        : `<div class="rp-cols"><div class="rp-col">${renderTable(items.slice(0, half))}</div><div class="rp-col">${renderTable(items.slice(half), half)}</div></div>`;

      detailHtml = (
        `<section class="rp-detail is-${density}">`
        + `<div class="rp-sec-head"><span class="rp-sec-dot"></span><h2>核对明细</h2><span class="rp-sec-cnt">共 ${summary.total} 词</span></div>`
        + tablesHtml
        + `</section>`
      );
    }
  }

  return `<article class="rp-sheet">${headHtml}${focusHtml}${detailHtml}</article>`;
}

export const CHECK_REPORT_CSS = `
  .rp-sheet {
    background: #ffffff;
    color: #18181b;
    padding: 20px 22px 18px;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif;
    line-height: 1.42;
  }
  .rp-head {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid #e4e4e7;
    margin-bottom: 14px;
    flex-wrap: wrap;
  }
  .rp-head-left { flex: 1 1 260px; min-width: 0; }
  .rp-eyebrow {
    display: flex; align-items: center; gap: 5px;
    font-size: 11.5px; font-weight: 550; color: #71717a;
    margin-bottom: 4px;
  }
  .rp-sep { color: #d4d4d8; }
  .rp-title {
    margin: 0 0 6px; font-size: 19px; font-weight: 700; letter-spacing: -0.02em;
    color: #18181b; line-height: 1.25;
  }
  .rp-meta { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 12.5px; color: #71717a; font-variant-numeric: tabular-nums; }
  .rp-meta strong { color: #18181b; font-weight: 650; }
  .rp-dot { color: #d4d4d8; }
  .rp-score-box {
    flex: none; min-width: 156px; text-align: right;
  }
  .rp-score-num { font-variant-numeric: tabular-nums; line-height: 1.05; }
  .rp-score-num b { font-size: 26px; font-weight: 700; letter-spacing: -0.03em; color: #18181b; }
  .rp-score-num span { font-size: 13.5px; font-weight: 500; color: #a1a1aa; margin-left: 3px; }
  .rp-score-sub { font-size: 11.5px; color: #71717a; margin-top: 3px; font-variant-numeric: tabular-nums; }
  .rp-bar { height: 3.5px; background: #f1f5f9; border-radius: 999px; margin-top: 7px; overflow: hidden; }
  .rp-bar i { display: block; height: 100%; border-radius: 999px; background: #16a34a; }
  .rp-score-box.is-mid .rp-bar i { background: #d97706; }
  .rp-score-box.is-low .rp-bar i { background: #dc2626; }

  .rp-sec-head { display: flex; align-items: center; gap: 6px; margin: 0 0 8px; }
  .rp-sec-head h2 { margin: 0; font-size: 12px; font-weight: 650; color: #52525b; letter-spacing: 0.02em; }
  .rp-sec-dot { width: 5px; height: 5px; border-radius: 50%; background: #a1a1aa; flex: none; }
  .rp-sec-dot.bad { background: #e11d48; }
  .rp-sec-cnt { font-size: 11.5px; color: #a1a1aa; font-variant-numeric: tabular-nums; }

  .rp-focus {
    background: #fff8f8; border: 1px solid #ffe4e6; border-radius: 12px;
    padding: 11px 14px; margin-bottom: 14px;
  }
  .rp-w-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 18px; }
  .rp-w-cols.is-one { grid-template-columns: minmax(0, 1fr); }
  .rp-w-col { display: flex; flex-direction: column; }
  .rp-w-item {
    padding: 6px 0; border-bottom: 1px solid #ffe4e6;
  }
  .rp-w-item:last-child { border-bottom: none; }
  .rp-w-main { display: flex; align-items: baseline; gap: 6px; flex-wrap: wrap; }
  .rp-w-num { font-size: 11px; font-weight: 650; color: #e11d48; font-variant-numeric: tabular-nums; min-width: 18px; }
  .rp-w-en { font-size: 13.5px; font-weight: 700; color: #18181b; }
  .rp-w-right { margin-left: auto; display: inline-flex; align-items: center; gap: 4px; font-size: 11.5px; }
  .rp-w-del { color: #be123c; text-decoration: line-through; }
  .rp-w-arr { color: #d4d4d8; }
  .rp-w-empty { font-size: 11px; color: #be123c; opacity: 0.85; }
  .rp-w-zh { font-size: 11.5px; color: #52525b; margin-top: 2px; padding-left: 24px; line-height: 1.35; }
  .rp-w-zh em { font-style: italic; color: #a1a1aa; margin-right: 4px; }

  .rp-perfect {
    background: #f0fdf4; border: 1px solid #dcfce7; color: #15803d;
    border-radius: 10px; padding: 9px 14px; font-size: 12.5px; font-weight: 600;
    margin-bottom: 14px; display: flex; align-items: center; gap: 6px;
  }

  .rp-cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; }
  .rp-cols.is-one { grid-template-columns: minmax(0, 1fr); }
  .rp-tbl {
    width: 100%; border-collapse: collapse; table-layout: fixed;
  }
  .rp-tbl th {
    color: #71717a; font-size: 10.5px; font-weight: 600;
    padding: 4px 4px 6px; border-bottom: 1px solid #e4e4e7; text-align: left;
  }
  .rp-tbl td {
    padding: 5px 4px; font-size: 11.2px; line-height: 1.3; vertical-align: middle;
    border-bottom: 1px solid #f4f4f5; word-break: break-word;
  }
  .rp-tbl tbody tr.is-wrong { background: #fff5f5; }
  .rp-tbl tbody tr.is-wrong td { border-bottom-color: #ffe4e6; }
  .rp-tbl tbody tr.is-pending { opacity: 0.6; }
  .rp-tbl .c-n { width: 28px; text-align: right; padding-right: 5px; color: #a1a1aa; font-size: 10.2px; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .rp-tbl .c-p { width: 34px; text-align: left; font-style: italic; color: #a1a1aa; font-size: 10px; white-space: nowrap; }
  .rp-tbl .c-z { width: 38%; color: #52525b; }
  .rp-tbl .c-a { color: #18181b; }
  .rp-tbl .c-ca { width: 52%; color: #18181b; }
  .rp-tbl .c-cz { color: #52525b; }
  .rp-tbl .c-m { width: 20px; text-align: center; }
  .rp-tbl.is-choice tbody tr.is-wrong .c-n { color: #e11d48; font-weight: 650; }
  .rp-t-ok { font-weight: 600; color: #18181b; }
  .rp-t-pend { color: #a1a1aa; }
  .rp-t-del { color: #be123c; text-decoration: line-through; margin-right: 5px; font-size: 10.5px; opacity: 0.85; }
  .rp-t-miss { color: #be123c; font-size: 10px; margin-right: 5px; opacity: 0.75; }
  .rp-t-fix { color: #be123c; font-weight: 700; }
  .rp-t-pill {
    display: inline-block; background: #dc2626; color: #ffffff;
    font-weight: 700; font-size: 10.5px; padding: 1px 6px; border-radius: 4px;
    line-height: 1.35; vertical-align: baseline;
  }
  .rp-mk { font-weight: 650; font-size: 11.5px; }
  .rp-mk.ok { color: #16a34a; }
  .rp-mk.bad { color: #e11d48; }
  .rp-mk.pend { color: #d4d4d8; }

  .rp-detail.is-compact .rp-tbl td { padding: 3.8px 4px; font-size: 10.6px; }
  .rp-detail.is-dense .rp-tbl td { padding: 2.8px 3.5px; font-size: 10px; line-height: 1.22; }

  .rp-cloze-blk { border: 1px solid #e4e4e7; border-radius: 10px; margin-bottom: 8px; }
  .rp-cloze-bh {
    background: #fafafa; border-bottom: 1px solid #e4e4e7; padding: 5px 10px;
    font-size: 12px; font-weight: 650; color: #27272a;
  }
  .rp-cloze-line {
    padding: 6px 10px; font-size: 12px; line-height: 1.72; border-bottom: 1px dashed #f4f4f5;
  }
  .rp-cloze-line:last-child { border-bottom: none; }
  .rp-cloze-lbl {
    display: inline-block; background: #f4f4f5; color: #3f3f46; font-weight: 650;
    font-size: 11px; border-radius: 5px; padding: 0 6px; margin-right: 6px;
  }
  .rp-cloze-tip { color: #71717a; font-size: 11px; margin-left: 4px; }
  .rp-c-tok { display: inline-flex; align-items: baseline; gap: 3px; padding: 0 5px; border-radius: 5px; margin: 0 1px; }
  .rp-c-tok sup { font-size: 9.5px; opacity: 0.65; }
  .rp-c-tok.is-ok { background: #f0fdf4; color: #15803d; font-weight: 650; }
  .rp-c-tok.is-wrong { background: #fff5f5; border: 1px solid #fecdd3; }
  .rp-c-tok.is-pending { background: #f4f4f5; color: #71717a; }
  .rp-c-del { color: #be123c; text-decoration: line-through; font-size: 11px; }
  .rp-c-blank { color: #be123c; font-size: 10.5px; opacity: 0.8; }
  .rp-c-fix { color: #be123c; font-weight: 700; }
`;

export function buildCheckReportHtml(sheet, session = {}) {
  const model = buildCheckReportModel(sheet, session);
  const inner = buildCheckReportInnerHtml(model);
  const titleText = `${model.studentName ? `${model.studentName} - ` : ''}${model.title} ${model.checkModeLabel}报告`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<title>${escapeHtml(titleText)}</title>
<style>
  @page { size: A4 portrait; margin: 8mm 10mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #ffffff;
    color: #0f172a;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  ${CHECK_REPORT_CSS}
  @media print {
    .rp-sheet { padding: 4px 2px; border-top-width: 2.5pt; }
    .rp-focus { break-inside: avoid; }
  }
</style>
</head>
<body>${inner}</body>
</html>`;
}
