function getActiveTrim() {
  const base = TRIMS.find(t => t.id === state.trimId) || TRIMS[1];
  if (base.id === 'custom') {
    const w = Number(state.customWidthMm) || 145;
    return {
      ...base,
      widthMm: w,
      coupletsPerPage: Number(state.customCoupletsPerPage) || 10
    };
  }
  return base;
}

function getPageMaxWidthPx() {
  const trim = getActiveTrim();
  return Math.min(720, Math.round(trim.widthMm * 3.1));
}

function parseLinesToCouplets(text, form) {
  const rawLines = text
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean)
    .map((l, idx) => ({ text: l, rawIndex: idx }));

  if (form === 'شعر سپید / آزاد') {
    return { isFree: true, items: rawLines };
  }

  const couplets = [];
  for (let i = 0; i < rawLines.length; i += 2) {
    couplets.push({
      coupletIndex: Math.floor(i / 2),
      m1: rawLines[i] ? rawLines[i].text : '',
      m1Idx: rawLines[i] ? rawLines[i].rawIndex : i,
      m2: rawLines[i + 1] ? rawLines[i + 1].text : '',
      m2Idx: rawLines[i + 1] ? rawLines[i + 1].rawIndex : i + 1
    });
  }
  return { isFree: false, items: couplets };
}

function decideCoupletMode(couplets, override, fontKey = state.initialFont) {
  if (override === 'single') return 'single';
  if (override === 'double') return 'double';

  const pageWidthPx = getPageMaxWidthPx();
  const usableInnerPx = Math.max(220, pageWidthPx - 56);
  const fontMultiplier = fontKey === 'nastaliq' ? 0.72 : 0.56;
  const charWidthPx = Math.max(7, (state.fontSize || 15) * fontMultiplier);
  const maxTotalCharsInRow = Math.floor(usableInnerPx / charWidthPx);
  const reasonableGapChars = 6;

  for (const c of couplets) {
    const combinedLen = (c.m1 || '').length + (c.m2 || '').length + reasonableGapChars;
    if (combinedLen > maxTotalCharsInRow) {
      return 'double';
    }
  }
  return 'single';
}

function renderSingleCoupletHtml(c, mode, baseFont, lineFontsMap, interactive) {
  const f1 = lineFontsMap[c.m1Idx] || baseFont;
  const f2 = lineFontsMap[c.m2Idx] || baseFont;
  const isSel = interactive && state.selectedWriting && state.selectedWriting.kind === 'couplet' && state.selectedWriting.index === c.coupletIndex;
  const combinedLabel = `${c.m1} / ${c.m2}`;
  return `
    <div class="couplet ${mode === 'single' ? 'single-row' : 'two-row'} ${isSel ? 'selected-couplet' : ''}"
         ${interactive ? `onclick="selectItemInPreview('couplet', ${c.coupletIndex}, ${JSON.stringify(combinedLabel)})"` : ''}>
      <span class="hemistich-1 ${getFontClass(f1)}">${escapeHtml(c.m1)}</span>
      <span class="couplet-sep">${state.ornament}</span>
      <span class="hemistich-2 ${getFontClass(f2)}">${escapeHtml(c.m2)}</span>
    </div>
  `;
}

