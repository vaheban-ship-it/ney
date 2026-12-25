let activeQuickDrawer = null;
let activeNotebookDrawer = null;
const VALID_SUB_TABS = ['notebook', 'editor', 'formatting', 'page', 'review', 'publish'];
const VALID_FONTS = ['vazirmatn', 'nastaliq', 'shekasteh'];
const NOTEBOOK_FORMS = ['غزل', 'مثنوی', 'رباعی', 'دوبیتی', 'قصیده', 'قوشما / بایاتی', 'شعر سپید / آزاد'];
const NOTEBOOK_METERS = [
  'آزاد / نامشخص',
  'مفعولُ مفاعیلُ مفاعیلُ فَعولُن (هزج)',
  'مفاعیلُن مفاعیلُن مفاعیلُن مفاعیلُن (هزج مثمن سالم)',
  'فاعلاتُن فاعلاتُن فاعلاتُن فاعلُن (رمل)',
  'مفتعلن مفتعلن فاعلن (سریع)',
  'مستفعلن مستفعلن مستفعلن (رجز)',
  'قوشما / هجایی (۱۱ هجایی)',
  'بایاتی / هجایی (۷ هجایی)'
];
let activeSideSection = null;
let notebookMemoryClipboard = '';
let notebookHistory = [];
let notebookRedoStack = [];
let notebookLastAction = null;
let notebookHistoryTimer = null;

const POETICS_HELP_PACKS = {
  quick: {
    title: 'شروع سریع و دفتر مستقل',
    items: [
      'در تب «دفتر» می‌توانید دفترهای جداگانه بسازید و الهامات یا بداهه‌ها را مستقل ثبت کنید.',
      'نوار ابزار افقی دفتر شامل باز کردن فایل، سند جدید، صوتی، کات/کپی/پست، آندو/ردو/رپیت، قطع، قالب و بحر است.',
      'با «ارسال به نگارش» متن دفتر بدون ریزش به ویرایشگر اصلی منتقل می‌شود.'
    ]
  },
  write: {
    title: 'نگارش، ورود متن و ذخیره',
    items: [
      'هر مصراع را در یک سطر بنویسید تا در صفحه‌آرایی کتاب به‌درستی جفت‌سازی شود.',
      'از منوی ۱ و ۲ می‌توانید قطع چاپ، قالب، قلم، اندازه، زبان اثر و چیدمان ابیات را تغییر دهید.',
      'با «ذخیره در کتاب» شعر وارد فهرست و صفحات نهایی دیوان می‌شود.'
    ]
  },
  layout: {
    title: 'ترتیب فصل‌ها و صفحه‌آرایی',
    items: [
      'در تب «ترتیب» فصل یا بخش موضوعی شعر را تعیین و ترتیب شعرها را با ↑ و ↓ بچینید.',
      'در تب «صفحه» قطع کتاب (رقعی، وزیری، جیبی، خشتی، رحلی یا سفارشی) و فاصله خطوط را تنظیم کنید.',
      'قلم‌های وزیرمتن، نستعلیق و نستعلیق شکسته به‌صورت محلی پشتیبانی می‌شوند.'
    ]
  },
  forms: {
    title: 'قالب‌ها، بحور و تقطیع',
    items: [
      'قالب‌های سنتی: قصیده، غزل، قطعه، مثنوی، رباعی، دوبیتی، چهارپاره، مسمط، ترجیع‌بند و ترکیب‌بند.',
      'قالب‌های ترکی و هجایی: قوشما (۱۱ هجایی) و بایاتی (۷ هجایی) مناسب شعر آذربایجانی و دوزبانه.',
      'علامت‌های هجایی: کوتاه (U)، بلند (-)، کشیده (—). در تب «عروض، هجا و پشتیبان» گزارش خط‌به‌خط ببینید.'
    ]
  },
  publish: {
    title: 'مرور، نشر، پشتیبان و عیب‌یابی',
    items: [
      'در تب «مرور» صفحات را ورق بزنید، زوم کنید یا حالت نمایش همه برگه‌ها را فعال کنید.',
      'در تب «نشر» امکان چاپ/PDF، خروجی کتاب دیجیتال HTML، اشتراک‌گذاری بخش منتخب و TXT/JSON وجود دارد.',
      'اگر تغییری دیده نشد: مطمئن شوید prosody-reference.js پیش از app.js لود شده و کش مرورگر/وب‌ویو را پاک کنید.'
    ]
  }
};

let activeHelpPackKey = 'quick';
let loadedHelpMarkdownRaw = '';

function safeCall(fn, ...args) {
  try { if (typeof fn === 'function') return fn(...args); } catch (err) { console.warn('SafeCall caught:', err); }
  return undefined;
}
function safeSaveState() { safeCall(() => { if (typeof saveState === 'function') saveState(); }); }
function safeToPersianDigits(val) { const r = safeCall(() => toPersianDigits(val)); return typeof r !== 'undefined' ? r : String(val); }
function safeEscapeHtml(str) { const r = safeCall(() => escapeHtml(str)); return typeof r !== 'undefined' ? r : String(str || ''); }
function normalizeFontKey(f) { return VALID_FONTS.includes(f) ? f : 'vazirmatn'; }
function getFontDisplayName(f) { const k = normalizeFontKey(f); return k === 'nastaliq' ? 'نستعلیق' : k === 'shekasteh' ? 'نستعلیق شکسته' : 'وزیرمتن'; }
function closeIndependentSettingsIfOpen() {
  try {
    if (typeof window.closeIndependentSettings === 'function' && window.NeySettings?.isOpen?.()) {
      window.closeIndependentSettings();
    }
  } catch (_) {}
}

/* ---------------- رشد پویای کادرهای تایپ (بدون اسکرول داخلی + ۵ سطر خالی) ---------------- */

function getDynamicPaddingForFiveLines(textarea) {
  const cs = window.getComputedStyle ? window.getComputedStyle(textarea) : null;
  const fontSize = parseFloat(cs?.fontSize) || 16;
  const rawLineHeight = cs?.lineHeight;
  let lineHeightPx = fontSize * 1.85;
  if (rawLineHeight && rawLineHeight !== 'normal') {
    if (rawLineHeight.endsWith('px')) lineHeightPx = parseFloat(rawLineHeight) || lineHeightPx;
    else {
      const mult = parseFloat(rawLineHeight);
      if (!isNaN(mult)) lineHeightPx = fontSize * mult;
    }
  }
  return Math.round(lineHeightPx * 5);
}

function autoGrowEditorArea(textarea, minLines = 10) {
  if (!textarea) return;
  const padBottom = getDynamicPaddingForFiveLines(textarea);
  textarea.style.overflowY = 'hidden';
  textarea.style.resize = 'none';
  textarea.style.paddingBottom = `${padBottom}px`;
  textarea.style.height = 'auto';

  const cs = window.getComputedStyle ? window.getComputedStyle(textarea) : null;
  const fontSize = parseFloat(cs?.fontSize) || 16;
  const minHeight = Math.round(fontSize * 1.85 * minLines) + padBottom;
  textarea.style.height = `${Math.max(minHeight, textarea.scrollHeight)}px`;
}

function syncAllEditorsAutoGrow() {
  autoGrowEditorArea(document.getElementById('notebookEditorArea'), 12);
  autoGrowEditorArea(document.getElementById('poemText'), 10);
}

/* ---------------- منوی کناری راست و پنل‌های بازشونده ---------------- */

