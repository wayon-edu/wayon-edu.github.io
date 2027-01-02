// Wayon 词汇自测 · Additive Student Self-Service Vocab Quiz & 2x Canvas Battle Card.
// Zero student PII, zero external CDNs, zero innerHTML, 100% additive on vocab-list.html.
(() => {
  const DEFAULT_PUBLIC_CONFIG = {
    url: 'https://qcjyllyatiawkftwqfjf.supabase.co',
    key: 'sb_publishable_ljy3uwM1zNach70iWxqWdA_QYVGLvEo',
  };

  const VALID_MODES = ['listen_spell', 'zh_spell', 'choice_zh'];

  const QUIZ_MODES = {
    listen_spell: {
      id: 'listen_spell',
      label: '听音拼写',
      shortLabel: '听音拼写',
      desc: '自动播音，输入听到的英文单词或短语',
    },
    zh_spell: {
      id: 'zh_spell',
      label: '看中拼英',
      shortLabel: '看中拼英',
      desc: '根据中文释义与词性，拼写对应英文',
    },
    choice_zh: {
      id: 'choice_zh',
      label: '看英选义',
      shortLabel: '看英选义',
      desc: '看英文（可听发音），四选一选出中文释义',
    },
  };

  // Curated neutral academic Chinese meaning distractors used ONLY when a list has < 4 unique meanings.
  const FALLBACK_DISTRACTORS = [
    '显著的；重要的',
    '维持；保持',
    '促进；推动',
    '足够的；充分的',
    '倾向于；往往会',
    '消除；排除',
    '增强；提高',
    '最初的；开始的',
    '适应；调整',
    '分配；分派',
    '替代的；供选择的',
    '明显的；显而易见的',
    '复杂的；难懂的',
    '持续的；不断的',
    '对比；对照',
    '得出结论；推断',
    '展示；证明',
    '强调；着重',
    '评估；评价',
    '最终；终于',
    '产生；引起',
    '假设；假说',
    '实施；执行',
    '不可避免的',
  ];

  // ---------- Pure Helpers (exported on globalThis.wayonVocabSelfQuiz for unit testing) ----------

  function normalizeLocalPreviewAnswer(text) {
    let s = String(text ?? '');
    if (!s) return '';
    s = s
      .replace(/[\u2018\u2019`´]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
    s = s.replace(/^[\s*~.,!?;:()\[\]{}"'，。！？；：、（）【】]+|[\s*~.,!?;:()\[\]{}"'，。！？；：、（）【】]+$/g, '');
    return s.replace(/\s+/g, ' ').trim();
  }

  function hashStringFNV1a(str) {
    let h = 2166136261 >>> 0;
    const s = String(str || '');
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleArray(list, seed) {
    const out = Array.isArray(list) ? list.slice() : [];
    if (out.length <= 1) return out;
    const rand = typeof seed === 'string' && seed ? mulberry32(hashStringFNV1a(seed)) : Math.random;
    for (let i = out.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function buildChoiceOptions(targetItem, allItems, seedOrOpts) {
    const opts = typeof seedOrOpts === 'string' ? { seed: seedOrOpts } : (seedOrOpts || {});
    const seed = typeof opts.seed === 'string' ? opts.seed : '';
    const targetMeaning = String(targetItem?.meaning || '').trim();
    const targetNorm = normalizeLocalPreviewAnswer(targetMeaning);
    const seen = new Set();
    if (targetNorm) seen.add(targetNorm);

    const sameListPool = [];
    for (const item of (Array.isArray(allItems) ? allItems : [])) {
      const m = String(item?.meaning || '').trim();
      if (!m) continue;
      const norm = normalizeLocalPreviewAnswer(m);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);
      sameListPool.push(m);
    }

    const picked = shuffleArray(sameListPool, seed ? seed + ':list' : '').slice(0, 3);

    if (picked.length < 3) {
      const fallbackPool = [];
      for (const fb of FALLBACK_DISTRACTORS) {
        const norm = normalizeLocalPreviewAnswer(fb);
        if (!norm || seen.has(norm)) continue;
        seen.add(norm);
        fallbackPool.push(fb);
      }
      const need = 3 - picked.length;
      const extra = shuffleArray(fallbackPool, seed ? seed + ':fb' : '').slice(0, need);
      picked.push(...extra);
    }

    const rawOptions = [
      { text: targetMeaning, isCorrect: true },
      ...picked.map(text => ({ text, isCorrect: false })),
    ];
    return shuffleArray(rawOptions, seed ? seed + ':order' : '');
  }

  function buildSubmitPayload({ portalCode, activeDay, mode, answers, durationSec } = {}) {
    const code = String(portalCode || '').trim();
    const cleanMode = VALID_MODES.includes(mode) ? mode : 'listen_spell';
    const dayStr = String(activeDay || '').trim();
    const cleanDay = /^\d{4}-\d{2}-\d{2}$/.test(dayStr) ? dayStr : null;
    const clampedDuration = Math.max(0, Math.min(7200, Math.round(Number(durationSec) || 0)));

    const dedup = new Map();
    for (const entry of (Array.isArray(answers) ? answers : [])) {
      if (!entry || typeof entry !== 'object') continue;
      const word = String(entry.word || '').trim().slice(0, 200);
      if (!word) continue;
      const key = word.toLowerCase();
      const answer = String(entry.answer ?? '').trim().slice(0, 400);
      dedup.set(key, { word, answer });
      if (dedup.size >= 300) break;
    }

    return {
      p_code: code,
      p_day: cleanDay,
      p_mode: cleanMode,
      p_answers: [...dedup.values()],
      p_duration_sec: clampedDuration,
    };
  }

  function formatDuration(sec) {
    const total = Math.max(0, Math.round(Number(sec) || 0));
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    if (mins <= 0) return rem + '秒';
    return mins + '分' + (rem < 10 ? '0' : '') + rem + '秒';
  }

  function formatTimerClock(sec) {
    const total = Math.max(0, Math.floor(Number(sec) || 0));
    const mins = Math.floor(total / 60);
    const rem = total % 60;
    return (mins < 10 ? '0' : '') + mins + ':' + (rem < 10 ? '0' : '') + rem;
  }

  function summarizeResult(serverResp) {
    const data = serverResp && typeof serverResp === 'object' ? serverResp : {};
    const mode = VALID_MODES.includes(data.mode) ? data.mode : 'listen_spell';
    const modeLabel = QUIZ_MODES[mode]?.label || '词汇自测';
    const day = /^\d{4}-\d{2}-\d{2}$/.test(String(data.day || '')) ? String(data.day) : '';
    const rawResults = Array.isArray(data.results) ? data.results : [];

    // Strip any unexpected fields strictly so zero PII ever propagates into UI or Canvas
    const results = rawResults
      .filter(r => r && typeof r === 'object' && String(r.word || '').trim())
      .map(r => ({
        word: String(r.word || '').trim(),
        pos: String(r.pos || '').trim(),
        meaning: String(r.meaning || '').trim(),
        userAnswer: String(r.user_answer ?? r.userAnswer ?? '').trim(),
        expected: String(r.expected || r.word || '').trim(),
        correct: Boolean(r.correct),
        reason: String(r.reason || '').trim(),
      }));

    const totalCount = Number.isFinite(Number(data.total_count))
      ? Math.max(0, Math.round(Number(data.total_count)))
      : results.length;
    const correctCount = Number.isFinite(Number(data.correct_count))
      ? Math.max(0, Math.round(Number(data.correct_count)))
      : results.filter(r => r.correct).length;
    const wrongCount = Number.isFinite(Number(data.wrong_count))
      ? Math.max(0, Math.round(Number(data.wrong_count)))
      : Math.max(0, totalCount - correctCount);
    const accuracyPct = Number.isFinite(Number(data.accuracy_pct))
      ? Math.max(0, Math.min(100, Math.round(Number(data.accuracy_pct))))
      : (totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0);
    const durationSec = Math.max(0, Math.min(7200, Math.round(Number(data.duration_sec) || 0)));
    const syncedWrongCount = Number.isFinite(Number(data.synced_wrong_count))
      ? Math.max(0, Math.round(Number(data.synced_wrong_count)))
      : wrongCount;
    const syncedRightCount = Number.isFinite(Number(data.synced_right_count))
      ? Math.max(0, Math.round(Number(data.synced_right_count)))
      : correctCount;

    const wrongItems = results
      .filter(r => !r.correct)
      .map(r => ({
        word: r.word,
        pos: r.pos,
        meaning: r.meaning,
        userAnswer: r.userAnswer,
        expected: r.expected,
      }));

    let syncNotice = '';
    if (syncedWrongCount > 0) {
      syncNotice = '已自动同步 ' + syncedWrongCount + ' 个错词到错词本，下次复习自动出现';
    } else if (wrongCount === 0 && totalCount > 0) {
      syncNotice = '全对通关！本次 ' + correctCount + ' 词复习进度已自动同步';
    } else {
      syncNotice = '已记录本次自测成绩（错 ' + wrongCount + ' 词）';
    }

    return {
      attemptId: String(data.attempt_id || data.id || ''),
      day,
      mode,
      modeLabel,
      totalCount,
      correctCount,
      wrongCount,
      accuracyPct,
      durationSec,
      durationText: formatDuration(durationSec),
      syncedWrongCount,
      syncedRightCount,
      syncNotice,
      results,
      wrongItems,
    };
  }

  function extractHistoryWrongWords(historyRows, currentItems) {
    const rows = Array.isArray(historyRows) ? historyRows : [];
    const curList = Array.isArray(currentItems) ? currentItems : [];
    const byLower = new Map();
    for (const item of curList) {
      const w = String(item?.word || '').trim();
      if (w && !byLower.has(w.toLowerCase())) byLower.set(w.toLowerCase(), item);
    }

    const out = [];
    const seen = new Set();
    for (const row of rows) {
      const wrongs = Array.isArray(row?.wrong_words) ? row.wrong_words : [];
      for (const wObj of wrongs) {
        const rawWord = typeof wObj === 'string' ? wObj : String(wObj?.word || '');
        const key = rawWord.trim().toLowerCase();
        if (!key || seen.has(key)) continue;
        // Prefer matching item from current authoritative day list so server grading matches cleanly
        const matched = byLower.get(key);
        if (matched) {
          seen.add(key);
          out.push({ ...matched });
        } else if (!curList.length && rawWord.trim()) {
          seen.add(key);
          out.push({
            word: rawWord.trim(),
            pos: String(wObj?.pos || '').trim(),
            meaning: String(wObj?.meaning || '').trim(),
          });
        }
      }
    }
    return out;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  function truncateCanvasText(ctx, text, maxWidth) {
    const str = String(text || '');
    if (!maxWidth || typeof ctx.measureText !== 'function') return str;
    if (ctx.measureText(str).width <= maxWidth) return str;
    let lo = 0;
    let hi = str.length;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (ctx.measureText(str.slice(0, mid) + '…').width <= maxWidth) lo = mid;
      else hi = mid - 1;
    }
    return str.slice(0, Math.max(1, lo)) + '…';
  }

  /**
   * Renders a crisp 2x DPR zero-PII PNG Battle Card on a <canvas> element.
   * NEVER reads or draws any student name, learner, phone, or internal ID.
   */
  function renderBattleCardCanvas(rawSummary, opts = {}) {
    const summary = rawSummary && typeof rawSummary.accuracyPct === 'number' && Array.isArray(rawSummary.wrongItems)
      ? rawSummary
      : summarizeResult(rawSummary);

    const dpr = Math.max(1, Math.min(3, Number(opts.dpr) || 2));
    const width = Number(opts.width) || 720;
    const maxWrongRows = 12;
    const shownWrongs = summary.wrongItems.slice(0, maxWrongRows);
    const extraWrongCount = Math.max(0, summary.wrongItems.length - shownWrongs.length);

    const pad = 36;
    const cardW = width - pad * 2;
    const headerH = 92;
    const heroH = 166;
    const syncH = 54;
    const wrongSectionH = shownWrongs.length > 0
      ? (54 + shownWrongs.length * 46 + (extraWrongCount > 0 ? 34 : 0) + 16)
      : 74;
    const footerH = 44;
    const height = pad + headerH + 16 + heroH + 16 + syncH + 18 + wrongSectionH + 16 + footerH + pad;

    const canvas = opts.canvas || (typeof document !== 'undefined' ? document.createElement('canvas') : null);
    if (!canvas) throw new Error('CANVAS_UNAVAILABLE');
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    if (canvas.style) {
      canvas.style.width = width + 'px';
      canvas.style.height = height + 'px';
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('CANVAS_2D_UNAVAILABLE');

    const sans = '-apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif';
    ctx.save();
    if (typeof ctx.scale === 'function') ctx.scale(dpr, dpr);

    // Background canvas
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(0, 0, width, height);

    // Main paper sheet
    drawRoundedRect(ctx, pad, pad, cardW, height - pad * 2, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#dce2ec';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const innerX = pad + 28;
    const innerW = cardW - 56;
    let y = pad + 28;

    // Header: Brand & Mode / Date (ZERO student PII)
    ctx.fillStyle = '#0f6cbd';
    ctx.font = '700 13px ' + sans;
    ctx.fillText('WAYON 维安教育', innerX, y + 14);

    ctx.fillStyle = '#1e293b';
    ctx.font = '700 24px ' + sans;
    ctx.fillText('词汇自测战报', innerX, y + 46);

    const metaParts = [];
    if (summary.day) metaParts.push(summary.day);
    metaParts.push(summary.modeLabel);
    metaParts.push('用时 ' + summary.durationText);
    ctx.fillStyle = '#64748b';
    ctx.font = '500 13.5px ' + sans;
    ctx.fillText(metaParts.join('  ·  '), innerX, y + 72);

    // Top-right accuracy badge pill
    const badgeColor = summary.accuracyPct >= 90 ? '#1b7f37' : (summary.accuracyPct >= 70 ? '#0f6cbd' : '#c42b1c');
    const badgeBg = summary.accuracyPct >= 90 ? 'rgba(27,127,55,0.11)' : (summary.accuracyPct >= 70 ? 'rgba(15,108,189,0.11)' : 'rgba(196,43,28,0.11)');
    const pillText = summary.wrongCount === 0 && summary.totalCount > 0 ? '全对通关' : summary.modeLabel;
    drawRoundedRect(ctx, innerX + innerW - 108, y + 12, 108, 32, 16);
    ctx.fillStyle = badgeBg;
    ctx.fill();
    ctx.fillStyle = badgeColor;
    ctx.font = '600 13px ' + sans;
    ctx.textAlign = 'center';
    ctx.fillText(pillText, innerX + innerW - 54, y + 33);
    ctx.textAlign = 'left';

    y += headerH + 16;

    // Hero KPI Card
    drawRoundedRect(ctx, innerX, y, innerW, heroH, 16);
    ctx.fillStyle = '#f7f9fc';
    ctx.fill();
    ctx.strokeStyle = '#dce2ec';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Big accuracy percentage
    ctx.fillStyle = badgeColor;
    ctx.font = '800 58px ' + sans;
    ctx.fillText(summary.accuracyPct + '%', innerX + 24, y + 82);

    ctx.fillStyle = '#64748b';
    ctx.font = '600 13px ' + sans;
    ctx.fillText('本次正确率', innerX + 26, y + 110);

    // Progress bar inside Hero
    const barX = innerX + 24;
    const barY = y + 130;
    const barW = innerW - 48;
    drawRoundedRect(ctx, barX, barY, barW, 10, 5);
    ctx.fillStyle = '#dce2ec';
    ctx.fill();
    const fillW = Math.max(summary.accuracyPct > 0 ? 10 : 0, Math.round((barW * summary.accuracyPct) / 100));
    if (fillW > 0) {
      drawRoundedRect(ctx, barX, barY, fillW, 10, 5);
      ctx.fillStyle = badgeColor;
      ctx.fill();
    }

    // 3 compact stat columns on the right side of Hero
    const stats = [
      { label: '总词数', val: String(summary.totalCount), color: '#1e293b' },
      { label: '答对', val: String(summary.correctCount), color: '#1b7f37' },
      { label: '错词', val: String(summary.wrongCount), color: summary.wrongCount > 0 ? '#c42b1c' : '#64748b' },
    ];
    const statStartX = innerX + innerW - 294;
    stats.forEach((st, idx) => {
      const sx = statStartX + idx * 96;
      ctx.fillStyle = st.color;
      ctx.font = '700 28px ' + sans;
      ctx.fillText(st.val, sx, y + 66);
      ctx.fillStyle = '#64748b';
      ctx.font = '500 13px ' + sans;
      ctx.fillText(st.label, sx, y + 92);
    });

    y += heroH + 16;

    // Sync notice banner
    drawRoundedRect(ctx, innerX, y, innerW, syncH, 12);
    ctx.fillStyle = summary.syncedWrongCount > 0 ? 'rgba(15, 108, 189, 0.10)' : 'rgba(27, 127, 55, 0.11)';
    ctx.fill();
    ctx.fillStyle = summary.syncedWrongCount > 0 ? '#0f6cbd' : '#1b7f37';
    ctx.font = '600 14px ' + sans;
    ctx.fillText(truncateCanvasText(ctx, summary.syncNotice, innerW - 32), innerX + 16, y + 32);

    y += syncH + 18;

    // Wrong Words List or All-Correct Celebration Box
    drawRoundedRect(ctx, innerX, y, innerW, wrongSectionH, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#dce2ec';
    ctx.lineWidth = 1;
    ctx.stroke();

    if (shownWrongs.length > 0) {
      ctx.fillStyle = '#1e293b';
      ctx.font = '700 15px ' + sans;
      ctx.fillText('错词清单（' + summary.wrongItems.length + ' 词）', innerX + 18, y + 32);

      let ry = y + 52;
      shownWrongs.forEach((item, idx) => {
        if (idx % 2 === 0) {
          drawRoundedRect(ctx, innerX + 12, ry - 4, innerW - 24, 40, 9);
          ctx.fillStyle = '#f8fafc';
          ctx.fill();
        }
        ctx.fillStyle = '#c42b1c';
        ctx.font = '700 15px ' + sans;
        const wordText = truncateCanvasText(ctx, (idx + 1) + '. ' + item.word, innerW * 0.44);
        ctx.fillText(wordText, innerX + 22, ry + 21);

        ctx.fillStyle = '#475569';
        ctx.font = '500 13.5px ' + sans;
        const rightText = item.meaning
          ? item.meaning
          : (item.userAnswer ? '作答：' + item.userAnswer : '待巩固');
        ctx.fillText(truncateCanvasText(ctx, rightText, innerW * 0.48), innerX + Math.round(innerW * 0.48), ry + 21);
        ry += 46;
      });

      if (extraWrongCount > 0) {
        ctx.fillStyle = '#64748b';
        ctx.font = '500 13px ' + sans;
        ctx.fillText('其余 ' + extraWrongCount + ' 个错词已同步至云端错词本', innerX + 22, ry + 14);
      }
    } else {
      ctx.fillStyle = '#1b7f37';
      ctx.font = '700 16px ' + sans;
      ctx.textAlign = 'center';
      ctx.fillText('本次自测零错词，继续保持！', innerX + innerW / 2, y + 44);
      ctx.textAlign = 'left';
    }

    y += wrongSectionH + 16;

    // Footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 12.5px ' + sans;
    ctx.textAlign = 'center';
    ctx.fillText('Wayon 维安教育 · 每日积累词汇自测', innerX + innerW / 2, y + 26);
    ctx.textAlign = 'left';

    ctx.restore();
    return canvas;
  }

  let cachedPublicConfig = null;
  async function loadPublicConfig(fetchFn = globalThis.fetch) {
    if (cachedPublicConfig && fetchFn === globalThis.fetch) return cachedPublicConfig;
    if (typeof fetchFn === 'function') {
      try {
        const res = await fetchFn('./checks-public-config.json', { cache: 'default' });
        if (res && res.ok) {
          const json = await res.json();
          if (json && typeof json.url === 'string' && typeof json.key === 'string') {
            const cfg = { url: json.url.replace(/\/+$/, ''), key: json.key };
            if (fetchFn === globalThis.fetch) cachedPublicConfig = cfg;
            return cfg;
          }
        }
      } catch {}
    }
    return { ...DEFAULT_PUBLIC_CONFIG };
  }

  async function fetchPortalQuizHistory(portalCode, activeDay = null, fetchFn = globalThis.fetch) {
    const code = String(portalCode || '').trim();
    if (!code || typeof fetchFn !== 'function') return [];
    const cfg = await loadPublicConfig(fetchFn);
    const cleanDay = /^\d{4}-\d{2}-\d{2}$/.test(String(activeDay || '')) ? String(activeDay) : null;
    const res = await fetchFn(cfg.url + '/rest/v1/rpc/wayon_get_portal_quiz_history', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify({ p_code: code, p_day: cleanDay }),
    });
    if (!res || !res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  }

  async function submitPortalVocabQuiz(payload, fetchFn = globalThis.fetch) {
    if (typeof fetchFn !== 'function') throw new Error('FETCH_UNAVAILABLE');
    const cfg = await loadPublicConfig(fetchFn);
    const res = await fetchFn(cfg.url + '/rest/v1/rpc/wayon_submit_portal_vocab_quiz', {
      method: 'POST',
      cache: 'no-store',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'apikey': cfg.key,
        'Authorization': 'Bearer ' + cfg.key,
      },
      body: JSON.stringify(payload),
    });
    if (!res || !res.ok) {
      let detail = '';
      try {
        const errJson = await res.json();
        detail = errJson?.message || errJson?.error || '';
      } catch {}
      throw new Error(detail || ('HTTP ' + (res?.status || 'ERR')));
    }
    const data = await res.json();
    return summarizeResult(data);
  }

  // Export pure helpers immediately for unit tests
  globalThis.wayonVocabSelfQuiz = {
    DEFAULT_PUBLIC_CONFIG,
    QUIZ_MODES,
    FALLBACK_DISTRACTORS,
    normalizeLocalPreviewAnswer,
    buildChoiceOptions,
    buildSubmitPayload,
    summarizeResult,
    extractHistoryWrongWords,
    formatDuration,
    renderBattleCardCanvas,
    fetchPortalQuizHistory,
    submitPortalVocabQuiz,
  };

  // ---------- Browser Runtime (Additive attachment to #vsq-launch-btn & #vsq-panel) ----------
  if (typeof document === 'undefined') return;
  const launchBtn = document.getElementById('vsq-launch-btn');
  const panelEl = document.getElementById('vsq-panel');
  if (!launchBtn || !panelEl) return;

  const listViewEl = document.getElementById('list-view');

  function makeSvgIcon(paths, size = 16) {
    if (typeof document.createElementNS !== 'function') {
      const sp = document.createElement('span');
      sp.setAttribute('aria-hidden', 'true');
      sp.textContent = '♪';
      return sp;
    }
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.9');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (const d of paths) {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      svg.append(p);
    }
    return svg;
  }

  const SPEAKER_PATHS = [
    'M11 5L6.5 9H3.5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3L11 19V5z',
    'M15.5 8.5a5 5 0 0 1 0 7',
    'M18.8 5.8a9 9 0 0 1 0 12.4',
  ];

  const QUIZ_ICON_PATHS = [
    'M9 11l3 3L22 4',
    'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  ];

  const ui = {
    portal: null,
    open: false,
    step: 'setup', // 'setup' | 'active' | 'submitting' | 'result'
    mode: 'listen_spell',
    scope: 'all', // 'all' | 'starred' | 'history_wrong'
    shuffle: true,
    accent: 'us',
    historyLoadedKey: '',
    historyLoading: false,
    historyRows: [],
    historyWrongItems: [],
    questions: [],
    answers: [],
    currentIdx: 0,
    startedAt: 0,
    elapsedSec: 0,
    timerId: 0,
    submitError: '',
    lastPayload: null,
    summary: null,
    battleCardUrl: '',
    resultFilter: 'all', // 'all' | 'wrong'
  };

  function isEligiblePortal(p) {
    return Boolean(
      p &&
      p.mode === 'portal' &&
      p.portalCode &&
      p.activeTabType === 'vocab' &&
      Array.isArray(p.items) &&
      p.items.length >= 1
    );
  }

  function stopTimer() {
    if (ui.timerId) {
      clearInterval(ui.timerId);
      ui.timerId = 0;
    }
  }

  function setPanelOpen(nextOpen) {
    ui.open = Boolean(nextOpen);
    panelEl.hidden = !ui.open;
    listViewEl?.classList?.toggle('is-vsq-active', ui.open);
    document.body?.classList?.toggle('is-vsq-active', ui.open);
    launchBtn.classList.toggle('is-active', ui.open);
    updateLaunchButtonContent();
    if (!ui.open) {
      stopTimer();
    }
  }

  function updateLaunchButtonContent() {
    launchBtn.textContent = '';
    launchBtn.append(makeSvgIcon(QUIZ_ICON_PATHS, 15));
    const span = document.createElement('span');
    span.textContent = ui.open ? '返回背词单' : '开始自测';
    launchBtn.append(span);
  }

  function getStarredItems() {
    const items = ui.portal?.items || [];
    const starredWords = typeof ui.portal?.getStarredWords === 'function' ? ui.portal.getStarredWords() : [];
    const set = new Set(starredWords.map(w => String(w || '').trim().toLowerCase()).filter(Boolean));
    return items.filter(it => set.has(String(it?.word || '').trim().toLowerCase()));
  }

  function getScopedRawItems(scopeOverride) {
    const scope = scopeOverride || ui.scope;
    if (scope === 'starred') return getStarredItems();
    if (scope === 'history_wrong') return ui.historyWrongItems.slice();
    return (ui.portal?.items || []).slice();
  }

  function filterItemsForMode(items, mode) {
    const list = Array.isArray(items) ? items : [];
    if (mode === 'zh_spell' || mode === 'choice_zh') {
      return list.filter(it => String(it?.word || '').trim() && String(it?.meaning || '').trim());
    }
    return list.filter(it => String(it?.word || '').trim());
  }

  async function ensureHistoryLoaded(force = false) {
    if (!isEligiblePortal(ui.portal)) return;
    const key = ui.portal.portalCode + '|' + (ui.portal.activeDay || '');
    if (!force && (ui.historyLoadedKey === key || ui.historyLoading)) return;
    ui.historyLoading = true;
    if (ui.open && ui.step === 'setup') render();
    try {
      const rows = await fetchPortalQuizHistory(ui.portal.portalCode, ui.portal.activeDay || null);
      if ((ui.portal.portalCode + '|' + (ui.portal.activeDay || '')) !== key) return;
      ui.historyRows = rows;
      ui.historyWrongItems = extractHistoryWrongWords(rows, ui.portal.items);
      ui.historyLoadedKey = key;
    } catch {
      ui.historyRows = [];
      ui.historyWrongItems = [];
    } finally {
      ui.historyLoading = false;
      if (ui.open && ui.step === 'setup') render();
    }
  }

  function syncAccentWithPage(nextAccent) {
    const acc = nextAccent === 'uk' ? 'uk' : 'us';
    ui.accent = acc;
    const btn = document.getElementById(acc === 'uk' ? 'accent-uk-btn' : 'accent-us-btn');
    if (btn && btn.getAttribute('aria-pressed') !== 'true') {
      btn.click();
    }
  }

  function speakQuizWord(word) {
    if (!word) return;
    if (typeof ui.portal?.playWordText === 'function') {
      void ui.portal.playWordText(word, { accent: ui.accent });
    }
  }

  function startQuizWithItems(rawItems, modeOverride) {
    const mode = VALID_MODES.includes(modeOverride) ? modeOverride : ui.mode;
    ui.mode = mode;
    const eligible = filterItemsForMode(rawItems, mode);
    if (!eligible.length) return;

    ui.portal?.stopPlayback?.();
    const ordered = ui.shuffle ? shuffleArray(eligible) : eligible.slice();
    const allPortalItems = ui.portal?.items || eligible;

    ui.questions = ordered.map((item, idx) => ({
      item,
      options: mode === 'choice_zh' ? buildChoiceOptions(item, allPortalItems) : [],
      idx,
    }));
    ui.answers = new Array(ui.questions.length).fill('');
    ui.currentIdx = 0;
    ui.startedAt = Date.now();
    ui.elapsedSec = 0;
    ui.submitError = '';
    ui.lastPayload = null;
    ui.summary = null;
    ui.battleCardUrl = '';
    ui.resultFilter = 'all';
    ui.step = 'active';

    stopTimer();
    ui.timerId = setInterval(() => {
      ui.elapsedSec = Math.max(0, Math.floor((Date.now() - ui.startedAt) / 1000));
      const clockEl = document.getElementById('vsq-timer-clock');
      if (clockEl) clockEl.textContent = formatTimerClock(ui.elapsedSec);
    }, 1000);

    // Launch audio SYNCHRONOUSLY inside Start click gesture for WeChat iOS/Android unlock!
    if (mode === 'listen_spell' && ui.questions[0]) {
      speakQuizWord(ui.questions[0].item.word);
    }

    render();
  }

  async function submitQuiz(retryPayload = null) {
    stopTimer();
    const durationSec = retryPayload
      ? retryPayload.p_duration_sec
      : Math.max(1, Math.round((Date.now() - ui.startedAt) / 1000));
    const payload = retryPayload || buildSubmitPayload({
      portalCode: ui.portal?.portalCode || '',
      activeDay: ui.portal?.activeDay || '',
      mode: ui.mode,
      answers: ui.questions.map((q, i) => ({
        word: q.item.word,
        answer: ui.answers[i] || '',
      })),
      durationSec,
    });
    ui.lastPayload = payload;
    ui.submitError = '';
    ui.step = 'submitting';
    render();

    try {
      const summary = await submitPortalVocabQuiz(payload);
      ui.summary = summary;
      ui.step = 'result';
      ui.historyLoadedKey = ''; // refresh history next time setup opens
      render();
    } catch (err) {
      ui.submitError = '提交判分失败，请检查网络后重试（作答记录已保留）。' + (err?.message ? ' [' + err.message + ']' : '');
      ui.step = 'submitting';
      render();
    }
  }

  function advanceQuestion(answerVal) {
    ui.answers[ui.currentIdx] = String(answerVal ?? '').trim();
    if (ui.currentIdx + 1 < ui.questions.length) {
      ui.currentIdx += 1;
      // Trigger audio synchronously inside user Enter/Click gesture!
      if (ui.mode === 'listen_spell' && ui.questions[ui.currentIdx]) {
        speakQuizWord(ui.questions[ui.currentIdx].item.word);
      }
      render();
    } else {
      void submitQuiz();
    }
  }

  function renderSetup(card) {
    const head = document.createElement('div');
    head.className = 'vsq-head';
    const left = document.createElement('div');
    left.className = 'vsq-head-left';
    const title = document.createElement('h2');
    title.className = 'vsq-title';
    title.textContent = '词汇自测';
    left.append(title);
    if (ui.portal?.activeDay) {
      const dayPill = document.createElement('span');
      dayPill.className = 'vsq-pill vsq-pill-muted';
      dayPill.textContent = ui.portal.activeDay;
      left.append(dayPill);
    }
    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'vsq-btn vsq-btn-ghost';
    backBtn.textContent = '返回背词单';
    backBtn.addEventListener('click', () => setPanelOpen(false));
    head.append(left, backBtn);
    card.append(head);

    // Recent attempts summary
    if (ui.historyRows.length > 0) {
      const latest = ui.historyRows[0];
      const latestMode = QUIZ_MODES[latest.mode]?.label || '自测';
      const latestAcc = Number.isFinite(Number(latest.accuracy_pct))
        ? Math.round(Number(latest.accuracy_pct))
        : (Number(latest.total_count) > 0 ? Math.round((Number(latest.correct_count) / Number(latest.total_count)) * 100) : 0);
      const banner = document.createElement('div');
      banner.className = 'vsq-history-banner';
      banner.textContent = '本日已自测 ' + ui.historyRows.length + ' 次 · 最近一次：' + latestMode + ' ' + latestAcc + '%（错 ' + (Number(latest.wrong_count) || 0) + ' 词）';
      card.append(banner);
    }

    // Mode section
    const modeSec = document.createElement('div');
    modeSec.className = 'vsq-section';
    const modeLbl = document.createElement('div');
    modeLbl.className = 'vsq-label';
    modeLbl.textContent = '选择自测模式';
    const modeGrid = document.createElement('div');
    modeGrid.className = 'vsq-mode-grid';
    modeGrid.setAttribute('role', 'group');
    modeGrid.setAttribute('aria-label', '选择自测模式');

    for (const mId of VALID_MODES) {
      const cfg = QUIZ_MODES[mId];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vsq-mode-btn';
      btn.dataset.mode = mId;
      btn.setAttribute('aria-pressed', String(ui.mode === mId));

      const nameEl = document.createElement('span');
      nameEl.className = 'vsq-mode-name';
      nameEl.textContent = cfg.label;

      const descEl = document.createElement('span');
      descEl.className = 'vsq-mode-desc';
      descEl.textContent = cfg.desc;

      btn.append(nameEl, descEl);
      btn.addEventListener('click', () => {
        ui.mode = mId;
        render();
      });
      modeGrid.append(btn);
    }
    modeSec.append(modeLbl, modeGrid);
    card.append(modeSec);

    // Scope section
    const allCount = (ui.portal?.items || []).length;
    const starredCount = getStarredItems().length;
    const historyWrongCount = ui.historyWrongItems.length;

    if (ui.scope === 'starred' && starredCount === 0) ui.scope = 'all';
    if (ui.scope === 'history_wrong' && historyWrongCount === 0) ui.scope = 'all';

    const scopeSec = document.createElement('div');
    scopeSec.className = 'vsq-section';
    const scopeLbl = document.createElement('div');
    scopeLbl.className = 'vsq-label';
    scopeLbl.textContent = '出题范围';
    const scopeList = document.createElement('div');
    scopeList.className = 'vsq-scope-list';
    scopeList.setAttribute('role', 'group');
    scopeList.setAttribute('aria-label', '出题范围');

    const scopes = [
      { id: 'all', label: '全部词汇（' + allCount + ' 词）', disabled: allCount === 0 },
      { id: 'starred', label: '只测标星词 ⭐（' + starredCount + ' 词）', disabled: starredCount === 0 },
      {
        id: 'history_wrong',
        label: ui.historyLoading
          ? '重测历史错词（加载中…）'
          : ('重测历史错词（' + historyWrongCount + ' 词）'),
        disabled: ui.historyLoading || historyWrongCount === 0,
      },
    ];

    for (const sc of scopes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vsq-scope-btn';
      btn.dataset.scope = sc.id;
      btn.disabled = sc.disabled;
      btn.setAttribute('aria-pressed', String(ui.scope === sc.id));
      btn.textContent = sc.label;
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        ui.scope = sc.id;
        render();
      });
      scopeList.append(btn);
    }
    scopeSec.append(scopeLbl, scopeList);
    card.append(scopeSec);

    const scopedItems = getScopedRawItems(ui.scope);
    const eligibleItems = filterItemsForMode(scopedItems, ui.mode);

    // Options row + Start CTA
    const optRow = document.createElement('div');
    optRow.className = 'vsq-options-row';

    const shuffleLabel = document.createElement('label');
    shuffleLabel.className = 'vsq-check-label';
    const shuffleChk = document.createElement('input');
    shuffleChk.type = 'checkbox';
    shuffleChk.checked = ui.shuffle;
    shuffleChk.addEventListener('change', () => { ui.shuffle = Boolean(shuffleChk.checked); });
    const shuffleTxt = document.createElement('span');
    shuffleTxt.textContent = '乱序出题';
    shuffleLabel.append(shuffleChk, shuffleTxt);

    const startBtn = document.createElement('button');
    startBtn.type = 'button';
    startBtn.id = 'vsq-start-btn';
    startBtn.className = 'vsq-btn vsq-btn-pri';
    startBtn.disabled = eligibleItems.length === 0;
    startBtn.textContent = eligibleItems.length > 0
      ? ('开始' + QUIZ_MODES[ui.mode].shortLabel + '（' + eligibleItems.length + ' 词）')
      : '当前模式暂无可用词条';
    startBtn.addEventListener('click', () => startQuizWithItems(scopedItems, ui.mode));

    optRow.append(shuffleLabel, startBtn);
    card.append(optRow);

    if (scopedItems.length > 0 && eligibleItems.length === 0) {
      const warn = document.createElement('p');
      warn.className = 'vsq-warn-note';
      warn.textContent = '所选范围词条缺少中文释义，请切换为「听音拼写」模式。';
      card.append(warn);
    }
  }

  function renderActive(card) {
    const q = ui.questions[ui.currentIdx];
    if (!q) return;
    const total = ui.questions.length;
    const isLast = ui.currentIdx >= total - 1;

    // Header
    const head = document.createElement('div');
    head.className = 'vsq-head';
    const left = document.createElement('div');
    left.className = 'vsq-head-left';

    const progPill = document.createElement('span');
    progPill.className = 'vsq-pill';
    progPill.textContent = (ui.currentIdx + 1) + ' / ' + total;

    const modePill = document.createElement('span');
    modePill.className = 'vsq-pill vsq-pill-muted';
    modePill.textContent = QUIZ_MODES[ui.mode].label;

    const timerPill = document.createElement('span');
    timerPill.id = 'vsq-timer-clock';
    timerPill.className = 'vsq-pill vsq-pill-muted';
    timerPill.textContent = formatTimerClock(ui.elapsedSec);

    left.append(progPill, modePill, timerPill);

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'vsq-btn vsq-btn-ghost';
    exitBtn.textContent = '退出';
    exitBtn.addEventListener('click', () => {
      stopTimer();
      ui.step = 'setup';
      render();
    });
    head.append(left, exitBtn);
    card.append(head);

    // Progress bar
    const track = document.createElement('div');
    track.className = 'vsq-progress-track';
    const fill = document.createElement('div');
    fill.className = 'vsq-progress-fill';
    fill.style.width = Math.round(((ui.currentIdx + 1) / total) * 100) + '%';
    track.append(fill);
    card.append(track);

    // Prompt area
    const promptBox = document.createElement('div');
    promptBox.className = 'vsq-prompt-box';

    if (ui.mode === 'listen_spell') {
      const audioRow = document.createElement('div');
      audioRow.className = 'vsq-audio-row';

      const playBtn = document.createElement('button');
      playBtn.type = 'button';
      playBtn.className = 'vsq-play-btn';
      playBtn.append(makeSvgIcon(SPEAKER_PATHS, 18));
      const playLbl = document.createElement('span');
      playLbl.textContent = '重播发音';
      playBtn.append(playLbl);
      playBtn.addEventListener('click', () => speakQuizWord(q.item.word));

      const accSwitch = document.createElement('div');
      accSwitch.className = 'seg-group';
      accSwitch.setAttribute('role', 'group');
      accSwitch.setAttribute('aria-label', '自测口音');
      for (const [accKey, accLbl] of [['us', '美音'], ['uk', '英音']]) {
        const ab = document.createElement('button');
        ab.type = 'button';
        ab.className = 'seg-btn';
        ab.setAttribute('aria-pressed', String(ui.accent === accKey));
        ab.textContent = accLbl;
        ab.addEventListener('click', () => {
          syncAccentWithPage(accKey);
          speakQuizWord(q.item.word);
          render();
        });
        accSwitch.append(ab);
      }

      audioRow.append(playBtn, accSwitch);
      promptBox.append(audioRow);

      if (q.item.pos) {
        const posPill = document.createElement('span');
        posPill.className = 'vsq-pill vsq-pill-muted';
        posPill.textContent = '词性提示：' + (q.item.pos.endsWith('.') ? q.item.pos : q.item.pos + '.');
        promptBox.append(posPill);
      }

      const sub = document.createElement('p');
      sub.className = 'vsq-prompt-sub';
      sub.textContent = '请听发音拼写英文，按回车或点下一题提交';
      promptBox.append(sub);
    } else if (ui.mode === 'zh_spell') {
      if (q.item.pos) {
        const posPill = document.createElement('span');
        posPill.className = 'vsq-pill';
        posPill.textContent = q.item.pos.endsWith('.') ? q.item.pos : q.item.pos + '.';
        promptBox.append(posPill);
      }
      const meanEl = document.createElement('p');
      meanEl.className = 'vsq-prompt-meaning';
      meanEl.textContent = q.item.meaning;
      promptBox.append(meanEl);

      const sub = document.createElement('p');
      sub.className = 'vsq-prompt-sub';
      sub.textContent = '请拼写对应的英文单词或短语';
      promptBox.append(sub);
    } else {
      // choice_zh
      const wordEl = document.createElement('p');
      wordEl.className = 'vsq-prompt-word';
      wordEl.lang = 'en';
      wordEl.textContent = q.item.word;
      promptBox.append(wordEl);

      const audioRow = document.createElement('div');
      audioRow.className = 'vsq-audio-row';
      if (q.item.pos) {
        const posPill = document.createElement('span');
        posPill.className = 'vsq-pill vsq-pill-muted';
        posPill.textContent = q.item.pos.endsWith('.') ? q.item.pos : q.item.pos + '.';
        audioRow.append(posPill);
      }
      const speakBtn = document.createElement('button');
      speakBtn.type = 'button';
      speakBtn.className = 'vsq-btn vsq-btn-ghost';
      speakBtn.append(makeSvgIcon(SPEAKER_PATHS, 15));
      const spTxt = document.createElement('span');
      spTxt.textContent = '听发音';
      speakBtn.append(spTxt);
      speakBtn.addEventListener('click', () => speakQuizWord(q.item.word));
      audioRow.append(speakBtn);
      promptBox.append(audioRow);
    }

    card.append(promptBox);

    // Input or Choices
    if (ui.mode === 'choice_zh') {
      const choicesWrap = document.createElement('div');
      choicesWrap.className = 'vsq-choices';
      const letters = ['A', 'B', 'C', 'D'];
      const prevAns = ui.answers[ui.currentIdx] || '';

      q.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'vsq-choice-btn' + (prevAns && prevAns === opt.text ? ' is-selected' : '');
        btn.dataset.choiceIndex = String(idx);

        const keyBadge = document.createElement('span');
        keyBadge.className = 'vsq-choice-key';
        keyBadge.textContent = letters[idx] || String(idx + 1);

        const textSpan = document.createElement('span');
        textSpan.textContent = opt.text;

        btn.append(keyBadge, textSpan);
        btn.addEventListener('click', () => advanceQuestion(opt.text));
        choicesWrap.append(btn);
      });
      card.append(choicesWrap);

      const foot = document.createElement('div');
      foot.className = 'vsq-quiz-footer';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'vsq-btn vsq-btn-ghost';
      prevBtn.textContent = '上一题';
      prevBtn.disabled = ui.currentIdx === 0;
      prevBtn.addEventListener('click', () => {
        if (ui.currentIdx > 0) {
          ui.currentIdx -= 1;
          render();
        }
      });

      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'vsq-btn vsq-btn-ghost';
      skipBtn.textContent = isLast ? '不会，直接交卷' : '不会 / 跳过';
      skipBtn.addEventListener('click', () => advanceQuestion(''));
      foot.append(prevBtn, skipBtn);
      card.append(foot);
    } else {
      const form = document.createElement('form');
      form.className = 'vsq-spell-form';

      const input = document.createElement('input');
      input.id = 'vsq-spell-input';
      input.type = 'text';
      input.className = 'vsq-input';
      input.lang = 'en';
      input.value = ui.answers[ui.currentIdx] || '';
      input.placeholder = ui.mode === 'listen_spell' ? '输入听到的英文…' : '输入对应的英文…';
      input.setAttribute('autocomplete', 'off');
      input.setAttribute('autocorrect', 'off');
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('spellcheck', 'false');
      input.setAttribute('enterkeyhint', isLast ? 'done' : 'next');

      input.addEventListener('input', () => {
        ui.answers[ui.currentIdx] = input.value;
      });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.isComposing) {
          e.preventDefault();
          advanceQuestion(input.value);
        }
      });

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        advanceQuestion(input.value);
      });

      const foot = document.createElement('div');
      foot.className = 'vsq-quiz-footer';

      const leftBtns = document.createElement('div');
      leftBtns.className = 'vsq-btn-row';
      const prevBtn = document.createElement('button');
      prevBtn.type = 'button';
      prevBtn.className = 'vsq-btn vsq-btn-ghost';
      prevBtn.textContent = '上一题';
      prevBtn.disabled = ui.currentIdx === 0;
      prevBtn.addEventListener('click', () => {
        if (ui.currentIdx > 0) {
          ui.answers[ui.currentIdx] = input.value;
          ui.currentIdx -= 1;
          if (ui.mode === 'listen_spell' && ui.questions[ui.currentIdx]) {
            speakQuizWord(ui.questions[ui.currentIdx].item.word);
          }
          render();
        }
      });

      const skipBtn = document.createElement('button');
      skipBtn.type = 'button';
      skipBtn.className = 'vsq-btn vsq-btn-ghost';
      skipBtn.textContent = '不会 / 跳过';
      skipBtn.addEventListener('click', () => advanceQuestion(''));
      leftBtns.append(prevBtn, skipBtn);

      const nextBtn = document.createElement('button');
      nextBtn.type = 'submit';
      nextBtn.className = 'vsq-btn vsq-btn-pri';
      nextBtn.textContent = isLast ? '交卷判分' : '下一题';

      foot.append(leftBtns, nextBtn);
      form.append(input, foot);
      card.append(form);

      // Focus input cleanly after render
      try { input.focus(); } catch {}
    }
  }

  function renderSubmitting(card) {
    const box = document.createElement('div');
    box.className = 'vsq-loading-box';

    if (ui.submitError) {
      const err = document.createElement('p');
      err.className = 'vsq-warn-note';
      err.textContent = ui.submitError;
      box.append(err);

      const row = document.createElement('div');
      row.className = 'vsq-btn-row';

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'vsq-btn vsq-btn-pri';
      retryBtn.textContent = '重新提交判分';
      retryBtn.addEventListener('click', () => { void submitQuiz(ui.lastPayload); });

      const backBtn = document.createElement('button');
      backBtn.type = 'button';
      backBtn.className = 'vsq-btn';
      backBtn.textContent = '返回背词单';
      backBtn.addEventListener('click', () => setPanelOpen(false));

      row.append(retryBtn, backBtn);
      box.append(row);
    } else {
      const msg = document.createElement('p');
      msg.textContent = '正在判分并同步错词本…';
      box.append(msg);
    }

    card.append(box);
  }

  function handleSaveBattleCard() {
    if (!ui.summary) return;
    try {
      const canvas = renderBattleCardCanvas(ui.summary, { dpr: 2 });
      const dataUrl = typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : '';
      if (!dataUrl) return;
      ui.battleCardUrl = dataUrl;
      render();
      try {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'wayon-vocab-quiz-' + (ui.summary.day || 'report') + '.png';
        a.click();
      } catch {}
    } catch {}
  }

  function renderResult(card) {
    const s = ui.summary;
    if (!s) return;

    const head = document.createElement('div');
    head.className = 'vsq-head';
    const left = document.createElement('div');
    left.className = 'vsq-head-left';
    const title = document.createElement('h2');
    title.className = 'vsq-title';
    title.textContent = '自测成绩战报';
    const modePill = document.createElement('span');
    modePill.className = 'vsq-pill vsq-pill-muted';
    modePill.textContent = s.modeLabel;
    left.append(title, modePill);
    if (s.day) {
      const dayPill = document.createElement('span');
      dayPill.className = 'vsq-pill vsq-pill-muted';
      dayPill.textContent = s.day;
      left.append(dayPill);
    }

    const backTopBtn = document.createElement('button');
    backTopBtn.type = 'button';
    backTopBtn.className = 'vsq-btn vsq-btn-ghost';
    backTopBtn.textContent = '返回背词单';
    backTopBtn.addEventListener('click', () => setPanelOpen(false));
    head.append(left, backTopBtn);
    card.append(head);

    // Hero Score Card
    const hero = document.createElement('div');
    hero.className = 'vsq-report-hero';

    const scoreBlock = document.createElement('div');
    scoreBlock.className = 'vsq-score-block';
    const accEl = document.createElement('span');
    accEl.className = 'vsq-accuracy-num' + (s.accuracyPct >= 90 ? ' is-good' : (s.accuracyPct < 70 ? ' is-warn' : ''));
    accEl.textContent = s.accuracyPct + '%';
    const accLbl = document.createElement('span');
    accLbl.className = 'vsq-kpi-lbl';
    accLbl.textContent = '正确率';
    scoreBlock.append(accEl, accLbl);

    const kpis = document.createElement('div');
    kpis.className = 'vsq-kpis';
    const kpiData = [
      { val: String(s.correctCount), lbl: '答对' },
      { val: String(s.wrongCount), lbl: '答错' },
      { val: s.durationText, lbl: '用时' },
    ];
    for (const k of kpiData) {
      const item = document.createElement('div');
      item.className = 'vsq-kpi';
      const v = document.createElement('span');
      v.className = 'vsq-kpi-val';
      v.textContent = k.val;
      const l = document.createElement('span');
      l.className = 'vsq-kpi-lbl';
      l.textContent = k.lbl;
      item.append(v, l);
      kpis.append(item);
    }
    hero.append(scoreBlock, kpis);
    card.append(hero);

    // Sync notice
    const syncBanner = document.createElement('div');
    syncBanner.className = 'vsq-sync-banner' + (s.syncedWrongCount > 0 ? ' has-wrong' : '');
    syncBanner.textContent = s.syncNotice;
    card.append(syncBanner);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'vsq-btn-row';

    if (s.wrongItems.length > 0) {
      const retryWrongBtn = document.createElement('button');
      retryWrongBtn.type = 'button';
      retryWrongBtn.id = 'vsq-retry-wrong-btn';
      retryWrongBtn.className = 'vsq-btn vsq-btn-pri';
      retryWrongBtn.textContent = '仅重测错词（' + s.wrongItems.length + '）';
      retryWrongBtn.addEventListener('click', () => startQuizWithItems(s.wrongItems, s.mode));
      actions.append(retryWrongBtn);
    }

    const savePngBtn = document.createElement('button');
    savePngBtn.type = 'button';
    savePngBtn.id = 'vsq-save-card-btn';
    savePngBtn.className = s.wrongItems.length > 0 ? 'vsq-btn' : 'vsq-btn vsq-btn-pri';
    savePngBtn.textContent = '保存战报图 PNG';
    savePngBtn.addEventListener('click', handleSaveBattleCard);
    actions.append(savePngBtn);

    const againBtn = document.createElement('button');
    againBtn.type = 'button';
    againBtn.className = 'vsq-btn';
    againBtn.textContent = '换模式再测';
    againBtn.addEventListener('click', () => {
      ui.step = 'setup';
      ui.battleCardUrl = '';
      void ensureHistoryLoaded(true);
      render();
    });
    actions.append(againBtn);

    const returnBtn = document.createElement('button');
    returnBtn.type = 'button';
    returnBtn.className = 'vsq-btn vsq-btn-ghost';
    returnBtn.textContent = '返回背词单';
    returnBtn.addEventListener('click', () => setPanelOpen(false));
    actions.append(returnBtn);

    card.append(actions);

    // Inline PNG preview for WeChat long-press saving
    if (ui.battleCardUrl) {
      const prevWrap = document.createElement('div');
      prevWrap.className = 'vsq-card-preview';
      const img = document.createElement('img');
      img.className = 'vsq-card-preview-img';
      img.alt = '词汇自测战报图';
      img.src = ui.battleCardUrl;
      const tip = document.createElement('p');
      tip.className = 'vsq-card-preview-tip';
      tip.textContent = '已生成高清战报图 · 微信内可长按上方图片保存或转发给老师';
      prevWrap.append(img, tip);
      card.append(prevWrap);
    }

    // Word-by-word breakdown (wrong words first for instant review)
    const listHead = document.createElement('div');
    listHead.className = 'vsq-head';
    const listLbl = document.createElement('div');
    listLbl.className = 'vsq-label';
    listLbl.textContent = '逐词核对（' + s.results.length + ' 词）';
    listHead.append(listLbl);

    if (s.wrongCount > 0 && s.correctCount > 0) {
      const filterGroup = document.createElement('div');
      filterGroup.className = 'seg-group';
      for (const [fId, fLbl] of [['all', '全部'], ['wrong', '只看错词 (' + s.wrongCount + ')']]) {
        const fb = document.createElement('button');
        fb.type = 'button';
        fb.className = 'seg-btn';
        fb.setAttribute('aria-pressed', String(ui.resultFilter === fId));
        fb.textContent = fLbl;
        fb.addEventListener('click', () => {
          ui.resultFilter = fId;
          render();
        });
        filterGroup.append(fb);
      }
      listHead.append(filterGroup);
    }
    card.append(listHead);

    const sorted = [
      ...s.results.filter(r => !r.correct),
      ...s.results.filter(r => r.correct),
    ];
    const shown = ui.resultFilter === 'wrong' ? sorted.filter(r => !r.correct) : sorted;

    const ul = document.createElement('ul');
    ul.className = 'vsq-result-list';
    for (const r of shown) {
      const li = document.createElement('li');
      li.className = 'vsq-result-item' + (r.correct ? '' : ' is-wrong');

      const main = document.createElement('div');
      main.className = 'vsq-result-main';

      const wRow = document.createElement('div');
      wRow.className = 'vsq-result-word-row';

      const mark = document.createElement('span');
      mark.className = 'vsq-result-mark ' + (r.correct ? 'is-ok' : 'is-wrong');
      mark.textContent = r.correct ? '✓' : '✗';

      const wordEl = document.createElement('span');
      wordEl.className = 'vsq-result-word';
      wordEl.lang = 'en';
      wordEl.textContent = r.word;
      wRow.append(mark, wordEl);

      if (r.pos) {
        const posEl = document.createElement('span');
        posEl.className = 'vl-pos';
        posEl.textContent = r.pos.endsWith('.') ? r.pos : r.pos + '.';
        wRow.append(posEl);
      }
      main.append(wRow);

      if (r.meaning) {
        const mEl = document.createElement('div');
        mEl.className = 'vsq-result-meaning';
        mEl.textContent = r.meaning;
        main.append(mEl);
      }

      if (!r.correct) {
        const diff = document.createElement('div');
        diff.className = 'vsq-result-diff';
        const yourSpan = document.createElement('span');
        yourSpan.textContent = '你的作答：';
        const ansSpan = document.createElement('span');
        ansSpan.className = 'vsq-result-wrong-ans';
        ansSpan.textContent = r.userAnswer || '（未作答）';
        const expSpan = document.createElement('span');
        expSpan.textContent = '正确答案：' + (s.mode === 'choice_zh' ? (r.meaning || r.expected) : r.expected);
        diff.append(yourSpan, ansSpan, expSpan);
        main.append(diff);
      }

      const spkBtn = document.createElement('button');
      spkBtn.type = 'button';
      spkBtn.className = 'vsq-result-speak';
      spkBtn.setAttribute('aria-label', '朗读：' + r.word);
      spkBtn.append(makeSvgIcon(SPEAKER_PATHS, 16));
      spkBtn.addEventListener('click', () => speakQuizWord(r.word));

      li.append(main, spkBtn);
      ul.append(li);
    }
    card.append(ul);
  }

  function render() {
    panelEl.textContent = '';
    if (!ui.open) return;
    const card = document.createElement('div');
    card.className = 'vsq-card';
    if (ui.step === 'active') renderActive(card);
    else if (ui.step === 'submitting') renderSubmitting(card);
    else if (ui.step === 'result') renderResult(card);
    else renderSetup(card);
    panelEl.append(card);
  }

  function applyPortalState(nextPortal) {
    const prevKey = ui.portal
      ? (ui.portal.portalCode + '|' + ui.portal.activeDay + '|' + ui.portal.activeTabType)
      : '';
    ui.portal = nextPortal || null;
    if (nextPortal?.accent === 'uk' || nextPortal?.accent === 'us') {
      ui.accent = nextPortal.accent;
    }

    const eligible = isEligiblePortal(ui.portal);
    launchBtn.hidden = !eligible;
    if (!eligible) {
      if (ui.open) setPanelOpen(false);
      return;
    }

    const nextKey = ui.portal.portalCode + '|' + ui.portal.activeDay + '|' + ui.portal.activeTabType;
    if (prevKey && prevKey !== nextKey) {
      // Switched date or tab: close active quiz cleanly and reset history cache for new day
      if (ui.open) setPanelOpen(false);
      ui.step = 'setup';
      ui.historyLoadedKey = '';
      ui.historyRows = [];
      ui.historyWrongItems = [];
    }

    updateLaunchButtonContent();
    if (ui.open && ui.step === 'setup') {
      render();
    }
  }

  launchBtn.addEventListener('click', () => {
    if (!isEligiblePortal(ui.portal)) return;
    if (ui.open) {
      setPanelOpen(false);
      return;
    }
    ui.portal?.stopPlayback?.();
    ui.step = 'setup';
    ui.battleCardUrl = '';
    setPanelOpen(true);
    render();
    void ensureHistoryLoaded(false);
  });

  const target = typeof window !== 'undefined' ? window : globalThis;
  target?.addEventListener?.('wayon:vocab-list-ready', (e) => {
    applyPortalState(e?.detail || globalThis.wayonVocabList?.getPortalState?.());
  });

  // Hydrate immediately in case vocab-list.js already rendered before this script attached
  const initialPortal = globalThis.wayonVocabList?.getPortalState?.();
  if (initialPortal) applyPortalState(initialPortal);
})();