function buildPagesForPoem(poem, startPageNum, maxCoupletsPerPage, interactive = false, lineFontsMap = {}) {
  const baseFont = poem.defaultFont || state.initialFont || 'vazirmatn';
  const parsed = parseLinesToCouplets(poem.text, poem.form);
  const mode = parsed.isFree ? 'free' : decideCoupletMode(parsed.items, poem.layoutOverride || 'auto', baseFont);
  const perPage = Math.max(3, maxCoupletsPerPage);

  const chunks = [];
  for (let i = 0; i < parsed.items.length; i += perPage) {
    chunks.push({
      items: parsed.items.slice(i, i + perPage),
      startIdx: i,
      isContinuation: i > 0
    });
  }
  if (chunks.length === 0) {
    chunks.push({ items: [], startIdx: 0, isContinuation: false });
  }

  return chunks.map((chunk, chunkIdx) => {
    const pageNum = startPageNum + chunkIdx;
    const bodyHtml = chunk.items.map((item, offsetIdx) => {
      const idx = chunk.startIdx + offsetIdx;
      if (parsed.isFree) {
        const f = lineFontsMap[item.rawIndex] || baseFont;
        const isSel = interactive && state.selectedWriting && state.selectedWriting.kind === 'line' && state.selectedWriting.index === idx;
        return `
          <div class="free-line ${getFontClass(f)} ${isSel ? 'selected-couplet' : ''}"
               ${interactive ? `onclick="selectItemInPreview('line', ${idx}, ${JSON.stringify(item.text)})"` : ''}>
            ${escapeHtml(item.text)}
          </div>
        `;
      }
      return renderSingleCoupletHtml(item, mode, baseFont, lineFontsMap, interactive);
    }).join('');

    return {
      pageNum,
      headerTitle: poem.title,
      html: `
        <div class="poem-heading">${escapeHtml(poem.title)}${chunk.isContinuation ? ' (ادامه)' : ''}</div>
        <div class="poem-meta-sub">${escapeHtml(poem.form)} • ${mode === 'single' ? 'تک‌ردیفه' : (mode === 'double' ? 'دوردیفه' : 'آزاد')} • ${toPersianDigits(chunk.items.length)} بیت در این برگه</div>
        ${bodyHtml}
      `
    };
  });
}

function livePreviewDraft() {
  const titleInp = document.getElementById('poemTitle');
  const langSel = document.getElementById('poemLang');
  const formSel = document.getElementById('poemForm');
  const layoutSel = document.getElementById('layoutOverride');
  const textArea = document.getElementById('poemText');

  const title = (titleInp ? titleInp.value.trim() : '') || 'بدون عنوان';
  const lang = langSel ? langSel.value : 'fa';
  const form = formSel ? formSel.value : 'غزل';
  const layoutOverride = layoutSel ? layoutSel.value : 'auto';
  const text = textArea ? textArea.value : '';

  const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const avgSyl = lines.length
    ? Math.round(lines.reduce((acc, l) => acc + estimateSyllables(l), 0) / lines.length)
    : 0;

  const statsEl = document.getElementById('draftStats');
  if (statsEl) {
    statsEl.textContent = `${toPersianDigits(lines.length)} مصراع | میانگین هجا: ${toPersianDigits(avgSyl)}`;
  }

  const parsed = parseLinesToCouplets(text, form);
  const trim = getActiveTrim();
  let ruleLabel = 'شعر آزاد';
  if (!parsed.isFree) {
    const mode = decideCoupletMode(parsed.items, layoutOverride, state.initialFont);
    ruleLabel = mode === 'single'
      ? `تک‌ردیفه — قطع ${trim.name}`
      : `دوردیفه — قطع ${trim.name}`;
  }
  const badgeEl = document.getElementById('liveRuleBadge');
  if (badgeEl) badgeEl.textContent = `چیدمان: ${ruleLabel}`;

  const draftPoem = { title, lang, form, layoutOverride, defaultFont: state.initialFont, text };
  cachedDraftPages = buildPagesForPoem(draftPoem, 1, trim.coupletsPerPage || 10, true, state.draftLineFonts);

  if (state.currentDraftPageIndex >= cachedDraftPages.length) {
    state.currentDraftPageIndex = Math.max(0, cachedDraftPages.length - 1);
  }

  const metaEl = document.getElementById('previewMeta');
  if (metaEl) {
    metaEl.textContent = `قطع: ${trim.name} (${toPersianDigits(trim.coupletsPerPage)} بیت/برگه) | کل برگه‌ها: ${toPersianDigits(cachedDraftPages.length)}`;
  }

  const counterEl = document.getElementById('draftPageCounter');
  if (counterEl) {
    counterEl.textContent = `برگه ${toPersianDigits(state.currentDraftPageIndex + 1)} از ${toPersianDigits(cachedDraftPages.length)}`;
  }

  const scrollBtn = document.getElementById('draftScrollModeBtn');
  if (scrollBtn) {
    scrollBtn.textContent = state.draftScrollAll ? '📄 نمایش تک‌برگه' : '📜 نمایش همه برگه‌ها';
  }

  const dJump = document.getElementById('draftJumpPageInput');
  if (dJump) dJump.max = cachedDraftPages.length;

  const container = document.getElementById('liveDraftPageContainer');
  if (!container) return;

  const visiblePages = state.draftScrollAll
    ? cachedDraftPages
    : [cachedDraftPages[state.currentDraftPageIndex]].filter(Boolean);

  const maxWidth = getPageMaxWidthPx();
  container.innerHTML = visiblePages.map(p => `
    <article class="book-page" style="max-width:${maxWidth}px;">
      <div class="page-header">
        <span>${escapeHtml(state.bookTitle)}</span>
        <span>${escapeHtml(form)}</span>
      </div>
      <div class="page-body ${getFontClass(state.initialFont)}">
        ${p.html}
      </div>
      <div class="page-footer">
        <span>${state.ornament}</span>
        <span>صفحه ${toPersianDigits(p.pageNum)}</span>
        <span>${state.ornament}</span>
      </div>
    </article>
  `).join('');
}