function stripMarkdownBasic(line) {
  return String(line || '').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/^\s*[-*+]\s+/, '').trim();
}
function selectHelpPack(packKey) {
  if (POETICS_HELP_PACKS[packKey] || packKey === 'md') activeHelpPackKey = packKey;
  renderPoeticsHelpPanel(true);
}
function getFallbackPoeticsHelpHtml() {
  const keys = ['quick', 'write', 'layout', 'forms', 'publish'];
  const tabsHtml = keys.map(k => {
    const active = activeHelpPackKey === k ? 'active-quick-chip' : '';
    const shortLabel = { quick: 'شروع', write: 'نگارش', layout: 'صفحه', forms: 'بحور', publish: 'نشر' }[k];
    return `<button type="button" class="icon-btn compact-btn ${active}" onclick="selectHelpPack('${k}')">${shortLabel}</button>`;
  }).join('') + (loadedHelpMarkdownRaw ? `<button type="button" class="icon-btn compact-btn ${activeHelpPackKey === 'md' ? 'active-quick-chip' : ''}" onclick="selectHelpPack('md')">فایل MD</button>` : '');

  let bodyHtml = '';
  if (activeHelpPackKey === 'md' && loadedHelpMarkdownRaw) {
    const cleaned = loadedHelpMarkdownRaw.split(/\r?\n/).map(stripMarkdownBasic).filter(Boolean).join('\n');
    bodyHtml = `<div style="font-weight:700; color:var(--accent); margin-bottom:6px;">متن کامل docs/help-poetics.md</div><div style="max-height:240px; overflow-y:auto; white-space:pre-wrap; font-size:0.76rem; line-height:1.8; color:var(--text-muted); padding:6px; border:1px dashed var(--border); border-radius:8px;">${safeEscapeHtml(cleaned)}</div>`;
  } else {
    const pack = POETICS_HELP_PACKS[activeHelpPackKey] || POETICS_HELP_PACKS.quick;
    bodyHtml = `<div style="font-weight:700; color:var(--accent); margin-bottom:6px;">${safeEscapeHtml(pack.title)}</div><ul style="margin:0; padding-right:16px; line-height:1.85; color:var(--text-muted); font-size:0.8rem;">${pack.items.map(it => `<li>${safeEscapeHtml(it)}</li>`).join('')}</ul>`;
  }
  return `<div style="display:flex; gap:4px; flex-wrap:wrap; margin-bottom:8px;">${tabsHtml}</div>${bodyHtml}<div style="margin-top:8px; padding-top:6px; border-top:1px dashed var(--border); display:flex; justify-content:space-between; align-items:center; gap:6px; flex-wrap:wrap; font-size:0.74rem; color:var(--text-muted);"><span>مرجع: docs/help-poetics.md</span><button type="button" class="icon-btn compact-btn" onclick="copyFullHelpPack()">📋 کپی کل راهنما</button></div>`;
}
function copyFullHelpPack() {
  const allText = Object.values(POETICS_HELP_PACKS).map(p => `■ ${p.title}\n` + p.items.map(i => `• ${i}`).join('\n')).join('\n\n');
  navigator.clipboard?.writeText?.(allText).catch(() => {});
}
function renderPoeticsHelpPanel(skipFetch = false) {
  const panel = document.getElementById('sideSection-help');
  if (!panel) return;
  panel.innerHTML = getFallbackPoeticsHelpHtml();
  if (skipFetch || loadedHelpMarkdownRaw) return;
  if (window.location?.protocol !== 'file:' && typeof fetch === 'function') {
    fetch('docs/help-poetics.md').then(r => (r.ok ? r.text() : '')).then(md => {
      if (!md) return;
      loadedHelpMarkdownRaw = md;
      panel.innerHTML = getFallbackPoeticsHelpHtml();
    }).catch(() => {});
  }
}
function renderSideSettingsPanel() {
  const panel = document.getElementById('sideSection-settings');
  if (!panel) return;
  const activeTrim = safeCall(() => getActiveTrim()) || { name: 'رقعی', size: '' };
  const fontName = getFontDisplayName(typeof state !== 'undefined' ? state.initialFont : 'vazirmatn');
  const lineH = safeToPersianDigits(getCurrentLineHeight().toFixed(2));
  const fontPx = safeToPersianDigits((typeof state !== 'undefined' && state.fontSize) || 15);
  const headerHidden = document.getElementById('mainHeader')?.classList.contains('header-collapsed');

  panel.innerHTML = `
    <div style="font-weight:700; color:var(--accent); margin-bottom:8px;">تنظیمات و هدر</div>
    <div style="padding:8px; border-radius:10px; border:1px solid var(--border); background:var(--bg-soft); margin-bottom:8px; line-height:1.75; font-size:0.78rem;">
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-bottom:4px;">
        <strong style="color:var(--text-main);">🖼️ بنر اصلی برنامه</strong>
        <span class="rule-status" style="padding:2px 7px; font-size:0.7rem;">فعال (تنها بنر)</span>
      </div>
      <div style="color:var(--text-muted); font-size:0.74rem;">در این نسخه تنها از بنر اصلی برنامه «نی» استفاده می‌شود تا عملکرد سبک و بدون تداخل باشد.</div>
      <img src="1796324867558.jpg" alt="بنر اصلی برنامه نی" style="width:100%; max-height:92px; object-fit:cover; border-radius:8px; margin-top:6px; border:1px solid var(--border);" onerror="this.style.display='none';">
    </div>
    <div style="font-size:0.75rem; color:var(--text-muted); margin-bottom:8px; line-height:1.75;">
      <div>وضعیت هدر: <strong>${headerHidden ? 'پنهان' : 'نمایش داده می‌شود'}</strong></div>
      <div>قطع فعلی: <strong>${safeEscapeHtml(activeTrim.name)}</strong> ${activeTrim.size ? `(${safeEscapeHtml(activeTrim.size)})` : ''}</div>
      <div>قلم و اندازه: <strong>${safeEscapeHtml(fontName)}</strong> — <strong>${fontPx}px</strong></div>
      <div>فاصله خطوط: <strong>${lineH}</strong></div>
    </div>
    <div style="display:flex; flex-direction:column; gap:6px;">
      <button type="button" class="icon-btn compact-btn" onclick="toggleHeaderVisibility(); renderSideSettingsPanel();">👁️ نمایش / پنهان کردن هدر</button>
      <button type="button" class="icon-btn compact-btn" onclick="closeSideDrawer(); switchTab('toc', document.querySelector('[data-tab=\"toc\"]'));">📑 شناسنامه کتاب و نام شاعر</button>
      <button type="button" class="icon-btn compact-btn" onclick="closeSideDrawer(); switchWriteSubTab('page', document.querySelector('[data-write-sub=\"page\"]'));">📐 قطع چاپ، فونت و فاصله خطوط</button>
      <button type="button" class="icon-btn compact-btn" onclick="closeSideDrawer(); toggleSeclusion();">🕯️ حالت خلوت شاعر</button>
    </div>
  `;
}
function openSideDrawer() { document.getElementById('sideDrawerBackdrop')?.classList.remove('hidden'); syncDrawerThemeLabel(); }
function closeSideDrawer() { document.getElementById('sideDrawerBackdrop')?.classList.add('hidden'); }
function toggleSideDrawer() { const b = document.getElementById('sideDrawerBackdrop'); if (!b) return; b.classList.contains('hidden') ? openSideDrawer() : closeSideDrawer(); }
function toggleSideSection(sectionKey) {
  activeSideSection = activeSideSection === sectionKey ? null : sectionKey;
  ['help', 'settings', 'contact'].forEach(key => {
    document.getElementById('sideSection-' + key)?.classList.toggle('hidden', activeSideSection !== key);
    document.getElementById('sideBtn-' + key)?.classList.toggle('active-side-item', activeSideSection === key);
  });
  if (sectionKey === 'help' && activeSideSection === 'help') renderPoeticsHelpPanel();
  else if (sectionKey === 'settings' && activeSideSection === 'settings') renderSideSettingsPanel();
}
function syncDrawerThemeLabel() {
  const isNight = typeof state !== 'undefined' ? state.theme === 'night' : document.body.classList.contains('theme-night');
  const l = document.getElementById('drawerThemeLabel'); const i = document.getElementById('drawerThemeIcon');
  if (l) l.textContent = isNight ? 'حالت روز' : 'حالت شب';
  if (i) i.textContent = isNight ? '☀️' : '🌙';
}
document.addEventListener('click', (e) => {
  const b = document.getElementById('sideDrawerBackdrop'), p = document.getElementById('sideDrawerPanel'), h = document.getElementById('hamburgerMenuBtn');
  if (b && !b.classList.contains('hidden') && e.target === b && !p?.contains(e.target) && !h?.contains(e.target)) closeSideDrawer();
});

/* ---------------- دفتر مستقل، DOCX/RTF و ویرایش ---------------- */

