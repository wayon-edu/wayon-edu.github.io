/* Wayon 晨读美文 · Standalone public student reader (zero login, zero PII, zero CDN). */
(function (globalScope) {
  'use strict';

  var STORAGE_KEYS = {
    lastPassage: 'wayon_reading_last_p',
    accent: 'wayon_reading_accent',
    speed: 'wayon_reading_speed',
    theme: 'wayon_reading_theme',
  };

  var ALLOWED_SPEEDS = [0.75, 0.9, 1, 1.25];
  var ALLOWED_ACCENTS = ['us', 'uk'];
  var DEFAULT_AUDIO_BASE =
    'https://qcjyllyatiawkftwqfjf.supabase.co/storage/v1/object/public/wayon-morning-audio';

  var IRREGULAR_LEMMAS = {
    "won't": ['will'],
    "can't": ['can'],
    "shan't": ['shall'],
    "don't": ['do'],
    "doesn't": ['do', 'does'],
    "didn't": ['do', 'did'],
    "isn't": ['be', 'is'],
    "aren't": ['be', 'are'],
    "wasn't": ['be', 'was'],
    "weren't": ['be', 'were'],
    "haven't": ['have'],
    "hasn't": ['have', 'has'],
    "hadn't": ['have', 'had'],
    "wouldn't": ['would'],
    "couldn't": ['could'],
    "shouldn't": ['should'],
    "mustn't": ['must'],
    "i'm": ['i'],
    "it's": ['it'],
    "that's": ['that'],
    "there's": ['there'],
    "what's": ['what'],
    "who's": ['who'],
    "let's": ['let'],
  };

  /* ========================================================================
     1. PURE CORE HELPERS (Unit-tested via WayonReadingCore)
     ======================================================================== */

  function normalizeWordKey(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/[\u2018\u2019\u2032]/g, "'")
      .replace(/[\u2010\u2011\u2012\u2013]/g, '-')
      .trim()
      .replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, '')
      .toLowerCase();
  }

  function parsePassageIdFromLocation(search, hash) {
    var raw = null;
    if (typeof search === 'string' && search) {
      try {
        var params = new URLSearchParams(search.charAt(0) === '?' ? search : '?' + search);
        raw = params.get('p') || params.get('passage');
      } catch (_) {
        var m = search.match(/[?&](?:p|passage)=([^&]+)/i);
        if (m) raw = decodeURIComponent(m[1]);
      }
    }
    if (raw) {
      var qMatch = String(raw).trim().match(/^p?0*(\d+)$/i);
      if (qMatch) {
        var n = parseInt(qMatch[1], 10);
        if (n > 0) return n;
      }
    }
    if (typeof hash === 'string' && hash) {
      var hMatch = hash.trim().match(/^#?p?0*(\d+)$/i);
      if (hMatch) {
        var hn = parseInt(hMatch[1], 10);
        if (hn > 0) return hn;
      }
    }
    return null;
  }

  function buildPassageUrl(currentHref, passageId) {
    var idStr = String(passageId);
    try {
      var url = new URL(currentHref, 'https://wayon-edu.github.io/');
      url.searchParams.set('p', idStr);
      if (/^#?p?\d+$/i.test(url.hash || '')) {
        url.hash = '';
      }
      return url.pathname + url.search + url.hash;
    } catch (_) {
      return '?p=' + encodeURIComponent(idStr);
    }
  }

  function generateInflectionCandidates(key) {
    var k = normalizeWordKey(key);
    if (!k) return [];
    var out = [];
    var seen = Object.create(null);
    seen[k] = true;

    function push(c) {
      if (c && c.length >= 2 && !seen[c]) {
        seen[c] = true;
        out.push(c);
      }
    }

    if (IRREGULAR_LEMMAS[k]) {
      for (var ir = 0; ir < IRREGULAR_LEMMAS[k].length; ir++) {
        push(IRREGULAR_LEMMAS[k][ir]);
      }
    }

    // Possessive / contraction endings
    if (/(?:'s|'d|'ll|'ve|'re|'m)$/.test(k)) {
      push(k.replace(/(?:'s|'d|'ll|'ve|'re|'m)$/, ''));
    }
    if (/n't$/.test(k) && k.length > 3) {
      push(k.slice(0, -3));
    }

    // Plural & 3rd-person singular
    if (k.endsWith('ies') && k.length > 4) {
      push(k.slice(0, -3) + 'y');
    }
    if (k.endsWith('ves') && k.length > 4) {
      push(k.slice(0, -3) + 'f');
      push(k.slice(0, -3) + 'fe');
    }
    if (k.endsWith('es') && k.length > 3) {
      push(k.slice(0, -2));
      push(k.slice(0, -1));
    } else if (k.endsWith('s') && !k.endsWith('ss') && k.length > 3) {
      push(k.slice(0, -1));
    }

    // Past & past participle (-ed)
    if (k.endsWith('ied') && k.length > 4) {
      push(k.slice(0, -3) + 'y');
    }
    if (k.endsWith('ed') && k.length > 3) {
      var stemEd = k.slice(0, -2);
      var stemD = k.slice(0, -1);
      push(stemD);
      push(stemEd);
      if (stemEd.length >= 3 && stemEd.charAt(stemEd.length - 1) === stemEd.charAt(stemEd.length - 2)) {
        push(stemEd.slice(0, -1));
      }
    }

    // Present participle (-ing)
    if (k.endsWith('ying') && k.length > 5) {
      push(k.slice(0, -4) + 'ie');
    }
    if (k.endsWith('ing') && k.length > 4) {
      var stemIng = k.slice(0, -3);
      push(stemIng);
      push(stemIng + 'e');
      if (stemIng.length >= 3 && stemIng.charAt(stemIng.length - 1) === stemIng.charAt(stemIng.length - 2)) {
        push(stemIng.slice(0, -1));
      }
    }

    // Comparative / superlative
    if (k.endsWith('ier') && k.length > 4) push(k.slice(0, -3) + 'y');
    if (k.endsWith('iest') && k.length > 5) push(k.slice(0, -4) + 'y');
    if (k.endsWith('er') && k.length > 4) {
      var stemEr = k.slice(0, -2);
      push(stemEr);
      push(stemEr + 'e');
      if (stemEr.length >= 3 && stemEr.charAt(stemEr.length - 1) === stemEr.charAt(stemEr.length - 2)) {
        push(stemEr.slice(0, -1));
      }
    }
    if (k.endsWith('est') && k.length > 5) {
      var stemEst = k.slice(0, -3);
      push(stemEst);
      push(stemEst + 'e');
      if (stemEst.length >= 3 && stemEst.charAt(stemEst.length - 1) === stemEst.charAt(stemEst.length - 2)) {
        push(stemEst.slice(0, -1));
      }
    }

    // Adverbs
    if (k.endsWith('ily') && k.length > 5) push(k.slice(0, -3) + 'y');
    if (k.endsWith('ly') && k.length > 4) push(k.slice(0, -2));

    return out;
  }

  function findVocabItem(passageVocab, targetKey) {
    if (!Array.isArray(passageVocab) || !targetKey) return null;
    for (var i = 0; i < passageVocab.length; i++) {
      var item = passageVocab[i];
      if (!item || typeof item.word !== 'string') continue;
      if (normalizeWordKey(item.word) === targetKey) {
        return item;
      }
    }
    return null;
  }

  function lookupWordEntry(wordKey, wordText, dictEntries, passageVocab) {
    var key = normalizeWordKey(wordKey || wordText || '');
    var displayWord = (wordText || wordKey || '').trim();
    var dict = dictEntries && typeof dictEntries === 'object' ? dictEntries : {};

    function resolveForKey(candidateKey) {
      var d = Object.prototype.hasOwnProperty.call(dict, candidateKey) ? dict[candidateKey] : null;
      var v = findVocabItem(passageVocab, candidateKey);
      if (!d && !v) return null;
      var us = (d && d.us) || (v && v.ipa) || '';
      var uk = (d && d.uk) || (d && d.us) || (v && v.ipa) || '';
      var pos = (d && d.pos) || (v && v.pos) || '';
      var zh = (d && d.zh) || (v && v.meaning) || '';
      return {
        word: displayWord || candidateKey,
        key: key,
        matchedKey: candidateKey,
        lemma: candidateKey !== key ? candidateKey : '',
        us: us,
        uk: uk,
        pos: pos,
        zh: zh,
        found: Boolean(zh || us || uk),
      };
    }

    var exact = resolveForKey(key);
    if (exact && exact.found) return exact;

    var candidates = generateInflectionCandidates(key);
    for (var i = 0; i < candidates.length; i++) {
      var hit = resolveForKey(candidates[i]);
      if (hit && hit.found) return hit;
    }

    return {
      word: displayWord || key,
      key: key,
      matchedKey: '',
      lemma: '',
      us: '',
      uk: '',
      pos: '',
      zh: '',
      found: false,
    };
  }

  function buildParagraphSegments(paragraphText, pIndex, sentences, words) {
    var text = typeof paragraphText === 'string' ? paragraphText : '';
    var pSentences = [];
    if (Array.isArray(sentences)) {
      for (var i = 0; i < sentences.length; i++) {
        var s = sentences[i];
        if (s && s.p === pIndex) {
          pSentences.push({
            si: typeof s.si === 'number' ? s.si : i,
            p: pIndex,
            start: Math.max(0, Math.min(text.length, Number(s.start) || 0)),
            end: Math.max(0, Math.min(text.length, Number(s.end) || 0)),
            wStart: s.wStart,
            wEnd: s.wEnd,
          });
        }
      }
    }

    if (!pSentences.length && text.length > 0) {
      pSentences.push({
        si: pIndex,
        p: pIndex,
        start: 0,
        end: text.length,
        wStart: 0,
        wEnd: -1,
      });
    }

    pSentences.sort(function (a, b) {
      return a.start - b.start || a.si - b.si;
    });

    var pWords = [];
    if (Array.isArray(words)) {
      for (var j = 0; j < words.length; j++) {
        var w = words[j];
        if (w && w.p === pIndex) {
          pWords.push(w);
        }
      }
    }
    pWords.sort(function (a, b) {
      return a.start - b.start || a.i - b.i;
    });

    var segments = [];
    var cursor = 0;

    for (var siIdx = 0; siIdx < pSentences.length; siIdx++) {
      var sent = pSentences[siIdx];
      var sStart = Math.max(cursor, sent.start);
      var sEnd = Math.max(sStart, sent.end);

      if (sStart > cursor) {
        segments.push({ type: 'text', text: text.slice(cursor, sStart) });
      }

      var tokens = [];
      var sCursor = sStart;
      for (var wi = 0; wi < pWords.length; wi++) {
        var word = pWords[wi];
        if (word.end <= sStart || word.start >= sEnd) continue;
        var wStart = Math.max(sCursor, word.start);
        var wEnd = Math.min(sEnd, Math.max(wStart, word.end));
        if (wStart > sCursor) {
          tokens.push({ type: 'text', text: text.slice(sCursor, wStart) });
        }
        var sliceText = text.slice(wStart, wEnd);
        tokens.push({
          type: 'word',
          i: word.i,
          p: pIndex,
          si: typeof word.si === 'number' ? word.si : sent.si,
          key: word.key || normalizeWordKey(sliceText || word.text),
          text: sliceText || word.text || '',
        });
        sCursor = wEnd;
      }

      if (sCursor < sEnd) {
        tokens.push({ type: 'text', text: text.slice(sCursor, sEnd) });
      }

      segments.push({
        type: 'sentence',
        si: sent.si,
        p: pIndex,
        start: sStart,
        end: sEnd,
        tokens: tokens,
      });
      cursor = sEnd;
    }

    if (cursor < text.length) {
      segments.push({ type: 'text', text: text.slice(cursor) });
    }

    return segments;
  }

  function splitFirstLetterMask(wordText) {
    var text = typeof wordText === 'string' ? wordText : '';
    var letterMatches = text.match(/[A-Za-z]/g);
    if (!letterMatches || letterMatches.length < 2) {
      return { head: text, tail: '', maskable: false };
    }
    var firstIdx = text.search(/[A-Za-z]/);
    if (firstIdx < 0 || firstIdx + 1 >= text.length) {
      return { head: text, tail: '', maskable: false };
    }
    return {
      head: text.slice(0, firstIdx + 1),
      tail: text.slice(firstIdx + 1),
      maskable: true,
    };
  }

  function filterPassages(passages, query) {
    if (!Array.isArray(passages)) return [];
    var raw = typeof query === 'string' ? query.trim() : '';
    if (!raw) return passages.slice();
    var q = raw.toLowerCase();
    var numMatch = q.match(/^(?:passage\s*|p\s*)?0*(\d+)$/i);
    var exactNum = numMatch ? parseInt(numMatch[1], 10) : null;

    var exactHits = [];
    var otherHits = [];

    for (var i = 0; i < passages.length; i++) {
      var p = passages[i];
      if (!p) continue;
      if (exactNum !== null && p.id === exactNum) {
        exactHits.push(p);
        continue;
      }
      var idStr = String(p.id || '');
      var codeStr = String(p.code || '').toLowerCase();
      var title = String(p.title || '').toLowerCase();
      var titleZh = String(p.titleZh || '').toLowerCase();
      var source = String(p.source || '').toLowerCase();

      if (
        idStr.indexOf(q) !== -1 ||
        (exactNum !== null && idStr.indexOf(String(exactNum)) !== -1) ||
        codeStr.indexOf(q) !== -1 ||
        ('passage ' + idStr).indexOf(q) !== -1 ||
        title.indexOf(q) !== -1 ||
        titleZh.indexOf(q) !== -1 ||
        source.indexOf(q) !== -1
      ) {
        otherHits.push(p);
      }
    }

    return exactHits.concat(otherHits);
  }

  function findActiveTiming(timings, currentMs) {
    if (!timings || !Number.isFinite(currentMs) || currentMs < 0) {
      return { wordIndex: null, sentenceIndex: null };
    }

    var words = Array.isArray(timings.words) ? timings.words : [];
    var sentences = Array.isArray(timings.sentences) ? timings.sentences : [];

    var wordIndex = null;
    if (words.length > 0) {
      var lo = 0;
      var hi = words.length - 1;
      var idx = -1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        if (words[mid].s <= currentMs) {
          idx = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (idx >= 0) {
        var w = words[idx];
        var next = words[idx + 1];
        if (currentMs <= w.e) {
          wordIndex = w.i;
        } else if (next && currentMs < next.s && next.s - w.e <= 220) {
          wordIndex = w.i;
        } else if (!next && currentMs - w.e <= 120) {
          wordIndex = w.i;
        }
      }
    }

    var sentenceIndex = null;
    for (var si = 0; si < sentences.length; si++) {
      var s = sentences[si];
      if (!s) continue;
      if (currentMs >= s.s && currentMs <= s.e + 60) {
        sentenceIndex = typeof s.si === 'number' ? s.si : si;
        break;
      }
    }
    if (sentenceIndex === null && wordIndex !== null && sentences.length > 0) {
      for (var sj = 0; sj < sentences.length; sj++) {
        var sc = sentences[sj];
        if (sc && wordIndex >= sc.wStart && wordIndex <= sc.wEnd) {
          sentenceIndex = typeof sc.si === 'number' ? sc.si : sj;
          break;
        }
      }
    }

    return { wordIndex: wordIndex, sentenceIndex: sentenceIndex };
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    var total = Math.floor(seconds);
    var mins = Math.floor(total / 60);
    var secs = total % 60;
    return mins + ':' + (secs < 10 ? '0' : '') + secs;
  }

  function buildAudioUrls(audioBase, accent, code) {
    var base = String(audioBase || DEFAULT_AUDIO_BASE).replace(/\/+$/, '');
    var acc = accent === 'uk' ? 'uk' : 'us';
    var safeCode = encodeURIComponent(String(code || ''));
    return {
      mp3: base + '/' + acc + '/' + safeCode + '.mp3',
      timings: base + '/timings/' + acc + '/' + safeCode + '.json',
    };
  }

  function buildYoudaoVoiceUrl(word, accent) {
    var type = accent === 'uk' ? 1 : 2;
    return 'https://dict.youdao.com/dictvoice?audio=' + encodeURIComponent(String(word || '').trim()) + '&type=' + type;
  }

  function clampPopoverPosition(anchorRect, popRect, viewport, padding, playerHeight) {
    var pad = typeof padding === 'number' ? padding : 12;
    var dockH = typeof playerHeight === 'number' ? playerHeight : 112;
    var vw = viewport.width || 1024;
    var vh = viewport.height || 768;
    var pw = popRect.width || 336;
    var ph = popRect.height || 210;

    var x = anchorRect.left + anchorRect.width / 2 - pw / 2;
    x = Math.max(pad, Math.min(x, vw - pw - pad));

    var maxBottom = vh - dockH - pad;
    var yBelow = anchorRect.bottom + 10;
    var yAbove = anchorRect.top - ph - 10;
    var placement = 'below';
    var y = yBelow;

    if (yBelow + ph > maxBottom && yAbove >= 64) {
      y = yAbove;
      placement = 'above';
    } else if (yBelow + ph > maxBottom) {
      y = Math.max(64, maxBottom - ph);
    }

    return {
      x: Math.round(x),
      y: Math.round(y),
      placement: placement,
    };
  }

  var Core = {
    STORAGE_KEYS: STORAGE_KEYS,
    ALLOWED_SPEEDS: ALLOWED_SPEEDS,
    ALLOWED_ACCENTS: ALLOWED_ACCENTS,
    DEFAULT_AUDIO_BASE: DEFAULT_AUDIO_BASE,
    normalizeWordKey: normalizeWordKey,
    parsePassageIdFromLocation: parsePassageIdFromLocation,
    buildPassageUrl: buildPassageUrl,
    generateInflectionCandidates: generateInflectionCandidates,
    lookupWordEntry: lookupWordEntry,
    buildParagraphSegments: buildParagraphSegments,
    splitFirstLetterMask: splitFirstLetterMask,
    filterPassages: filterPassages,
    findActiveTiming: findActiveTiming,
    formatTime: formatTime,
    buildAudioUrls: buildAudioUrls,
    buildYoudaoVoiceUrl: buildYoudaoVoiceUrl,
    clampPopoverPosition: clampPopoverPosition,
  };

  globalScope.WayonReadingCore = Core;

  /* ========================================================================
     2. BROWSER RUNTIME CONTROLLER
     ======================================================================== */

  if (typeof document === 'undefined' || typeof window === 'undefined') {
    return;
  }

  function initReadingApp() {
    var dom = {
      header: document.getElementById('site-header'),
      passageBadgeBtn: document.getElementById('passage-badge-btn'),
      passageBadgeText: document.getElementById('passage-badge-text'),
      themeToggleBtn: document.getElementById('theme-toggle-btn'),
      tocOpenBtn: document.getElementById('toc-open-btn'),
      accentUsBtn: document.getElementById('accent-us-btn'),
      accentUkBtn: document.getElementById('accent-uk-btn'),
      reciteToggleBtn: document.getElementById('recite-toggle-btn'),

      loadingState: document.getElementById('loading-state'),
      errorState: document.getElementById('error-state'),
      errorMessage: document.getElementById('error-message'),
      retryBtn: document.getElementById('retry-btn'),
      passageView: document.getElementById('passage-view'),

      metaPassageId: document.getElementById('meta-passage-id'),
      metaSource: document.getElementById('meta-source'),
      metaWordCount: document.getElementById('meta-word-count'),
      passageTitle: document.getElementById('passage-title'),
      passageTitleZh: document.getElementById('passage-title-zh'),
      reciteBar: document.getElementById('recite-bar'),
      reciteFirstLetterBtn: document.getElementById('recite-first-letter-btn'),
      reciteTranslationBtn: document.getElementById('recite-translation-btn'),
      recitePeekAllBtn: document.getElementById('recite-peek-all-btn'),
      reciteExitBtn: document.getElementById('recite-exit-btn'),
      reciteHint: document.getElementById('recite-hint'),
      passageBody: document.getElementById('passage-body'),
      readerTip: document.getElementById('reader-tip'),

      secTranslation: document.getElementById('sec-translation'),
      contentTranslation: document.getElementById('content-translation'),
      secVocab: document.getElementById('sec-vocab'),
      vocabCount: document.getElementById('vocab-count'),
      contentVocab: document.getElementById('content-vocab'),
      secPhrases: document.getElementById('sec-phrases'),
      phrasesCount: document.getElementById('phrases-count'),
      contentPhrases: document.getElementById('content-phrases'),
      secNotes: document.getElementById('sec-notes'),
      notesCount: document.getElementById('notes-count'),
      contentNotes: document.getElementById('content-notes'),

      pagerPrevBtn: document.getElementById('pager-prev-btn'),
      pagerPrevLabel: document.getElementById('pager-prev-label'),
      pagerNextBtn: document.getElementById('pager-next-btn'),
      pagerNextLabel: document.getElementById('pager-next-label'),

      playerDock: document.getElementById('audio-player'),
      passageAudio: document.getElementById('passage-audio'),
      wordAudio: document.getElementById('word-audio'),
      loopStrip: document.getElementById('loop-strip'),
      loopSentenceLabel: document.getElementById('loop-sentence-label'),
      prevSentenceBtn: document.getElementById('prev-sentence-btn'),
      nextSentenceBtn: document.getElementById('next-sentence-btn'),
      closeLoopBtn: document.getElementById('close-loop-btn'),
      timeCurrent: document.getElementById('time-current'),
      timeDuration: document.getElementById('time-duration'),
      scrubber: document.getElementById('audio-scrubber'),
      speedBtn: document.getElementById('speed-btn'),
      speedMenu: document.getElementById('speed-menu'),
      prevPassageBtn: document.getElementById('prev-passage-btn'),
      playPauseBtn: document.getElementById('play-pause-btn'),
      nextPassageBtn: document.getElementById('next-passage-btn'),
      loopToggleBtn: document.getElementById('loop-toggle-btn'),

      wordPopover: document.getElementById('word-popover'),
      wpWord: document.getElementById('wp-word'),
      wpPos: document.getElementById('wp-pos'),
      wpCloseBtn: document.getElementById('wp-close-btn'),
      wpUsBtn: document.getElementById('wp-us-btn'),
      wpUkBtn: document.getElementById('wp-uk-btn'),
      wpIpaUs: document.getElementById('wp-ipa-us'),
      wpIpaUk: document.getElementById('wp-ipa-uk'),
      wpMeaning: document.getElementById('wp-meaning'),
      wpLemma: document.getElementById('wp-lemma'),
      wpPlaySentenceBtn: document.getElementById('wp-play-sentence-btn'),
      wpLoopSentenceBtn: document.getElementById('wp-loop-sentence-btn'),

      tocDrawer: document.getElementById('toc-drawer'),
      tocCount: document.getElementById('toc-count'),
      tocCloseBtn: document.getElementById('toc-close-btn'),
      tocSearch: document.getElementById('toc-search'),
      tocSearchClear: document.getElementById('toc-search-clear'),
      tocList: document.getElementById('toc-list'),
      tocEmpty: document.getElementById('toc-empty'),

      toast: document.getElementById('toast'),
      liveStatus: document.getElementById('live-status'),
    };

    if (!dom.passageBody || !dom.passageAudio) {
      return null;
    }

    function safeGet(key) {
      try {
        return window.localStorage.getItem(key);
      } catch (_) {
        return null;
      }
    }

    function safeSet(key, val) {
      try {
        window.localStorage.setItem(key, String(val));
      } catch (_) {}
    }

    function safeRemove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch (_) {}
    }

    function readSavedAccent() {
      var saved = safeGet(STORAGE_KEYS.accent);
      return ALLOWED_ACCENTS.indexOf(saved) !== -1 ? saved : 'us';
    }

    function readSavedSpeed() {
      var saved = parseFloat(safeGet(STORAGE_KEYS.speed));
      return ALLOWED_SPEEDS.indexOf(saved) !== -1 ? saved : 1;
    }

    var state = {
      audioBase: DEFAULT_AUDIO_BASE,
      passages: [],
      passagesById: Object.create(null),
      dictEntries: Object.create(null),
      timingsCache: Object.create(null),
      timingsInFlight: Object.create(null),

      currentId: null,
      accent: readSavedAccent(),
      speed: readSavedSpeed(),
      reciteMode: 'off', // 'off' | 'first-letter' | 'translation'
      peekedWords: Object.create(null),
      peekedSentences: Object.create(null),
      allPeeked: false,

      sentenceLoop: false,
      loopSentenceIndex: 0,
      activeWordIndex: null,
      activeSentenceIndex: null,

      isScrubbing: false,
      pendingSeekSec: null,
      pendingSeekRatio: null,
      pendingSentenceSeek: null,

      selectedWord: null, // { i, si, key, text, el }
      wordPlaySeq: 0,
      sliceStopTimer: null,
      wordFallbackTimer: null,
      rafId: null,
      lastManualScrollTs: 0,
      toastTimer: null,
      tocQuery: '',
    };

    var wordElMap = Object.create(null);
    var sentenceElMap = Object.create(null);

    /* ---- Theme Handling (dark-mode-toggle compliant) ---- */
    var themeMq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;

    function getSystemScheme() {
      return themeMq && themeMq.matches ? 'dark' : 'light';
    }

    function applySchemeOverride(override) {
      var meta = document.querySelector('meta[name="color-scheme"]');
      if (override === 'light' || override === 'dark') {
        if (meta) meta.setAttribute('content', override);
        document.documentElement.setAttribute('data-theme', override);
      } else {
        if (meta) meta.setAttribute('content', 'light dark');
        document.documentElement.removeAttribute('data-theme');
      }
    }

    function toggleTheme() {
      var stored = safeGet(STORAGE_KEYS.theme);
      var rendered = stored === 'light' || stored === 'dark' ? stored : getSystemScheme();
      var target = rendered === 'dark' ? 'light' : 'dark';
      if (target === getSystemScheme()) {
        safeRemove(STORAGE_KEYS.theme);
        applySchemeOverride(null);
      } else {
        safeSet(STORAGE_KEYS.theme, target);
        applySchemeOverride(target);
      }
    }

    if (dom.themeToggleBtn) {
      dom.themeToggleBtn.addEventListener('click', toggleTheme);
    }

    window.addEventListener('storage', function (ev) {
      if (ev && ev.key === STORAGE_KEYS.theme) {
        var val = ev.newValue === 'light' || ev.newValue === 'dark' ? ev.newValue : null;
        applySchemeOverride(val);
      }
    });

    if (themeMq && typeof themeMq.addEventListener === 'function') {
      themeMq.addEventListener('change', function () {
        // Keep stored override intact; only CSS media query responds when no override exists.
      });
    }

    /* ---- Toast & Live Announcements ---- */
    function showToast(msg) {
      if (!dom.toast) return;
      dom.toast.textContent = msg;
      dom.toast.hidden = false;
      clearTimeout(state.toastTimer);
      state.toastTimer = setTimeout(function () {
        dom.toast.hidden = true;
      }, 2800);
    }

    function announce(msg) {
      if (dom.liveStatus) {
        dom.liveStatus.textContent = msg;
      }
    }

    function prefersReducedMotion() {
      return Boolean(
        typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      );
    }

    function getCurrentPassage() {
      return state.currentId != null ? state.passagesById[state.currentId] || null : null;
    }

    function getCurrentPassageIndex() {
      for (var i = 0; i < state.passages.length; i++) {
        if (state.passages[i].id === state.currentId) return i;
      }
      return -1;
    }

    function getCachedTimings(passage, accent) {
      if (!passage) return null;
      var key = (accent || state.accent) + ':' + passage.code;
      return state.timingsCache[key] || null;
    }

    function getSentenceCount(passage) {
      if (!passage) return 0;
      if (Array.isArray(passage.sentences) && passage.sentences.length > 0) {
        return passage.sentences.length;
      }
      return Array.isArray(passage.paragraphs) ? passage.paragraphs.length : 0;
    }

    /* ---- Timing Lazy Fetch ---- */
    function fetchTimingsFor(passage, accent) {
      if (!passage || !passage.code) return Promise.resolve(null);
      var acc = accent === 'uk' ? 'uk' : 'us';
      var cacheKey = acc + ':' + passage.code;
      if (state.timingsCache[cacheKey]) {
        return Promise.resolve(state.timingsCache[cacheKey]);
      }
      if (state.timingsInFlight[cacheKey]) {
        return state.timingsInFlight[cacheKey];
      }
      var urls = buildAudioUrls(state.audioBase, acc, passage.code);
      var req = fetch(urls.timings)
        .then(function (res) {
          if (!res.ok) throw new Error('TIMINGS_HTTP_' + res.status);
          return res.json();
        })
        .then(function (json) {
          if (json && Array.isArray(json.words)) {
            state.timingsCache[cacheKey] = json;
            if (
              getCurrentPassage() &&
              getCurrentPassage().code === passage.code &&
              state.accent === acc
            ) {
              if (
                dom.timeDuration &&
                (!Number.isFinite(dom.passageAudio.duration) || dom.passageAudio.duration <= 0) &&
                Number.isFinite(json.durationMs)
              ) {
                dom.timeDuration.textContent = formatTime(json.durationMs / 1000);
              }
              if (state.pendingSentenceSeek !== null) {
                applySentenceSeek(state.pendingSentenceSeek, json);
                state.pendingSentenceSeek = null;
              }
              updateLoopStrip();
            }
          }
          delete state.timingsInFlight[cacheKey];
          return state.timingsCache[cacheKey] || null;
        })
        .catch(function () {
          delete state.timingsInFlight[cacheKey];
          return null;
        });

      state.timingsInFlight[cacheKey] = req;
      return req;
    }

    /* ---- Sync Header, Accent, Speed, Loop UI ---- */
    function syncAccentUI() {
      var isUs = state.accent === 'us';
      if (dom.accentUsBtn) dom.accentUsBtn.setAttribute('aria-pressed', isUs ? 'true' : 'false');
      if (dom.accentUkBtn) dom.accentUkBtn.setAttribute('aria-pressed', isUs ? 'false' : 'true');
      if (dom.wpUsBtn) dom.wpUsBtn.classList.toggle('is-active-accent', isUs);
      if (dom.wpUkBtn) dom.wpUkBtn.classList.toggle('is-active-accent', !isUs);
    }

    function formatSpeedLabel(spd) {
      return spd === 1 ? '1.0x' : spd + 'x';
    }

    function syncSpeedUI() {
      var label = formatSpeedLabel(state.speed);
      if (dom.speedBtn) dom.speedBtn.textContent = label;
      if (dom.speedMenu) {
        var opts = dom.speedMenu.querySelectorAll('.speed-opt');
        for (var i = 0; i < opts.length; i++) {
          var v = parseFloat(opts[i].getAttribute('data-speed'));
          opts[i].setAttribute('aria-pressed', v === state.speed ? 'true' : 'false');
        }
      }
      dom.passageAudio.playbackRate = state.speed;
    }

    function setSpeedMenuOpen(open) {
      if (!dom.speedMenu || !dom.speedBtn) return;
      dom.speedMenu.hidden = !open;
      dom.speedBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }

    function updateLoopStrip() {
      var passage = getCurrentPassage();
      var total = Math.max(1, getSentenceCount(passage));
      if (state.loopSentenceIndex >= total) state.loopSentenceIndex = total - 1;
      if (state.loopSentenceIndex < 0) state.loopSentenceIndex = 0;

      if (dom.loopToggleBtn) {
        dom.loopToggleBtn.setAttribute('aria-pressed', state.sentenceLoop ? 'true' : 'false');
      }
      if (dom.loopStrip) {
        dom.loopStrip.hidden = !state.sentenceLoop;
      }
      if (dom.loopSentenceLabel) {
        dom.loopSentenceLabel.textContent =
          '单句循环 · 第 ' + (state.loopSentenceIndex + 1) + ' / ' + total + ' 句';
      }
      if (dom.prevSentenceBtn) {
        dom.prevSentenceBtn.disabled = state.loopSentenceIndex <= 0;
      }
      if (dom.nextSentenceBtn) {
        dom.nextSentenceBtn.disabled = state.loopSentenceIndex >= total - 1;
      }
      syncPlayerHeightVar();
    }

    function syncPlayerHeightVar() {
      if (dom.playerDock && dom.playerDock.offsetHeight > 0 && document.documentElement && document.documentElement.style) {
        document.documentElement.style.setProperty('--player-height', dom.playerDock.offsetHeight + 'px');
      }
    }

    function updateScrubberUI(currentSec, durationSec) {
      var dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
      var cur = Number.isFinite(currentSec) && currentSec >= 0 ? currentSec : 0;
      var ratio = dur > 0 ? Math.max(0, Math.min(1, cur / dur)) : 0;
      if (!state.isScrubbing && dom.scrubber) {
        dom.scrubber.value = String(Math.round(ratio * 1000));
        dom.scrubber.style.setProperty('--progress', (ratio * 100).toFixed(2) + '%');
      }
      if (dom.timeCurrent) dom.timeCurrent.textContent = formatTime(cur);
      if (dom.timeDuration && dur > 0) {
        dom.timeDuration.textContent = formatTime(dur);
      }
    }

    function syncPlayButtonUI() {
      var playing = !dom.passageAudio.paused && !dom.passageAudio.ended;
      if (dom.playPauseBtn) {
        dom.playPauseBtn.setAttribute('aria-pressed', playing ? 'true' : 'false');
        dom.playPauseBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
      }
    }

    /* ---- Karaoke Highlighting ---- */
    function clearKaraokeHighlight() {
      if (state.activeWordIndex !== null && wordElMap[state.activeWordIndex]) {
        wordElMap[state.activeWordIndex].classList.remove('is-active-word');
      }
      if (state.activeSentenceIndex !== null && sentenceElMap[state.activeSentenceIndex]) {
        sentenceElMap[state.activeSentenceIndex].classList.remove('is-active-sentence');
      }
      state.activeWordIndex = null;
      state.activeSentenceIndex = null;
    }

    function maybeAutoScrollSentence(sentEl) {
      if (!sentEl || typeof sentEl.getBoundingClientRect !== 'function') return;
      if (dom.wordPopover && !dom.wordPopover.hidden) return;
      if (dom.tocDrawer && dom.tocDrawer.open) return;
      if (Date.now() - state.lastManualScrollTs < 2200) return;

      var rect = sentEl.getBoundingClientRect();
      var headerH = dom.header ? dom.header.offsetHeight || 64 : 64;
      var dockH = dom.playerDock ? dom.playerDock.offsetHeight || 112 : 112;
      var vh = window.innerHeight || 700;

      if (rect.top < headerH + 16 || rect.bottom > vh - dockH - 20) {
        if (typeof sentEl.scrollIntoView === 'function') {
          sentEl.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center',
          });
        }
      }
    }

    function findSentenceTiming(timings, si) {
      if (!timings || !Array.isArray(timings.sentences)) return null;
      var direct = timings.sentences[si];
      if (direct && (direct.si === undefined || direct.si === si)) {
        return direct;
      }
      for (var i = 0; i < timings.sentences.length; i++) {
        if (timings.sentences[i] && timings.sentences[i].si === si) {
          return timings.sentences[i];
        }
      }
      return direct || null;
    }

    function applyKaraokeAtMs(currentMs) {
      var passage = getCurrentPassage();
      var timings = getCachedTimings(passage, state.accent);
      if (!timings) return;

      // Single-sentence loop boundary guard
      if (state.sentenceLoop) {
        var loopSent = findSentenceTiming(timings, state.loopSentenceIndex);
        if (loopSent && Number.isFinite(loopSent.s) && Number.isFinite(loopSent.e)) {
          if (currentMs >= loopSent.e + 60) {
            dom.passageAudio.currentTime = Math.max(0, loopSent.s / 1000);
            currentMs = loopSent.s;
          }
        }
      }

      var hit = findActiveTiming(timings, currentMs);

      if (hit.wordIndex !== state.activeWordIndex) {
        if (state.activeWordIndex !== null && wordElMap[state.activeWordIndex]) {
          wordElMap[state.activeWordIndex].classList.remove('is-active-word');
        }
        if (hit.wordIndex !== null && wordElMap[hit.wordIndex]) {
          wordElMap[hit.wordIndex].classList.add('is-active-word');
        }
        state.activeWordIndex = hit.wordIndex;
      }

      if (hit.sentenceIndex !== state.activeSentenceIndex) {
        if (state.activeSentenceIndex !== null && sentenceElMap[state.activeSentenceIndex]) {
          sentenceElMap[state.activeSentenceIndex].classList.remove('is-active-sentence');
        }
        if (hit.sentenceIndex !== null && sentenceElMap[hit.sentenceIndex]) {
          sentenceElMap[hit.sentenceIndex].classList.add('is-active-sentence');
          if (!dom.passageAudio.paused) {
            maybeAutoScrollSentence(sentenceElMap[hit.sentenceIndex]);
          }
        }
        state.activeSentenceIndex = hit.sentenceIndex;
        if (!state.sentenceLoop && hit.sentenceIndex !== null) {
          state.loopSentenceIndex = hit.sentenceIndex;
        }
      }
    }

    function stopRafLoop() {
      if (state.rafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(state.rafId);
      }
      state.rafId = null;
    }

    function startRafLoop() {
      stopRafLoop();
      if (typeof requestAnimationFrame !== 'function') return;
      function step() {
        if (dom.passageAudio.paused || dom.passageAudio.ended) {
          state.rafId = null;
          return;
        }
        var cur = dom.passageAudio.currentTime || 0;
        var dur = dom.passageAudio.duration;
        if (!Number.isFinite(dur) || dur <= 0) {
          var t = getCachedTimings(getCurrentPassage(), state.accent);
          if (t && Number.isFinite(t.durationMs)) dur = t.durationMs / 1000;
        }
        updateScrubberUI(cur, dur);
        applyKaraokeAtMs(cur * 1000);
        state.rafId = requestAnimationFrame(step);
      }
      state.rafId = requestAnimationFrame(step);
    }

    /* ---- Passage Audio Playback (WeChat synchronous gesture safe) ---- */
    function ensurePassageAudioSrc(passage, accent) {
      var urls = buildAudioUrls(state.audioBase, accent || state.accent, passage.code);
      if (dom.passageAudio.getAttribute('data-loaded-src') !== urls.mp3) {
        dom.passageAudio.setAttribute('data-loaded-src', urls.mp3);
        dom.passageAudio.src = urls.mp3;
      }
      dom.passageAudio.playbackRate = state.speed;
      return urls;
    }

    function applySentenceSeek(si, timings) {
      var sent = findSentenceTiming(timings, si);
      if (!sent || !Number.isFinite(sent.s)) return false;
      var sec = Math.max(0, sent.s / 1000);
      if (dom.passageAudio.readyState >= 1) {
        try {
          dom.passageAudio.currentTime = sec;
        } catch (_) {}
      } else {
        state.pendingSeekSec = sec;
      }
      applyKaraokeAtMs(sent.s);
      return true;
    }

    function playPassageSync() {
      var passage = getCurrentPassage();
      if (!passage) return;
      stopWordAudio();
      ensurePassageAudioSrc(passage, state.accent);
      fetchTimingsFor(passage, state.accent);
      var playPromise = dom.passageAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          syncPlayButtonUI();
          showToast('音频加载中或暂不可播，请稍后重试');
        });
      }
    }

    function playFromSentence(si, options) {
      var passage = getCurrentPassage();
      if (!passage) return;
      var total = Math.max(1, getSentenceCount(passage));
      var clampedSi = Math.max(0, Math.min(total - 1, Number(si) || 0));

      state.loopSentenceIndex = clampedSi;
      if (options && options.enableLoop) {
        state.sentenceLoop = true;
      }
      updateLoopStrip();

      stopWordAudio();
      ensurePassageAudioSrc(passage, state.accent);

      var timings = getCachedTimings(passage, state.accent);
      if (timings) {
        applySentenceSeek(clampedSi, timings);
      } else {
        state.pendingSentenceSeek = clampedSi;
        fetchTimingsFor(passage, state.accent);
      }

      // Synchronous .play() inside user gesture handler for iOS Safari & WeChat
      var playPromise = dom.passageAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          syncPlayButtonUI();
          showToast('句子音频暂不可播，请稍后重试');
        });
      }
    }

    /* ---- Single-Word Pronunciation Fallback Chain ---- */
    function clearSpeakingIndicators() {
      var nodes = document.querySelectorAll('.is-speaking');
      for (var i = 0; i < nodes.length; i++) {
        nodes[i].classList.remove('is-speaking');
      }
    }

    function stopWordAudio() {
      state.wordPlaySeq += 1;
      clearTimeout(state.sliceStopTimer);
      clearTimeout(state.wordFallbackTimer);
      state.sliceStopTimer = null;
      state.wordFallbackTimer = null;
      dom.wordAudio.onloadedmetadata = null;
      dom.wordAudio.ontimeupdate = null;
      dom.wordAudio.onplaying = null;
      dom.wordAudio.onended = null;
      dom.wordAudio.onerror = null;
      try {
        dom.wordAudio.pause();
      } catch (_) {}
      try {
        if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
          window.speechSynthesis.cancel();
        }
      } catch (_) {}
      clearSpeakingIndicators();
    }

    function speakWithWebSpeech(text, accent, onEnd) {
      if (
        typeof window.speechSynthesis === 'undefined' ||
        typeof window.SpeechSynthesisUtterance !== 'function'
      ) {
        if (onEnd) onEnd();
        return false;
      }
      try {
        window.speechSynthesis.cancel();
        var utter = new window.SpeechSynthesisUtterance(text);
        utter.lang = accent === 'uk' ? 'en-GB' : 'en-US';
        utter.rate = 0.92;
        utter.onend = function () {
          if (onEnd) onEnd();
        };
        utter.onerror = function () {
          if (onEnd) onEnd();
        };
        window.speechSynthesis.speak(utter);
        return true;
      } catch (_) {
        if (onEnd) onEnd();
        return false;
      }
    }

    function playWordAudio(wordText, accent, wordIndex, triggerEl) {
      var cleanText = String(wordText || '').trim();
      if (!cleanText) return;
      var acc = accent === 'uk' ? 'uk' : 'us';

      // Pause passage audio so voices never overlap
      if (!dom.passageAudio.paused) {
        dom.passageAudio.pause();
      }

      stopWordAudio();
      var seq = state.wordPlaySeq;
      if (triggerEl) triggerEl.classList.add('is-speaking');

      function finish() {
        if (seq !== state.wordPlaySeq) return;
        clearTimeout(state.sliceStopTimer);
        clearTimeout(state.wordFallbackTimer);
        if (triggerEl) triggerEl.classList.remove('is-speaking');
      }

      function runFallbackSpeech() {
        if (seq !== state.wordPlaySeq) return;
        clearTimeout(state.wordFallbackTimer);
        var ok = speakWithWebSpeech(cleanText, acc, finish);
        if (!ok) finish();
      }

      function runFallbackSlice() {
        if (seq !== state.wordPlaySeq) return;
        clearTimeout(state.wordFallbackTimer);

        var passage = getCurrentPassage();
        var timings = getCachedTimings(passage, acc);
        var timing = null;
        if (wordIndex !== null && wordIndex !== undefined && timings && Array.isArray(timings.words)) {
          for (var i = 0; i < timings.words.length; i++) {
            if (timings.words[i].i === wordIndex) {
              timing = timings.words[i];
              break;
            }
          }
        }

        if (!passage || !timing || !Number.isFinite(timing.s) || !Number.isFinite(timing.e) || timing.e <= timing.s) {
          runFallbackSpeech();
          return;
        }

        var urls = buildAudioUrls(state.audioBase, acc, passage.code);
        var startSec = Math.max(0, (timing.s - 30) / 1000);
        var endSec = (timing.e + 70) / 1000;
        var durMs = Math.max(220, timing.e - timing.s + 110);

        function stopSlice() {
          if (seq !== state.wordPlaySeq) return;
          dom.wordAudio.ontimeupdate = null;
          dom.wordAudio.onplaying = null;
          try {
            dom.wordAudio.pause();
          } catch (_) {}
          finish();
        }

        dom.wordAudio.onended = stopSlice;
        dom.wordAudio.onerror = function () {
          if (seq !== state.wordPlaySeq) return;
          dom.wordAudio.ontimeupdate = null;
          runFallbackSpeech();
        };
        dom.wordAudio.onloadedmetadata = function () {
          if (seq !== state.wordPlaySeq) return;
          try {
            dom.wordAudio.currentTime = startSec;
          } catch (_) {}
        };
        dom.wordAudio.ontimeupdate = function () {
          if (seq !== state.wordPlaySeq) return;
          if (dom.wordAudio.currentTime >= endSec) {
            stopSlice();
          }
        };
        dom.wordAudio.onplaying = function () {
          if (seq !== state.wordPlaySeq) return;
          clearTimeout(state.wordFallbackTimer);
          clearTimeout(state.sliceStopTimer);
          state.sliceStopTimer = setTimeout(stopSlice, durMs + 140);
        };
        dom.wordAudio.src = urls.mp3;
        try {
          if (dom.wordAudio.readyState >= 1) dom.wordAudio.currentTime = startSec;
        } catch (_) {}

        var slicePlay = dom.wordAudio.play();
        state.wordFallbackTimer = setTimeout(function () {
          if (seq !== state.wordPlaySeq) return;
          if (dom.wordAudio.paused || dom.wordAudio.readyState === 0) {
            dom.wordAudio.ontimeupdate = null;
            runFallbackSpeech();
          }
        }, 2400);

        if (slicePlay && typeof slicePlay.then === 'function') {
          slicePlay.then(
            function () {
              if (seq !== state.wordPlaySeq) return;
              clearTimeout(state.wordFallbackTimer);
              if (!state.sliceStopTimer) {
                state.sliceStopTimer = setTimeout(stopSlice, durMs + 140);
              }
            },
            function (err) {
              if (seq !== state.wordPlaySeq) return;
              if (err && err.name === 'AbortError') return;
              clearTimeout(state.sliceStopTimer);
              clearTimeout(state.wordFallbackTimer);
              dom.wordAudio.ontimeupdate = null;
              runFallbackSpeech();
            }
          );
        }
      }

      // Primary: Youdao dictvoice (triggered synchronously inside tap gesture!)
      var youdaoUrl = buildYoudaoVoiceUrl(cleanText, acc);
      dom.wordAudio.onloadedmetadata = null;
      dom.wordAudio.ontimeupdate = null;
      dom.wordAudio.onended = finish;
      dom.wordAudio.onerror = function () {
        if (seq !== state.wordPlaySeq) return;
        runFallbackSlice();
      };
      dom.wordAudio.onplaying = function () {
        if (seq !== state.wordPlaySeq) return;
        clearTimeout(state.wordFallbackTimer);
      };
      dom.wordAudio.src = youdaoUrl;

      var primaryPlay = dom.wordAudio.play();
      state.wordFallbackTimer = setTimeout(function () {
        if (seq !== state.wordPlaySeq) return;
        if (dom.wordAudio.paused || dom.wordAudio.readyState === 0) {
          runFallbackSlice();
        }
      }, 2400);

      if (primaryPlay && typeof primaryPlay.then === 'function') {
        primaryPlay.then(
          function () {
            if (seq !== state.wordPlaySeq) return;
            if (!dom.wordAudio.paused) {
              clearTimeout(state.wordFallbackTimer);
            }
          },
          function (err) {
            if (seq !== state.wordPlaySeq) return;
            if (err && err.name === 'AbortError') return;
            clearTimeout(state.wordFallbackTimer);
            runFallbackSlice();
          }
        );
      }
    }

    /* ---- Word Dictionary Popover ---- */
    function closeWordPopover() {
      if (state.selectedWord && state.selectedWord.el) {
        state.selectedWord.el.classList.remove('is-selected-word');
      }
      state.selectedWord = null;
      if (dom.wordPopover) {
        dom.wordPopover.hidden = true;
      }
    }

    function positionWordPopover(anchorEl) {
      if (!dom.wordPopover || !anchorEl) return;
      var vw = window.innerWidth || 1024;
      if (vw < 640) {
        dom.wordPopover.style.removeProperty('--wp-x');
        dom.wordPopover.style.removeProperty('--wp-y');
        return;
      }
      var anchorRect = anchorEl.getBoundingClientRect();
      var popRect = dom.wordPopover.getBoundingClientRect();
      var dockH = dom.playerDock ? dom.playerDock.offsetHeight || 112 : 112;
      var pos = clampPopoverPosition(
        anchorRect,
        { width: popRect.width || 336, height: popRect.height || 210 },
        { width: vw, height: window.innerHeight || 768 },
        12,
        dockH
      );
      dom.wordPopover.style.setProperty('--wp-x', pos.x + 'px');
      dom.wordPopover.style.setProperty('--wp-y', pos.y + 'px');
    }

    function openWordPopover(wordMeta, anchorEl) {
      var passage = getCurrentPassage();
      if (!passage || !dom.wordPopover) return;

      if (state.selectedWord && state.selectedWord.el) {
        state.selectedWord.el.classList.remove('is-selected-word');
      }
      state.selectedWord = {
        i: wordMeta.i,
        si: wordMeta.si,
        key: wordMeta.key,
        text: wordMeta.text,
        el: anchorEl,
      };
      if (anchorEl) anchorEl.classList.add('is-selected-word');

      var entry = lookupWordEntry(wordMeta.key, wordMeta.text, state.dictEntries, passage.vocab);

      dom.wpWord.textContent = wordMeta.text;
      if (entry.pos) {
        dom.wpPos.textContent = entry.pos;
        dom.wpPos.hidden = false;
      } else {
        dom.wpPos.textContent = '';
        dom.wpPos.hidden = true;
      }

      dom.wpIpaUs.textContent = entry.us || '点击听美音';
      dom.wpIpaUk.textContent = entry.uk || '点击听英音';
      dom.wpMeaning.textContent = entry.zh || '暂无词典释义（可点击上方听发音）';

      if (entry.lemma) {
        dom.wpLemma.textContent = '原型参考：' + entry.lemma;
        dom.wpLemma.hidden = false;
      } else {
        dom.wpLemma.textContent = '';
        dom.wpLemma.hidden = true;
      }

      syncAccentUI();
      dom.wordPopover.hidden = false;
      positionWordPopover(anchorEl);

      // Auto-play active accent synchronously inside tap handler
      var speakTarget = entry.lemma && /'s$/.test(wordMeta.key) ? entry.lemma : wordMeta.text;
      var activeBtn = state.accent === 'uk' ? dom.wpUkBtn : dom.wpUsBtn;
      playWordAudio(speakTarget, state.accent, wordMeta.i, activeBtn);
    }

    /* ---- Recite Mode ---- */
    function syncReciteUI() {
      var active = state.reciteMode !== 'off';
      if (dom.reciteToggleBtn) {
        dom.reciteToggleBtn.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      if (dom.reciteBar) {
        dom.reciteBar.hidden = !active;
      }
      if (dom.reciteFirstLetterBtn) {
        dom.reciteFirstLetterBtn.setAttribute(
          'aria-pressed',
          state.reciteMode === 'first-letter' ? 'true' : 'false'
        );
      }
      if (dom.reciteTranslationBtn) {
        dom.reciteTranslationBtn.setAttribute(
          'aria-pressed',
          state.reciteMode === 'translation' ? 'true' : 'false'
        );
      }
      if (dom.recitePeekAllBtn) {
        dom.recitePeekAllBtn.textContent = state.allPeeked ? '重新遮挡' : '全部显示';
      }
      if (dom.reciteHint) {
        if (state.reciteMode === 'first-letter') {
          dom.reciteHint.textContent = '已开启首字母提示：轻触遮挡单词可单独偷看，再点可查词听发音。';
        } else if (state.reciteMode === 'translation') {
          dom.reciteHint.textContent = '已自动展开【美文翻译】：看中文尝试背诵，点击任意句卡核对英文。';
        } else {
          dom.reciteHint.textContent = '';
        }
      }
    }

    function setReciteMode(mode) {
      var nextMode = mode === 'first-letter' || mode === 'translation' ? mode : 'off';
      state.reciteMode = nextMode;
      state.peekedWords = Object.create(null);
      state.peekedSentences = Object.create(null);
      state.allPeeked = false;
      closeWordPopover();

      if (nextMode === 'translation' && dom.secTranslation) {
        dom.secTranslation.open = true;
      }

      syncReciteUI();
      var passage = getCurrentPassage();
      if (passage) {
        renderPassageBody(passage);
      }
    }

    function toggleRecitePeekAll() {
      var passage = getCurrentPassage();
      if (!passage) return;
      state.allPeeked = !state.allPeeked;
      state.peekedWords = Object.create(null);
      state.peekedSentences = Object.create(null);
      if (state.allPeeked) {
        var total = getSentenceCount(passage);
        for (var i = 0; i < total; i++) {
          state.peekedSentences[i] = true;
        }
      }
      syncReciteUI();
      renderPassageBody(passage);
    }

    /* ---- Passage & Study Aids Rendering ---- */
    function createWordSpan(token) {
      var span = document.createElement('span');
      span.className = 'mr-word';
      span.setAttribute('data-w', String(token.i));
      span.setAttribute('data-si', String(token.si));
      span.setAttribute('data-key', token.key);
      span.setAttribute('data-word', token.text);
      span.setAttribute('role', 'button');
      span.setAttribute('tabindex', '0');

      if (state.reciteMode === 'first-letter') {
        var parts = splitFirstLetterMask(token.text);
        if (parts.maskable) {
          span.classList.add('is-masked');
          if (state.allPeeked || state.peekedWords[token.i] || state.peekedSentences[token.si]) {
            span.classList.add('is-peeked');
          }
          var headSpan = document.createElement('span');
          headSpan.className = 'mr-word-head';
          headSpan.textContent = parts.head;
          var tailSpan = document.createElement('span');
          tailSpan.className = 'mr-word-tail';
          tailSpan.textContent = parts.tail;
          span.append(headSpan, tailSpan);
        } else {
          span.textContent = token.text;
        }
      } else {
        span.textContent = token.text;
      }

      wordElMap[token.i] = span;
      return span;
    }

    function renderPassageBody(passage) {
      wordElMap = Object.create(null);
      sentenceElMap = Object.create(null);
      dom.passageBody.replaceChildren();

      var paragraphs = Array.isArray(passage.paragraphs) ? passage.paragraphs : [];
      var sentences = Array.isArray(passage.sentences) ? passage.sentences : [];
      var words = Array.isArray(passage.words) ? passage.words : [];

      if (state.reciteMode === 'translation') {
        if (typeof passage.translation === 'string' && passage.translation.trim()) {
          var zhBox = document.createElement('div');
          zhBox.className = 'mr-recite-zh';
          var zhLabel = document.createElement('span');
          zhLabel.className = 'mr-recite-zh-label';
          zhLabel.textContent = '参考译文';
          zhBox.append(zhLabel, document.createTextNode(passage.translation.trim()));
          dom.passageBody.append(zhBox);
        }

        var slotsWrap = document.createElement('div');
        slotsWrap.className = 'mr-recite-slots';

        var allSentSegs = [];
        for (var pIdx = 0; pIdx < paragraphs.length; pIdx++) {
          var segs = buildParagraphSegments(paragraphs[pIdx], pIdx, sentences, words);
          for (var sIdx = 0; sIdx < segs.length; sIdx++) {
            if (segs[sIdx].type === 'sentence') {
              allSentSegs.push(segs[sIdx]);
            }
          }
        }

        for (var k = 0; k < allSentSegs.length; k++) {
          var seg = allSentSegs[k];
          var isOpen = Boolean(state.allPeeked || state.peekedSentences[seg.si]);

          var slot = document.createElement('div');
          slot.className = 'mr-recite-slot' + (isOpen ? ' is-slot-open' : '');
          slot.setAttribute('data-si', String(seg.si));

          var toggleBtn = document.createElement('button');
          toggleBtn.type = 'button';
          toggleBtn.className = 'mr-slot-toggle';
          toggleBtn.setAttribute('data-slot-si', String(seg.si));
          toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');

          var left = document.createElement('span');
          left.className = 'mr-slot-index';
          var num = document.createElement('span');
          num.className = 'mr-slot-num';
          num.textContent = String(k + 1);
          var lbl = document.createElement('span');
          lbl.textContent = '第 ' + (k + 1) + ' 句';
          left.append(num, lbl);

          var right = document.createElement('span');
          right.className = 'mr-slot-action';
          right.textContent = isOpen ? '收起英文' : '点击偷看英文';

          toggleBtn.append(left, right);
          slot.append(toggleBtn);

          var engDiv = document.createElement('div');
          engDiv.className = 'mr-slot-english';
          engDiv.hidden = !isOpen;
          for (var tIdx = 0; tIdx < seg.tokens.length; tIdx++) {
            var tok = seg.tokens[tIdx];
            if (tok.type === 'word') {
              engDiv.append(createWordSpan(tok));
            } else {
              engDiv.append(document.createTextNode(tok.text));
            }
          }
          slot.append(engDiv);

          sentenceElMap[seg.si] = slot;
          slotsWrap.append(slot);
        }

        dom.passageBody.append(slotsWrap);
      } else {
        for (var pi = 0; pi < paragraphs.length; pi++) {
          var pEl = document.createElement('p');
          pEl.className = 'mr-para';
          pEl.setAttribute('data-p', String(pi));

          var pSegs = buildParagraphSegments(paragraphs[pi], pi, sentences, words);
          for (var si = 0; si < pSegs.length; si++) {
            var part = pSegs[si];
            if (part.type === 'text') {
              pEl.append(document.createTextNode(part.text));
              continue;
            }
            var sentSpan = document.createElement('span');
            sentSpan.className = 'mr-sentence';
            if (state.reciteMode === 'first-letter' && (state.allPeeked || state.peekedSentences[part.si])) {
              sentSpan.classList.add('is-sent-peeked');
            }
            sentSpan.setAttribute('data-si', String(part.si));

            for (var ti = 0; ti < part.tokens.length; ti++) {
              var tk = part.tokens[ti];
              if (tk.type === 'word') {
                sentSpan.append(createWordSpan(tk));
              } else {
                sentSpan.append(document.createTextNode(tk.text));
              }
            }

            if (state.reciteMode === 'first-letter') {
              var peekBtn = document.createElement('button');
              peekBtn.type = 'button';
              peekBtn.className = 'mr-sent-peek-btn';
              peekBtn.setAttribute('data-peek-si', String(part.si));
              var sentPeeked = Boolean(state.allPeeked || state.peekedSentences[part.si]);
              peekBtn.setAttribute('aria-pressed', sentPeeked ? 'true' : 'false');
              peekBtn.textContent = sentPeeked ? '遮住' : '看这句';
              sentSpan.append(peekBtn);
            }

            sentenceElMap[part.si] = sentSpan;
            pEl.append(sentSpan);
          }

          dom.passageBody.append(pEl);
        }
      }

      // Re-apply active karaoke state if currently playing
      if (state.activeWordIndex !== null && wordElMap[state.activeWordIndex]) {
        wordElMap[state.activeWordIndex].classList.add('is-active-word');
      }
      if (state.activeSentenceIndex !== null && sentenceElMap[state.activeSentenceIndex]) {
        sentenceElMap[state.activeSentenceIndex].classList.add('is-active-sentence');
      }
    }

    function createSpeakerIconNode() {
      var wrap = document.createElement('span');
      wrap.className = 'item-speaker';
      wrap.setAttribute('aria-hidden', 'true');
      var ns = 'http://www.w3.org/2000/svg';
      var svg = document.createElementNS ? document.createElementNS(ns, 'svg') : document.createElement('svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('fill', 'none');
      svg.setAttribute('stroke', 'currentColor');
      svg.setAttribute('stroke-width', '1.9');
      svg.setAttribute('stroke-linecap', 'round');
      svg.setAttribute('stroke-linejoin', 'round');

      var p1 = document.createElementNS ? document.createElementNS(ns, 'path') : document.createElement('path');
      p1.setAttribute('d', 'M11 5 6 9H2v6h4l5 4V5Z');
      var p2 = document.createElementNS ? document.createElementNS(ns, 'path') : document.createElement('path');
      p2.setAttribute('d', 'M15.5 8.5a5 5 0 0 1 0 7');
      svg.append(p1, p2);
      wrap.append(svg);
      return wrap;
    }

    function renderStudyAids(passage) {
      // Collapse all 4 by default when switching passages (except translation if in translation recite mode)
      dom.secTranslation.open = state.reciteMode === 'translation';
      dom.secVocab.open = false;
      dom.secPhrases.open = false;
      dom.secNotes.open = false;

      // 1. Translation
      dom.contentTranslation.replaceChildren();
      var trText = typeof passage.translation === 'string' ? passage.translation.trim() : '';
      if (trText) {
        dom.secTranslation.hidden = false;
        var trParas = trText.split(/\n+/);
        for (var i = 0; i < trParas.length; i++) {
          var line = trParas[i].trim();
          if (!line) continue;
          var p = document.createElement('p');
          p.className = 'translation-para';
          p.textContent = line;
          dom.contentTranslation.append(p);
        }
      } else {
        dom.secTranslation.hidden = true;
      }

      // 2. Vocab
      dom.contentVocab.replaceChildren();
      var vocab = Array.isArray(passage.vocab) ? passage.vocab : [];
      if (vocab.length > 0) {
        dom.secVocab.hidden = false;
        dom.vocabCount.textContent = vocab.length + ' 词';
        var ulV = document.createElement('ul');
        ulV.className = 'aid-list';
        ulV.setAttribute('role', 'list');

        for (var vi = 0; vi < vocab.length; vi++) {
          var v = vocab[vi];
          if (!v || !v.word) continue;
          var li = document.createElement('li');
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'vocab-btn';
          btn.setAttribute('data-speak-text', v.word);

          var main = document.createElement('div');
          main.className = 'vocab-main';
          var head = document.createElement('div');
          head.className = 'vocab-head';

          var wEl = document.createElement('span');
          wEl.className = 'vocab-word';
          wEl.setAttribute('lang', 'en');
          wEl.textContent = v.word;
          head.append(wEl);

          var dictHit = lookupWordEntry(v.word, v.word, state.dictEntries, vocab);
          var ipaText = (state.accent === 'uk' ? dictHit.uk : dictHit.us) || v.ipa || '';
          if (ipaText) {
            var ipaEl = document.createElement('span');
            ipaEl.className = 'vocab-ipa';
            ipaEl.setAttribute('lang', 'en');
            ipaEl.textContent = ipaText;
            head.append(ipaEl);
          }
          if (v.pos || dictHit.pos) {
            var posEl = document.createElement('span');
            posEl.className = 'vocab-pos';
            posEl.textContent = v.pos || dictHit.pos;
            head.append(posEl);
          }

          main.append(head);
          if (v.meaning || dictHit.zh) {
            var mEl = document.createElement('div');
            mEl.className = 'vocab-meaning';
            mEl.textContent = v.meaning || dictHit.zh;
            main.append(mEl);
          }

          btn.append(main, createSpeakerIconNode());
          li.append(btn);
          ulV.append(li);
        }
        dom.contentVocab.append(ulV);
      } else {
        dom.secVocab.hidden = true;
      }

      // 3. Phrases
      dom.contentPhrases.replaceChildren();
      var phrases = Array.isArray(passage.phrases) ? passage.phrases : [];
      if (phrases.length > 0) {
        dom.secPhrases.hidden = false;
        dom.phrasesCount.textContent = phrases.length + ' 条';
        var ulP = document.createElement('ul');
        ulP.className = 'aid-list';
        ulP.setAttribute('role', 'list');

        for (var pi = 0; pi < phrases.length; pi++) {
          var ph = phrases[pi];
          if (!ph || !ph.en) continue;
          var liP = document.createElement('li');
          var btnP = document.createElement('button');
          btnP.type = 'button';
          btnP.className = 'phrase-btn';
          btnP.setAttribute('data-speak-text', ph.en);

          var mainP = document.createElement('div');
          mainP.className = 'phrase-main';
          var enEl = document.createElement('div');
          enEl.className = 'phrase-en';
          enEl.setAttribute('lang', 'en');
          enEl.textContent = ph.en;
          mainP.append(enEl);

          if (ph.zh) {
            var zhEl = document.createElement('div');
            zhEl.className = 'phrase-zh';
            zhEl.textContent = ph.zh;
            mainP.append(zhEl);
          }

          btnP.append(mainP, createSpeakerIconNode());
          liP.append(btnP);
          ulP.append(liP);
        }
        dom.contentPhrases.append(ulP);
      } else {
        dom.secPhrases.hidden = true;
      }

      // 4. Notes
      dom.contentNotes.replaceChildren();
      var notes = Array.isArray(passage.notes) ? passage.notes : [];
      if (notes.length > 0) {
        dom.secNotes.hidden = false;
        dom.notesCount.textContent = notes.length + ' 条';
        var ulN = document.createElement('ul');
        ulN.className = 'notes-list';
        ulN.setAttribute('role', 'list');

        for (var ni = 0; ni < notes.length; ni++) {
          var nt = String(notes[ni] || '').trim();
          if (!nt) continue;
          var liN = document.createElement('li');
          liN.className = 'note-item';
          liN.textContent = nt;
          ulN.append(liN);
        }
        dom.contentNotes.append(ulN);
      } else {
        dom.secNotes.hidden = true;
      }
    }

    function updateNavButtons() {
      var idx = getCurrentPassageIndex();
      var prev = idx > 0 ? state.passages[idx - 1] : null;
      var next = idx >= 0 && idx < state.passages.length - 1 ? state.passages[idx + 1] : null;

      if (dom.prevPassageBtn) dom.prevPassageBtn.disabled = !prev;
      if (dom.nextPassageBtn) dom.nextPassageBtn.disabled = !next;

      if (dom.pagerPrevBtn) {
        dom.pagerPrevBtn.disabled = !prev;
        dom.pagerPrevLabel.textContent = prev ? 'P' + prev.id + ' · ' + prev.title : '已是第一篇';
      }
      if (dom.pagerNextBtn) {
        dom.pagerNextBtn.disabled = !next;
        dom.pagerNextLabel.textContent = next ? 'P' + next.id + ' · ' + next.title : '已是最后一篇';
      }
    }

    function selectPassage(passageId, options) {
      var opts = options || {};
      var passage = state.passagesById[passageId] || state.passages[0];
      if (!passage) return;

      // Reset audio & overlays
      stopRafLoop();
      stopWordAudio();
      closeWordPopover();
      setSpeedMenuOpen(false);
      try {
        dom.passageAudio.pause();
      } catch (_) {}
      clearKaraokeHighlight();

      state.currentId = passage.id;
      state.sentenceLoop = false;
      state.loopSentenceIndex = 0;
      state.pendingSeekSec = null;
      state.pendingSeekRatio = null;
      state.pendingSentenceSeek = null;
      state.peekedWords = Object.create(null);
      state.peekedSentences = Object.create(null);
      state.allPeeked = false;

      // Persist & update URL smoothly
      safeSet(STORAGE_KEYS.lastPassage, passage.id);
      if (opts.updateUrl !== false && window.history && typeof window.history.replaceState === 'function') {
        try {
          var nextUrl = buildPassageUrl(window.location.href, passage.id);
          window.history.replaceState({ p: passage.id }, '', nextUrl);
        } catch (_) {}
      }

      document.title = 'Passage ' + passage.id + ' · ' + passage.title + ' | Wayon 晨读美文';

      var total = state.passages.length;
      if (dom.passageBadgeText) {
        dom.passageBadgeText.textContent = 'Passage ' + passage.id + ' / ' + total;
      }
      if (dom.metaPassageId) {
        dom.metaPassageId.textContent = 'Passage ' + passage.id;
      }
      if (dom.metaSource) {
        if (passage.source) {
          dom.metaSource.textContent = passage.source;
          dom.metaSource.hidden = false;
        } else {
          dom.metaSource.hidden = true;
        }
      }
      if (dom.metaWordCount) {
        var wc = Array.isArray(passage.words) ? passage.words.length : 0;
        dom.metaWordCount.textContent = wc > 0 ? wc + ' 词' : '';
      }

      dom.passageTitle.textContent = passage.title || 'Passage ' + passage.id;
      if (passage.titleZh) {
        dom.passageTitleZh.textContent = passage.titleZh;
        dom.passageTitleZh.hidden = false;
      } else {
        dom.passageTitleZh.hidden = true;
      }

      syncReciteUI();
      renderPassageBody(passage);
      renderStudyAids(passage);
      updateNavButtons();
      updateLoopStrip();

      // Prepare audio source without auto-playing (preload="none" saves mobile data)
      ensurePassageAudioSrc(passage, state.accent);
      updateScrubberUI(0, 0);
      if (dom.timeDuration) dom.timeDuration.textContent = '0:00';
      syncPlayButtonUI();

      // Lazy-fetch timings JSON in background
      fetchTimingsFor(passage, state.accent);

      dom.loadingState.hidden = true;
      dom.errorState.hidden = true;
      dom.passageView.hidden = false;

      if (opts.scrollTop !== false && typeof window.scrollTo === 'function') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
      announce('已切换到 Passage ' + passage.id + ' ' + (passage.title || ''));
    }

    /* ---- TOC Drawer ---- */
    function renderTocList() {
      if (!dom.tocList) return;
      var filtered = filterPassages(state.passages, state.tocQuery);
      dom.tocList.replaceChildren();

      if (dom.tocCount) {
        dom.tocCount.textContent = state.tocQuery
          ? '匹配 ' + filtered.length + ' / ' + state.passages.length + ' 篇'
          : '共 ' + state.passages.length + ' 篇';
      }
      if (dom.tocEmpty) {
        dom.tocEmpty.hidden = filtered.length > 0;
      }

      var frag = document.createDocumentFragment();
      for (var i = 0; i < filtered.length; i++) {
        var p = filtered[i];
        var li = document.createElement('li');
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'toc-item-btn';
        btn.setAttribute('data-passage-id', String(p.id));
        if (p.id === state.currentId) {
          btn.setAttribute('aria-current', 'true');
        }

        var num = document.createElement('span');
        num.className = 'toc-num';
        num.textContent = 'P' + p.id;

        var copy = document.createElement('span');
        copy.className = 'toc-item-copy';
        var en = document.createElement('div');
        en.className = 'toc-item-en';
        en.setAttribute('lang', 'en');
        en.textContent = p.title || 'Passage ' + p.id;
        copy.append(en);

        if (p.titleZh || p.source) {
          var meta = document.createElement('div');
          meta.className = 'toc-item-meta';
          if (p.titleZh) {
            var zh = document.createElement('span');
            zh.textContent = p.titleZh;
            meta.append(zh);
          }
          if (p.source) {
            var src = document.createElement('span');
            src.className = 'toc-item-src';
            src.textContent = p.source;
            meta.append(src);
          }
          copy.append(meta);
        }

        btn.append(num, copy);
        li.append(btn);
        frag.append(li);
      }

      dom.tocList.append(frag);
    }

    function setTocExpanded(expanded) {
      var val = expanded ? 'true' : 'false';
      if (dom.tocOpenBtn) dom.tocOpenBtn.setAttribute('aria-expanded', val);
      if (dom.passageBadgeBtn) dom.passageBadgeBtn.setAttribute('aria-expanded', val);
    }

    function openTocDrawer() {
      if (!dom.tocDrawer) return;
      closeWordPopover();
      setSpeedMenuOpen(false);
      renderTocList();
      if (typeof dom.tocDrawer.showModal === 'function') {
        if (!dom.tocDrawer.open) dom.tocDrawer.showModal();
      } else {
        dom.tocDrawer.setAttribute('open', '');
      }
      setTocExpanded(true);

      var activeBtn = dom.tocList.querySelector('[aria-current="true"]');
      if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
        activeBtn.scrollIntoView({ block: 'center', behavior: 'auto' });
      }
    }

    function closeTocDrawer() {
      if (!dom.tocDrawer) return;
      if (typeof dom.tocDrawer.close === 'function') {
        if (dom.tocDrawer.open) dom.tocDrawer.close();
      } else {
        dom.tocDrawer.removeAttribute('open');
      }
      setTocExpanded(false);
    }

    /* ---- Event Wiring ---- */
    if (dom.tocOpenBtn) dom.tocOpenBtn.addEventListener('click', openTocDrawer);
    if (dom.passageBadgeBtn) dom.passageBadgeBtn.addEventListener('click', openTocDrawer);
    if (dom.tocCloseBtn) dom.tocCloseBtn.addEventListener('click', closeTocDrawer);

    if (dom.tocDrawer) {
      dom.tocDrawer.addEventListener('close', function () {
        setTocExpanded(false);
      });

      // Fallback for browsers without <dialog closedby="any">
      var supportsClosedBy =
        typeof window.HTMLDialogElement === 'function' &&
        'closedBy' in window.HTMLDialogElement.prototype;
      if (!supportsClosedBy) {
        dom.tocDrawer.addEventListener('click', function (ev) {
          if (ev.target !== dom.tocDrawer) return;
          var rect = dom.tocDrawer.getBoundingClientRect();
          var inside =
            rect.top <= ev.clientY &&
            ev.clientY <= rect.top + rect.height &&
            rect.left <= ev.clientX &&
            ev.clientX <= rect.left + rect.width;
          if (!inside) {
            closeTocDrawer();
          }
        });
      }
    }

    if (dom.tocSearch) {
      dom.tocSearch.addEventListener('input', function () {
        state.tocQuery = dom.tocSearch.value;
        if (dom.tocSearchClear) {
          dom.tocSearchClear.hidden = !state.tocQuery;
        }
        renderTocList();
      });
    }

    if (dom.tocSearchClear) {
      dom.tocSearchClear.addEventListener('click', function () {
        dom.tocSearch.value = '';
        state.tocQuery = '';
        dom.tocSearchClear.hidden = true;
        renderTocList();
        dom.tocSearch.focus();
      });
    }

    if (dom.tocList) {
      dom.tocList.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-passage-id]') : null;
        if (!btn) return;
        var pid = parseInt(btn.getAttribute('data-passage-id'), 10);
        if (pid > 0) {
          closeTocDrawer();
          selectPassage(pid);
        }
      });
    }

    // Accent switch (synchronous play preservation for WeChat/iOS!)
    function switchAccent(nextAccent) {
      if (nextAccent !== 'us' && nextAccent !== 'uk') return;
      if (state.accent === nextAccent) return;

      var wasPlaying = !dom.passageAudio.paused && !dom.passageAudio.ended;
      var curRatio =
        Number.isFinite(dom.passageAudio.duration) && dom.passageAudio.duration > 0
          ? dom.passageAudio.currentTime / dom.passageAudio.duration
          : 0;
      var resumeSi = state.sentenceLoop ? state.loopSentenceIndex : null;

      state.accent = nextAccent;
      safeSet(STORAGE_KEYS.accent, nextAccent);
      syncAccentUI();

      var passage = getCurrentPassage();
      if (!passage) return;

      ensurePassageAudioSrc(passage, nextAccent);
      var cachedTimings = getCachedTimings(passage, nextAccent);
      if (resumeSi !== null) {
        if (cachedTimings) {
          applySentenceSeek(resumeSi, cachedTimings);
        } else {
          state.pendingSentenceSeek = resumeSi;
        }
      } else if (curRatio > 0) {
        state.pendingSeekRatio = curRatio;
      }

      if (cachedTimings && Number.isFinite(cachedTimings.durationMs) && dom.timeDuration) {
        dom.timeDuration.textContent = formatTime(cachedTimings.durationMs / 1000);
      }
      fetchTimingsFor(passage, nextAccent);

      // Refresh vocab IPA display for the chosen accent
      var openStates = {
        tr: dom.secTranslation.open,
        vc: dom.secVocab.open,
        ph: dom.secPhrases.open,
        nt: dom.secNotes.open,
      };
      renderStudyAids(passage);
      dom.secTranslation.open = openStates.tr;
      dom.secVocab.open = openStates.vc;
      dom.secPhrases.open = openStates.ph;
      dom.secNotes.open = openStates.nt;

      if (wasPlaying) {
        var p = dom.passageAudio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {});
        }
      }
      announce('已切换为' + (nextAccent === 'uk' ? '英音' : '美音'));
    }

    if (dom.accentUsBtn) {
      dom.accentUsBtn.addEventListener('click', function () {
        switchAccent('us');
      });
    }
    if (dom.accentUkBtn) {
      dom.accentUkBtn.addEventListener('click', function () {
        switchAccent('uk');
      });
    }

    // Recite mode buttons
    if (dom.reciteToggleBtn) {
      dom.reciteToggleBtn.addEventListener('click', function () {
        setReciteMode(state.reciteMode === 'off' ? 'first-letter' : 'off');
      });
    }
    if (dom.reciteFirstLetterBtn) {
      dom.reciteFirstLetterBtn.addEventListener('click', function () {
        setReciteMode('first-letter');
      });
    }
    if (dom.reciteTranslationBtn) {
      dom.reciteTranslationBtn.addEventListener('click', function () {
        setReciteMode('translation');
      });
    }
    if (dom.recitePeekAllBtn) {
      dom.recitePeekAllBtn.addEventListener('click', toggleRecitePeekAll);
    }
    if (dom.reciteExitBtn) {
      dom.reciteExitBtn.addEventListener('click', function () {
        setReciteMode('off');
      });
    }

    // Passage text interaction (tap any word, peek sentence, or toggle translation slot)
    function activateWordElement(wordEl) {
      var wi = parseInt(wordEl.getAttribute('data-w'), 10);
      var si = parseInt(wordEl.getAttribute('data-si'), 10);
      var key = wordEl.getAttribute('data-key') || '';
      var text = wordEl.getAttribute('data-word') || wordEl.textContent || '';

      if (
        state.reciteMode === 'first-letter' &&
        wordEl.classList.contains('is-masked') &&
        !wordEl.classList.contains('is-peeked') &&
        !state.allPeeked &&
        !state.peekedSentences[si]
      ) {
        state.peekedWords[wi] = true;
        wordEl.classList.add('is-peeked');
        return;
      }

      openWordPopover({ i: wi, si: si, key: key, text: text }, wordEl);
    }

    function toggleReciteSentence(si) {
      var passage = getCurrentPassage();
      if (!passage) return;
      var currentlyOpen = Boolean(state.allPeeked || state.peekedSentences[si]);
      if (state.allPeeked) {
        state.allPeeked = false;
        var total = getSentenceCount(passage);
        for (var i = 0; i < total; i++) {
          state.peekedSentences[i] = true;
        }
      }
      var nextOpen = !currentlyOpen;
      state.peekedSentences[si] = nextOpen;
      if (!nextOpen && Array.isArray(passage.words)) {
        for (var wIdx = 0; wIdx < passage.words.length; wIdx++) {
          if (passage.words[wIdx] && passage.words[wIdx].si === si) {
            delete state.peekedWords[passage.words[wIdx].i];
          }
        }
      }
      var count = getSentenceCount(passage);
      if (count > 0) {
        var allOpen = true;
        for (var j = 0; j < count; j++) {
          if (!state.peekedSentences[j]) {
            allOpen = false;
            break;
          }
        }
        state.allPeeked = allOpen;
      }
      syncReciteUI();
      renderPassageBody(passage);
    }

    dom.passageBody.addEventListener('click', function (ev) {
      var target = ev.target;
      if (!target || !target.closest) return;

      var slotBtn = target.closest('[data-slot-si]');
      if (slotBtn) {
        var slotSi = parseInt(slotBtn.getAttribute('data-slot-si'), 10);
        toggleReciteSentence(slotSi);
        return;
      }

      var peekBtn = target.closest('[data-peek-si]');
      if (peekBtn) {
        var psi = parseInt(peekBtn.getAttribute('data-peek-si'), 10);
        toggleReciteSentence(psi);
        return;
      }

      var wordEl = target.closest('.mr-word');
      if (wordEl) {
        ev.stopPropagation();
        activateWordElement(wordEl);
      }
    });

    dom.passageBody.addEventListener('keydown', function (ev) {
      var wordEl = ev.target && ev.target.closest ? ev.target.closest('.mr-word') : null;
      if (!wordEl) return;
      if (ev.key === 'Enter') {
        ev.preventDefault();
        activateWordElement(wordEl);
      } else if (ev.key === ' ') {
        ev.preventDefault();
      }
    });

    dom.passageBody.addEventListener('keyup', function (ev) {
      var wordEl = ev.target && ev.target.closest ? ev.target.closest('.mr-word') : null;
      if (!wordEl) return;
      if (ev.key === ' ') {
        ev.preventDefault();
        activateWordElement(wordEl);
      }
    });

    // Study aids clickable vocab & phrase pronunciation
    var studyAidsEl = document.getElementById('study-aids');
    if (studyAidsEl) {
      studyAidsEl.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest ? ev.target.closest('[data-speak-text]') : null;
        if (!btn) return;
        var text = btn.getAttribute('data-speak-text');
        playWordAudio(text, state.accent, null, btn);
      });
    }

    // Word popover controls
    if (dom.wpCloseBtn) {
      dom.wpCloseBtn.addEventListener('click', closeWordPopover);
    }
    if (dom.wpUsBtn) {
      dom.wpUsBtn.addEventListener('click', function () {
        if (!state.selectedWord) return;
        fetchTimingsFor(getCurrentPassage(), 'us');
        playWordAudio(state.selectedWord.text, 'us', state.selectedWord.i, dom.wpUsBtn);
      });
    }
    if (dom.wpUkBtn) {
      dom.wpUkBtn.addEventListener('click', function () {
        if (!state.selectedWord) return;
        fetchTimingsFor(getCurrentPassage(), 'uk');
        playWordAudio(state.selectedWord.text, 'uk', state.selectedWord.i, dom.wpUkBtn);
      });
    }
    if (dom.wpPlaySentenceBtn) {
      dom.wpPlaySentenceBtn.addEventListener('click', function () {
        if (!state.selectedWord) return;
        var si = state.selectedWord.si;
        closeWordPopover();
        playFromSentence(si, { enableLoop: false });
      });
    }
    if (dom.wpLoopSentenceBtn) {
      dom.wpLoopSentenceBtn.addEventListener('click', function () {
        if (!state.selectedWord) return;
        var si = state.selectedWord.si;
        closeWordPopover();
        playFromSentence(si, { enableLoop: true });
      });
    }

    // Player controls
    function togglePlayPause() {
      if (dom.passageAudio.paused || dom.passageAudio.ended) {
        if (state.sentenceLoop) {
          playFromSentence(state.loopSentenceIndex, { enableLoop: true });
        } else {
          playPassageSync();
        }
      } else {
        dom.passageAudio.pause();
      }
    }

    if (dom.playPauseBtn) {
      dom.playPauseBtn.addEventListener('click', togglePlayPause);
    }

    function goAdjacentPassage(delta) {
      var idx = getCurrentPassageIndex();
      var target = state.passages[idx + delta];
      if (target) selectPassage(target.id);
    }

    if (dom.prevPassageBtn) {
      dom.prevPassageBtn.addEventListener('click', function () {
        goAdjacentPassage(-1);
      });
    }
    if (dom.nextPassageBtn) {
      dom.nextPassageBtn.addEventListener('click', function () {
        goAdjacentPassage(1);
      });
    }
    if (dom.pagerPrevBtn) {
      dom.pagerPrevBtn.addEventListener('click', function () {
        goAdjacentPassage(-1);
      });
    }
    if (dom.pagerNextBtn) {
      dom.pagerNextBtn.addEventListener('click', function () {
        goAdjacentPassage(1);
      });
    }

    // Speed selector
    if (dom.speedBtn) {
      dom.speedBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        setSpeedMenuOpen(dom.speedMenu.hidden);
      });
    }
    if (dom.speedMenu) {
      dom.speedMenu.addEventListener('click', function (ev) {
        var opt = ev.target && ev.target.closest ? ev.target.closest('[data-speed]') : null;
        if (!opt) return;
        var spd = parseFloat(opt.getAttribute('data-speed'));
        if (ALLOWED_SPEEDS.indexOf(spd) !== -1) {
          state.speed = spd;
          safeSet(STORAGE_KEYS.speed, spd);
          syncSpeedUI();
          setSpeedMenuOpen(false);
        }
      });
    }

    // Sentence loop controls
    if (dom.loopToggleBtn) {
      dom.loopToggleBtn.addEventListener('click', function () {
        state.sentenceLoop = !state.sentenceLoop;
        if (state.sentenceLoop) {
          if (state.activeSentenceIndex !== null) {
            state.loopSentenceIndex = state.activeSentenceIndex;
          }
          updateLoopStrip();
          playFromSentence(state.loopSentenceIndex, { enableLoop: true });
        } else {
          updateLoopStrip();
        }
      });
    }
    if (dom.closeLoopBtn) {
      dom.closeLoopBtn.addEventListener('click', function () {
        state.sentenceLoop = false;
        updateLoopStrip();
      });
    }
    if (dom.prevSentenceBtn) {
      dom.prevSentenceBtn.addEventListener('click', function () {
        if (state.loopSentenceIndex > 0) {
          playFromSentence(state.loopSentenceIndex - 1, { enableLoop: true });
        }
      });
    }
    if (dom.nextSentenceBtn) {
      dom.nextSentenceBtn.addEventListener('click', function () {
        var total = getSentenceCount(getCurrentPassage());
        if (state.loopSentenceIndex < total - 1) {
          playFromSentence(state.loopSentenceIndex + 1, { enableLoop: true });
        }
      });
    }

    // Scrubber
    if (dom.scrubber) {
      dom.scrubber.addEventListener('pointerdown', function () {
        state.isScrubbing = true;
      });
      dom.scrubber.addEventListener('input', function () {
        state.isScrubbing = true;
        var ratio = Number(dom.scrubber.value) / 1000;
        dom.scrubber.style.setProperty('--progress', (ratio * 100).toFixed(2) + '%');
        var dur = dom.passageAudio.duration;
        if (!Number.isFinite(dur) || dur <= 0) {
          var t = getCachedTimings(getCurrentPassage(), state.accent);
          if (t && Number.isFinite(t.durationMs)) dur = t.durationMs / 1000;
        }
        if (Number.isFinite(dur) && dur > 0) {
          dom.timeCurrent.textContent = formatTime(ratio * dur);
        }
      });
      dom.scrubber.addEventListener('change', function () {
        state.isScrubbing = false;
        var ratio = Number(dom.scrubber.value) / 1000;
        var dur = dom.passageAudio.duration;
        if (Number.isFinite(dur) && dur > 0) {
          var targetSec = ratio * dur;
          dom.passageAudio.currentTime = targetSec;
          applyKaraokeAtMs(targetSec * 1000);
        } else {
          state.pendingSeekRatio = ratio;
        }
      });
    }

    // Native <audio> events
    dom.passageAudio.addEventListener('loadedmetadata', function () {
      dom.passageAudio.playbackRate = state.speed;
      var dur = dom.passageAudio.duration;
      if (Number.isFinite(dur) && dur > 0) {
        if (dom.timeDuration) dom.timeDuration.textContent = formatTime(dur);
        if (state.pendingSeekSec !== null) {
          dom.passageAudio.currentTime = Math.min(dur, Math.max(0, state.pendingSeekSec));
          state.pendingSeekSec = null;
        } else if (state.pendingSeekRatio !== null) {
          dom.passageAudio.currentTime = Math.min(dur, Math.max(0, state.pendingSeekRatio * dur));
          state.pendingSeekRatio = null;
        }
      }
      if (state.pendingSentenceSeek !== null) {
        var timings = getCachedTimings(getCurrentPassage(), state.accent);
        if (timings) {
          applySentenceSeek(state.pendingSentenceSeek, timings);
          state.pendingSentenceSeek = null;
        }
      }
    });

    dom.passageAudio.addEventListener('play', function () {
      dom.passageAudio.playbackRate = state.speed;
      syncPlayButtonUI();
      startRafLoop();
    });

    dom.passageAudio.addEventListener('pause', function () {
      syncPlayButtonUI();
      stopRafLoop();
    });

    dom.passageAudio.addEventListener('timeupdate', function () {
      var cur = dom.passageAudio.currentTime || 0;
      var dur = dom.passageAudio.duration;
      if (!Number.isFinite(dur) || dur <= 0) {
        var t = getCachedTimings(getCurrentPassage(), state.accent);
        if (t && Number.isFinite(t.durationMs)) dur = t.durationMs / 1000;
      }
      updateScrubberUI(cur, dur);
      applyKaraokeAtMs(cur * 1000);
    });

    dom.passageAudio.addEventListener('seeked', function () {
      applyKaraokeAtMs((dom.passageAudio.currentTime || 0) * 1000);
    });

    dom.passageAudio.addEventListener('ended', function () {
      stopRafLoop();
      if (state.sentenceLoop) {
        var timings = getCachedTimings(getCurrentPassage(), state.accent);
        var s = findSentenceTiming(timings, state.loopSentenceIndex);
        if (s && Number.isFinite(s.s)) {
          dom.passageAudio.currentTime = Math.max(0, s.s / 1000);
          var p = dom.passageAudio.play();
          if (p && typeof p.catch === 'function') p.catch(function () {});
          return;
        }
      }
      clearKaraokeHighlight();
      syncPlayButtonUI();
    });

    // Global dismissal & keyboard shortcuts
    document.addEventListener('click', function (ev) {
      var target = ev.target;
      if (dom.wordPopover && !dom.wordPopover.hidden) {
        if (!dom.wordPopover.contains(target) && !(target && target.closest && target.closest('.mr-word'))) {
          closeWordPopover();
        }
      }
      if (dom.speedMenu && !dom.speedMenu.hidden) {
        if (!dom.speedMenu.contains(target) && target !== dom.speedBtn) {
          setSpeedMenuOpen(false);
        }
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (dom.wordPopover && !dom.wordPopover.hidden) {
          ev.preventDefault();
          closeWordPopover();
          return;
        }
        if (dom.speedMenu && !dom.speedMenu.hidden) {
          ev.preventDefault();
          setSpeedMenuOpen(false);
          return;
        }
      }

      if (ev.key === ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        var tag = ev.target && ev.target.tagName ? ev.target.tagName.toUpperCase() : '';
        if (
          tag === 'INPUT' ||
          tag === 'TEXTAREA' ||
          tag === 'BUTTON' ||
          tag === 'SUMMARY' ||
          tag === 'A' ||
          (ev.target && ev.target.classList && ev.target.classList.contains('mr-word'))
        ) {
          return;
        }
        if (dom.tocDrawer && dom.tocDrawer.open) return;
        ev.preventDefault();
        togglePlayPause();
      }
    });

    window.addEventListener(
      'scroll',
      function () {
        state.lastManualScrollTs = Date.now();
        if (state.selectedWord && state.selectedWord.el && !dom.wordPopover.hidden) {
          positionWordPopover(state.selectedWord.el);
        }
      },
      { passive: true }
    );

    window.addEventListener('resize', function () {
      syncPlayerHeightVar();
      if (state.selectedWord && state.selectedWord.el && !dom.wordPopover.hidden) {
        positionWordPopover(state.selectedWord.el);
      }
    });

    function handleUrlChange() {
      var id = parsePassageIdFromLocation(window.location.search, window.location.hash);
      if (id && state.passagesById[id] && id !== state.currentId) {
        selectPassage(id, { updateUrl: false });
      }
    }

    window.addEventListener('popstate', handleUrlChange);
    window.addEventListener('hashchange', handleUrlChange);

    if (dom.retryBtn) {
      dom.retryBtn.addEventListener('click', function () {
        loadData();
      });
    }

    /* ---- Bootstrap Data Load ---- */
    function loadData() {
      dom.loadingState.hidden = false;
      dom.errorState.hidden = true;
      dom.passageView.hidden = true;

      syncAccentUI();
      syncSpeedUI();

      var dataReq = fetch('./reading-data.json').then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });

      var dictReq = fetch('./reading-dict.json')
        .then(function (res) {
          if (!res.ok) return null;
          return res.json();
        })
        .catch(function () {
          return null;
        });

      return Promise.all([dataReq, dictReq])
        .then(function (results) {
          var data = results[0];
          var dict = results[1];

          if (!data || !Array.isArray(data.passages) || data.passages.length === 0) {
            throw new Error('EMPTY_PASSAGES');
          }

          state.audioBase =
            typeof data.audioBase === 'string' && data.audioBase.trim()
              ? data.audioBase.trim()
              : DEFAULT_AUDIO_BASE;
          state.passages = data.passages;
          state.passagesById = Object.create(null);
          for (var i = 0; i < data.passages.length; i++) {
            state.passagesById[data.passages[i].id] = data.passages[i];
          }

          if (dict && dict.entries && typeof dict.entries === 'object') {
            state.dictEntries = dict.entries;
          }

          // Deep link ?p=N / #pN -> saved localStorage -> first passage
          var urlId = parsePassageIdFromLocation(window.location.search, window.location.hash);
          var savedId = parseInt(safeGet(STORAGE_KEYS.lastPassage), 10);
          var initialId = state.passages[0].id;
          if (urlId && state.passagesById[urlId]) {
            initialId = urlId;
          } else if (Number.isFinite(savedId) && state.passagesById[savedId]) {
            initialId = savedId;
          }

          selectPassage(initialId, { scrollTop: false });
          return state;
        })
        .catch(function (err) {
          dom.loadingState.hidden = true;
          dom.passageView.hidden = true;
          dom.errorState.hidden = false;
          if (dom.errorMessage) {
            dom.errorMessage.textContent =
              '未能加载晨读数据（' + (err && err.message ? err.message : '网络异常') + '），请检查网络后重试。';
          }
          return null;
        });
    }

    var loadPromise = loadData();

    var api = {
      state: state,
      dom: dom,
      ready: loadPromise,
      selectPassage: selectPassage,
      switchAccent: switchAccent,
      setReciteMode: setReciteMode,
      openWordPopover: openWordPopover,
      closeWordPopover: closeWordPopover,
      playFromSentence: playFromSentence,
      playWordAudio: playWordAudio,
      openTocDrawer: openTocDrawer,
      closeTocDrawer: closeTocDrawer,
      toggleTheme: toggleTheme,
      loadData: loadData,
    };
    globalScope.WayonReadingApp = api;
    return api;
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initReadingApp);
  } else {
    initReadingApp();
  }
})(typeof globalThis !== 'undefined' ? globalThis : window);