function paginateBook() {
  const trim = getActiveTrim();
  const maxCouplets = trim.coupletsPerPage || 10;
  const pages = [{ type: 'toc', pageNum: 1 }];
  const tocEntries = [];
  let nextPageNum = 2;

  state.poems.forEach(poem => {
    const parsed = parseLinesToCouplets(poem.text, poem.form);
    const mode = parsed.isFree ? 'free' : decideCoupletMode(parsed.items, poem.layoutOverride || 'auto', poem.defaultFont || state.initialFont);
    const poemPages = buildPagesForPoem(poem, nextPageNum, maxCouplets, false, poem.lineFonts || {});

    tocEntries.push({
      id: poem.id,
      title: poem.title,
      form: poem.form,
      pageNum: nextPageNum,
      modeLabel: mode === 'single' ? 'تک‌ردیفه' : (mode === 'double' ? 'دوردیفه' : 'آزاد')
    });

    poemPages.forEach(pp => {
      pages.push({
        type: 'poems',
        pageNum: pp.pageNum,
        headerTitle: pp.headerTitle,
        htmlParts: [
          `<div style="margin-bottom:8px;">
            ${pp.html}
            <div class="no-print" style="text-align:center; margin-top:6px;">
              <button class="icon-btn" style="font-size:0.72rem; padding:2px 7px;" onclick="editPoemFromBook('${poem.id}')">✏️ ویرایش این شعر</button>
            </div>
          </div>`
        ]
      });
    });

    nextPageNum += poemPages.length;
  });

  return { pages, tocEntries };
}