function ensureNotebookBooksState() {
  if (typeof state === 'undefined') return { books: [], activeBookId: 'nb-default' };
  if (!Array.isArray(state.notebookBooks) || !state.notebookBooks.length) {
    state.notebookBooks = [{ id: 'nb-default', name: 'عمومی' }, { id: 'nb-drafts', name: 'الهامات و بداهه' }];
  }
  if (!state.activeNotebookBookId || !state.notebookBooks.some(b => b.id === state.activeNotebookBookId)) {
    state.activeNotebookBookId = state.notebookBooks[0].id;
  }
  if (!Array.isArray(state.notebookEntries)) state.notebookEntries = [];
  return { books: state.notebookBooks, activeBookId: state.activeNotebookBookId };
}
function renderNotebookBooksUI() {}
function toggleNotebookDrawer(sectionKey) {
  const panel = document.getElementById('notebookDrawerPanel'); if (!panel) return;
  activeNotebookDrawer = activeNotebookDrawer === sectionKey ? null : sectionKey;
  panel.classList.toggle('hidden', !activeNotebookDrawer);
  ['trim', 'form', 'meter'].forEach(key => {
    document.getElementById('notebookDrawer-' + key)?.classList.toggle('hidden', activeNotebookDrawer !== key);
    document.getElementById('notebook' + key.charAt(0).toUpperCase() + key.slice(1) + 'Btn')?.classList.toggle('active-quick-drawer', activeNotebookDrawer === key);
  });
  renderNotebookDrawersUI();
}
function selectNotebookTrim(id) { selectTrim(id); renderNotebookDrawersUI(); updateNotebookMetaBadges(); }
function selectNotebookForm(f) { if (typeof state !== 'undefined') { state.notebookForm = f; safeSaveState(); } renderNotebookDrawersUI(); updateNotebookMetaBadges(); }
function selectNotebookMeter(m) { if (typeof state !== 'undefined') { state.notebookMeter = m; safeSaveState(); } renderNotebookDrawersUI(); updateNotebookMetaBadges(); }
function renderNotebookDrawersUI() {
  const trimGrid = document.getElementById('notebookTrimGrid');
  if (trimGrid && typeof TRIMS !== 'undefined') {
    const id = state?.trimId || 'roghi';
    trimGrid.innerHTML = TRIMS.map(t => `<div class="trim-card ${id === t.id ? 'selected' : ''}" onclick="selectNotebookTrim('${t.id}')"><strong>${t.name}</strong><span>${t.size}</span></div>`).join('');
  }
  const activeForm = state?.notebookForm || 'غزل';
  const formWrap = document.getElementById('notebookFormChips');
  if (formWrap) {
    formWrap.innerHTML = '';
    NOTEBOOK_FORMS.forEach(f => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'icon-btn compact-btn' + (activeForm === f ? ' active-quick-chip' : '');
      b.textContent = f; b.onclick = () => selectNotebookForm(f); formWrap.appendChild(b);
    });
  }
  const meterWrap = document.getElementById('notebookMeterChips');
  if (meterWrap) {
    const activeMeter = state?.notebookMeter || NOTEBOOK_METERS[0];
    meterWrap.innerHTML = '';
    NOTEBOOK_METERS.forEach(m => {
      const b = document.createElement('button'); b.type = 'button';
      b.className = 'icon-btn compact-btn' + (activeMeter === m ? ' active-quick-chip' : '');
      b.textContent = m; b.onclick = () => selectNotebookMeter(m); meterWrap.appendChild(b);
    });
  }
}
function renderPoeticsHintInNotebook() {
  const ta = document.getElementById('notebookEditorArea'), badge = document.getElementById('notebookMeterBadge');
  if (!ta || !badge) return;
  const guess = window.NeyPoeticsRef?.suggestFormByText?.(ta.value);
  const cur = state?.notebookMeter || NOTEBOOK_METERS[0];
  badge.textContent = guess && cur === NOTEBOOK_METERS[0] ? `بحر: ${cur} • پیشنهاد: ${guess.formName}` : `بحر: ${cur}`;
}
function updateNotebookMetaBadges() {
  const trim = safeCall(() => getActiveTrim()) || { name: 'رقعی' };
  const tb = document.getElementById('notebookTrimBadge'), fb = document.getElementById('notebookFormBadge');
  if (tb) tb.textContent = `قطع: ${trim.name}`;
  if (fb) fb.textContent = `قالب: ${state?.notebookForm || 'غزل'}`;
  renderPoeticsHintInNotebook();
}
function renderSyllableReport() {
  const box = document.getElementById('syllableReport'); if (!box) return;
  const raw = (document.getElementById('poemText')?.value || document.getElementById('notebookEditorArea')?.value || '').trim();
  const lines = raw ? raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean) : [];
  if (!lines.length) { box.innerHTML = '<div style="color:var(--text-muted); font-size:0.84rem;">متنی برای تقطیع یافت نشد.</div>'; return; }
  box.innerHTML = lines.map((l, i) => `<div class="toc-row"><strong>${safeToPersianDigits(i + 1)}.</strong><span style="flex:1;">${safeEscapeHtml(l)}</span><span class="rule-status">≈ ${safeToPersianDigits(window.NeyPoeticsRef?.estimateSyllableCount?.(l) || 0)} هجا</span></div>`).join('');
}

function notebookEnsureHistoryInitialized() {
  const ta = document.getElementById('notebookEditorArea');
  const cur = ta ? ta.value : (state?.notebookDraftText || '');
  if (!notebookHistory.length) notebookHistory.push(cur);
}
function notebookPushSnapshot(snap, clearRedo = true) {
  notebookEnsureHistoryInitialized();
  if (notebookHistory[notebookHistory.length - 1] !== snap) { notebookHistory.push(snap); if (notebookHistory.length > 80) notebookHistory.shift(); }
  if (clearRedo) notebookRedoStack = [];
  notebookUpdateToolbarButtons();
}
function notebookUpdateToolbarButtons() {
  const u = document.getElementById('notebookUndoBtn'), r = document.getElementById('notebookRedoBtn'), p = document.getElementById('notebookRepeatBtn');
  if (u) { u.disabled = notebookHistory.length <= 1; u.style.opacity = u.disabled ? '0.45' : '1'; }
  if (r) { r.disabled = !notebookRedoStack.length; r.style.opacity = r.disabled ? '0.45' : '1'; }
  if (p) { p.disabled = !notebookLastAction; p.style.opacity = p.disabled ? '0.45' : '1'; }
}
function notebookSyncStateFromEditor(recordHistory = true) {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  if (typeof state !== 'undefined') { state.notebookDraftText = ta.value; safeSaveState(); }
  renderPoeticsHintInNotebook();
  autoGrowEditorArea(ta, 12);
  if (recordHistory) { clearTimeout(notebookHistoryTimer); notebookHistoryTimer = setTimeout(() => notebookPushSnapshot(ta.value, true), 260); }
}

