/**
 * ART INSIGHT — App Shell
 * 도록 서재 ⇄ 도록 스튜디오, API 키, 백업, 그리고 화면 사이를 잇는 공용 도구.
 */

/* ================= 공용 UI ================= */

const ArtUI = {
  esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  },

  toast(message, ms = 2400) {
    const host = document.getElementById('toast-host');
    if (!host || !message) return;
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    host.appendChild(node);
    setTimeout(() => {
      node.classList.add('is-out');
      setTimeout(() => node.remove(), 240);
    }, ms);
  },

  progress(text) {
    const pill = document.getElementById('fill-progress');
    const label = document.getElementById('fill-progress-text');
    if (label) label.textContent = text || '진행 중';
    if (pill) pill.classList.remove('hidden');
  },

  progressHide() {
    const pill = document.getElementById('fill-progress');
    if (pill) pill.classList.add('hidden');
  },

  openSheet(id) {
    const node = document.getElementById(id);
    if (!node) return;
    node.classList.remove('hidden');
    document.body.classList.add('no-scroll');
  },

  closeSheet(id) {
    const node = document.getElementById(id);
    if (!node) return;
    node.classList.add('hidden');
    if (!document.querySelector('.modal:not(.hidden)') &&
        document.getElementById('slideshow')?.classList.contains('hidden')) {
      document.body.classList.remove('no-scroll');
    }
  },

  closeTopSheet() {
    const open = Array.from(document.querySelectorAll('.modal:not(.hidden)'));
    if (!open.length) return false;
    this.closeSheet(open[open.length - 1].id);
    return true;
  },

  confirm({ title = '확인', desc = '', okText = '확인', cancelText = '취소', danger = false } = {}) {
    return new Promise((resolve) => {
      const titleNode = document.getElementById('confirm-title');
      const descNode = document.getElementById('confirm-desc');
      const okBtn = document.getElementById('btn-confirm-ok');
      if (titleNode) titleNode.textContent = title;
      if (descNode) descNode.textContent = desc;
      if (okBtn) {
        okBtn.textContent = okText;
        okBtn.classList.toggle('btn--primary', !danger);
        okBtn.style.background = danger ? '#B3261E' : '';
        okBtn.style.borderColor = danger ? '#B3261E' : '';
      }
      const cancelBtn = document.getElementById('btn-confirm-cancel');
      if (cancelBtn) cancelBtn.textContent = cancelText;

      this._confirmResolve = resolve;
      this.openSheet('modal-confirm');
    });
  },

  finishConfirm(value) {
    this.closeSheet('modal-confirm');
    const resolve = this._confirmResolve;
    this._confirmResolve = null;
    if (resolve) resolve(value);
  }
};

window.ArtUI = ArtUI;

/* ================= 앱 ================= */