function renderBookAndToc() {
  const trim = getActiveTrim();
  const { pages, tocEntries } = paginateBook();
  cachedBookPages = pages;
  cachedTocEntries = tocEntries;

  if (state.currentBookPageIndex >= pages.length) {
    state.currentBookPageIndex = Math.max(0, pages.length - 1);
  }

  const maxWidth = getPageMaxWidthPx();
  const headerInfo = document.getElementById('bookHeaderInfo');
  const subInfo = document.getElementById('bookSubInfo');
  const pageCounter = document.getElementById('bookPageCounter');
  const scrollBtn = document.getElementById('bookScrollModeBtn');
  const fullPagesEl = document.getElementById('fullBookPages');
  const tocBadge = document.getElementById('tocCountBadge');
  const tocListEl = document.getElementById('tocList');

  if (headerInfo) headerInfo.textContent = `${state.bookTitle} — اثر ${state.poetName}`;
  if (subInfo) {
    subInfo.textContent = `قطع: ${trim.name} (${trim.size}) | ظرفیت ${toPersianDigits(trim.coupletsPerPage)} بیت/صفحه | کل صفحات: ${toPersianDigits(pages.length)}`;
  }
  if (pageCounter) {
    pageCounter.textContent = `صفحه ${toPersianDigits(state.currentBookPageIndex + 1)} از ${toPersianDigits(pages.length)}`;
  }
  const jumpPageInp = document.getElementById('jumpPageInput');
  if (jumpPageInp) jumpPageInp.max = pages.length;

  if (scrollBtn) {
    scrollBtn.textContent = state.bookScrollAll ? '📄 حالت تک‌صفحه‌ای' : '📜 حالت اسکرول کل کتاب';
  }

  const pagesToRender = state.bookScrollAll
    ? pages
    : [pages[state.currentBookPageIndex]].filter(Boolean);

  if (fullPagesEl) {
    fullPagesEl.innerHTML = pagesToRender.map(p => {
      if (p.type === 'toc') {
        const tocHtml = tocEntries.length
          ? tocEntries.map(item => `
              <div class="toc-row" onclick="editPoemFromBook('${item.id}')">
                <strong>${escapeHtml(item.title)}</strong>
                <span style="font-size:0.76rem; color:var(--text-muted);">(${escapeHtml(item.form)} - ${item.modeLabel})</span>
                <span class="toc-dots"></span>
                <span>${toPersianDigits(item.pageNum)}</span>
              </div>
            `).join('')
          : '<p style="text-align:center; color:var(--text-muted);">هنوز شعری در کتاب ثبت نشده است.</p>';

        return `
          <article class="book-page" style="max-width:${maxWidth}px;">
            <div class="page-header">
              <span>${escapeHtml(state.bookTitle)}</span>
              <span>${escapeHtml(state.poetName)}</span>
            </div>
            <div class="page-body">
              <div class="poem-heading">${state.ornament} فهرست مطالب ${state.ornament}</div>
              ${tocHtml}
            </div>
            <div class="page-footer">
              <span>${state.ornament}</span>
              <span>صفحه ${toPersianDigits(p.pageNum)}</span>
              <span>${state.ornament}</span>
            </div>
          </article>
        `;
      }

      return `
        <article class="book-page" style="max-width:${maxWidth}px;">
          <div class="page-header">
            <span>${escapeHtml(state.bookTitle)}</span>
            <span>${escapeHtml(p.headerTitle)}</span>
          </div>
          <div class="page-body">${p.htmlParts.join('')}</div>
          <div class="page-footer">
            <span>${state.ornament}</span>
            <span>صفحه ${toPersianDigits(p.pageNum)}</span>
            <span>${state.ornament}</span>
          </div>
        </article>
      `;
    }).join('');
  }

  if (tocBadge) tocBadge.textContent = `${toPersianDigits(tocEntries.length)} عنوان ثبت‌شده`;
  if (tocListEl) {
    tocListEl.innerHTML = tocEntries.length
      ? tocEntries.map((item, index) => `
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 0; border-bottom:1px solid var(--border); flex-wrap:wrap;">
            <div>
              <strong>${toPersianDigits(index + 1)}. ${escapeHtml(item.title)}</strong>
              <span style="font-size:0.8rem; color:var(--text-muted);"> — ${escapeHtml(item.form)} (${item.modeLabel}) • صفحه ${toPersianDigits(item.pageNum)}</span>
            </div>
            <div style="display:flex; gap:5px;">
              <button class="icon-btn" onclick="movePoem('${item.id}', -1)" title="بالا">⬆️</button>
              <button class="icon-btn" onclick="movePoem('${item.id}', 1)" title="پایین">⬇️</button>
              <button class="icon-btn" onclick="editPoemFromBook('${item.id}')">✏️ ویرایش</button>
              <button class="icon-btn" onclick="deletePoem('${item.id}')">🗑️</button>
            </div>
          </div>
        `).join('')
      : '<p style="color:var(--text-muted);">هیچ شعری در فهرست نیست.</p>';
  }
}
