/**
 * ART INSIGHT — Catalog Studio
 * 도록 한 권을 펼쳐 놓고, 칸을 채우고, 해설을 앉히고, 감상·인쇄로 넘긴다.
 */

const ArtCatalog = {
  catalog: null,
  photos: new Map(),   // photoId -> {id, full, thumb, width, height}
  activeSlotId: null,
  activePageId: null,
  filling: false,
  fillCanceled: false,
  _saveTimer: null,
  _loaded: false,

  /* ================= 열기 / 닫기 ================= */

  async open(catalogId) {
    const catalog = await ArtStorage.getCatalog(catalogId);
    if (!catalog) {
      ArtUI.toast('도록을 열 수 없습니다');
      return false;
    }

    this.catalog = catalog;
    if (!this.catalog.pages.length) {
      this.catalog.pages = [ArtStorage.makePage('cover'), ArtStorage.makePage('solo')];
      await ArtStorage.saveCatalog(this.catalog);
    }

    this.photos = new Map();
    const rows = await ArtStorage.getPhotosByCatalog(this.catalog.id);
    rows.forEach((p) => this.photos.set(p.id, p));

    this.bindEvents();
    this.render();
    this.refreshMeta();
    this._loaded = true;
    return true;
  },

  close() {
    this._flushSave();
    this.catalog = null;
    this.photos = new Map();
    this.activeSlotId = null;
    this.activePageId = null;
    document.getElementById('pages').innerHTML = '';
  },

  /* ================= 유틸 ================= */

  get photoList() { return Array.from(this.photos.values()); },

  get filledSlots() {
    if (!this.catalog) return [];
    return this.catalog.pages.flatMap((page) =>
      page.slots
        .filter((s) => s.photoId && this.photos.has(s.photoId))
        .map((s) => ({ page, slot: s, photo: this.photos.get(s.photoId) }))
    );
  },

  findSlot(slotId) {
    if (!this.catalog) return null;
    for (const page of this.catalog.pages) {
      const slot = page.slots.find((s) => s.id === slotId);
      if (slot) return { page, slot };
    }
    return null;
  },

  findPage(pageId) {
    if (!this.catalog) return null;
    return this.catalog.pages.find((p) => p.id === pageId) || null;
  },

  persist() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this._flushSave(), 350);
  },

  _flushSave() {
    clearTimeout(this._saveTimer);
    if (this.catalog) {
      ArtStorage.saveCatalog(this.catalog).catch(() => { /* 저장 실패는 조용히 */ });
      document.dispatchEvent(new CustomEvent('artcatalog:changed'));
    }
  },

  refreshMeta() {
    const title = document.getElementById('studio-title');
    const sub = document.getElementById('studio-sub');
    if (title && document.activeElement !== title) title.value = this.catalog.title || '';
    if (sub && document.activeElement !== sub) sub.value = this.catalog.subtitle || '';
  },

  setTitle(value) {
    if (!this.catalog) return;
    this.catalog.title = value;
    const node = document.querySelector('#pages .pg__cover-title');
    if (node) node.textContent = value || '제목 없는 도록';
    this.persist();
  },

  setSubtitle(value) {
    if (!this.catalog) return;
    this.catalog.subtitle = value;
    const node = document.querySelector('#pages .pg__cover-sub');
    if (node) node.textContent = value || '';
    this.persist();
  },

  /* ================= 그리기 ================= */

  render() {
    const host = document.getElementById('pages');
    if (!host || !this.catalog) return;

    host.innerHTML = this.catalog.pages.map((page, index) => {
      const no = String(index + 1).padStart(2, '0');
      return `<article class="page" data-page-id="${page.id}">
        <div class="page__tools">
          <button class="page__tool" type="button" data-page-tool="${page.id}" aria-label="레이아웃과 페이지 설정">
            <svg class="ic" aria-hidden="true"><use href="#i-layout"></use></svg>
          </button>
        </div>
        ${this.renderPG(page, { mode: 'screen' })}
        <span class="page__no">${no}</span>
      </article>`;
    }).join('');

    this.observeImages();
  },

  observeImages() {
    const host = document.getElementById('pages');
    if (!host) return;
    host.querySelectorAll('.slot-fill img').forEach((img) => {
      img.loading = 'lazy';
      img.decoding = 'async';
    });
  },
  /**
   * 화면과 인쇄가 같은 마크업을 쓴다.
   * @param {object} page
   * @param {{mode:'screen'|'print', meta?:{title:string, subtitle:string}, index?:number, total?:number}} opts
   */
  renderPG(page, opts = {}) {
    const mode = opts.mode || 'screen';
    const meta = opts.meta || { title: this.catalog?.title || '', subtitle: this.catalog?.subtitle || '' };
    const layout = ArtStorage.LAYOUTS.includes(page.layout) ? page.layout : 'solo';
    const slots = page.slots;

    if (layout === 'cover') {
      return `<div class="pg pg--cover">
        <div class="pg__arts">${this.renderArt(slots[0], mode)}</div>
        <div class="pg__cover-text">
          <p class="pg__cover-mark">ART INSIGHT</p>
          <h2 class="pg__cover-title">${ArtUI.esc(meta.title || '제목 없는 도록')}</h2>
          ${meta.subtitle ? `<p class="pg__cover-sub">${ArtUI.esc(meta.subtitle)}</p>` : ''}
        </div>
      </div>`;
    }

    if (layout === 'duo') {
      return `<div class="pg pg--duo">
        <div class="pg__arts">${slots.map((s) => this.renderArt(s, mode)).join('')}</div>
        <div class="pg__text">
          ${slots.map((s, i) => this.renderCaption(s, i, { compact: false })).join('')}
        </div>
      </div>`;
    }

    if (layout === 'trio') {
      return `<div class="pg pg--trio">
        <div class="pg__arts">${slots.map((s) => this.renderArt(s, mode)).join('')}</div>
        <div class="pg__text">
          ${slots.map((s, i) => this.renderCaption(s, i, { compact: true })).join('')}
        </div>
      </div>`;
    }

    if (layout === 'quad') {
      return `<div class="pg pg--quad">
        <div class="pg__arts">${slots.map((s) => this.renderArt(s, mode)).join('')}</div>
        <div class="pg__text">
          ${slots.map((s, i) => this.renderCaption(s, i, { compact: true })).join('')}
        </div>
      </div>`;
    }

    if (layout === 'postcard') {
      return `<div class="pg pg--postcard">
        <div class="pg__arts">${this.renderArt(slots[0], mode)}</div>
        <div class="pg__text">${this.renderCaption(slots[0], 0, { compact: false })}</div>
      </div>`;
    }

    return `<div class="pg pg--solo">
      <div class="pg__arts">${this.renderArt(slots[0], mode)}</div>
      <div class="pg__text">${this.renderCaption(slots[0], 0, { compact: false })}</div>
    </div>`;
  },

  renderArt(slot, mode) {
    if (!slot) return '';
    const photo = slot.photoId ? this.photos.get(slot.photoId) : null;

    if (!photo) {
      return `<div class="pg__art"><button type="button" class="slot-empty" data-slot="${slot.id}">
        <svg class="ic" aria-hidden="true"><use href="#i-plus"></use></svg>
        <span class="slot-empty__label">사진</span>
      </button></div>`;
    }

    const src = photo.full || photo.thumb || '';
    const dims = photo.width && photo.height ? ` width="${photo.width}" height="${photo.height}"` : '';
    const lazy = mode === 'screen' ? ' loading="lazy"' : '';
    return `<div class="pg__art"><button type="button" class="slot-fill" data-slot="${slot.id}" aria-label="작품">
      <img src="${src}" alt="${ArtUI.esc(slot.title || '작품')}"${dims}${lazy} decoding="async" />
    </button></div>`;
  },

  renderCaption(slot, index, { compact = false } = {}) {
    if (!slot) return '';
    const num = String(index + 1).padStart(2, '0');
    const title = slot.title || '';
    const artist = slot.artist || '';
    const style = slot.style || '';
    const docent = slot.docent || '';

    return `<div class="pg__cap" data-cap-slot="${slot.id}">
      <p class="pg__idx">${num}</p>
      <h3 class="pg__title" data-f="title">${title ? ArtUI.esc(title) : '<span class="pg__ghost">제목 없음</span>'}</h3>
      ${artist ? `<p class="pg__artist" data-f="artist">${ArtUI.esc(artist)}</p>` : `<p class="pg__artist" data-f="artist"></p>`}
      ${style ? `<p class="pg__style" data-f="style">${ArtUI.esc(style)}</p>` : `<p class="pg__style" data-f="style"></p>`}
      ${docent ? `<p class="pg__docent" data-f="docent">${ArtUI.esc(docent)}</p>` : `<p class="pg__docent" data-f="docent"></p>`}
    </div>`;
  },

  updateCaption(slot) {
    const cap = document.querySelector(`[data-cap-slot="${slot.id}"]`);
    if (!cap) return;
    const set = (field, value, ghost) => {
      const node = cap.querySelector(`[data-f="${field}"]`);
      if (!node) return;
      if (value) node.textContent = value;
      else if (ghost) node.innerHTML = ghost;
      else node.textContent = '';
    };
    set('title', slot.title, '<span class="pg__ghost">제목 없음</span>');
    set('artist', slot.artist);
    set('style', slot.style);
    set('docent', slot.docent);
  },

  updateArt(slot) {
    const node = document.querySelector(`.slot-fill[data-slot="${slot.id}"], .slot-empty[data-slot="${slot.id}"]`);
    if (!node) return;
    const photo = slot.photoId ? this.photos.get(slot.photoId) : null;
    if (!photo) {
      node.outerHTML = this.renderArt(slot, 'screen');
      return;
    }
    if (node.classList.contains('slot-empty')) {
      node.outerHTML = this.renderArt(slot, 'screen');
      return;
    }
    const img = node.querySelector('img');
    if (img) img.src = photo.full || photo.thumb || '';
  },

  /* ================= 사진 넣기 ================= */

  async addFiles(files, { slotId = null } = {}) {
    const list = Array.from(files || []).filter((f) => f && f.type && f.type.startsWith('image/'));
    if (!list.length) return;
    if (!this.catalog) return;

    ArtUI.progress(`사진 넣는 중 0/${list.length}`);
    const added = [];

    try {
      for (let i = 0; i < list.length; i++) {
        ArtUI.progress(`사진 넣는 중 ${i + 1}/${list.length}`);
        try {
          const optimized = await optimizeImage(list[i]);
          const photo = await ArtStorage.addPhoto({
            catalogId: this.catalog.id,
            full: optimized.dataUrl,
            thumb: optimized.thumbUrl,
            width: optimized.width,
            height: optimized.height
          });
          this.photos.set(photo.id, photo);
          added.push(photo);
        } catch (err) {
          ArtUI.toast(err.message || '사진을 넣지 못했습니다');
        }
      }
    } finally {
      ArtUI.progressHide();
    }

    if (!added.length) return;

    let summary = '';
    if (slotId) {
      this.placeIntoSlot(slotId, added);
    } else {
      summary = this.autoLayout(added);
    }

    await this.prunePhotos();
    await ArtStorage.saveCatalog(this.catalog);
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));

    const filled = this.filledSlots.length;
    const head = added.length === 1 ? '한 장을 담았습니다' : `${added.length}장을 담았습니다`;
    ArtUI.toast(`${head}${summary ? ' · ' + summary : ''} · 모두 ${filled}점`);
  },

  /** 빈 칸 하나에 여러 장이 오면 그 칸부터 차례로 채우고 남는 사진은 새 페이지로 넘긴다 */
  placeIntoSlot(slotId, photos) {
    const found = this.findSlot(slotId);
    if (!found) return;

    found.slot.photoId = photos[0].id;
    const rest = photos.slice(1);
    if (!rest.length) {
      this.persist();
      return;
    }

    const newPages = [];
    let cursor = 0;
    while (cursor < rest.length) {
      const pair = rest.slice(cursor, cursor + 2);
      const bothLandscape = pair.length === 2 && pair.every((p) => p.width >= p.height * 1.05);
      const layout = bothLandscape ? 'duo' : 'solo';
      const page = ArtStorage.makePage(layout);
      page.slots.forEach((s, i) => {
        if (rest[cursor + i]) s.photoId = rest[cursor + i].id;
      });
      newPages.push(page);
      cursor += layout === 'duo' ? 2 : 1;
    }

    const index = this.catalog.pages.indexOf(found.page);
    this.catalog.pages.splice(index + 1, 0, ...newPages);
    this.persist();
    ArtUI.toast(`남은 ${rest.length}장은 페이지 ${newPages.length}장으로 이어 담았습니다`);
  },

  /** 사진 묶음을 표지·단독·나란히·전시 벽·엽서로 알아서 배치한다 */
  autoLayout(photos) {
    const hasAnyPhoto = this.filledSlots.length > 0;

    if (!hasAnyPhoto) {
      // 빈 도록이면 처음부터 다시 짠다
      this.catalog.pages = [];
    }

    const target = this.catalog.pages;
    let cursor = 0;
    const counts = { cover: 0, solo: 0, duo: 0, trio: 0, quad: 0, postcard: 0 };

    if (!hasAnyPhoto && photos.length) {
      const cover = ArtStorage.makePage('cover');
      cover.slots[0].photoId = photos[0].id;
      target.push(cover);
      counts.cover += 1;
      cursor = 1;
    }

    const isLandscape = (p) => p.width >= p.height * 1.08;
    const aspect = (p) => (p.height ? p.width / p.height : 1);

    while (cursor < photos.length) {
      const rest = photos.length - cursor;
      const group = photos.slice(cursor, cursor + 4);

      if (rest >= 4 && group.every(isLandscape)) {
        const page = ArtStorage.makePage('quad');
        page.slots.forEach((s, i) => { s.photoId = group[i].id; });
        target.push(page);
        counts.quad += 1;
        cursor += 4;
        continue;
      }

      if (rest >= 3 && group.slice(0, 3).every(isLandscape)) {
        const page = ArtStorage.makePage('trio');
        page.slots.forEach((s, i) => { s.photoId = group[i].id; });
        target.push(page);
        counts.trio += 1;
        cursor += 3;
        continue;
      }

      if (rest >= 2) {
        const [a, b] = group;
        const bothLandscape = isLandscape(a) && isLandscape(b);
        const bothPortrait = !isLandscape(a) && !isLandscape(b) && Math.abs(aspect(a) - aspect(b)) < 0.18;
        if (bothLandscape || bothPortrait) {
          const page = ArtStorage.makePage('duo');
          page.slots.forEach((s, i) => { s.photoId = group[i].id; });
          target.push(page);
          counts.duo += 1;
          cursor += 2;
          continue;
        }
      }

      if (rest === 1 && !isLandscape(group[0]) && aspect(group[0]) > 0.58 && aspect(group[0]) < 0.9) {
        const page = ArtStorage.makePage('postcard');
        page.slots[0].photoId = group[0].id;
        target.push(page);
        counts.postcard += 1;
        cursor += 1;
        continue;
      }

      const page = ArtStorage.makePage('solo');
      page.slots[0].photoId = group[0].id;
      target.push(page);
      counts.solo += 1;
      cursor += 1;
    }

    const parts = [];
    if (counts.cover) parts.push('표지');
    if (counts.solo) parts.push(`단독 ${counts.solo}`);
    if (counts.duo) parts.push(`나란히 ${counts.duo}`);
    if (counts.trio) parts.push(`전시 벽 ${counts.trio}`);
    if (counts.quad) parts.push(`콜라주 ${counts.quad}`);
    if (counts.postcard) parts.push(`엽서 ${counts.postcard}`);
    return parts.join(' · ');
  },

  /* ================= 페이지 조작 ================= */

  setPageLayout(pageId, layout) {
    const page = this.findPage(pageId);
    if (!page || !ArtStorage.LAYOUTS.includes(layout) || page.layout === layout) return;
    const index = this.catalog.pages.indexOf(page);
    const wanted = ArtStorage.LAYOUT_SLOTS[layout] || 1;
    const slots = page.slots.slice(0, wanted);

    while (slots.length < wanted) slots.push(ArtStorage.emptySlot());

    const overflow = page.slots.slice(wanted).filter((s) => s.photoId);
    page.layout = layout;
    page.slots = slots;

    if (overflow.length) {
      const extra = overflow.map((slot) => {
        const p = ArtStorage.makePage('solo');
        p.slots[0].photoId = slot.photoId;
        p.slots[0].title = slot.title;
        p.slots[0].artist = slot.artist;
        p.slots[0].style = slot.style;
        p.slots[0].docent = slot.docent;
        return p;
      });
      this.catalog.pages.splice(index + 1, 0, ...extra);
      ArtUI.toast(`사진 ${overflow.length}장은 다음 페이지로 옮겼습니다`);
    }

    this.persist();
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));
  },

  addPage(layout = 'solo') {
    this.catalog.pages.push(ArtStorage.makePage(layout));
    this.persist();
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));
    const nodes = document.querySelectorAll('#pages .page');
    if (nodes.length) nodes[nodes.length - 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
  },

  movePage(pageId, direction) {
    const index = this.catalog.pages.findIndex((p) => p.id === pageId);
    const next = index + direction;
    if (index < 0 || next < 0 || next >= this.catalog.pages.length) return;
    const [page] = this.catalog.pages.splice(index, 1);
    this.catalog.pages.splice(next, 0, page);
    this.persist();
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));
  },

  async deletePage(pageId) {
    const index = this.catalog.pages.findIndex((p) => p.id === pageId);
    if (index < 0) return;
    const page = this.catalog.pages[index];
    const hasPhoto = page.slots.some((s) => s.photoId);

    if (hasPhoto) {
      const needsConfirm = await ArtUI.confirm({
        title: '이 페이지를 지울까요?',
        desc: '담긴 사진도 함께 지워집니다. 되돌릴 수 없습니다.',
        okText: '지우기',
        danger: true
      });
      if (!needsConfirm) return;
    }

    this.catalog.pages.splice(index, 1);
    if (!this.catalog.pages.length) this.catalog.pages.push(ArtStorage.makePage('cover'));
    await this.prunePhotos();
    this.persist();
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));
  },

  async clearSlot(slotId) {
    const found = this.findSlot(slotId);
    if (!found) return;
    found.slot.photoId = null;
    found.slot.title = '';
    found.slot.artist = '';
    found.slot.style = '';
    found.slot.docent = '';
    await this.prunePhotos();
    this.persist();
    this.render();
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));
  },

  async replaceSlotPhoto(slotId, file) {
    if (!file || !this.catalog) return;
    const found = this.findSlot(slotId);
    if (!found) return;
    try {
      ArtUI.progress('사진 바꾸는 중');
      const optimized = await optimizeImage(file);
      const photo = await ArtStorage.addPhoto({
        catalogId: this.catalog.id,
        full: optimized.dataUrl,
        thumb: optimized.thumbUrl,
        width: optimized.width,
        height: optimized.height
      });
      this.photos.set(photo.id, photo);
      found.slot.photoId = photo.id;
      await this.prunePhotos();
      await ArtStorage.saveCatalog(this.catalog);
      this.render();
      this.openArtworkSheet(slotId);
      document.dispatchEvent(new CustomEvent('artcatalog:changed'));
    } catch (err) {
      ArtUI.toast(err.message || '사진을 바꾸지 못했습니다');
    } finally {
      ArtUI.progressHide();
    }
  },

  async prunePhotos() {
    const used = new Set();
    this.catalog.pages.forEach((p) => p.slots.forEach((s) => { if (s.photoId) used.add(s.photoId); }));
    const orphans = [];
    this.photos.forEach((photo, id) => { if (!used.has(id)) orphans.push(id); });
    for (const id of orphans) {
      this.photos.delete(id);
      try { await ArtStorage.deletePhoto(id); } catch { /* noop */ }
    }
  },

  /* ================= 작품 시트 ================= */

  bindEvents() {
    if (this._bound) return;
    this._bound = true;

    const pages = document.getElementById('pages');

    document.getElementById('studio-title')?.addEventListener('input', (e) => this.setTitle(e.target.value));
    document.getElementById('studio-sub')?.addEventListener('input', (e) => this.setSubtitle(e.target.value));

    pages?.addEventListener('click', (e) => {
      const empty = e.target.closest('.slot-empty');
      if (empty) { this.openSlotSheet(empty.dataset.slot); return; }
      const fill = e.target.closest('.slot-fill');
      if (fill) { this.openArtworkSheet(fill.dataset.slot); return; }
      const tool = e.target.closest('[data-page-tool]');
      if (tool) { this.openPageModal(tool.dataset.pageTool); return; }
    });

    /* --- 작품 시트 --- */
    const sheet = document.getElementById('sheet-artwork');
    const fields = {
      title: document.getElementById('sheet-title'),
      artist: document.getElementById('sheet-artist'),
      style: document.getElementById('sheet-style'),
      docent: document.getElementById('sheet-docent')
    };

    Object.entries(fields).forEach(([key, node]) => {
      if (!node) return;
      node.addEventListener('input', () => {
        const found = this.findSlot(this.activeSlotId);
        if (!found) return;
        found.slot[key] = node.value;
        this.updateCaption(found.slot);
        this.persist();
      });
    });

    document.getElementById('btn-sheet-close')?.addEventListener('click', () => this.closeArtworkSheet());
    sheet?.addEventListener('click', (e) => { if (e.target === sheet) this.closeArtworkSheet(); });

    document.getElementById('btn-sheet-ai')?.addEventListener('click', () => this.fillOne(this.activeSlotId));
    document.getElementById('btn-sheet-clear')?.addEventListener('click', async () => {
      const slotId = this.activeSlotId;
      this.closeArtworkSheet();
      await this.clearSlot(slotId);
      ArtUI.toast('칸을 비웠습니다');
    });

    document.getElementById('btn-sheet-crop')?.addEventListener('click', () => {
      const found = this.findSlot(this.activeSlotId);
      if (!found || !found.slot.photoId) return;
      const photo = this.photos.get(found.slot.photoId);
      if (!photo || !window.ArtCropper) return;
      ArtCropper.open(photo.full, async (result) => {
        try {
          if (!photo.originalFull) {
            await ArtStorage.updatePhoto(photo.id, { originalFull: photo.full, originalThumb: photo.thumb });
          }
          photo.originalFull = photo.originalFull || photo.full;
          photo.originalThumb = photo.originalThumb || photo.thumb;
          photo.full = result.dataUrl;
          photo.thumb = result.thumbUrl;
          photo.width = result.width;
          photo.height = result.height;
          await ArtStorage.updatePhoto(photo.id, {
            full: photo.full, thumb: photo.thumb, width: photo.width, height: photo.height,
            originalFull: photo.originalFull, originalThumb: photo.originalThumb
          });
          this.updateArt(found.slot);
          const thumb = document.getElementById('sheet-thumb');
          if (thumb) thumb.src = photo.full;
          ArtUI.toast('자른 사진을 적용했습니다');
        } catch {
          ArtUI.toast('자른 사진을 저장하지 못했습니다');
        }
      });
    });

    const replaceInput = document.getElementById('replace-input');
    document.getElementById('btn-sheet-replace')?.addEventListener('click', () => replaceInput?.click());
    replaceInput?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file) await this.replaceSlotPhoto(this.activeSlotId, file);
    });

    /* --- 빈 칸 시트 --- */
    const slotSheet = document.getElementById('sheet-slot');
    document.getElementById('btn-slot-close')?.addEventListener('click', () => ArtUI.closeSheet('sheet-slot'));
    slotSheet?.addEventListener('click', (e) => { if (e.target === slotSheet) ArtUI.closeSheet('sheet-slot'); });

    document.getElementById('btn-slot-gallery')?.addEventListener('click', () => {
      ArtUI.closeSheet('sheet-slot');
      document.getElementById('slot-input')?.click();
    });
    document.getElementById('btn-slot-camera')?.addEventListener('click', () => {
      ArtUI.closeSheet('sheet-slot');
      document.getElementById('slot-camera-input')?.click();
    });
    document.getElementById('btn-slot-multi')?.addEventListener('click', () => {
      ArtUI.closeSheet('sheet-slot');
      document.getElementById('add-photos-input')?.click();
    });

    const slotInput = document.getElementById('slot-input');
    slotInput?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file && this.activeSlotId) await this.addFiles([file], { slotId: this.activeSlotId });
    });
    const slotCamera = document.getElementById('slot-camera-input');
    slotCamera?.addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (file && this.activeSlotId) await this.addFiles([file], { slotId: this.activeSlotId });
    });

    /* --- 페이지 모달 --- */
    const pageModal = document.getElementById('modal-page');
    document.getElementById('btn-page-close')?.addEventListener('click', () => ArtUI.closeSheet('modal-page'));
    pageModal?.addEventListener('click', (e) => { if (e.target === pageModal) ArtUI.closeSheet('modal-page'); });

    document.getElementById('tpl-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-tpl]');
      if (!btn || !this.activePageId) return;
      this.setPageLayout(this.activePageId, btn.dataset.tpl);
      ArtUI.closeSheet('modal-page');
    });

    document.getElementById('btn-page-up')?.addEventListener('click', () => {
      this.movePage(this.activePageId, -1);
      ArtUI.closeSheet('modal-page');
    });
    document.getElementById('btn-page-down')?.addEventListener('click', () => {
      this.movePage(this.activePageId, 1);
      ArtUI.closeSheet('modal-page');
    });
    document.getElementById('btn-page-delete')?.addEventListener('click', async () => {
      const id = this.activePageId;
      ArtUI.closeSheet('modal-page');
      await this.deletePage(id);
    });

    /* --- 채우기 중단 --- */
    document.getElementById('btn-fill-cancel')?.addEventListener('click', () => {
      if (this.filling) {
        this.fillCanceled = true;
        ArtUI.progress('멈추는 중…');
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!document.getElementById('sheet-artwork')?.classList.contains('hidden')) this.closeArtworkSheet();
    });
  },

  openSlotSheet(slotId) {
    this.activeSlotId = slotId;
    ArtUI.openSheet('sheet-slot');
  },

  openArtworkSheet(slotId) {
    const found = this.findSlot(slotId);
    if (!found) return;
    this.activeSlotId = slotId;

    const photo = found.slot.photoId ? this.photos.get(found.slot.photoId) : null;
    const thumb = document.getElementById('sheet-thumb');
    if (thumb) {
      thumb.src = photo ? (photo.full || photo.thumb) : '';
      thumb.alt = found.slot.title || '작품';
    }
    document.getElementById('sheet-title').value = found.slot.title || '';
    document.getElementById('sheet-artist').value = found.slot.artist || '';
    document.getElementById('sheet-style').value = found.slot.style || '';
    document.getElementById('sheet-docent').value = found.slot.docent || '';

    const no = document.getElementById('sheet-no');
    if (no) {
      const pageIndex = this.catalog.pages.indexOf(found.page);
      const slotIndex = found.page.slots.indexOf(found.slot);
      no.textContent = `p.${String(pageIndex + 1).padStart(2, '0')} · ${String(slotIndex + 1).padStart(2, '0')}`;
    }

    const status = document.getElementById('sheet-status');
    if (status) status.textContent = '';

    ArtUI.openSheet('sheet-artwork');
  },

  closeArtworkSheet() {
    ArtUI.closeSheet('sheet-artwork');
    this.activeSlotId = null;
    this._flushSave();
  },

  openPageModal(pageId) {
    const page = this.findPage(pageId);
    if (!page) return;
    this.activePageId = pageId;

    const index = this.catalog.pages.indexOf(page);
    const no = document.getElementById('page-modal-no');
    if (no) no.textContent = `페이지 ${String(index + 1).padStart(2, '0')}`;

    const list = document.getElementById('tpl-list');
    const names = {
      cover: '표지', solo: '단독 1컷', duo: '나란히 2컷',
      trio: '전시 벽 3컷', quad: '콜라주 4컷', postcard: '엽서형'
    };
    if (list) {
      list.innerHTML = ArtStorage.LAYOUTS.map((layout) => `
        <button type="button" class="tpl ${page.layout === layout ? 'is-active' : ''}" data-tpl="${layout}">
          <span class="tpl__mini" data-layout="${layout}">
            ${'<span></span>'.repeat(ArtStorage.LAYOUT_SLOTS[layout] + 1)}
          </span>
          <span class="tpl__name">${names[layout]}</span>
        </button>`).join('');
    }

    ArtUI.openSheet('modal-page');
  },

  /* ================= 해설 채우기 ================= */

  async fillOne(slotId) {
    if (!this.catalog) return;
    const found = this.findSlot(slotId);
    if (!found || !found.slot.photoId) {
      ArtUI.toast('사진을 먼저 넣어 주세요');
      return;
    }
    const status = document.getElementById('sheet-status');
    const ok = await this.ensureKeyOrSample();
    if (!ok) return;

    if (!ArtAiDocent.hasApiKey()) {
      const sample = ArtAiDocent.sampleArtwork(this.filledSlots.findIndex((f) => f.slot.id === slotId));
      this.applyToSlot(found.slot, sample);
      if (status) status.textContent = '샘플 해설을 넣었습니다.';
      this.updateCaption(found.slot);
      this.persist();
      return;
    }

    const photo = this.photos.get(found.slot.photoId);
    if (status) status.textContent = '해설을 쓰고 있습니다…';
    const btn = document.getElementById('btn-sheet-ai');
    if (btn) btn.disabled = true;

    try {
      const result = await ArtAiDocent.describeArtwork({
        imageDataUrl: photo.full || photo.thumb,
        catalogTitle: this.catalog.title,
        note: found.slot.title ? `앞서 사용자가 적어 둔 제목: ${found.slot.title}` : ''
      });
      this.applyToSlot(found.slot, result);
      this.updateCaption(found.slot);
      this.persist();
      document.getElementById('sheet-title').value = found.slot.title || '';
      document.getElementById('sheet-artist').value = found.slot.artist || '';
      document.getElementById('sheet-style').value = found.slot.style || '';
      document.getElementById('sheet-docent').value = found.slot.docent || '';
      if (status) status.textContent = '채웠습니다. 문장은 직접 다듬어도 됩니다.';
    } catch (err) {
      if (status) status.textContent = err.message || '해설을 쓰지 못했습니다.';
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  applyToSlot(slot, data) {
    if (!data) return;
    if (data.title || data.suggestedTitle) slot.title = data.title || data.suggestedTitle;
    if (data.artist || data.suggestedArtist) slot.artist = data.artist || data.suggestedArtist;
    if (data.style || data.artStyle) slot.style = data.style || data.artStyle;
    const docent = data.docent || data.docentVoice || '';
    if (docent) slot.docent = docent;
  },

  async ensureKeyOrSample() {
    if (ArtAiDocent.hasApiKey()) return true;
    return await ArtUI.confirm({
      title: 'API 키가 아직 없습니다',
      desc: '샘플 해설로 칸을 채워 볼까요? 사진을 보고 쓰는 해설은 Gemini API 키를 넣으면 됩니다.',
      okText: '샘플로 채우기',
      cancelText: '닫기'
    });
  },

  async fillMissing({ force = false } = {}) {
    if (!this.catalog) return;
    if (this.filling) return;

    const targets = this.filledSlots.filter(({ slot }) => force || !slot.docent);
    if (!targets.length) {
      ArtUI.toast('빈 해설이 없습니다');
      return;
    }

    const proceed = await this.ensureKeyOrSample();
    if (!proceed) return;

    const useSample = !ArtAiDocent.hasApiKey();
    this.filling = true;
    this.fillCanceled = false;

    let done = 0;
    let failed = 0;
    let lastError = '';

    ArtUI.progress(`해설을 쓰는 중 · 0/${targets.length}`);

    for (let i = 0; i < targets.length; i++) {
      if (this.fillCanceled) break;
      const { slot } = targets[i];
      ArtUI.progress(`해설을 쓰는 중 · ${i + 1}/${targets.length}`);

      if (useSample) {
        this.applyToSlot(slot, ArtAiDocent.sampleArtwork(i));
        this.updateCaption(slot);
        done += 1;
        await wait(120);
        continue;
      }

      const photo = this.photos.get(slot.photoId);
      try {
        const result = await ArtAiDocent.describeArtwork({
          imageDataUrl: photo.full || photo.thumb,
          catalogTitle: this.catalog.title,
          note: slot.title ? `앞서 사용자가 적어 둔 제목: ${slot.title}` : ''
        });
        this.applyToSlot(slot, result);
        this.updateCaption(slot);
        done += 1;
      } catch (err) {
        failed += 1;
        lastError = err?.message || '오류';
        if (/키|API_KEY/i.test(lastError) && /올바르지/.test(lastError)) {
          ArtUI.progressHide();
          this.filling = false;
          ArtUI.toast('API 키를 확인해 주세요');
          return;
        }
      }
      await wait(220);
    }

    ArtUI.progressHide();
    this.filling = false;
    await ArtStorage.saveCatalog(this.catalog);
    document.dispatchEvent(new CustomEvent('artcatalog:changed'));

    if (this.fillCanceled) {
      ArtUI.toast(`멈췄습니다 · ${done}칸 채움`);
      this.fillCanceled = false;
      return;
    }
    if (useSample) ArtUI.toast(`샘플 해설로 ${done}칸을 채웠습니다`);
    else if (failed) ArtUI.toast(`${done}칸 채움 · ${failed}칸 실패${lastError ? ` (${lastError})` : ''}`, 4200);
    else ArtUI.toast(`${done}칸의 해설을 채웠습니다`);
  },

  /* ================= 감상 · 인쇄로 넘기기 ================= */

  slideshowItems() {
    return this.filledSlots.map(({ slot, photo }, index) => ({
      index,
      title: slot.title || '',
      artist: slot.artist || '',
      style: slot.style || '',
      docent: slot.docent || '',
      src: photo.full || photo.thumb,
      thumb: photo.thumb || photo.full
    }));
  },

  sheetPages() {
    if (!this.catalog) return [];
    return this.catalog.pages.map((page) => ({
      layout: page.layout,
      html: this.renderPG(page, {
        mode: 'print',
        meta: { title: this.catalog.title, subtitle: this.catalog.subtitle }
      })
    }));
  }
};

/* ================= 이미지 도구 ================= */

function wait(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }

async function loadBitmapFile(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' });
    } catch { /* fall through */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error('이미지를 열 수 없습니다.'));
      img.src = url;
    });
    return img;
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
}

function drawScaled(source, maxDimension, quality) {
  let width = source.width || source.naturalWidth;
  let height = source.height || source.naturalHeight;
  if (!width || !height) throw new Error('이미지를 읽을 수 없습니다.');

  if (width > maxDimension || height > maxDimension) {
    if (width >= height) {
      height = Math.round((height * maxDimension) / width);
      width = maxDimension;
    } else {
      width = Math.round((width * maxDimension) / height);
      height = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return { dataUrl: canvas.toDataURL('image/jpeg', quality), width, height };
}

async function optimizeImage(file, {
  maxDimension = 1200, quality = 0.82, thumbDimension = 400, thumbQuality = 0.72
} = {}) {
  if (!file || !file.type || !file.type.startsWith('image/')) {
    throw new Error('이미지 파일만 넣을 수 있습니다.');
  }
  const source = await loadBitmapFile(file);
  try {
    const full = drawScaled(source, maxDimension, quality);
    const thumb = drawScaled(source, thumbDimension, thumbQuality);
    return { dataUrl: full.dataUrl, thumbUrl: thumb.dataUrl, width: full.width, height: full.height };
  } finally {
    if (source.close) source.close();
  }
}

window.ArtCatalog = ArtCatalog;
