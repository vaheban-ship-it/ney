(function () {
  const MAIN_HEADER_ITEM = {
    id: 'banner-main',
    title: 'بنر اصلی',
    src: '1796324867558.jpg',
    fallbackSrc: 'jpg.1796324867558'
  };

  function getActiveHeaderId() {
    return MAIN_HEADER_ITEM.id;
  }

  function normalizeHeaderSize() {
    const headerEl = document.getElementById('mainHeader');
    const bannerImg = document.querySelector('#mainHeader .header-banner-img');

    if (headerEl) {
      headerEl.style.maxWidth = '100%';
      headerEl.style.width = '100%';
      headerEl.style.zoom = '1';
      headerEl.style.transform = 'none';
    }

    if (bannerImg) {
      bannerImg.style.width = '100%';
      bannerImg.style.maxWidth = '100%';
      bannerImg.style.maxHeight = '140px';
      bannerImg.style.height = 'auto';
      bannerImg.style.objectFit = 'cover';
      bannerImg.style.display = 'block';
    }
  }

  function syncSettingsIntroText() {
    const settingsSec = document.getElementById('independentSettingsSection');
    if (!settingsSec) return;
    const descEl = settingsSec.querySelector('.settings-card-desc');
    if (descEl) {
      descEl.textContent = 'در این نسخه تنها از بنر اصلی برنامه «نی» استفاده می‌شود تا عملکرد برنامه سبک و بدون تداخل باشد.';
    }
  }

  function applyHeader() {
    if (typeof state !== 'undefined') {
      state.headerBannerId = MAIN_HEADER_ITEM.id;
      if (typeof state.customHeaderDataUrl !== 'undefined') {
        delete state.customHeaderDataUrl;
      }
    }

    const bannerImg = document.querySelector('#mainHeader .header-banner-img');
    const badgeEl = document.getElementById('settingsActiveHeaderBadge');

    syncSettingsIntroText();
    normalizeHeaderSize();

    if (bannerImg) {
      bannerImg.style.display = '';
      bannerImg.dataset.fallbackUsed = '';
      bannerImg.onerror = function () {
        if (MAIN_HEADER_ITEM.fallbackSrc && !this.dataset.fallbackUsed) {
          this.dataset.fallbackUsed = '1';
          this.src = MAIN_HEADER_ITEM.fallbackSrc;
        } else {
          this.style.display = 'none';
        }
      };
      bannerImg.src = MAIN_HEADER_ITEM.src;
    }

    if (badgeEl) {
      badgeEl.textContent = MAIN_HEADER_ITEM.title;
    }

    renderSettingsHeaderGrid();
  }

  function selectHeaderBanner() {
    if (typeof state !== 'undefined') {
      state.headerBannerId = MAIN_HEADER_ITEM.id;
      if (typeof saveState === 'function') {
        try { saveState(); } catch (_) {}
      }
    }
    applyHeader();
  }

  function renderSettingsHeaderGrid() {
    const grid = document.getElementById('settingsHeaderGrid');
    if (!grid) return;

    syncSettingsIntroText();

    grid.style.display = 'flex';
    grid.style.flexDirection = 'column';
    grid.style.gap = '8px';
    grid.innerHTML = '';

    const row = document.createElement('div');
    row.style.cssText = 'display:flex; align-items:center; justify-content:space-between; gap:8px; padding:8px 10px; border-radius:10px; border:1px solid var(--accent); background:var(--bg-soft, rgba(166,124,55,0.14));';

    const titleSpan = document.createElement('span');
    titleSpan.style.cssText = 'font-size:0.88rem; font-weight:700; color:var(--text-main);';
    titleSpan.textContent = `۱. ${MAIN_HEADER_ITEM.title}`;

    const statusSpan = document.createElement('span');
    statusSpan.style.cssText = 'font-size:0.78rem; color:var(--accent); font-weight:600;';
    statusSpan.textContent = '✓ فعال (تنها بنر)';

    row.appendChild(titleSpan);
    row.appendChild(statusSpan);
    grid.appendChild(row);
  }

  function openIndependentSettings() {
    if (typeof closeSideDrawer === 'function') {
      try { closeSideDrawer(); } catch (_) {}
    }

    ['write', 'book', 'toc', 'tools'].forEach(tabName => {
      const sec = document.getElementById('tab-' + tabName);
      if (sec) sec.classList.add('hidden');
    });
    document.querySelectorAll('.nav-chip').forEach(chip => chip.classList.remove('active'));

    const settingsSec = document.getElementById('independentSettingsSection');
    if (settingsSec) {
      settingsSec.classList.remove('hidden');
    }

    applyHeader();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function closeIndependentSettings() {
    const settingsSec = document.getElementById('independentSettingsSection');
    if (settingsSec) {
      settingsSec.classList.add('hidden');
    }
  }

  function isOpen() {
    const settingsSec = document.getElementById('independentSettingsSection');
    return Boolean(settingsSec && !settingsSec.classList.contains('hidden'));
  }

  window.openIndependentSettings = openIndependentSettings;
  window.closeIndependentSettings = closeIndependentSettings;
  window.NeySettings = {
    items: [MAIN_HEADER_ITEM],
    activeId: getActiveHeaderId,
    applyHeader,
    selectHeader: selectHeaderBanner,
    renderGrid: renderSettingsHeaderGrid,
    isOpen
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', applyHeader);
  } else {
    applyHeader();
  }
})();
