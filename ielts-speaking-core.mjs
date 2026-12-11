// Pure logic for Wayon IELTS Speaking Topic Bank (资料 › 口语 & ielts-speaking.html).
// Zero DOM dependencies so every filter, formatter, validator, and print generator is unit-testable in Node.

export const PART1_CATEGORIES = [
  '必考基础',
  '日常生活',
  '兴趣休闲',
  '学习工作',
  '科技媒介',
  '地点环境',
  '人物社交',
];

export const PART2_CATEGORIES = [
  '人物',
  '地点',
  '事件经历',
  '物品与抽象',
];

export const STUDY_STATUS_META = {
  unseen: { key: 'unseen', label: '未看', short: '未看' },
  prepared: { key: 'prepared', label: '已备课', short: '已备' },
  mastered: { key: 'mastered', label: '已掌握', short: '掌握' },
};

export const SEASON_RE = /^([0-9]{4})-(01-04|05-08|09-12)$/;

export function formatSeasonLabel(season) {
  const m = SEASON_RE.exec(String(season || '').trim());
  if (!m) return String(season || '全部题季');
  const map = { '01-04': '1–4 月', '05-08': '5–8 月', '09-12': '9–12 月' };
  return `${m[1]} 年 ${map[m[2]] || m[2]}`;
}

export function extractSeasons(topics = []) {
  const set = new Set();
  for (const t of topics) {
    if (t?.season && SEASON_RE.test(t.season)) set.add(t.season);
    if (Array.isArray(t?.seasons)) {
      for (const s of t.seasons) {
        if (s && SEASON_RE.test(s)) set.add(s);
      }
    }
  }
  return [...set].sort((a, b) => b.localeCompare(a));
}

export function hasCustomContent(topic) {
  if (!topic) return false;
  if (String(topic.teaching_notes || '').trim()) return true;
  if (Array.isArray(topic.story_tags) && topic.story_tags.some((x) => String(x || '').trim())) return true;
  if (topic.custom_answers && typeof topic.custom_answers === 'object') {
    return Object.values(topic.custom_answers).some((v) => String(v || '').trim().length > 0);
  }
  return false;
}

export function topicMatchesSeason(topic, season) {
  if (!season || season === 'all') return true;
  if (topic?.season === season) return true;
  return Array.isArray(topic?.seasons) && topic.seasons.includes(season);
}

