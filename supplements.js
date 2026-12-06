// Wayon Supplements Library · Embedded in「资料 › 补充」.
// Ultra-lightweight structured dictation/cloze worksheets (~2-5 KB JSON each) + optional lightweight PDF/image attachments (<= 5 MB).
// Owner-only private table public.wayon_supplements & private Storage bucket wayon-supplements.
(() => {
  if (globalThis.wayonSupplements || typeof document === 'undefined') return;

  const ASSET_VER = '20261206-05';
  const STORAGE_BUCKET = 'wayon-supplements';
  const CLOUD_TIMEOUT_MS = 25000;

  const SVG = {
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V4h12v5"/><rect x="6" y="14" width="12" height="6" rx="1"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5"/><path d="M4 20L21 3"/><path d="M21 16v5h-5"/><path d="M15 15l6 6"/><path d="M4 4l5 5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M18 6l-1 14H7L6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    checkSq: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/></svg>',
  };

  let corePromise = null;
  let coreMod = null;
  function loadCore() {
    if (coreMod) return Promise.resolve(coreMod);
    if (!corePromise) {
      corePromise = import(`./supplements-core.mjs?v=${ASSET_VER}`)
        .catch(() => import('./supplements-core.mjs'))
        .then((m) => { coreMod = m; return m; });
    }
    return corePromise;
  }

  function ensureStyles() {
    if (document.getElementById('wayon-supplements-css')) return;
    const link = document.createElement('link');
    link.id = 'wayon-supplements-css';
    link.rel = 'stylesheet';
    link.href = `./supplements.css?v=${ASSET_VER}`;
    document.head.appendChild(link);
  }

  function make(tag, cls = '', text = '') {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }

  function makeBtn(cls, label, onClick, { svg = '', tip = '', type = 'button' } = {}) {
    const b = make('button', cls);
    b.type = type;
    if (svg) b.insertAdjacentHTML('beforeend', svg);
    if (label) b.append(make('span', '', label));
    if (tip) {
      b.title = tip;
      b.dataset.tip = tip;
    }
    if (!label && tip) b.setAttribute('aria-label', tip);
    if (typeof onClick === 'function') b.addEventListener('click', onClick);
    return b;
  }

  let toastTimer = null;
  function showToast(msg, isErr = false) {
    document.querySelectorAll('.sp-toast').forEach((n) => n.remove());
    const t = make('div', `sp-toast${isErr ? ' err' : ''}`, msg);
    t.setAttribute('role', 'status');
    document.body.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), isErr ? 4200 : 2600);
  }

  async function withTimeout(promise, ms = CLOUD_TIMEOUT_MS, label = '云端请求超时') {
    let timer;
    try {
      return await Promise.race([
        promise,
        new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), ms); }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback light-dismiss for browsers without native <dialog closedby="any"> (Safari)
  function attachLightDismiss(dialog) {
    dialog.setAttribute('closedby', 'any');
    if (typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype) return;
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    });
  }

  // Hidden iframe printer: prints ONLY the clean A4 worksheet without any workbench chrome
  function printHtmlInHiddenFrame(htmlDoc) {
    return new Promise((resolve) => {
      const old = document.getElementById('wayon-sp-print-frame');
      if (old) old.remove();
      const frame = document.createElement('iframe');
      frame.id = 'wayon-sp-print-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      document.body.appendChild(frame);
      let printed = false;
      const cleanup = () => {
        setTimeout(() => { try { frame.remove(); } catch {} }, 800);
      };
      const trigger = () => {
        if (printed) return;
        printed = true;
        try {
          const w = frame.contentWindow;
          w.addEventListener('afterprint', cleanup, { once: true });
          w.focus();
          w.print();
          resolve(true);
        } catch {
          // Fallback: open clean print tab if iframe print is blocked
          const win = window.open('', '_blank', 'noopener');
          if (win) {
            win.document.open();
            win.document.write(htmlDoc);
            win.document.close();
            setTimeout(() => { try { win.print(); } catch {} }, 250);
          }
          cleanup();
          resolve(false);
        }
      };
      frame.addEventListener('load', () => setTimeout(trigger, 60), { once: true });
      frame.srcdoc = htmlDoc;
    });
  }

  async function printStoredFile(client, path, title) {
    if (!path) {
      showToast('未绑定可打印文件', true);
      return;
    }
    showToast('正在准备打印文件…');
    const { data, error } = await withTimeout(
      client.storage.from(STORAGE_BUCKET).download(path),
      CLOUD_TIMEOUT_MS,
      '下载打印文件超时'
    );
    if (error || !data) {
      showToast(`读取文件失败：${error?.message || '未知错误'}`, true);
      return;
    }
    const lower = path.toLowerCase();
    const url = URL.createObjectURL(data);
    if (/\.(png|jpe?g|webp)$/.test(lower)) {
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title><style>@page{size:A4;margin:8mm}body{margin:0;display:flex;justify-content:center;align-items:flex-start}img{max-width:100%;max-height:278mm;object-fit:contain}</style></head><body><img src="${url}"></body></html>`;
      await printHtmlInHiddenFrame(html);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return;
    }
    if (lower.endsWith('.pdf')) {
      const old = document.getElementById('wayon-sp-print-frame');
      if (old) old.remove();
      const frame = document.createElement('iframe');
      frame.id = 'wayon-sp-print-frame';
      frame.setAttribute('aria-hidden', 'true');
      frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none';
      frame.src = url;
      frame.addEventListener('load', () => {
        setTimeout(() => {
          try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
          } catch {
            window.open(url, '_blank', 'noopener');
          }
        }, 250);
      }, { once: true });
      document.body.appendChild(frame);
      setTimeout(() => URL.revokeObjectURL(url), 120000);
      return;
    }
    // Word docx: trigger download
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title || 'supplement'}.docx`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function downloadStoredFile(client, path, filename) {
    const { data, error } = await withTimeout(
      client.storage.from(STORAGE_BUCKET).download(path),
      CLOUD_TIMEOUT_MS,
      '下载文件超时'
    );
    if (error || !data) {
      showToast(`下载失败：${error?.message || '未知错误'}`, true);
      return;
    }
    const url = URL.createObjectURL(data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  async function copyPlain(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  const sharedState = {
    sheets: [],
    loaded: false,
    loading: false,
    error: '',
    category: '全部',
    series: '全部',
    query: '',
    batchMode: false,
    selectedIds: new Set(),
    ownerId: '',
  };

  function createController({ container, topbarRight }) {
    const getClient = () => globalThis.wayonSupabaseClient?.client || null;

    async function ensureOwner(client) {
      if (sharedState.ownerId) return sharedState.ownerId;
      const { data } = await client.auth.getSession();
      const uid = data?.session?.user?.id || '';
      if (uid) sharedState.ownerId = uid;
      return uid;
    }

    async function loadAll(force = false) {
      await loadCore();
      if (sharedState.loaded && !force) {
        render();
        return;
      }
      const client = getClient();
      if (!client) {
        sharedState.error = '请先登录工作台后查看补充抽查库';
        render();
        return;
      }
      sharedState.loading = true;
      sharedState.error = '';
      render();
      try {
        const uid = await ensureOwner(client);
        if (!uid) {
          sharedState.error = '请先登录管理员账号后访问私有补充资料库';
          sharedState.loading = false;
          render();
          return;
        }
        const res = await withTimeout(
          client
            .from('wayon_supplements')
            .select('id,slug,title,category,series,kind,item_count,subtitle,payload,student_file_path,answer_file_path,docx_file_path,byte_size,sort_order,updated_at')
            .order('sort_order', { ascending: true })
            .order('updated_at', { ascending: false }),
          CLOUD_TIMEOUT_MS,
          '读取补充抽查库超时'
        );
        if (res.error) throw new Error(res.error.message || '读取失败');
        sharedState.sheets = Array.isArray(res.data) ? res.data : [];
        sharedState.loaded = true;
        sharedState.error = '';
      } catch (err) {
        sharedState.error = err?.message || '读取补充抽查库失败';
      } finally {
        sharedState.loading = false;
        render();
      }
    }

    async function printSheet(sheet, { mode = 'student', shuffle = false } = {}) {
      const core = await loadCore();
      if (sheet.kind === 'file_sheet') {
        const client = getClient();
        if (!client) return;
        const target = mode === 'answer' ? (sheet.answer_file_path || sheet.student_file_path) : sheet.student_file_path;
        await printStoredFile(client, target, sheet.title);
        return;
      }
      const html = core.buildSupplementPrintHtml([sheet], { mode, shuffle });
      await printHtmlInHiddenFrame(html);
    }

    async function batchPrintSelected({ shuffle = false } = {}) {
      const core = await loadCore();
      const chosen = sharedState.sheets.filter((s) => sharedState.selectedIds.has(s.id));
      if (!chosen.length) {
        showToast('请先勾选至少 1 份抽查卷', true);
        return;
      }
      const structured = chosen.filter((s) => s.kind !== 'file_sheet');
      const fileOnes = chosen.filter((s) => s.kind === 'file_sheet');
      if (structured.length) {
        const html = core.buildSupplementPrintHtml(structured, { mode: 'student', shuffle });
        await printHtmlInHiddenFrame(html);
      }
      if (fileOnes.length) {
        showToast(`已发送 ${structured.length} 份结构化卷打印；${fileOnes.length} 份 PDF 附件请单点卡片打印`, false);
      }
    }

    async function deleteSheet(sheet) {
      if (!window.confirm(`确定删除「${sheet.title}」吗？此操作无法撤销。`)) return;
      const client = getClient();
      if (!client) return;
      try {
        const paths = [sheet.student_file_path, sheet.answer_file_path, sheet.docx_file_path].filter(Boolean);
        if (paths.length) {
          await client.storage.from(STORAGE_BUCKET).remove(paths).catch(() => {});
        }
        const { error } = await withTimeout(
          client.from('wayon_supplements').delete().eq('id', sheet.id),
          CLOUD_TIMEOUT_MS,
          '删除超时'
        );
        if (error) throw new Error(error.message);
        sharedState.sheets = sharedState.sheets.filter((s) => s.id !== sheet.id);
        sharedState.selectedIds.delete(sheet.id);
        showToast(`已删除「${sheet.title}」`);
        render();
      } catch (err) {
        showToast(`删除失败：${err?.message || '未知错误'}`, true);
      }
    }

    async function openAnswerDialog(sheet) {
      const core = await loadCore();
      const dlg = make('dialog', 'sp-dialog');
      dlg.setAttribute('aria-labelledby', 'sp-ans-title');
      attachLightDismiss(dlg);

      const head = make('div', 'sp-dlg-head');
      const h1 = make('h1', '', `${sheet.title} · 参考答案`);
      h1.id = 'sp-ans-title';
      const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
      head.append(h1, closeBtn);

      const body = make('div', 'sp-dlg-body');

      if (sheet.kind === 'vocab_sheet') {
        for (const sec of sheet.payload?.sections || []) {
          if (sec.title) body.append(make('div', 'sp-ans-sec', sec.title));
          const grid = make('div', 'sp-ans-grid');
          (sec.items || []).forEach((it, idx) => {
            const row = make('div', 'sp-ans-item');
            row.append(make('span', 'sp-ans-num', `${idx + 1}.`));
            const txt = make('div');
            txt.append(make('span', 'sp-ans-en', it.en + (it.abbr ? ` (${it.abbr})` : '')));
            if (it.pos) txt.append(make('span', 'sp-ans-pos', it.pos));
            txt.append(make('span', 'sp-ans-zh', it.zh));
            row.append(txt);
            grid.append(row);
          });
          body.append(grid);
        }
      } else if (sheet.kind === 'cloze_sheet') {
        const wrap = make('div', 'sp-cloze-preview');
        for (const blk of sheet.payload?.blocks || []) {
          const box = make('div', 'sp-cloze-pblk');
          if (blk.title) box.append(make('div', 'sp-cloze-phead', blk.title));
          for (const ln of blk.lines || []) {
            const row = make('div', 'sp-cloze-pline');
            if (ln.label) {
              const lbl = make('b', '', `${ln.label}：`);
              row.append(lbl);
            }
            const raw = String(ln.text || '');
            let last = 0;
            for (const m of raw.matchAll(/\[\[([^\[\]]+?)\]\]/g)) {
              if (m.index > last) row.append(document.createTextNode(raw.slice(last, m.index)));
              row.append(make('span', 'sp-cloze-ans', m[1].trim()));
              last = m.index + m[0].length;
            }
            if (last < raw.length) row.append(document.createTextNode(raw.slice(last)));
            if (ln.tip) row.append(make('span', 'sp-meta-chip', ` ${ln.tip}`));
            box.append(row);
          }
          wrap.append(box);
        }
        body.append(wrap);
      } else if (sheet.kind === 'file_sheet') {
        const client = getClient();
        const target = sheet.answer_file_path || sheet.student_file_path;
        if (!target || !client) {
          body.append(make('div', 'sp-empty', '未上传教师答案附件'));
        } else {
          const loading = make('div', 'sp-empty', '正在加载云端预览…');
          body.append(loading);
          client.storage.from(STORAGE_BUCKET).download(target).then(({ data, error }) => {
            loading.remove();
            if (error || !data) {
              body.append(make('div', 'sp-empty', `预览加载失败：${error?.message || '未知错误'}`));
              return;
            }
            const url = URL.createObjectURL(data);
            dlg.addEventListener('close', () => URL.revokeObjectURL(url), { once: true });
            if (/\.(png|jpe?g|webp)$/i.test(target)) {
              const img = make('img');
              img.src = url;
              img.alt = sheet.title;
              img.style.cssText = 'max-width:100%;border-radius:10px';
              body.append(img);
            } else {
              const iframe = make('iframe', 'sp-pdf-frame');
              iframe.src = url;
              iframe.title = sheet.title;
              body.append(iframe);
            }
          });
        }
      }

      const foot = make('div', 'sp-dlg-foot');
      const leftActs = make('div', 'sp-batch-acts');
      const rightActs = make('div', 'sp-batch-acts');

      if (sheet.kind !== 'file_sheet') {
        leftActs.append(
          makeBtn('sp-btn sm', '复制答案', async () => {
            const ok = await copyPlain(core.buildAnswerCopyText(sheet));
            showToast(ok ? '已复制答案文本' : '复制失败', !ok);
          }, { svg: SVG.copy }),
          makeBtn('sp-btn sm', '乱序打印学生卷', () => void printSheet(sheet, { mode: 'student', shuffle: true }), { svg: SVG.shuffle }),
          makeBtn('sp-btn sm', '打印答案版', () => void printSheet(sheet, { mode: 'answer' }), { svg: SVG.print }),
          makeBtn('sp-btn sm', '编辑', () => { dlg.close(); void openEditorDialog(sheet); }, { svg: SVG.edit })
        );
      } else if (sheet.answer_file_path) {
        leftActs.append(
          makeBtn('sp-btn sm', '下载答案', () => void downloadStoredFile(getClient(), sheet.answer_file_path, `${sheet.title}_答案.pdf`), { svg: SVG.download })
        );
      }

      rightActs.append(
        makeBtn('sp-btn sm danger', '删除', () => { dlg.close(); void deleteSheet(sheet); }, { svg: SVG.trash }),
        makeBtn('sp-btn sm pri', '打印学生卷', () => void printSheet(sheet, { mode: 'student' }), { svg: SVG.print })
      );

      foot.append(leftActs, rightActs);
      dlg.append(head, body, foot);
      dlg.addEventListener('close', () => dlg.remove(), { once: true });
      document.body.appendChild(dlg);
      dlg.showModal();
    }

    async function openEditorDialog(editingSheet = null) {
      const core = await loadCore();
      const dlg = make('dialog', 'sp-dialog');
      dlg.setAttribute('aria-labelledby', 'sp-edit-title');
      attachLightDismiss(dlg);

      let activeTab = editingSheet ? 'paste' : 'paste';
      let pasteKind = editingSheet?.kind === 'cloze_sheet' ? 'cloze_sheet' : 'vocab_sheet';

      const head = make('div', 'sp-dlg-head');
      const h1 = make('h1', '', editingSheet ? `编辑「${editingSheet.title}」` : '新增 / 导入补充抽查卷');
      h1.id = 'sp-edit-title';
      const closeBtn = makeBtn('sp-dlg-close', '', () => dlg.close(), { svg: SVG.close, tip: '关闭' });
      head.append(h1, closeBtn);

      const body = make('div', 'sp-dlg-body');
      const foot = make('div', 'sp-dlg-foot');

      const tabBar = make('div', 'sp-form-tabs');
      const contentBox = make('div');
      contentBox.style.cssText = 'display:flex;flex-direction:column;gap:12px';

      const renderTabs = () => {
        tabBar.textContent = '';
        const defs = editingSheet
          ? [['paste', '编辑内容']]
          : [['paste', '粘贴建卷（超轻量 ~2 KB）'], ['file', '上传轻量化文件（PDF / 图）'], ['json', '批量导入 JSON']];
        for (const [k, lbl] of defs) {
          tabBar.append(makeBtn(`sp-pill${activeTab === k ? ' on' : ''}`, lbl, () => {
            activeTab = k;
            renderTabs();
            renderTabBody();
          }));
        }
      };

      const renderTabBody = () => {
        contentBox.textContent = '';
        foot.textContent = '';

        if (activeTab === 'paste') {
          const modeRow = make('div', 'sp-form-tabs');
          modeRow.append(
            makeBtn(`sp-pill sub${pasteKind === 'vocab_sheet' ? ' on' : ''}`, '词汇默写表', () => { pasteKind = 'vocab_sheet'; renderTabBody(); }),
            makeBtn(`sp-pill sub${pasteKind === 'cloze_sheet' ? ' on' : ''}`, '句子 / 模板挖空（[[答案]]）', () => { pasteKind = 'cloze_sheet'; renderTabBody(); })
          );

          const metaRow = make('div', 'sp-form-row');
          const fTitle = make('div', 'sp-field');
          const inpTitle = make('input', 'sp-input');
          inpTitle.placeholder = '例：选择性必修1 Unit 5 / 不规则动词专项';
          inpTitle.value = editingSheet?.title || '';
          fTitle.append(make('label', '', '标题 *'), inpTitle);

          const fCat = make('div', 'sp-field');
          const inpCat = make('input', 'sp-input');
          inpCat.setAttribute('list', 'sp-cat-datalist');
          inpCat.placeholder = '教材单元 / 专项抽查 / 学员专属';
          inpCat.value = editingSheet?.category || '专项抽查';
          const dlCat = make('datalist');
          dlCat.id = 'sp-cat-datalist';
          const cats = new Set([...core.DEFAULT_CATEGORIES, ...sharedState.sheets.map((s) => s.category).filter(Boolean)]);
          for (const c of cats) { const opt = document.createElement('option'); opt.value = c; dlCat.append(opt); }
          fCat.append(make('label', '', '分类'), inpCat, dlCat);

          const fSeries = make('div', 'sp-field');
          const inpSeries = make('input', 'sp-input');
          inpSeries.placeholder = '可选，如：外研社选择性必修1 / 语法专项';
          inpSeries.value = editingSheet?.series || '';
          fSeries.append(make('label', '', '所属分册 / 专题'), inpSeries);
          metaRow.append(fTitle, fCat, fSeries);

          const fText = make('div', 'sp-field');
          const ta = make('textarea', 'sp-textarea');
          ta.placeholder = pasteKind === 'vocab_sheet'
            ? '每行一词，支持直接从 Excel 复制或粘贴：\nMonday\tn.\t星期一\tMon.\nintegrity\tn.\t正直诚实\nseed - 种子，籽\n用 ## 小节标题 可分段'
            : '用 [[答案]] 标记需要挖空的词或短语，用 ## 标记小节标题：\n## 一、开头段谓语替换\n【1. 展示】The line graph [[displays]] / [[illustrates]] how prices changed.';
          if (editingSheet) {
            ta.value = pasteKind === 'cloze_sheet'
              ? core.serializeClozeToText(editingSheet.payload)
              : core.serializeVocabToText(editingSheet.payload);
          }
          const statChip = make('span', 'sp-meta-chip', '');
          const updatePreview = () => {
            if (pasteKind === 'vocab_sheet') {
              const p = core.parseVocabLines(ta.value);
              const bytes = core.estimatePayloadBytes({ sections: p.sections });
              statChip.textContent = p.item_count ? `已识别 ${p.item_count} 词 · 约 ${core.formatByteSize(bytes)}` : '等待输入词条…';
            } else {
              const p = core.parseClozeText(ta.value);
              const bytes = core.estimatePayloadBytes({ blocks: p.blocks });
              statChip.textContent = p.item_count ? `已识别 ${p.item_count} 空 · 约 ${core.formatByteSize(bytes)}` : '等待输入挖空内容…';
            }
          };
          ta.addEventListener('input', updatePreview);
          updatePreview();
          fText.append(make('label', '', pasteKind === 'vocab_sheet' ? '词表正文（纯文本入库，超轻量）' : '挖空正文（用 [[...]] 标出挖空处）'), ta);

          contentBox.append(modeRow, metaRow, fText);

          const saveBtn = makeBtn('sp-btn pri', editingSheet ? '保存修改' : '保存并入库', async () => {
            const client = getClient();
            if (!client) { showToast('请先登录管理员账号', true); return; }
            const uid = await ensureOwner(client);
            if (!uid) { showToast('未检测到管理员登录态', true); return; }
            saveBtn.disabled = true;
            try {
              const parsed = pasteKind === 'vocab_sheet' ? core.parseVocabLines(ta.value) : core.parseClozeText(ta.value);
              const row = core.prepareSupplementRow({
                slug: editingSheet?.slug || '',
                title: inpTitle.value.trim(),
                category: inpCat.value.trim() || '专项抽查',
                series: inpSeries.value.trim(),
                kind: pasteKind,
                payload: pasteKind === 'vocab_sheet' ? { sections: parsed.sections } : { blocks: parsed.blocks },
                sort_order: editingSheet?.sort_order ?? 0,
              }, uid);
              const { error } = await withTimeout(
                client.from('wayon_supplements').upsert(row, { onConflict: 'owner_id,slug' }),
                CLOUD_TIMEOUT_MS,
                '保存超时'
              );
              if (error) throw new Error(error.message);
              dlg.close();
              showToast(`已保存「${row.title}」（${core.formatByteSize(row.byte_size)}）`);
              await loadAll(true);
            } catch (err) {
              showToast(err?.message || '保存失败', true);
              saveBtn.disabled = false;
            }
          });
          foot.append(statChip, saveBtn);
          setTimeout(() => inpTitle.focus(), 30);
          return;
        }

        if (activeTab === 'file') {
          const metaRow = make('div', 'sp-form-row');
          const fCat = make('div', 'sp-field');
          const inpCat = make('input', 'sp-input');
          inpCat.value = '专项抽查';
          fCat.append(make('label', '', '归入分类'), inpCat);
          const fSeries = make('div', 'sp-field');
          const inpSeries = make('input', 'sp-input');
          inpSeries.placeholder = '可选，如：语法专项 / 学员名';
          fSeries.append(make('label', '', '分册 / 专题'), inpSeries);
          metaRow.append(fCat, fSeries);

          const fileInp = make('input');
          fileInp.type = 'file';
          fileInp.multiple = true;
          fileInp.accept = '.pdf,.docx,.png,.jpg,.jpeg,.webp';
          fileInp.hidden = true;

          const dz = make('div', 'sp-dropzone');
          dz.append(
            make('b', '', '点击选择或拖拽 PDF / 图片 / Word 文件（单文件 ≤ 5 MB）'),
            make('span', '', '同名前缀含「学生版 / 教师答案版」会自动配对为同一张卡片')
          );
          const fileListBox = make('div', 'sp-meta-chip', '');
          let pickedFiles = [];
          const refreshPicked = (files) => {
            pickedFiles = [...(files || [])];
            if (!pickedFiles.length) { fileListBox.textContent = ''; return; }
            const pairs = core.pairUploadedFiles(pickedFiles);
            const totalB = pickedFiles.reduce((s, f) => s + (f.size || 0), 0);
            const oversize = pickedFiles.filter((f) => f.size > core.MAX_UPLOAD_BYTES);
            fileListBox.textContent = oversize.length
              ? `⚠️ 有 ${oversize.length} 个文件超过 5 MB 轻量化上限，请压缩后再传`
              : `已选 ${pickedFiles.length} 个文件 → 自动配对 ${pairs.length} 份卡片（合计 ${core.formatByteSize(totalB)}）`;
          };
          dz.addEventListener('click', () => fileInp.click());
          dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
          dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
          dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); refreshPicked(e.dataTransfer?.files); });
          fileInp.addEventListener('change', () => { refreshPicked(fileInp.files); fileInp.value = ''; });

          contentBox.append(metaRow, fileInp, dz, fileListBox);

          const upBtn = makeBtn('sp-btn pri', '上传并入库', async () => {
            if (!pickedFiles.length) { showToast('请先选择文件', true); return; }
            if (pickedFiles.some((f) => f.size > core.MAX_UPLOAD_BYTES)) {
              showToast('存在超过 5 MB 的文件，请先压缩或改用「粘贴建卷」', true);
              return;
            }
            const client = getClient();
            const uid = client ? await ensureOwner(client) : '';
            if (!uid) { showToast('请先登录管理员账号', true); return; }
            upBtn.disabled = true;
            try {
              const pairs = core.pairUploadedFiles(pickedFiles);
              let done = 0;
              for (const p of pairs) {
                const slug = core.slugifySupplement(p.baseName, inpSeries.value.trim());
                let studentPath = '';
                let answerPath = '';
                let docxPath = '';
                let sizeSum = 0;
                const uploadOne = async (file, role) => {
                  const ext = (file.name.split('.').pop() || 'pdf').toLowerCase();
                  const key = core.normalizeStorageKey(slug, role, ext);
                  const { error } = await withTimeout(
                    client.storage.from(STORAGE_BUCKET).upload(key, file, { upsert: true, contentType: file.type || undefined }),
                    CLOUD_TIMEOUT_MS,
                    `上传 ${file.name} 超时`
                  );
                  if (error) throw new Error(error.message);
                  sizeSum += file.size || 0;
                  return key;
                };
                if (p.student) studentPath = await uploadOne(p.student, 'student');
                if (p.answer) answerPath = await uploadOne(p.answer, 'answer');
                if (p.docx) docxPath = await uploadOne(p.docx, 'docx');
                const row = core.prepareSupplementRow({
                  slug,
                  title: p.baseName,
                  category: inpCat.value.trim() || '专项抽查',
                  series: inpSeries.value.trim(),
                  kind: 'file_sheet',
                  student_file_path: studentPath || answerPath,
                  answer_file_path: answerPath,
                  docx_file_path: docxPath,
                  byte_size: sizeSum,
                }, uid);
                const { error } = await withTimeout(
                  client.from('wayon_supplements').upsert(row, { onConflict: 'owner_id,slug' }),
                  CLOUD_TIMEOUT_MS,
                  '写入记录超时'
                );
                if (error) throw new Error(error.message);
                done++;
              }
              dlg.close();
              showToast(`已成功上传 ${done} 份轻量化资料！`);
              await loadAll(true);
            } catch (err) {
              showToast(`上传失败：${err?.message || '未知错误'}`, true);
              upBtn.disabled = false;
            }
          }, { svg: SVG.upload });
          foot.append(make('span', 'sp-meta-chip', '提示：纯文字词表优先用「粘贴建卷」，体积可缩小 98%'), upBtn);
          return;
        }

        if (activeTab === 'json') {
          const jsonInp = make('input');
          jsonInp.type = 'file';
          jsonInp.multiple = true;
          jsonInp.accept = '.json,application/json';
          jsonInp.hidden = true;
          const dz = make('div', 'sp-dropzone');
          dz.append(
            make('b', '', '点击选择或拖拽结构化抽查卷 JSON（支持单份或数组批量导入）'),
            make('span', '', '由本地脚本 supplements_sync.py 生成，全校 25+ 份卷子仅 ~75 KB')
          );
          const stat = make('div', 'sp-meta-chip', '');
          let pickedJsons = [];
          const onPick = (files) => {
            pickedJsons = [...(files || [])].filter((f) => /\.json$/i.test(f.name));
            stat.textContent = pickedJsons.length ? `已选 ${pickedJsons.length} 个 JSON 文件` : '';
          };
          dz.addEventListener('click', () => jsonInp.click());
          dz.addEventListener('dragover', (e) => { e.preventDefault(); dz.classList.add('drag'); });
          dz.addEventListener('dragleave', () => dz.classList.remove('drag'));
          dz.addEventListener('drop', (e) => { e.preventDefault(); dz.classList.remove('drag'); onPick(e.dataTransfer?.files); });
          jsonInp.addEventListener('change', () => { onPick(jsonInp.files); jsonInp.value = ''; });
          contentBox.append(jsonInp, dz, stat);

          const impBtn = makeBtn('sp-btn pri', '开始批量导入', async () => {
            if (!pickedJsons.length) { showToast('请先选择 JSON 文件', true); return; }
            const client = getClient();
            const uid = client ? await ensureOwner(client) : '';
            if (!uid) { showToast('请先登录管理员账号', true); return; }
            impBtn.disabled = true;
            try {
              const rows = [];
              for (const f of pickedJsons) {
                const parsed = JSON.parse(await f.text());
                const arr = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.sheets) ? parsed.sheets : [parsed]);
                for (const item of arr) rows.push(core.prepareSupplementRow(item, uid));
              }
              if (!rows.length) throw new Error('JSON 中没有可导入的抽查卷');
              for (let i = 0; i < rows.length; i += 20) {
                const chunk = rows.slice(i, i + 20);
                const { error } = await withTimeout(
                  client.from('wayon_supplements').upsert(chunk, { onConflict: 'owner_id,slug' }),
                  CLOUD_TIMEOUT_MS,
                  '批量导入超时'
                );
                if (error) throw new Error(error.message);
              }
              const totalBytes = rows.reduce((s, r) => s + (r.byte_size || 0), 0);
              dlg.close();
              showToast(`已成功导入 ${rows.length} 份抽查卷（共 ${core.formatByteSize(totalBytes)}）！`);
              await loadAll(true);
            } catch (err) {
              showToast(`导入失败：${err?.message || '未知错误'}`, true);
              impBtn.disabled = false;
            }
          }, { svg: SVG.upload });
          foot.append(make('span', 'sp-meta-chip', '相同 slug 自动覆盖更新，不会重复'), impBtn);
        }
      };

      renderTabs();
      renderTabBody();
      body.append(tabBar, contentBox);
      dlg.append(head, body, foot);
      dlg.addEventListener('close', () => dlg.remove(), { once: true });
      document.body.appendChild(dlg);
      dlg.showModal();
    }

    function renderTopbar() {
      if (!topbarRight) return;
      topbarRight.textContent = '';
      const search = make('input', 'fb-search');
      search.type = 'search';
      search.placeholder = '搜单元 / 专项 / 词汇';
      search.setAttribute('aria-label', '搜索补充抽查卷');
      search.value = sharedState.query;
      search.addEventListener('input', () => {
        sharedState.query = search.value;
        renderBodyOnly();
      });

      const batchBtn = makeBtn(
        `wayon-icon-btn fb-icon-btn${sharedState.batchMode ? ' on' : ''}`,
        '',
        () => {
          sharedState.batchMode = !sharedState.batchMode;
          if (!sharedState.batchMode) sharedState.selectedIds.clear();
          render();
        },
        { svg: SVG.checkSq, tip: sharedState.batchMode ? '退出批量打印模式' : '勾选多份一键批量打印' }
      );
      const refreshBtn = makeBtn('wayon-icon-btn fb-icon-btn', '', () => void loadAll(true), { svg: SVG.refresh, tip: '刷新补充资料库' });
      topbarRight.append(search, batchBtn, refreshBtn);
    }

    function filteredSheets() {
      const q = sharedState.query.trim().toLowerCase();
      return sharedState.sheets.filter((s) => {
        if (sharedState.category !== '全部' && s.category !== sharedState.category) return false;
        if (sharedState.series !== '全部' && s.series !== sharedState.series) return false;
        if (q) {
          const hay = `${s.title} ${s.series} ${s.category} ${s.subtitle}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }

    function renderBodyOnly() {
      if (!container.isConnected) return;
      const core = coreMod;
      container.textContent = '';
      const root = make('div', `sp-root${sharedState.batchMode ? ' batch-on' : ''}`);

      if (sharedState.loading && !sharedState.loaded) {
        root.append(make('div', 'sp-empty', '正在读取私有补充抽查库…'));
        container.append(root);
        return;
      }
      if (sharedState.error) {
        const box = make('div', 'sp-empty', sharedState.error);
        box.append(makeBtn('sp-btn', '重试', () => void loadAll(true)));
        root.append(box);
        container.append(root);
        return;
      }

      // Dynamic categories preserving default order first
      const catList = ['全部'];
      const presentCats = new Set(sharedState.sheets.map((s) => s.category).filter(Boolean));
      for (const c of (core?.DEFAULT_CATEGORIES || ['教材单元', '专项抽查', '学员专属'])) {
        if (presentCats.has(c)) catList.push(c);
      }
      for (const c of presentCats) {
        if (!catList.includes(c)) catList.push(c);
      }
      if (!catList.includes(sharedState.category)) sharedState.category = '全部';

      const filterRow = make('div', 'sp-filter-row');
      const pills = make('div', 'sp-pills');
      for (const c of catList) {
        const cnt = c === '全部' ? sharedState.sheets.length : sharedState.sheets.filter((s) => s.category === c).length;
        pills.append(makeBtn(`sp-pill${sharedState.category === c ? ' on' : ''}`, `${c} ${cnt}`, () => {
          sharedState.category = c;
          sharedState.series = '全部';
          renderBodyOnly();
        }));
      }

      const rightBox = make('div', 'sp-filter-right');
      const totalBytes = sharedState.sheets.reduce((sum, s) => sum + (Number(s.byte_size) || 0), 0);
      if (core) {
        rightBox.append(make('span', 'sp-meta-chip', `${sharedState.sheets.length} 份 · ${core.formatByteSize(totalBytes)}`));
      }
      rightBox.append(makeBtn('sp-btn pri', '新增 / 导入', () => void openEditorDialog(null), { svg: SVG.upload, tip: '粘贴新建默写卷或上传轻量化 PDF / JSON' }));
      filterRow.append(pills, rightBox);
      root.append(filterRow);

      // Secondary series pills when multiple series exist in current category
      const catPool = sharedState.category === '全部'
        ? sharedState.sheets
        : sharedState.sheets.filter((s) => s.category === sharedState.category);
      const seriesList = [...new Set(catPool.map((s) => s.series).filter(Boolean))];
      if (seriesList.length > 1) {
        if (sharedState.series !== '全部' && !seriesList.includes(sharedState.series)) sharedState.series = '全部';
        const sRow = make('div', 'sp-series-row');
        for (const sr of ['全部', ...seriesList]) {
          sRow.append(makeBtn(`sp-pill sub${sharedState.series === sr ? ' on' : ''}`, sr, () => {
            sharedState.series = sr;
            renderBodyOnly();
          }));
        }
        root.append(sRow);
      }

      // Batch print action bar
      const selCount = sharedState.selectedIds.size;
      const batchBar = make('div', 'sp-batch-bar');
      batchBar.hidden = selCount === 0;
      batchBar.append(make('span', '', `已选 ${selCount} 份抽查卷（仅打印学生空白页）`));
      const bActs = make('div', 'sp-batch-acts');
      bActs.append(
        makeBtn('sp-btn sm', '清空勾选', () => { sharedState.selectedIds.clear(); renderBodyOnly(); }),
        makeBtn('sp-btn sm', '乱序批量打印', () => void batchPrintSelected({ shuffle: true }), { svg: SVG.shuffle }),
        makeBtn('sp-btn sm pri', `一键批量打印 (${selCount} 份)`, () => void batchPrintSelected({ shuffle: false }), { svg: SVG.print })
      );
      batchBar.append(bActs);
      root.append(batchBar);

      const list = filteredSheets();
      if (!list.length) {
        const empty = make('div', 'sp-empty', sharedState.sheets.length ? '没有匹配的抽查卷' : '还没有放入抽查资料，点右上角「新增 / 导入」即可粘贴建卷或导入');
        if (!sharedState.sheets.length) {
          empty.append(makeBtn('sp-btn pri', '新增第一份抽查卷', () => void openEditorDialog(null), { svg: SVG.upload }));
        }
        root.append(empty);
        container.append(root);
        return;
      }

      const grid = make('div', 'sp-grid');
      for (const sheet of list) {
        const isSel = sharedState.selectedIds.has(sheet.id);
        const card = make('article', `sp-card${isSel ? ' selected' : ''}`);
        const top = make('div', 'sp-card-top');
        const badges = make('div', 'sp-badges');
        if (sheet.series) badges.append(make('span', 'sp-tag series', sheet.series));
        else badges.append(make('span', 'sp-tag', sheet.category));
        if (sheet.kind === 'cloze_sheet') badges.append(make('span', 'sp-tag cloze', '挖空卷'));
        if (sheet.kind === 'file_sheet') badges.append(make('span', 'sp-tag file', 'PDF附件'));

        const chkWrap = make('label', 'sp-check-wrap');
        chkWrap.title = '勾选加入批量打印';
        const chk = make('input');
        chk.type = 'checkbox';
        chk.checked = isSel;
        chk.setAttribute('aria-label', `勾选 ${sheet.title} 批量打印`);
        chk.addEventListener('change', () => {
          if (chk.checked) sharedState.selectedIds.add(sheet.id);
          else sharedState.selectedIds.delete(sheet.id);
          renderBodyOnly();
        });
        chkWrap.append(chk);
        top.append(badges, chkWrap);

        const titleEl = make('div', 'sp-card-title', sheet.title);
        const subParts = [];
        if (sheet.kind === 'vocab_sheet') subParts.push(`${sheet.item_count} 词`);
        else if (sheet.kind === 'cloze_sheet') subParts.push(`${sheet.item_count} 空`);
        else if (sheet.answer_file_path) subParts.push('含答案');
        if (core && sheet.byte_size) subParts.push(core.formatByteSize(sheet.byte_size));
        if (sheet.subtitle) subParts.push(sheet.subtitle);
        const subEl = make('div', 'sp-card-sub', subParts.join(' · '));

        const acts = make('div', 'sp-card-actions');
        const actL = make('div', 'sp-card-act-left');
        const actR = make('div', 'sp-card-act-right');

        actL.append(
          makeBtn('sp-btn sm pri', '打印', () => void printSheet(sheet, { mode: 'student' }), {
            svg: SVG.print,
            tip: '一键打印学生空白默写页（不打印答案）',
          }),
          makeBtn('sp-btn sm', '看答案', () => void openAnswerDialog(sheet), {
            svg: SVG.eye,
            tip: '弹窗速查教师标准答案 / 复制 / 乱序重测',
          })
        );

        if (sheet.kind !== 'file_sheet') {
          actR.append(
            makeBtn('sp-btn sm', '', () => void printSheet(sheet, { mode: 'student', shuffle: true }), {
              svg: SVG.shuffle,
              tip: '乱序打印学生卷',
            }),
            makeBtn('sp-btn sm', '', () => void openEditorDialog(sheet), {
              svg: SVG.edit,
              tip: '编辑内容',
            })
          );
        } else if (sheet.student_file_path) {
          actR.append(
            makeBtn('sp-btn sm', '', () => void downloadStoredFile(getClient(), sheet.student_file_path, `${sheet.title}.pdf`), {
              svg: SVG.download,
              tip: '下载学生版文件',
            })
          );
        }

        acts.append(actL, actR);
        card.append(top, titleEl, subEl, acts);
        grid.append(card);
      }

      root.append(grid);
      container.append(root);
    }

    function render() {
      renderTopbar();
      renderBodyOnly();
    }

    return { loadAll, render };
  }

  function renderLibrarySupplements(container, topbarRight) {
    ensureStyles();
    container.className = 'lib-supplements-body';
    const ctrl = createController({ container, topbarRight });
    void ctrl.loadAll(false);
    return ctrl;
  }

  globalThis.wayonSupplements = {
    renderLibrarySupplements,
    loadCore,
  };
})();