function decodeRtfToPlainText(rtfText) {
  return String(rtfText || '').replace(/\\par[d]?/g, '\n').replace(/\\line/g, '\n').replace(/\\tab/g, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, c) => { const n = Number(c); return n < 0 ? String.fromCharCode(65536 + n) : String.fromCharCode(n); })
    .replace(/\{\\\*\\[^}]+\}/g, '').replace(/\\[a-zA-Z]+-?\d* ?/g, '').replace(/[{}]/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
function parseDocxXmlToText(xmlText) {
  const norm = String(xmlText || '').replace(/<w:tab[^>]*\/?>/g, '\t').replace(/<w:br[^>]*\/?>/g, '\n').replace(/<\/w:p>/g, '\n');
  if (typeof DOMParser !== 'undefined') {
    try {
      const doc = new DOMParser().parseFromString(norm, 'application/xml');
      const paras = Array.from(doc.getElementsByTagNameNS('*', 'p'));
      if (paras.length) return paras.map(p => Array.from(p.getElementsByTagNameNS('*', 't')).map(t => t.textContent || '').join('')).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    } catch (_) {}
  }
  return norm.replace(/<[^>]+>/g, '').replace(/\n{3,}/g, '\n\n').trim();
}
function extractZipEntriesSync(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), entries = [];
  let offset = 0;
  while (offset + 30 <= bytes.length) {
    if (view.getUint32(offset, true) !== 0x04034b50) break;
    const method = view.getUint16(offset + 8, true), compSize = view.getUint32(offset + 18, true);
    const nameLen = view.getUint16(offset + 26, true), extraLen = view.getUint16(offset + 28, true);
    const nameStart = offset + 30, nameEnd = nameStart + nameLen;
    if (nameEnd > bytes.length) break;
    const name = new TextDecoder('utf-8').decode(bytes.slice(nameStart, nameEnd));
    const dataStart = nameEnd + extraLen, dataEnd = dataStart + compSize;
    if (dataEnd > bytes.length) break;
    entries.push({ name, method, data: bytes.slice(dataStart, dataEnd) });
    offset = dataEnd;
  }
  return entries;
}
async function inflateRawBytes(bytes) {
  if (typeof DecompressionStream === 'undefined') return null;
  for (const fmt of ['deflate-raw', 'deflate']) {
    try {
      const ds = new DecompressionStream(fmt), writer = ds.writable.getWriter();
      writer.write(bytes); writer.close();
      return new Uint8Array(await new Response(ds.readable).arrayBuffer());
    } catch (_) {}
  }
  return null;
}
async function extractDocxTextFromFile(file) {
  const entries = extractZipEntriesSync(new Uint8Array(await file.arrayBuffer()));
  const docEntry = entries.find(e => e.name === 'word/document.xml') || entries.find(e => /^word\/header\d*\.xml$/.test(e.name));
  if (!docEntry) throw new Error('ساختار معتبر DOCX یافت نشد.');
  let xmlBytes = docEntry.data;
  if (docEntry.method === 8) {
    const inflated = await inflateRawBytes(docEntry.data);
    if (!inflated) throw new Error('پشتیبانی از فشرده‌سازی DOCX در این مرورگر موجود نیست.');
    xmlBytes = inflated;
  }
  return parseDocxXmlToText(new TextDecoder('utf-8').decode(xmlBytes));
}
function notebookOpenFile() { document.getElementById('notebookFileInput')?.click(); }
async function notebookHandleFileChange(event) {
  const inputEl = event?.target, file = inputEl?.files?.[0];
  if (!file) return;
  const fileName = String(file.name || '').toLowerCase();
  const applyText = (text) => {
    const ta = document.getElementById('notebookEditorArea');
    if (!ta) return;
    const nextText = String(text || '');
    notebookPushSnapshot(ta.value, true); ta.value = nextText; notebookPushSnapshot(nextText, true);
    notebookLastAction = { type: 'openFile', text: nextText };
    notebookSyncStateFromEditor(false); notebookUpdateToolbarButtons();
    autoGrowEditorArea(ta, 12);
  };
  try {
    if (typeof window.extractTextFromFile === 'function' && (fileName.endsWith('.docx') || fileName.endsWith('.pdf') || fileName.endsWith('.rtf'))) {
      const ex = await window.extractTextFromFile(file);
      if (ex && String(ex).trim()) { applyText(ex); return; }
    }
    if (fileName.endsWith('.docx')) applyText(await extractDocxTextFromFile(file));
    else if (fileName.endsWith('.rtf')) applyText(decodeRtfToPlainText(await file.text()));
    else applyText(await file.text());
  } catch (err) {
    console.warn('Docx import error:', err);
    alert('خواندن فایل DOCX ناموفق بود. در صورت نیاز فایل را به TXT ذخیره و دوباره وارد کنید.');
  } finally { inputEl.value = ''; }
}
function notebookStartVoiceInput() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { alert('ورودی صوتی پشتیبانی نمی‌شود.'); return; }
  const rec = new SR(); rec.lang = 'fa-IR';
  rec.onresult = (e) => {
    const spoken = String(e?.results?.[0]?.[0]?.transcript || '').trim();
    const ta = document.getElementById('notebookEditorArea');
    if (ta && spoken) { notebookPushSnapshot(ta.value, true); ta.value = ta.value ? ta.value + '\n' + spoken : spoken; notebookPushSnapshot(ta.value, true); notebookSyncStateFromEditor(false); autoGrowEditorArea(ta, 12); }
  };
  rec.start();
}
function notebookNewDoc(skipConfirm = false) {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  if (!skipConfirm && ta.value.trim() && !confirm('سند جدید باز شود؟')) return;
  notebookPushSnapshot(ta.value, true); ta.value = ''; notebookPushSnapshot('', true);
  notebookLastAction = { type: 'newDoc' }; notebookSyncStateFromEditor(false); autoGrowEditorArea(ta, 12);
}
function notebookCut() {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  const s = ta.selectionStart ?? 0, e = ta.selectionEnd ?? 0, sel = e > s ? ta.value.slice(s, e) : ta.value;
  if (!sel) return;
  notebookPushSnapshot(ta.value, true); notebookMemoryClipboard = sel;
  navigator.clipboard?.writeText?.(sel).catch(() => {});
  ta.value = e > s ? ta.value.slice(0, s) + ta.value.slice(e) : '';
  notebookPushSnapshot(ta.value, true); notebookSyncStateFromEditor(false); autoGrowEditorArea(ta, 12);
}
function notebookCopy() {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  const s = ta.selectionStart ?? 0, e = ta.selectionEnd ?? 0, sel = e > s ? ta.value.slice(s, e) : ta.value;
  if (!sel) return;
  notebookMemoryClipboard = sel; navigator.clipboard?.writeText?.(sel).catch(() => {});
}
async function notebookPaste() {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  let pasted = notebookMemoryClipboard || '';
  if (navigator.clipboard?.readText) { try { const t = await navigator.clipboard.readText(); if (t) pasted = t; } catch (_) {} }
  notebookPushSnapshot(ta.value, true);
  const s = ta.selectionStart ?? ta.value.length, e = ta.selectionEnd ?? ta.value.length;
  ta.value = ta.value.slice(0, s) + pasted + ta.value.slice(e);
  notebookPushSnapshot(ta.value, true); notebookSyncStateFromEditor(false); autoGrowEditorArea(ta, 12);
}
function notebookUndo() { const ta = document.getElementById('notebookEditorArea'); if (!ta || notebookHistory.length <= 1) return; notebookRedoStack.push(notebookHistory.pop()); ta.value = notebookHistory[notebookHistory.length - 1]; notebookSyncStateFromEditor(false); notebookUpdateToolbarButtons(); autoGrowEditorArea(ta, 12); }
function notebookRedo() { const ta = document.getElementById('notebookEditorArea'); if (!ta || !notebookRedoStack.length) return; const next = notebookRedoStack.pop(); notebookHistory.push(next); ta.value = next; notebookSyncStateFromEditor(false); notebookUpdateToolbarButtons(); autoGrowEditorArea(ta, 12); }
async function notebookRepeat() { if (notebookLastAction?.type === 'paste') await notebookPaste(); }

function renderNotebookTabUI() {
  const ta = document.getElementById('notebookEditorArea'); if (!ta) return;
  const saved = typeof state?.notebookDraftText === 'string' ? state.notebookDraftText : '';
  if (document.activeElement !== ta && ta.value !== saved) ta.value = saved;
  ta.classList.remove('font-vazirmatn', 'font-nastaliq', 'font-shekasteh');
  ta.classList.add(getFontClass(state?.initialFont));
  notebookEnsureHistoryInitialized(); notebookUpdateToolbarButtons(); updateNotebookMetaBadges();
  if (activeNotebookDrawer) renderNotebookDrawersUI();
  requestAnimationFrame(() => autoGrowEditorArea(ta, 12));
}

/* ---------------- نشر، ناوبری و چرخه حیات ---------------- */