export function categoryListForPart(part, topics = []) {
  const counts = new Map();
  for (const t of topics) {
    if (part !== 'all' && t?.part !== part) continue;
    const cat = String(t?.category || '').trim();
    if (!cat) continue;
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  const orderedBase = part === 'part1'
    ? PART1_CATEGORIES
    : part === 'part2_3'
      ? PART2_CATEGORIES
      : [...PART2_CATEGORIES, ...PART1_CATEGORIES];
  const seen = new Set();
  const out = [];
  for (const cat of orderedBase) {
    const count = counts.get(cat) || 0;
    if (count > 0) {
      out.push({ name: cat, count });
      seen.add(cat);
    }
  }
  for (const [cat, count] of counts.entries()) {
    if (!seen.has(cat)) out.push({ name: cat, count });
  }
  return out;
}

export function collectStoryTags(topics = []) {
  const counts = new Map();
  for (const t of topics) {
    if (!Array.isArray(t?.story_tags)) continue;
    for (const raw of t.story_tags) {
      const tag = String(raw || '').trim();
      if (!tag) continue;
      counts.set(tag, (counts.get(tag) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag, 'zh'));
}

export function buildSearchHaystack(topic) {
  const parts = [
    topic?.slug,
    topic?.title_en,
    topic?.title_zh,
    topic?.category,
    topic?.season,
    topic?.teaching_notes,
    ...(Array.isArray(topic?.story_tags) ? topic.story_tags : []),
    topic?.cue_card?.prompt,
    topic?.cue_card?.prompt_zh,
    ...(Array.isArray(topic?.cue_card?.bullets) ? topic.cue_card.bullets : []),
  ];
  for (const q of (topic?.questions || [])) {
    parts.push(q?.q, q?.q_zh);
    for (const ph of (q?.phrases || [])) parts.push(ph?.en, ph?.zh);
  }
  for (const ph of (topic?.part2_answers?.phrases || [])) {
    parts.push(ph?.en, ph?.zh);
  }
  for (const q of (topic?.part3_questions || [])) {
    parts.push(q?.q, q?.q_zh);
    for (const ph of (q?.phrases || [])) parts.push(ph?.en, ph?.zh);
  }
  return parts.filter(Boolean).join(' ').toLowerCase();
}

export const PORTAL_CODE_ALPHABET = '23456789abcdefghjkmnpqrstuvwxyz';

export function generatePortalCode(len = 12) {
  const n = Math.max(10, Math.min(16, Number(len) || 12));
  const bytes = new Uint8Array(n);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  let out = '';
  for (let i = 0; i < n; i++) out += PORTAL_CODE_ALPHABET[bytes[i] % PORTAL_CODE_ALPHABET.length];
  return out;
}

export function buildStudentSpeakingPortalUrl(code, baseUrl = 'https://wayon-edu.github.io/') {
  const cleanCode = String(code || '').trim();
  if (!/^[A-Za-z0-9]{10,16}$/.test(cleanCode)) return '';
  const base = String(baseUrl || 'https://wayon-edu.github.io/').replace(/\/+$/, '');
  return `${base}/vocab-list.html?p=${encodeURIComponent(cleanCode)}&tab=speaking`;
}

export function collectAssignedStudents(assignments = []) {
  const map = new Map();
  for (const a of (Array.isArray(assignments) ? assignments : [])) {
    const name = String(a?.student || '').trim();
    if (!name) continue;
    const prev = map.get(name) || { student: name, count: 0, withAnswersCount: 0, slugs: new Set() };
    if (a.topic_slug && !prev.slugs.has(a.topic_slug)) {
      prev.slugs.add(a.topic_slug);
      prev.count += 1;
      if (a.show_answers) prev.withAnswersCount += 1;
    }
    map.set(name, prev);
  }
  return [...map.values()]
    .map(({ student, count, withAnswersCount }) => ({ student, count, withAnswersCount }))
    .sort((a, b) => (b.count - a.count) || a.student.localeCompare(b.student, 'zh'));
}

export function filterTopics(topics = [], filters = {}) {
  const {
    season = 'all',
    part = 'all',
    category = 'all',
    freshness = 'all',
    tagFilter = 'all',
    storyTag = '',
    assignedSlugs = null,
    onlyActive = true,
    query = '',
  } = filters || {};

  const qTokens = String(query || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const targetStory = String(storyTag || '').trim();

  return topics.filter((t) => {
    if (!t) return false;
    if (onlyActive && season === 'all' && t.is_active === false) return false;
    if (!topicMatchesSeason(t, season)) return false;
    if (part !== 'all' && t.part !== part) return false;
    if (category !== 'all' && t.category !== category) return false;
    if (freshness === 'new' && !t.is_new) return false;
    if (freshness === 'evergreen' && !t.is_evergreen) return false;
    if (freshness === 'retained' && (t.is_new || t.is_evergreen)) return false;

    if (tagFilter === 'starred' && !t.is_starred) return false;
    if (tagFilter === 'high_freq' && !t.is_high_freq) return false;
    if (tagFilter === 'unseen' && (t.study_status || 'unseen') !== 'unseen') return false;
    if (tagFilter === 'prepared' && t.study_status !== 'prepared') return false;
    if (tagFilter === 'mastered' && t.study_status !== 'mastered') return false;
    if (tagFilter === 'customized' && !hasCustomContent(t)) return false;
    if (tagFilter === 'assigned' && !(assignedSlugs && assignedSlugs.has(t.slug))) return false;

    if (assignedSlugs && tagFilter !== 'assigned' && filters.assignedStudent) {
      if (!assignedSlugs.has(t.slug)) return false;
    }

    if (targetStory) {
      const tags = Array.isArray(t.story_tags) ? t.story_tags : [];
      if (!tags.includes(targetStory)) return false;
    }

    if (qTokens.length) {
      const hay = buildSearchHaystack(t);
      for (const tok of qTokens) {
        if (!hay.includes(tok)) return false;
      }
    }
    return true;
  });
}

export function computeStats(topics = [], season = 'all') {
  const scoped = topics.filter((t) => t && (season === 'all' ? t.is_active !== false : topicMatchesSeason(t, season)));
  const stats = {
    total: scoped.length,
    part1: 0,
    part2_3: 0,
    newCount: 0,
    evergreenCount: 0,
    retainedCount: 0,
    mastered: 0,
    prepared: 0,
    starred: 0,
    highFreq: 0,
    customized: 0,
  };
  for (const t of scoped) {
    if (t.part === 'part1') stats.part1 += 1;
    else if (t.part === 'part2_3') stats.part2_3 += 1;
    if (t.is_evergreen) stats.evergreenCount += 1;
    else if (t.is_new) stats.newCount += 1;
    else stats.retainedCount += 1;
    if (t.study_status === 'mastered') stats.mastered += 1;
    else if (t.study_status === 'prepared') stats.prepared += 1;
    if (t.is_starred) stats.starred += 1;
    if (t.is_high_freq) stats.highFreq += 1;
    if (hasCustomContent(t)) stats.customized += 1;
  }
  return stats;
}

export function slugifyTopic(part, titleEn) {
  const prefix = part === 'part1' ? 'p1' : 'p2';
  const body = String(titleEn || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${prefix}-${body || 'topic'}`;
}

export function normalizeTopicDraft(raw, defaultSeason = '2026-09-12') {
  if (!raw || typeof raw !== 'object') throw new Error('话题数据必须是 JSON 对象');
  const part = raw.part === 'part1' ? 'part1' : 'part2_3';
  const title_en = String(raw.title_en || '').trim();
  const title_zh = String(raw.title_zh || '').trim();
  if (!title_en) throw new Error('缺少英文标题 (title_en)');
  const slug = String(raw.slug || '').trim().toLowerCase() || slugifyTopic(part, title_en);
  if (!/^[a-z0-9][a-z0-9_-]{0,159}$/.test(slug)) {
    throw new Error(`slug 格式无效：${slug}`);
  }
  const season = SEASON_RE.test(String(raw.season || '').trim())
    ? String(raw.season).trim()
    : defaultSeason;
  const seasonsSet = new Set(Array.isArray(raw.seasons) ? raw.seasons.filter((s) => SEASON_RE.test(String(s || ''))) : []);
  seasonsSet.add(season);

  const validCats = part === 'part1' ? PART1_CATEGORIES : PART2_CATEGORIES;
  const rawCat = String(raw.category || '').trim();
  const category = validCats.includes(rawCat) ? rawCat : validCats[0];

  const cleanPhrases = (arr) => (Array.isArray(arr) ? arr : [])
    .map((p) => ({ en: String(p?.en || '').trim(), zh: String(p?.zh || '').trim() }))
    .filter((p) => p.en);

  const cleanQa = (arr, prefix) => (Array.isArray(arr) ? arr : [])
    .map((item, idx) => ({
      id: String(item?.id || `${prefix}${idx + 1}`).trim(),
      q: String(item?.q || '').trim(),
      q_zh: String(item?.q_zh || '').trim(),
      band65: String(item?.band65 || '').trim(),
      band65_zh: String(item?.band65_zh || '').trim(),
      band80: String(item?.band80 || '').trim(),
      band80_zh: String(item?.band80_zh || '').trim(),
      phrases: cleanPhrases(item?.phrases),
    }))
    .filter((x) => x.q);

  const cue_card = part === 'part2_3' ? {
    prompt: String(raw.cue_card?.prompt || title_en).trim(),
    prompt_zh: String(raw.cue_card?.prompt_zh || title_zh).trim(),
    bullets: (Array.isArray(raw.cue_card?.bullets) ? raw.cue_card.bullets : [])
      .map((b) => String(b || '').trim())
      .filter(Boolean),
  } : {};

  const part2_answers = part === 'part2_3' ? {
    band65: String(raw.part2_answers?.band65 || '').trim(),
    band65_zh: String(raw.part2_answers?.band65_zh || '').trim(),
    band80: String(raw.part2_answers?.band80 || '').trim(),
    band80_zh: String(raw.part2_answers?.band80_zh || '').trim(),
    outline: (Array.isArray(raw.part2_answers?.outline) ? raw.part2_answers.outline : [])
      .map((o) => String(o || '').trim())
      .filter(Boolean),
    phrases: cleanPhrases(raw.part2_answers?.phrases),
  } : {};

  return {
    slug,
    season,
    seasons: [...seasonsSet].sort(),
    part,
    category,
    is_new: Boolean(raw.is_new),
    is_evergreen: Boolean(raw.is_evergreen),
    is_active: raw.is_active !== false,
    title_en,
    title_zh,
    cue_card,
    questions: part === 'part1' ? cleanQa(raw.questions, 'q') : [],
    part2_answers,
    part3_questions: part === 'part2_3' ? cleanQa(raw.part3_questions, 'p3-') : [],
    source_name: String(raw.source_name || '手工录入').trim().slice(0, 120),
    source_url: String(raw.source_url || '').trim().slice(0, 500),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : 0,
  };
}

export function mergePersonalPatch(topic, patch) {
  if (!topic || !patch) return topic;
  const next = { ...topic };
  if (patch.study_status !== undefined) next.study_status = patch.study_status;
  if (patch.is_starred !== undefined) next.is_starred = Boolean(patch.is_starred);
  if (patch.is_high_freq !== undefined) next.is_high_freq = Boolean(patch.is_high_freq);
  if (patch.story_tags !== undefined) {
    next.story_tags = [...new Set((Array.isArray(patch.story_tags) ? patch.story_tags : [])
      .map((s) => String(s || '').trim())
      .filter(Boolean))];
  }
  if (patch.custom_answers !== undefined && typeof patch.custom_answers === 'object') {
    next.custom_answers = { ...(topic.custom_answers || {}), ...patch.custom_answers };
  }
  if (patch.teaching_notes !== undefined) next.teaching_notes = String(patch.teaching_notes || '');
  if (patch.practice_count !== undefined) next.practice_count = Math.max(0, Number(patch.practice_count) || 0);
  if (patch.last_practiced_at !== undefined) next.last_practiced_at = patch.last_practiced_at;
  return next;
}

export function formatQuestionsForCopy(topic) {
  if (!topic) return '';
  const titleLine = [String(topic.title_en || '').trim(), String(topic.title_zh || '').trim()]
    .filter(Boolean)
    .join(' ');
  const lines = titleLine ? [titleLine] : [];

  if (topic.part === 'part1') {
    for (const q of (topic.questions || [])) {
      const qt = String(q?.q || '').trim();
      if (qt) lines.push(qt);
    }
    return lines.join('\n').trim();
  }

  const cc = topic.cue_card || {};
  const prompt = String(cc.prompt || '').trim();
  if (prompt) lines.push(prompt);
  const bullets = Array.isArray(cc.bullets) ? cc.bullets.map((b) => String(b || '').trim()).filter(Boolean) : [];
  if (bullets.length) {
    lines.push('You should say:');
    for (const b of bullets) lines.push(b);
  }
  const p3 = Array.isArray(topic.part3_questions)
    ? topic.part3_questions.map((q) => String(q?.q || '').trim()).filter(Boolean)
    : [];
  if (p3.length) {
    lines.push('Part 3:');
    for (const q of p3) lines.push(q);
  }
  return lines.join('\n').trim();
}

export function buildQuestionCardModel(topic) {
  if (!topic) {
    return { titleLine: '', filenameBase: 'ielts-speaking-card', part: 'part1', blocks: [] };
  }
  const titleLine = [String(topic.title_en || '').trim(), String(topic.title_zh || '').trim()]
    .filter(Boolean)
    .join(' ');
  const safeSlug = String(topic.slug || slugifyTopic(topic.part, topic.title_en) || 'ielts-speaking')
    .replace(/[^a-z0-9_-]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'ielts-speaking';
  const blocks = [];

  if (topic.part === 'part1') {
    for (const q of (topic.questions || [])) {
      const qt = String(q?.q || '').trim();
      if (qt) blocks.push({ kind: 'question', text: qt });
    }
  } else {
    const cc = topic.cue_card || {};
    const prompt = String(cc.prompt || '').trim();
    if (prompt) blocks.push({ kind: 'prompt', text: prompt });
    const bullets = Array.isArray(cc.bullets)
      ? cc.bullets.map((b) => String(b || '').trim()).filter(Boolean)
      : [];
    if (bullets.length) {
      blocks.push({ kind: 'sublabel', text: 'You should say:' });
      for (const b of bullets) blocks.push({ kind: 'bullet', text: b });
    }
    const p3 = Array.isArray(topic.part3_questions)
      ? topic.part3_questions.map((q) => String(q?.q || '').trim()).filter(Boolean)
      : [];
    if (p3.length) {
      blocks.push({ kind: 'section', text: 'Part 3' });
      for (const q of p3) blocks.push({ kind: 'question', text: q });
    }
  }

  return {
    titleLine,
    filenameBase: `${safeSlug}-card`,
    part: topic.part === 'part1' ? 'part1' : 'part2_3',
    blocks,
  };
}

export function wrapCardText(text, maxWidth, measureFn) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (measureFn(clean) <= maxWidth) return [clean];
  const tokens = clean.match(/[A-Za-z0-9''’\-]+[^\sA-Za-z0-9\u4e00-\u9fff]*|\s+|./gu) || [];
  const lines = [];
  let cur = '';
  for (const tok of tokens) {
    if (!cur && /^\s+$/.test(tok)) continue;
    const cand = cur + tok;
    if (measureFn(cand) <= maxWidth) {
      cur = cand;
      continue;
    }
    if (cur.trim()) {
      lines.push(cur.trimEnd());
      cur = '';
      if (/^\s+$/.test(tok)) continue;
    }
    if (measureFn(tok) <= maxWidth) {
      cur = tok;
    } else {
      let piece = '';
      for (const ch of Array.from(tok)) {
        if (piece && measureFn(piece + ch) > maxWidth) {
          lines.push(piece);
          piece = ch;
        } else {
          piece += ch;
        }
      }
      cur = piece;
    }
  }
  if (cur.trim()) lines.push(cur.trimEnd());
  return lines;
}

export function splitSpeechChunks(text, maxLen = 170) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];
  const sentences = clean.match(/[^.!?;]+(?:[.!?;]+|$)/g) || [clean];
  const out = [];
  let cur = '';
  for (const raw of sentences) {
    const seg = raw.trim();
    if (!seg) continue;
    if (cur && cur.length + 1 + seg.length <= maxLen) {
      cur = `${cur} ${seg}`;
      continue;
    }
    if (cur) out.push(cur);
    if (seg.length <= maxLen) {
      cur = seg;
    } else {
      cur = '';
      for (const w of seg.split(/\s+/)) {
        if (cur && cur.length + 1 + w.length > maxLen) {
          out.push(cur);
          cur = w;
        } else {
          cur = cur ? `${cur} ${w}` : w;
        }
      }
    }
  }
  if (cur) out.push(cur);
  return out;
}

export function formatTopicForCopy(topic, {
  band = '80',
  includeZh = true,
  includePart3 = true,
  includeCustom = true,
} = {}) {
  if (!topic) return '';
  const lines = [];
  const partLabel = topic.part === 'part1' ? 'Part 1' : 'Part 2 & 3';
  const badge = topic.is_evergreen ? '必考' : (topic.is_new ? '新题' : '保留题');
  lines.push(`【雅思口语 ${partLabel} · ${topic.category} · ${badge}】`);
  lines.push(`${topic.title_zh ? `${topic.title_zh} — ` : ''}${topic.title_en}`);
  lines.push('');

  const pushBandBlock = (obj, customText) => {
    if (band === '65' || band === 'both') {
      if (obj?.band65) {
        lines.push(`[Band 6.5 稳妥版] ${obj.band65}`);
        if (includeZh && obj.band65_zh) lines.push(`中文大意：${obj.band65_zh}`);
      }
    }
    if (band === '80' || band === 'both') {
      if (obj?.band80) {
        lines.push(`[Band 8.0 高分版] ${obj.band80}`);
        if (includeZh && obj.band80_zh) lines.push(`中文大意：${obj.band80_zh}`);
      }
    }
    if (Array.isArray(obj?.phrases) && obj.phrases.length) {
      lines.push(`亮点表达：${obj.phrases.map((p) => `${p.en}${p.zh ? `（${p.zh}）` : ''}`).join('；')}`);
    }
    if (includeCustom && customText && String(customText).trim()) {
      lines.push(`[自定义答案] ${String(customText).trim()}`);
    }
  };

  if (topic.part === 'part1') {
    (topic.questions || []).forEach((q, idx) => {
      lines.push(`${idx + 1}. ${q.q}${includeZh && q.q_zh ? `（${q.q_zh}）` : ''}`);
      pushBandBlock(q, topic.custom_answers?.[q.id]);
      lines.push('');
    });
  } else {
    const cc = topic.cue_card || {};
    if (cc.prompt) lines.push(`Cue Card: ${cc.prompt}`);
    if (includeZh && cc.prompt_zh) lines.push(`中文题面：${cc.prompt_zh}`);
    if (Array.isArray(cc.bullets) && cc.bullets.length) {
      lines.push('You should say:');
      cc.bullets.forEach((b) => lines.push(`  • ${b}`));
    }
    lines.push('');
    pushBandBlock(topic.part2_answers || {}, topic.custom_answers?.part2);
    lines.push('');
    if (includePart3 && Array.isArray(topic.part3_questions) && topic.part3_questions.length) {
      lines.push('--- Part 3 追问 ---');
      topic.part3_questions.forEach((q, idx) => {
        lines.push(`Q${idx + 1}: ${q.q}${includeZh && q.q_zh ? `（${q.q_zh}）` : ''}`);
        pushBandBlock(q, topic.custom_answers?.[q.id]);
        lines.push('');
      });
    }
  }

  if (includeCustom && (topic.story_tags?.length || String(topic.teaching_notes || '').trim())) {
    if (topic.story_tags?.length) lines.push(`串题标签：${topic.story_tags.map((s) => `#${s}`).join(' ')}`);
    if (String(topic.teaching_notes || '').trim()) lines.push(`教学/串题笔记：${String(topic.teaching_notes).trim()}`);
  }
  return lines.join('\n').trim();
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableCardHtml(topics = [], {
  band = 'both',
  includeZh = true,
  includeNotes = true,
  docTitle = 'Wayon 雅思口语实考练习卡',
} = {}) {
  const list = Array.isArray(topics) ? topics : [topics].filter(Boolean);
  const renderBand = (obj, customText) => {
    const blocks = [];
    if ((band === '65' || band === 'both') && obj?.band65) {
      blocks.push(`<div class="ans b65"><div class="ans-hd">Band 6.5 稳妥版</div><p>${escapeHtml(obj.band65)}</p>${includeZh && obj.band65_zh ? `<p class="zh">${escapeHtml(obj.band65_zh)}</p>` : ''}</div>`);
    }
    if ((band === '80' || band === 'both') && obj?.band80) {
      blocks.push(`<div class="ans b80"><div class="ans-hd">Band 8.0 高分版</div><p>${escapeHtml(obj.band80)}</p>${includeZh && obj.band80_zh ? `<p class="zh">${escapeHtml(obj.band80_zh)}</p>` : ''}</div>`);
    }
    if (Array.isArray(obj?.phrases) && obj.phrases.length) {
      blocks.push(`<div class="phrases">${obj.phrases.map((p) => `<span class="ph"><b>${escapeHtml(p.en)}</b>${p.zh ? ` ${escapeHtml(p.zh)}` : ''}</span>`).join('')}</div>`);
    }
    if (includeNotes && customText && String(customText).trim()) {
      blocks.push(`<div class="ans custom"><div class="ans-hd">自定义答案</div><p>${escapeHtml(String(customText).trim())}</p></div>`);
    }
    return blocks.join('');
  };

  const cardsHtml = list.map((t, idx) => {
    const partLabel = t.part === 'part1' ? 'Part 1' : 'Part 2 & 3';
    const badge = t.is_evergreen ? '必考' : (t.is_new ? '新题' : '保留题');
    let body = '';
    if (t.part === 'part1') {
      body = (t.questions || []).map((q, qi) => `
        <div class="q-block">
          <div class="q-title"><span class="q-no">Q${qi + 1}</span><span>${escapeHtml(q.q)}</span></div>
          ${includeZh && q.q_zh ? `<div class="q-zh">${escapeHtml(q.q_zh)}</div>` : ''}
          ${renderBand(q, t.custom_answers?.[q.id])}
        </div>
      `).join('');
    } else {
      const cc = t.cue_card || {};
      const p2 = t.part2_answers || {};
      body = `
        <div class="cue-box">
          <div class="cue-prompt">${escapeHtml(cc.prompt || t.title_en)}</div>
          ${includeZh && cc.prompt_zh ? `<div class="cue-zh">${escapeHtml(cc.prompt_zh)}</div>` : ''}
          ${Array.isArray(cc.bullets) && cc.bullets.length ? `<div class="cue-sub">You should say:</div><ul>${cc.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>` : ''}
        </div>
        ${Array.isArray(p2.outline) && p2.outline.length ? `<div class="outline"><b>1 分钟提纲：</b>${p2.outline.map((o, i) => `${i + 1}. ${escapeHtml(o)}`).join(' · ')}</div>` : ''}
        ${renderBand(p2, t.custom_answers?.part2)}
        ${Array.isArray(t.part3_questions) && t.part3_questions.length ? `
          <div class="p3-sec">
            <div class="p3-hd">Part 3 深度追问</div>
            ${t.part3_questions.map((q, qi) => `
              <div class="q-block">
                <div class="q-title"><span class="q-no">Q${qi + 1}</span><span>${escapeHtml(q.q)}</span></div>
                ${includeZh && q.q_zh ? `<div class="q-zh">${escapeHtml(q.q_zh)}</div>` : ''}
                ${renderBand(q, t.custom_answers?.[q.id])}
              </div>
            `).join('')}
          </div>
        ` : ''}
      `;
    }
    const notesBlock = includeNotes && (t.story_tags?.length || String(t.teaching_notes || '').trim())
      ? `<div class="notes">${t.story_tags?.length ? `<div class="tags">${t.story_tags.map((s) => `<span>#${escapeHtml(s)}</span>`).join('')}</div>` : ''}${String(t.teaching_notes || '').trim() ? `<div><b>笔记：</b>${escapeHtml(t.teaching_notes)}</div>` : ''}</div>`
      : '';
    return `
      <section class="topic-card${idx > 0 ? ' page-break' : ''}">
        <header class="card-hd">
          <div class="meta"><span>${escapeHtml(partLabel)}</span><span>${escapeHtml(t.category)}</span><span>${escapeHtml(badge)}</span><span>${escapeHtml(formatSeasonLabel(t.season))}</span></div>
          <h1>${escapeHtml(t.title_zh || t.title_en)}</h1>
          <div class="en-sub">${escapeHtml(t.title_en)}</div>
        </header>
        ${body}
        ${notesBlock}
      </section>
    `;
  }).join('\n');

  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><title>${escapeHtml(docTitle)}</title>
<style>
  @page { size: A4; margin: 14mm 15mm; }
  body { margin: 0; color: #18181b; font: 12.5px/1.62 -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Microsoft YaHei", sans-serif; }
  .toolbar { position: sticky; top: 0; background: #fff; border-bottom: 1px solid #e4e4e7; padding: 10px 16px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  .toolbar button { border: 0; border-radius: 999px; background: #18181b; color: #fff; padding: 7px 16px; font: 600 12.5px/1 inherit; cursor: pointer; }
  .wrap { max-width: 780px; margin: 0 auto; padding: 16px; }
  .topic-card { margin-bottom: 24px; }
  .page-break { page-break-before: always; break-before: page; }
  .card-hd { border-bottom: 1.5px solid #18181b; padding-bottom: 8px; margin-bottom: 12px; }
  .meta { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 6px; }
  .meta span { font-size: 10.5px; font-weight: 600; padding: 2px 8px; border-radius: 999px; background: #f4f4f5; color: #3f3f46; }
  h1 { margin: 0; font-size: 18px; line-height: 1.3; }
  .en-sub { font-size: 13px; color: #52525b; margin-top: 2px; }
  .cue-box { background: #f8f9fb; border: 1px solid #e4e4e7; border-left: 3px solid #18181b; border-radius: 8px; padding: 10px 14px; margin-bottom: 10px; }
  .cue-prompt { font-weight: 650; font-size: 13.5px; }
  .cue-zh { font-size: 12px; color: #52525b; margin-top: 2px; }
  .cue-sub { font-size: 11.5px; font-weight: 600; color: #52525b; margin-top: 6px; }
  .cue-box ul { margin: 4px 0 0 18px; padding: 0; }
  .outline { font-size: 11.5px; color: #3f3f46; background: #f4f4f5; padding: 6px 10px; border-radius: 6px; margin-bottom: 10px; }
  .q-block { margin-bottom: 11px; break-inside: avoid; }
  .q-title { font-weight: 650; display: flex; gap: 6px; }
  .q-no { color: #52525b; font-variant-numeric: tabular-nums; }
  .q-zh { font-size: 11.5px; color: #71717a; margin: 1px 0 5px 24px; }
  .ans { border: 1px solid #e4e4e7; border-radius: 8px; padding: 8px 11px; margin: 5px 0; }
  .ans.b80 { border-color: #d4d4d8; background: #fafafa; }
  .ans.custom { border-style: dashed; background: #fffbeb; }
  .ans-hd { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: #52525b; margin-bottom: 3px; }
  .ans p { margin: 0; }
  .ans p.zh { margin-top: 4px; font-size: 11.5px; color: #52525b; }
  .phrases { display: flex; flex-wrap: wrap; gap: 5px; margin: 6px 0 2px; }
  .ph { font-size: 11px; background: #f4f4f5; border-radius: 5px; padding: 2px 7px; color: #27272a; }
  .p3-sec { margin-top: 14px; padding-top: 10px; border-top: 1px dashed #d4d4d8; }
  .p3-hd { font-weight: 700; font-size: 13px; margin-bottom: 8px; }
  .notes { margin-top: 10px; padding: 8px 10px; border-radius: 8px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 11.5px; }
  .tags { display: flex; gap: 5px; flex-wrap: wrap; margin-bottom: 4px; }
  .tags span { background: #e4e4e7; border-radius: 999px; padding: 1px 7px; font-size: 10.5px; font-weight: 600; }
  @media print { .toolbar { display: none !important; } .wrap { max-width: none; padding: 0; } }
</style></head><body>
<div class="toolbar"><strong>${escapeHtml(docTitle)}（共 ${list.length} 题）</strong><button type="button" onclick="window.print()">打印 / 另存 PDF</button></div>
<main class="wrap">${cardsHtml}</main>
</body></html>`;
}
