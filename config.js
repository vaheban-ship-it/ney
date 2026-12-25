const TRIMS = [
  { id: 'pocket', name: 'جیبی', size: '۱۰.۵ × ۱۶.۵ سم', widthMm: 105, vazirmatnPx: 13, nastaliqPx: 16, ptHint: '10.5pt', coupletsPerPage: 8 },
  { id: 'roghi', name: 'رقعی (پیش‌فرض)', size: '۱۴.۵ × ۲۱.۵ سم', widthMm: 145, vazirmatnPx: 15, nastaliqPx: 18, ptHint: '12pt', coupletsPerPage: 10 },
  { id: 'vaziri', name: 'وزیری', size: '۱۷ × ۲۴ سم', widthMm: 170, vazirmatnPx: 16, nastaliqPx: 19, ptHint: '13pt', coupletsPerPage: 14 },
  { id: 'rahli', name: 'رحلی', size: '۲۱ × ۲۹.۷ سم', widthMm: 210, vazirmatnPx: 18, nastaliqPx: 22, ptHint: '14.5pt', coupletsPerPage: 18 },
  { id: 'custom', name: 'سفارشی', size: 'دلخواه شاعر', widthMm: 145, vazirmatnPx: 15, nastaliqPx: 18, ptHint: '12pt', coupletsPerPage: 10 }
];

const STORAGE_KEY = 'divan_book_studio_v8';

let state = {
  bookTitle: 'دیوان اشعار',
  poetName: 'دفتر شعر',
  ornament: '۞',
  initialFont: 'vazirmatn',
  trimId: 'roghi',
  customWidthMm: 145,
  customCoupletsPerPage: 10,
  fontSize: 15,
  customFontSizeSet: false,
  pageZoom: 1,
  headerBannerId: 'banner-main',
  headerCollapsed: false,
  currentBookPageIndex: 0,
  currentDraftPageIndex: 0,
  bookScrollAll: false,
  draftScrollAll: false,
  theme: 'day',
  editingPoemId: null,
  selectedWriting: null,
  draftLineFonts: {},
  poems: []
};

let cachedBookPages = [];
let cachedTocEntries = [];
let cachedDraftPages = [];

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      state = { ...state, ...JSON.parse(saved) };
      state.headerBannerId = 'banner-main';
      if (typeof state.customHeaderDataUrl !== 'undefined') {
        delete state.customHeaderDataUrl;
      }
    }
  } catch (e) {}
}

function saveState() {
  try {
    state.headerBannerId = 'banner-main';
    if (typeof state.customHeaderDataUrl !== 'undefined') {
      delete state.customHeaderDataUrl;
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
}

function toPersianDigits(num) {
  return String(num).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