function setPublishStatus(msg) { const b = document.getElementById('publishStatusBox'); if (b) { b.textContent = msg; b.classList.remove('hidden'); } }
function renderPublishTabUI() { document.getElementById('publishStatusBox')?.classList.add('hidden'); syncPublishSelectionOptions(); }
function syncPublishSelectionOptions() {
  const typeSel = document.getElementById('publishSelectionType'), targetSel = document.getElementById('publishTargetSelect'), targetWrap = document.getElementById('publishTargetWrapper'), label = document.getElementById('publishTargetLabel');
  if (!typeSel || !targetSel || !targetWrap || !label) return;
  const poems = Array.isArray(state?.poems) ? state.poems : [];
  targetSel.innerHTML = '';
  if (typeSel.value === 'draft') { targetWrap.classList.add('hidden'); return; }
  targetWrap.classList.remove('hidden');
  label.textContent = typeSel.value === 'poem' ? 'انتخاب شعر' : 'انتخاب فصل یا بخش';
  if (typeSel.value === 'poem') poems.forEach((p, i) => { const o = document.createElement('option'); o.value = p.id; o.textContent = `${safeToPersianDigits(i + 1)}. ${p.title || 'شعر بی‌عنوان'}`; targetSel.appendChild(o); });
  else Array.from(new Set(poems.map(p => (p.chapter || p.form || 'عمومی').trim()).filter(Boolean))).forEach(ch => { const o = document.createElement('option'); o.value = ch; o.textContent = ch; targetSel.appendChild(o); });
}
function buildDigitalBookPlainText() {
  const poems = Array.isArray(state?.poems) ? state.poems : [];
  return `${state?.bookTitle || 'دیوان اشعار'}\nاثر: ${state?.poetName || 'دفتر شعر'}\n\n` + poems.map((p, i) => `${safeToPersianDigits(i + 1)}. ${p.title || 'شعر بی‌عنوان'}\n\n${p.text || ''}`).join('\n\n۞ ۞ ۞\n\n');
}
function buildDigitalBookHtml() {
  const poems = Array.isArray(state?.poems) ? state.poems : [];
  return `<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="UTF-8"><title>${safeEscapeHtml(state?.bookTitle || 'دیوان اشعار')}</title></head><body>` + poems.map(p => `<article><h2>${safeEscapeHtml(p.title || '')}</h2><pre>${safeEscapeHtml(p.text || '')}</pre></article>`).join('') + '</body></html>';
}
async function performShareOrCopy(title, text, fileName, htmlString = '') {
  try {
    if (navigator.share) {
      if (htmlString && typeof File !== 'undefined' && navigator.canShare) {
        const file = new File([htmlString], fileName, { type: 'text/html;charset=utf-8' });
        if (navigator.canShare({ files: [file] })) { await navigator.share({ title, text, files: [file] }); setPublishStatus('کتاب دیجیتال به اشتراک گذاشته شد.'); return; }
      }
      await navigator.share({ title, text }); setPublishStatus('محتوا به اشتراک گذاشته شد.'); return;
    }
  } catch (err) { if (err?.name === 'AbortError') return; }
  await navigator.clipboard?.writeText?.(text).catch(() => {}); setPublishStatus('متن کپی شد.');
}
function publishPrintBook() { window.print(); }
function shareDigitalFullBook() { const t = state?.bookTitle || 'دیوان اشعار'; performShareOrCopy(t, buildDigitalBookPlainText(), `${t}.html`, buildDigitalBookHtml()); }
function downloadDigitalBookHtml() { const t = state?.bookTitle || 'دیوان اشعار'; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buildDigitalBookHtml()], { type: 'text/html;charset=utf-8' })); a.download = `${t}-digital.html`; a.click(); setPublishStatus('فایل HTML دانلود شد.'); }
function copyDigitalBookText() { navigator.clipboard?.writeText?.(buildDigitalBookPlainText()); setPublishStatus('متن کامل کپی شد.'); }
function getSelectedSectionData() {
  const mode = document.getElementById('publishSelectionType')?.value || 'poem', targetVal = document.getElementById('publishTargetSelect')?.value || '', poems = Array.isArray(state?.poems) ? state.poems : [];
  if (mode === 'draft') { const t = (document.getElementById('poemText')?.value || '').trim(); return t ? { title: 'پیش‌نویس', fileSlug: 'draft', plainText: t } : null; }
  if (mode === 'poem') { const p = poems.find(x => x.id === targetVal) || poems[0]; return p ? { title: p.title || 'شعر', fileSlug: 'poem', plainText: `${p.title || ''}\n\n${p.text || ''}` } : null; }
  const matched = poems.filter(p => ((p.chapter || p.form || 'عمومی').trim()) === targetVal);
  return matched.length ? { title: targetVal, fileSlug: 'chapter', plainText: matched.map(p => `${p.title}\n${p.text}`).join('\n\n') } : null;
}
function shareSelectedSection() { const s = getSelectedSectionData(); if (s) performShareOrCopy(s.title, s.plainText, `${s.fileSlug}.txt`); }
function copySelectedSection() { const s = getSelectedSectionData(); if (s) { navigator.clipboard?.writeText?.(s.plainText); setPublishStatus('بخش کپی شد.'); } }
function downloadSelectedSectionTxt() { const s = getSelectedSectionData(); if (!s) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s.plainText], { type: 'text/plain;charset=utf-8' })); a.download = `${s.fileSlug}.txt`; a.click(); }

