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

export function buildAnswerCopyText(sheet) {
  if (!sheet) return '';
  const lines = [`【${sheet.title || '参考答案'}】`];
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