document.addEventListener('DOMContentLoaded', () => {
  const el = (id) => document.getElementById(id);

  const viewLibrary = el('view-library');
  const viewStudio = el('view-studio');

  let libraryCache = [];
  let pendingBulkFiles = null;

  /* ---------------- 시작 ---------------- */

  async function init() {
    bindShell();
    bindLibrary();
    bindStudio();
    bindKeyModal();
    bindMenu();
    bindPrint();
    updateKeyIndicator();

    try {
      await ArtStorage.migrateLegacyArtworks();
    } catch { /* 이전 기록 이전은 실패해도 앱은 뜬다 */ }

    await route();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    const register = () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }

  /* ---------------- 화면 전환 ---------------- */

  async function route() {
    const match = location.hash.match(/#\/c\/(\d+)/);
    if (match) {
      const opened = await openStudio(Number(match[1]));
      if (!opened) { location.hash = ''; }
      return;
    }
    await showLibrary();
  }

  async function showLibrary() {
    ArtCatalog.close();
    viewStudio.classList.add('hidden');
    viewLibrary.classList.remove('hidden');
    el('menu-delete-catalog')?.classList.add('hidden');
    await renderLibrary();
    window.scrollTo({ top: 0 });
  }

  async function openStudio(catalogId) {
    const opened = await ArtCatalog.open(catalogId);
    if (!opened) return false;
    viewLibrary.classList.add('hidden');
    viewStudio.classList.remove('hidden');
    el('menu-delete-catalog')?.classList.remove('hidden');
    window.scrollTo({ top: 0 });

    // '사진 여러 장으로 한 번에'로 들어왔다면, 도록이 열린 지금 사진을 담는다
    if (pendingBulkFiles && ArtCatalog.catalog?.id === Number(catalogId)) {
      const files = pendingBulkFiles;
      pendingBulkFiles = null;
      await ArtCatalog.addFiles(files);
    }
    return true;
  }

  async function createAndOpen({ title = '', subtitle = '' } = {}) {
    const catalog = await ArtStorage.createCatalog({ title, subtitle });
    location.hash = `#/c/${catalog.id}`;
    return catalog;
  }

  /* ---------------- 서재 ---------------- */

  async function renderLibrary() {
    const items = await ArtStorage.listCatalogs();
    libraryCache = items;

    const grid = el('library-grid');
    const empty = el('empty-state');
    const count = el('lib-count');

    const totalArtworks = items.reduce((sum, c) => sum + c.artworkCount, 0);
    if (count) {
      count.textContent = items.length
        ? `도록 ${items.length}권 · 작품 ${totalArtworks}점`
        : '';
    }

    if (!items.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    grid.innerHTML = items.map((c) => {
      const title = ArtUI.esc(c.title || '제목 없는 도록');
      const cover = c.coverPhotoId
        ? `<img data-cover="${c.coverPhotoId}" alt="${title}" />`
        : `<span class="catalog-card__blank">
             <svg class="ic" aria-hidden="true"><use href="#i-book"></use></svg>
             <span class="catalog-card__blanktitle">${title}</span>
           </span>`;

      return `<button class="catalog-card" type="button" data-catalog="${c.id}">
        <span class="catalog-card__cover">${cover}</span>
        <span class="catalog-card__name">${title}</span>
        <span class="catalog-card__meta">${c.pageCount}면 · ${c.artworkCount}점 · ${shortDate(c.updatedAt)}</span>
      </button>`;
    }).join('');

    // 표지 사진은 썸네일만 읽어 온다
    const coverIds = items.map((c) => c.coverPhotoId).filter(Boolean);
    if (coverIds.length) {
      try {
        const photos = await ArtStorage.getPhotosByIds(coverIds);
        const map = new Map(photos.filter(Boolean).map((p) => [p.id, p]));
        grid.querySelectorAll('img[data-cover]').forEach((img) => {
          const photo = map.get(Number(img.dataset.cover));
          if (photo) img.src = photo.thumb || photo.full;
        });
      } catch { /* 표지가 비어도 카드는 남는다 */ }
    }
  }

  function shortDate(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getMonth() + 1}월 ${d.getDate()}일`;
  }

  /* ---------------- 이벤트: 공통 ---------------- */

  function bindShell() {
    el('btn-wordmark')?.addEventListener('click', () => { location.hash = ''; });
    el('btn-back')?.addEventListener('click', () => { location.hash = ''; });

    window.addEventListener('hashchange', route);

    // 바깥을 누르면 닫기
    document.querySelectorAll('.modal').forEach((modal) => {
      modal.addEventListener('click', (e) => {
        if (e.target !== modal) return;
        if (modal.id === 'modal-crop') return;
        if (modal.id === 'modal-confirm') { ArtUI.finishConfirm(false); return; }
        ArtUI.closeSheet(modal.id);
      });
    });

    document.getElementById('btn-confirm-ok')?.addEventListener('click', () => ArtUI.finishConfirm(true));
    document.getElementById('btn-confirm-cancel')?.addEventListener('click', () => ArtUI.finishConfirm(false));

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const slideshow = el('slideshow');
      if (slideshow && !slideshow.classList.contains('hidden')) return; // 슬라이드쇼가 직접 처리
      if (document.getElementById('modal-confirm')?.classList.contains('hidden') === false) {
        ArtUI.finishConfirm(false);
        return;
      }
      ArtUI.closeTopSheet();
    });
  }

  /* ---------------- 이벤트: 서재 ---------------- */

  function bindLibrary() {
    const bulkInput = el('bulk-input');

    el('library-grid')?.addEventListener('click', (e) => {
      const card = e.target.closest('[data-catalog]');
      if (!card) return;
      location.hash = `#/c/${card.dataset.catalog}`;
    });

    el('btn-bulk-start')?.addEventListener('click', () => bulkInput?.click());
    el('btn-scratch-start')?.addEventListener('click', () => createAndOpen());
    el('btn-new-catalog')?.addEventListener('click', () => createAndOpen());

    bulkInput?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (!files.length) return;
      pendingBulkFiles = files;
      await createAndOpen();
    });
  }

  /* ---------------- 이벤트: 스튜디오 ---------------- */

  function bindStudio() {
    const addPhotos = el('add-photos-input');
    const camera = el('camera-input');

    el('btn-add-photos')?.addEventListener('click', () => addPhotos?.click());
    el('btn-camera')?.addEventListener('click', () => camera?.click());
    el('btn-add-page')?.addEventListener('click', () => ArtCatalog.addPage('solo'));

    addPhotos?.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      e.target.value = '';
      if (files.length) await ArtCatalog.addFiles(files);
    });

    camera?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) await ArtCatalog.addFiles([file]);
    });

    el('btn-fill-all')?.addEventListener('click', () => ArtCatalog.fillMissing());

    el('btn-slideshow')?.addEventListener('click', () => {
      const items = ArtCatalog.slideshowItems();
      if (!items.length) { ArtUI.toast('먼저 사진을 담아 주세요'); return; }
      ArtSlideshow.open(items);
    });

    el('btn-print')?.addEventListener('click', () => {
      if (!ArtCatalog.catalog) return;
      ArtPrint.open(ArtCatalog.catalog, ArtCatalog.sheetPages());
    });
  }

  /* ---------------- 인쇄 ---------------- */

  function bindPrint() {
    document.querySelectorAll('#print-size .segmented__item').forEach((btn) => {
      btn.addEventListener('click', () => ArtPrint.setSize(btn.dataset.size));
    });

    el('btn-close-print')?.addEventListener('click', () => ArtUI.closeSheet('modal-print'));
    el('btn-run-print')?.addEventListener('click', () => ArtPrint.run());

    window.addEventListener('resize', () => {
      if (!el('modal-print')?.classList.contains('hidden')) ArtPrint.fitPreview();
    });
  }

  /* ---------------- API 키 ---------------- */

  function updateKeyIndicator() {
    const btn = el('btn-open-key');
    if (btn) btn.classList.toggle('is-on', ArtAiDocent.hasApiKey());
  }

  function bindKeyModal() {
    const input = el('input-api-key');
    const select = el('select-model');
    const custom = el('input-custom-model');
    const result = el('key-test-result');

    el('btn-open-key')?.addEventListener('click', openKeyModal);
    el('menu-key')?.addEventListener('click', () => {
      ArtUI.closeSheet('modal-menu');
      openKeyModal();
    });
    el('btn-close-key')?.addEventListener('click', () => ArtUI.closeSheet('modal-key'));

    select?.addEventListener('change', () => {
      custom?.classList.toggle('hidden', select.value !== 'custom');
      if (select.value === 'custom') custom?.focus();
    });

    el('btn-save-key')?.addEventListener('click', () => {
      const value = (input?.value || '').trim();
      let model = select?.value || ArtAiDocent.DEFAULT_MODEL;
      if (model === 'custom') model = (custom?.value || '').trim() || ArtAiDocent.DEFAULT_MODEL;

      if (!value) {
        ArtUI.toast('키를 입력해 주세요');
        return;
      }
      ArtAiDocent.setApiKey(value);
      ArtAiDocent.setSelectedModel(model);
      updateKeyIndicator();
      ArtUI.closeSheet('modal-key');
      ArtUI.toast('API 키를 저장했습니다');
    });

    el('btn-delete-key')?.addEventListener('click', () => {
      ArtAiDocent.setApiKey('');
      if (input) input.value = '';
      updateKeyIndicator();
      ArtUI.toast('키를 지웠습니다');
    });

    el('btn-test-key')?.addEventListener('click', async () => {
      const key = (input?.value || '').trim() || ArtAiDocent.getApiKey();
      if (!key) {
        ArtUI.toast('키를 먼저 입력해 주세요');
        return;
      }
      if (result) {
        result.classList.remove('hidden');
        result.textContent = '확인하는 중…';
        result.style.color = '';
      }
      try {
        const models = await ArtAiDocent.fetchAvailableModels(key);
        const best = models.find(m => /2\.5-flash-lite/i.test(m))
          || models.find(m => /flash/i.test(m) && !/tts|audio|live/i.test(m))
          || models[0]
          || '';
        if (select && models.length) {
          select.innerHTML = models
            .map(m => `<option value="${ArtUI.esc(m)}">${ArtUI.esc(m)}</option>`)
            .join('') + '<option value="custom">직접 입력…</option>';
          if (best) select.value = best;
          custom?.classList.add('hidden');
        }
        if (result) {
          result.textContent = best
            ? `연결됨 · 자동 선택: ${best} (총 ${models.length}개)`
            : `연결됨 · 쓸 수 있는 모델 ${models.length}개`;
          result.style.color = '#1D7A3E';
        }
      } catch (err) {
        if (result) {
          result.textContent = err.message || '연결하지 못했습니다';
          result.style.color = '#B3261E';
        }
      }
    });
  }

  function openKeyModal() {
    const input = el('input-api-key');
    const select = el('select-model');
    const custom = el('input-custom-model');
    const result = el('key-test-result');

    if (input) input.value = ArtAiDocent.getApiKey();
    const current = ArtAiDocent.getSelectedModel();
    const known = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash'];
    if (select) {
      if (known.includes(current)) {
        select.value = current;
        custom?.classList.add('hidden');
      } else {
        select.value = 'custom';
        if (custom) { custom.value = current; custom.classList.remove('hidden'); }
      }
    }
    if (result) { result.classList.add('hidden'); result.textContent = ''; }
    ArtUI.openSheet('modal-key');
  }

  /* ---------------- 메뉴 · 백업 ---------------- */

  function bindMenu() {
    const menu = el('modal-menu');
    el('btn-open-menu')?.addEventListener('click', () => {
      el('menu-delete-catalog')?.classList.toggle('hidden', !ArtCatalog.catalog);
      ArtUI.openSheet('modal-menu');
    });
    el('btn-close-menu')?.addEventListener('click', () => ArtUI.closeSheet('modal-menu'));

    el('menu-backup')?.addEventListener('click', async () => {
      ArtUI.closeSheet('modal-menu');
      try {
        const counts = await ArtStorage.exportBackup();
        ArtUI.toast(`백업 파일을 내려받았습니다 · 도록 ${counts.catalogs}권`);
      } catch {
        ArtUI.toast('백업을 만들지 못했습니다');
      }
    });

    el('menu-restore')?.addEventListener('click', () => {
      ArtUI.closeSheet('modal-menu');
      el('restore-input')?.click();
    });

    el('restore-input')?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      try {
        ArtUI.progress('백업을 읽는 중');
        const text = await file.text();
        const result = await ArtStorage.importBackup(text);
        ArtUI.progressHide();
        const summary = [
          result.catalogs ? `도록 ${result.catalogs}권` : '',
          result.photos ? `사진 ${result.photos}장` : '',
          result.artworks ? `작품 ${result.artworks}점` : ''
        ].filter(Boolean).join(' · ');
        ArtUI.toast(`가져왔습니다${summary ? ' · ' + summary : ''}`);
        await renderLibrary();
        if (ArtCatalog.catalog) await openStudio(ArtCatalog.catalog.id);
      } catch (err) {
        ArtUI.progressHide();
        ArtUI.toast(err.message || '백업을 읽지 못했습니다');
      }
    });

    el('menu-delete-catalog')?.addEventListener('click', async () => {
      const catalog = ArtCatalog.catalog;
      ArtUI.closeSheet('modal-menu');
      if (!catalog) return;
      const ok = await ArtUI.confirm({
        title: '이 도록을 지울까요?',
        desc: `‘${catalog.title || '제목 없는 도록'}’과 담긴 사진이 함께 사라집니다. 되돌릴 수 없습니다.`,
        okText: '지우기',
        danger: true
      });
      if (!ok) return;
      await ArtStorage.deleteCatalog(catalog.id);
      ArtCatalog.close();
      location.hash = '';
      ArtUI.toast('도록을 지웠습니다');
    });

    // 저장될 때마다 서재 목록도 최신으로
    document.addEventListener('artcatalog:changed', () => {
      if (!viewLibrary.classList.contains('hidden')) renderLibrary();
    });
  }

  init();
});