function toggleQuickDrawer(sectionKey) {
  const panel = document.getElementById('quickDrawerPanel'); if (!panel) return;
  activeQuickDrawer = activeQuickDrawer === sectionKey ? null : sectionKey;
  panel.classList.toggle('hidden', !activeQuickDrawer);
  ['trim', 'form', 'font', 'fontsize', 'lang', 'layout', 'io'].forEach(key => {
    document.getElementById('quickDrawer-' + key)?.classList.toggle('hidden', activeQuickDrawer !== key);
    document.getElementById('quickDrawerBtn-' + key)?.classList.toggle('active-quick-drawer', activeQuickDrawer === key);
  });
  if (activeQuickDrawer === 'trim') renderQuickTrimGrid();
  if (activeQuickDrawer === 'form') renderQuickFormChips();
  if (activeQuickDrawer === 'font') syncQuickFontUI();
  if (activeQuickDrawer === 'fontsize') syncFontSizeDrawerUI();
  if (activeQuickDrawer === 'lang') renderQuickLangChips();
  if (activeQuickDrawer === 'layout') renderQuickLayoutChips();
}
function getSmartFontRecommendation() { const t = safeCall(() => getActiveTrim()) || { name: 'رقعی', vazirmatnPx: 15, nastaliqPx: 18, shekastehPx: 20 }; const f = normalizeFontKey(state?.initialFont); const r = f === 'shekasteh' ? (t.shekastehPx || 20) : f === 'nastaliq' ? (t.nastaliqPx || 18) : (t.vazirmatnPx || 15); return { recommended: r, text: `توصیه هوشمند (${getFontDisplayName(f)} — قطع ${t.name}): ${safeToPersianDigits(r)}px.` }; }
function syncFontSizeDrawerUI() { const rec = getSmartFontRecommendation(), sz = state?.fontSize || ''; ['manualFontSizeInput', 'pageTabFontSizeInput'].forEach(id => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = sz; }); ['smartFontHint', 'pageTabSmartFontHint'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = rec.text; }); const lbl = `✨ اعمال پیشنهادی (${safeToPersianDigits(rec.recommended)}px)`; ['applyRecommendedFontBtn', 'pageTabRecommendedFontBtn'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = lbl; }); }
function applyManualFontSize(v) { const n = parseInt(String(v || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10); if (!isNaN(n) && typeof state !== 'undefined') { state.customFontSizeSet = true; state.fontSize = Math.min(42, Math.max(10, n)); applyThemeAndFont(); safeSaveState(); syncFontSizeDrawerUI(); renderReviewBookStage(); renderBookAndToc(); } }
function applyRecommendedFontSize() { const rec = getSmartFontRecommendation(); if (typeof state !== 'undefined') { state.customFontSizeSet = false; state.fontSize = rec.recommended; applyThemeAndFont(); safeSaveState(); syncFontSizeDrawerUI(); renderReviewBookStage(); renderBookAndToc(); } }
function getCurrentLineHeight() { return typeof state?.lineHeight === 'number' ? state.lineHeight : 1.85; }
function updateLineHeight(v) { const n = parseFloat(String(v || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))); if (!isNaN(n) && typeof state !== 'undefined') { state.lineHeight = Math.min(2.8, Math.max(1.3, Number(n.toFixed(2)))); applyThemeAndFont(); syncPageTabUI(); safeSaveState(); renderReviewBookStage(); renderBookAndToc(); } }
function renderPageAlignChips() { const w = document.getElementById('pageAlignChips'), s = document.getElementById('layoutOverride'); if (!w || !s) return; w.innerHTML = ''; Array.from(s.options).forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn compact-btn' + (o.value === s.value ? ' active-quick-chip' : ''); b.textContent = o.textContent; b.onclick = () => { s.value = o.value; renderPageAlignChips(); renderReviewBookStage(); }; w.appendChild(b); }); }
function syncPageTabUI() { const t = safeCall(() => getActiveTrim()) || { name: 'رقعی', size: '' }; const b = document.getElementById('activeTrimBadge'); if (b) b.textContent = `${t.name}${t.size ? ' • ' + t.size : ''}`; const r = document.getElementById('lineHeightRange'); if (r && document.activeElement !== r) r.value = getCurrentLineHeight(); const l = document.getElementById('lineHeightValueLabel'); if (l) l.textContent = safeToPersianDigits(getCurrentLineHeight().toFixed(2)); syncFontSizeDrawerUI(); renderPageAlignChips(); }
function renderQuickTrimGrid() { const g = document.getElementById('quickTrimGrid'); if (!g || typeof TRIMS === 'undefined') return; const id = state?.trimId || 'roghi'; g.innerHTML = TRIMS.map(t => `<div class="trim-card ${id === t.id ? 'selected' : ''}" onclick="selectTrim('${t.id}'); renderQuickTrimGrid();"><strong>${t.name}</strong><span>${t.size}</span></div>`).join(''); }
function renderQuickFormChips() { const w = document.getElementById('quickFormChips'), s = document.getElementById('poemForm'); if (!w || !s) return; w.innerHTML = ''; Array.from(s.options).forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn compact-btn' + (o.value === s.value ? ' active-quick-chip' : ''); b.textContent = o.textContent; b.onclick = () => { s.value = o.value; renderQuickFormChips(); renderReviewBookStage(); }; w.appendChild(b); }); }
function syncQuickFormUI() { if (activeQuickDrawer === 'form') renderQuickFormChips(); }
function renderQuickLangChips() { const w = document.getElementById('quickLangChips'), s = document.getElementById('poemLang'); if (!w || !s) return; w.innerHTML = ''; Array.from(s.options).forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn compact-btn' + (o.value === s.value ? ' active-quick-chip' : ''); b.textContent = o.textContent; b.onclick = () => { s.value = o.value; renderQuickLangChips(); renderReviewBookStage(); }; w.appendChild(b); }); }
function syncQuickLangUI() { if (activeQuickDrawer === 'lang') renderQuickLangChips(); }
function renderQuickLayoutChips() { const w = document.getElementById('quickLayoutChips'), s = document.getElementById('layoutOverride'); if (!w || !s) return; w.innerHTML = ''; Array.from(s.options).forEach(o => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn compact-btn' + (o.value === s.value ? ' active-quick-chip' : ''); b.textContent = o.textContent; b.onclick = () => { s.value = o.value; renderQuickLayoutChips(); renderPageAlignChips(); renderReviewBookStage(); }; w.appendChild(b); }); }
function syncQuickLayoutUI() { if (activeQuickDrawer === 'layout') renderQuickLayoutChips(); renderPageAlignChips(); }
function applyQuickFont(f) { selectInitialFont(f); syncQuickFontUI(); }
function syncQuickFontUI() { const c = normalizeFontKey(state?.initialFont); ['vazirmatn', 'nastaliq', 'shekasteh'].forEach(f => document.getElementById('quickFontBtn-' + f)?.classList.toggle('active-quick-chip', c === f)); }
function toggleHeaderVisibility() { const h = document.getElementById('mainHeader'), r = document.getElementById('headerReopenBtn'); if (!h || !r) return; const v = h.classList.toggle('header-collapsed'); r.classList.toggle('visible', v); if (typeof state !== 'undefined') { state.headerCollapsed = v; safeSaveState(); } }
function changePageZoom(d) { if (typeof state !== 'undefined') { state.pageZoom = Math.min(1.6, Math.max(0.7, Number(((state.pageZoom || 1) + d).toFixed(2)))); applyZoom(); safeSaveState(); } }
function resetPageZoom() { if (typeof state !== 'undefined') { state.pageZoom = 1; applyZoom(); safeSaveState(); } }
function applyZoom() { const z = state?.pageZoom || 1; document.documentElement.style.setProperty('--page-zoom', z); const p = safeToPersianDigits(Math.round(z * 100)) + '٪'; ['zoomLabelDraft', 'zoomLabelBook'].forEach(id => { const el = document.getElementById(id); if (el) el.textContent = p; }); }
function getReviewScope() { return state?.reviewScope === 'draft' ? 'draft' : 'book'; }
function setReviewScope(s) { if (typeof state !== 'undefined') { state.reviewScope = s === 'draft' ? 'draft' : 'book'; state.currentDraftPageIndex = 0; safeSaveState(); renderReviewBookStage(); } }
function syncReviewScopeButtons() { const c = getReviewScope(); document.getElementById('reviewScopeBtn-book')?.classList.toggle('active-quick-chip', c === 'book'); document.getElementById('reviewScopeBtn-draft')?.classList.toggle('active-quick-chip', c === 'draft'); }

function buildBookPagesList(poemsList, opts = {}) {
  const trim = safeCall(() => getActiveTrim()) || { name: 'رقعی', widthMm: 148, coupletsPerPage: 10 };
  const fontClass = getFontClass(state?.initialFont);
  const bookTitle = state?.bookTitle || 'دیوان اشعار', poetName = state?.poetName || 'دفتر شعر', ornament = state?.ornament || '۞';
  const list = Array.isArray(poemsList) ? poemsList : [];
  if (!list.length) return [{ pageNum: 1, totalPages: 1, html: `<div class="book-page ${fontClass}" style="max-width:${trim.widthMm}mm;"><div class="page-header"><span>${safeEscapeHtml(bookTitle)}</span><span>${safeEscapeHtml(poetName)}</span></div><div style="text-align:center;color:var(--text-muted);">${safeEscapeHtml(opts.emptyMessage || 'هنوز شعری ثبت نشده است.')}</div><div class="page-footer"><span>${safeEscapeHtml(ornament)}</span><span class="page-number-pill">صفحه ۱</span><span>${safeEscapeHtml(ornament)}</span></div></div>` }];
  const rawPages = [], tocMap = {}, maxC = Math.max(4, Number(trim.coupletsPerPage) || 10);
  list.forEach(poem => {
    const lines = String(poem.text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const couplets = []; for (let i = 0; i < lines.length; i += 2) couplets.push({ h1: lines[i] || '', h2: lines[i + 1] || '' });
    const chunks = couplets.length ? [] : [[]]; for (let i = 0; i < couplets.length; i += maxC) chunks.push(couplets.slice(i, i + maxC));
    const pFont = getFontClass(poem.defaultFont || state?.initialFont);
    chunks.forEach((chunk, ci) => {
      const pageNum = rawPages.length + 1;
      if (ci === 0 && !tocMap[poem.id]) tocMap[poem.id] = { id: poem.id, title: poem.title || 'شعر بی‌عنوان', pageNum };
      const heading = ci === 0 ? `<div class="poem-heading">${safeEscapeHtml(poem.title || 'شعر بی‌عنوان')}</div>` : `<div class="poem-meta-sub">${safeEscapeHtml(poem.title || 'شعر بی‌عنوان')} (ادامه)</div>`;
      const rows = chunk.map(c => !c.h2 ? `<div class="free-line">${safeEscapeHtml(c.h1)}</div>` : `<div class="couplet"><span>${safeEscapeHtml(c.h1)}</span><span class="couplet-sep">❖</span><span>${safeEscapeHtml(c.h2)}</span></div>`).join('');
      rawPages.push({ pageNum, poemId: poem.id, html: `<div class="book-page ${pFont}" style="max-width:${trim.widthMm}mm;"><div class="page-header"><span>${safeEscapeHtml(bookTitle)}</span><span>${safeEscapeHtml(poetName)}</span></div><div>${heading}${rows || '—'}</div><div class="page-footer"><span>${safeEscapeHtml(ornament)}</span><span class="page-number-pill">صفحه ${safeToPersianDigits(pageNum)}</span><span>${safeEscapeHtml(ornament)}</span></div></div>` });
    });
  });
  if (typeof cachedTocEntries !== 'undefined') cachedTocEntries = Object.values(tocMap);
  const total = rawPages.length;
  return rawPages.map((p, i) => ({ pageNum: i + 1, totalPages: total, html: p.html.replace(/صفحه [^<]+/, `صفحه ${safeToPersianDigits(i + 1)} از ${safeToPersianDigits(total)}`) }));
}

function renderReviewBookStage() {
  syncReviewScopeButtons();
  const container = document.getElementById('liveDraftPageContainer'); if (!container) return;
  const pages = getReviewScope() === 'draft'
    ? buildBookPagesList((document.getElementById('poemText')?.value || '').trim() ? [{ id: 'draft', title: document.getElementById('poemTitle')?.value || 'پیش‌نویس', text: document.getElementById('poemText')?.value || '' }] : [])
    : buildBookPagesList(state?.poems || []);
  if (typeof cachedDraftPages !== 'undefined') cachedDraftPages = pages;
  const total = pages.length || 1, idx = Math.min(total - 1, Math.max(0, Number(state?.currentDraftPageIndex || 0)));
  if (typeof state !== 'undefined') state.currentDraftPageIndex = idx;
  container.innerHTML = state?.draftScrollAll ? pages.map(p => p.html).join('') : pages[idx].html;
  const c = document.getElementById('draftPageCounter'); if (c) c.textContent = `صفحه ${safeToPersianDigits(idx + 1)} از ${safeToPersianDigits(total)}`;
}
function livePreviewDraft() { renderReviewBookStage(); }
function renderBookAndToc() {
  const poems = Array.isArray(state?.poems) ? state.poems : [], pages = buildBookPagesList(poems);
  if (typeof cachedBookPages !== 'undefined') cachedBookPages = pages;
  const total = pages.length || 1, idx = Math.min(total - 1, Math.max(0, Number(state?.currentBookPageIndex || 0)));
  if (typeof state !== 'undefined') state.currentBookPageIndex = idx;
  const full = document.getElementById('fullBookPages'); if (full) full.innerHTML = state?.bookScrollAll ? pages.map(p => p.html).join('') : pages[idx].html;
  const c = document.getElementById('bookPageCounter'); if (c) c.textContent = `صفحه ${safeToPersianDigits(idx + 1)} از ${safeToPersianDigits(total)}`;
  const toc = document.getElementById('tocList');
  if (toc) {
    const entries = typeof cachedTocEntries !== 'undefined' ? cachedTocEntries : [];
    toc.innerHTML = poems.length ? poems.map((p, i) => { const pNum = entries.find(e => e.id === p.id)?.pageNum || (i + 1); return `<div class="toc-row" onclick="switchTab('book', document.querySelector('[data-tab=\"book\"]')); goToBookPageByNumber(${pNum});"><strong>${safeToPersianDigits(i + 1)}.</strong><span>${safeEscapeHtml(p.title || 'شعر بی‌عنوان')}</span><span class="toc-dots"></span><span>ص ${safeToPersianDigits(pNum)}</span></div>`; }).join('') : '<div style="color:var(--text-muted);font-size:0.84rem;">هنوز شعری ثبت نشده است.</div>';
  }
}
function goToBookPageByNumber(n) { if (typeof state !== 'undefined' && typeof cachedBookPages !== 'undefined') { state.bookScrollAll = false; state.currentBookPageIndex = Math.min(cachedBookPages.length - 1, Math.max(0, n - 1)); safeSaveState(); renderBookAndToc(); } }
function stepBookPage(d) { goToBookPageByNumber((state?.currentBookPageIndex || 0) + d + 1); }
function jumpToPage() { const n = parseInt((document.getElementById('jumpPageInput')?.value || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10); if (n > 0) goToBookPageByNumber(n); }
function toggleBookScrollMode() { if (typeof state !== 'undefined') { state.bookScrollAll = !state.bookScrollAll; safeSaveState(); renderBookAndToc(); } }
function stepDraftPage(d) { if (typeof state !== 'undefined' && typeof cachedDraftPages !== 'undefined') { state.draftScrollAll = false; state.currentDraftPageIndex = Math.min(cachedDraftPages.length - 1, Math.max(0, (state.currentDraftPageIndex || 0) + d)); renderReviewBookStage(); } }
function jumpDraftPage() { const n = parseInt((document.getElementById('draftJumpPageInput')?.value || '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)), 10); if (n > 0 && typeof state !== 'undefined') { state.draftScrollAll = false; state.currentDraftPageIndex = n - 1; renderReviewBookStage(); } }
function toggleDraftScrollMode() { if (typeof state !== 'undefined') { state.draftScrollAll = !state.draftScrollAll; renderReviewBookStage(); } }

function getStandardFontSizeForCurrentSetup(f) { const t = safeCall(() => getActiveTrim()) || { vazirmatnPx: 15, nastaliqPx: 18, shekastehPx: 20 }; const k = normalizeFontKey(f || state?.initialFont); return k === 'shekasteh' ? (t.shekastehPx || 20) : k === 'nastaliq' ? (t.nastaliqPx || 18) : (t.vazirmatnPx || 15); }
function syncStandardFontSize(force = false) { if (typeof state !== 'undefined' && (force || !state.customFontSizeSet)) state.fontSize = getStandardFontSizeForCurrentSetup(state.initialFont); applyThemeAndFont(); }
function getFontClass(f) { const n = normalizeFontKey(f); return n === 'shekasteh' ? 'font-shekasteh' : n === 'nastaliq' ? 'font-nastaliq' : 'font-vazirmatn'; }
function selectInitialFont(f) { if (typeof state !== 'undefined') { state.initialFont = normalizeFontKey(f); state.customFontSizeSet = false; } syncStandardFontSize(true); safeSaveState(); syncFontUI(); syncPageTabUI(); renderNotebookTabUI(); renderReviewBookStage(); }
function syncFontUI() { const c = normalizeFontKey(state?.initialFont); ['vazirmatn', 'nastaliq', 'shekasteh'].forEach(f => document.getElementById('choice-' + f)?.classList.toggle('selected', c === f)); ['poemText', 'notebookEditorArea'].forEach(id => { const el = document.getElementById(id); if (el) { el.classList.remove('font-vazirmatn', 'font-nastaliq', 'font-shekasteh'); el.classList.add(getFontClass(c)); } }); syncQuickFontUI(); }
function captureEditorSelection() {}
function renderTrimGrid() { const g = document.getElementById('trimGrid'); if (!g || typeof TRIMS === 'undefined') return; const id = state?.trimId || 'roghi'; g.innerHTML = TRIMS.map(t => `<div class="trim-card ${id === t.id ? 'selected' : ''}" onclick="selectTrim('${t.id}')"><strong>${t.name}</strong><span>${t.size}</span></div>`).join(''); }
function selectTrim(id) { if (typeof state !== 'undefined') { state.trimId = id; state.customFontSizeSet = false; } syncStandardFontSize(true); safeSaveState(); renderTrimGrid(); renderNotebookDrawersUI(); updateNotebookMetaBadges(); syncFontUI(); syncPageTabUI(); renderReviewBookStage(); renderBookAndToc(); }
function updateTrimCustom() { if (typeof state !== 'undefined') { state.customWidthMm = Number(document.getElementById('customWidthMm')?.value) || 145; state.customCoupletsPerPage = Number(document.getElementById('customCoupletsPerPage')?.value) || 10; safeSaveState(); renderReviewBookStage(); renderBookAndToc(); } }
function getDraftChapterName() { return (state?.draftChapter || '').trim(); }
function updateDraftChapter(v) { if (typeof state !== 'undefined') { state.draftChapter = String(v || '').trim(); safeSaveState(); } renderChapterQuickChips(); }
function setChapterForDraft(ch) { const i = document.getElementById('draftChapterInput'); if (i) i.value = ch; updateDraftChapter(ch); }
function renderChapterQuickChips() { const w = document.getElementById('chapterQuickChips'); if (!w) return; const cur = getDraftChapterName(); w.innerHTML = ''; ['غزل‌ها', 'رباعیات', 'دوبیتی‌ها', 'مثنوی و قطعات', 'ترکی آذربایجانی', 'شعر سپید'].forEach(ch => { const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-btn compact-btn' + (cur === ch ? ' active-quick-chip' : ''); b.textContent = ch; b.onclick = () => setChapterForDraft(ch); w.appendChild(b); }); }
function renderOrderTabUI() { renderChapterQuickChips(); }
function savePoemToBook() { if (typeof state === 'undefined') return; const text = (document.getElementById('poemText')?.value || '').trim(); if (!text) { alert('لطفاً ابتدا متن شعر را بنویسید.'); return; } state.poems = state.poems || []; state.poems.push({ id: 'poem-' + Date.now(), title: (document.getElementById('poemTitle')?.value || '').trim() || 'شعر بی‌عنوان', chapter: getDraftChapterName(), defaultFont: normalizeFontKey(state.initialFont), text }); safeSaveState(); renderReviewBookStage(); renderBookAndToc(); alert('شعر در کتاب ذخیره شد.'); }
function clearEditor() { ['poemTitle', 'poemText'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; }); syncAllEditorsAutoGrow(); renderReviewBookStage(); }
function startVoiceInput() { alert('ورودی صوتی در تب دفتر نیز فعال است.'); }
function importFromFile(e) { const f = e?.target?.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = ev => { const x = document.getElementById('poemText'); if (x) { x.value = String(ev.target?.result || ''); autoGrowEditorArea(x, 10); } renderReviewBookStage(); }; r.readAsText(f, 'UTF-8'); e.target.value = ''; }
function copyCurrentDraft() { navigator.clipboard?.writeText?.(document.getElementById('poemText')?.value || ''); }
function copyWholeBook() { navigator.clipboard?.writeText?.(buildDigitalBookPlainText()); }
function exportBookJson() { if (typeof state === 'undefined') return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); a.download = 'divan.json'; a.click(); }
function exportBookTxt() { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([buildDigitalBookPlainText()], { type: 'text/plain;charset=utf-8' })); a.download = 'divan.txt'; a.click(); }
function importBookJson(e) { const f = e?.target?.files?.[0]; if (!f) return; const r = new FileReader(); r.onload = ev => { try { const imp = JSON.parse(ev.target?.result); if (imp && typeof state !== 'undefined') { state = { ...state, ...imp }; ensureNotebookBooksState(); safeSaveState(); renderNotebookTabUI(); renderReviewBookStage(); renderBookAndToc(); } } catch (_) { alert('فایل JSON معتبر نیست.'); } }; r.readAsText(f, 'UTF-8'); e.target.value = ''; }

function syncWriteSubTabUI() { const cur = VALID_SUB_TABS.includes(state?.writeSubTab) ? state.writeSubTab : 'editor'; ['notebook', 'editor', 'formatting', 'page', 'review', 'publish'].forEach(k => document.getElementById('write-sub-' + k)?.classList.toggle('hidden', k !== cur)); document.querySelectorAll('.write-bottom-tabs .write-bottom-tab[data-write-sub]').forEach(b => b.classList.toggle('active', b.dataset.writeSub === cur)); }
function switchWriteSubTab(subKey, btnEl) { closeIndependentSettingsIfOpen(); const k = VALID_SUB_TABS.includes(subKey) ? subKey : 'editor'; if (typeof state !== 'undefined') state.writeSubTab = k; safeSaveState(); const w = document.getElementById('tab-write'); if (w?.classList.contains('hidden')) switchTab('write', document.querySelector('[data-tab="write"]'), { skipScroll: true, skipSubTabSync: true }); syncWriteSubTabUI(); if (k === 'notebook') renderNotebookTabUI(); else if (k === 'editor') requestAnimationFrame(() => autoGrowEditorArea(document.getElementById('poemText'), 10)); else if (k === 'formatting') renderOrderTabUI(); else if (k === 'page') { renderTrimGrid(); syncFontUI(); syncPageTabUI(); } else if (k === 'review') renderReviewBookStage(); else if (k === 'publish') renderPublishTabUI(); if (btnEl) window.scrollTo({ top: 0, behavior: 'smooth' }); }
function switchTab(tabId, chipEl, opts = {}) { closeIndependentSettingsIfOpen(); ['write', 'book', 'toc', 'tools'].forEach(id => document.getElementById('tab-' + id)?.classList.toggle('hidden', id !== tabId)); document.querySelectorAll('.nav-chip').forEach(c => c.classList.remove('active')); if (chipEl) chipEl.classList.add('active'); if (tabId === 'write' && !opts.skipSubTabSync) syncWriteSubTabUI(); if (tabId === 'book' || tabId === 'toc') renderBookAndToc(); if (tabId === 'tools') renderSyllableReport(); if (!opts.skipScroll && chipEl) window.scrollTo({ top: 0, behavior: 'smooth' }); }
function toggleTheme() { if (typeof state !== 'undefined') { state.theme = state.theme === 'day' ? 'night' : 'day'; safeSaveState(); } else document.body.classList.toggle('theme-night'); applyThemeAndFont(); }
function changeFontSize(d) { if (typeof state !== 'undefined') { state.customFontSizeSet = true; state.fontSize = Math.min(42, Math.max(10, (state.fontSize || 15) + d)); applyThemeAndFont(); safeSaveState(); syncFontSizeDrawerUI(); renderReviewBookStage(); renderBookAndToc(); } }
function applyThemeAndFont() {
  const n = typeof state !== 'undefined' ? state.theme === 'night' : document.body.classList.contains('theme-night');
  document.body.classList.toggle('theme-night', n);
  document.documentElement.style.setProperty('--poem-size', ((state?.fontSize) || 15) + 'px');
  document.documentElement.style.setProperty('--poem-line-height', String(getCurrentLineHeight()));
  syncDrawerThemeLabel();
  requestAnimationFrame(syncAllEditorsAutoGrow);
}
function toggleSeclusion() { closeIndependentSettingsIfOpen(); document.body.classList.toggle('seclusion'); }
function syncSettingsInputs() { if (typeof state === 'undefined') return; const b = document.getElementById('bookTitleInput'), p = document.getElementById('poetNameInput'), o = document.getElementById('ornamentSelect'); if (b) b.value = state.bookTitle || ''; if (p) p.value = state.poetName || ''; if (o) o.value = state.ornament || '۞'; }
function updateBookSettings() { if (typeof state === 'undefined') return; state.bookTitle = (document.getElementById('bookTitleInput')?.value || '').trim() || 'دیوان اشعار'; state.poetName = (document.getElementById('poetNameInput')?.value || '').trim() || 'دفتر شعر'; state.ornament = document.getElementById('ornamentSelect')?.value || '۞'; safeSaveState(); renderReviewBookStage(); renderBookAndToc(); }

safeCall(() => {
  if (typeof loadState === 'function') loadState();
  if (typeof state !== 'undefined') {
    state.initialFont = normalizeFontKey(state.initialFont);
    if (!VALID_SUB_TABS.includes(state.writeSubTab)) state.writeSubTab = 'editor';
    ensureNotebookBooksState();
    if (typeof state.notebookDraftText !== 'string') state.notebookDraftText = '';
    if (!state.notebookForm) state.notebookForm = 'غزل';
    if (!state.notebookMeter) state.notebookMeter = NOTEBOOK_METERS[0];
    if (!state.customFontSizeSet) state.fontSize = getStandardFontSizeForCurrentSetup(state.initialFont);
    if (typeof state.lineHeight !== 'number' || isNaN(state.lineHeight)) state.lineHeight = 1.85;
  }
});

applyThemeAndFont();
applyZoom();
syncSettingsInputs();
syncFontUI();
renderTrimGrid();
renderNotebookTabUI();
renderOrderTabUI();
syncPageTabUI();
renderPublishTabUI();
syncWriteSubTabUI();
renderReviewBookStage();
renderBookAndToc();
renderSyllableReport();
renderPoeticsHelpPanel();
renderSideSettingsPanel();
requestAnimationFrame(syncAllEditorsAutoGrow);
