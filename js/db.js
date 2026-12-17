/**
 * ART INSIGHT — Storage Layer (Dexie / IndexedDB)
 *
 * · v4: catalogs(도록) · photos(사진) 테이블을 새로 더한다.
 *   예전 artworks(작품) 테이블은 스키마를 그대로 두고 건드리지 않으므로
 *   기존에 저장해 둔 기록이 있어도 열 때 오류가 나지 않는다.
 * · 사진은 카탈로그 레코드가 아니라 photos 테이블에 따로 담는다.
 *   → 페이지를 고칠 때 큰 Base64를 다시 쓰지 않는다.
 */

const DB_NAME = 'ArtInsightDB';
const ARTWORKS_SCHEMA = {
  artworks: '++id, title, artist, location, viewDate, rating, createdAt, updatedAt'
};

const db = new Dexie(DB_NAME);
db.version(2).stores(ARTWORKS_SCHEMA);
db.version(3).stores(ARTWORKS_SCHEMA);
db.version(4).stores({
  ...ARTWORKS_SCHEMA,
  catalogs: '++id, createdAt, updatedAt',
  photos: '++id, catalogId, createdAt'
});

const LAYOUTS = ['cover', 'solo', 'duo', 'trio', 'quad', 'postcard'];
const LAYOUT_SLOTS = { cover: 1, solo: 1, duo: 2, trio: 3, quad: 4, postcard: 1 };

let uidSeed = 0;
function uid(prefix = 's') {
  uidSeed += 1;
  return `${prefix}${Date.now().toString(36)}${uidSeed.toString(36)}`;
}

function nowISO() { return new Date().toISOString(); }

function emptySlot() {
  return { id: uid('sl'), photoId: null, title: '', artist: '', style: '', docent: '' };
}

function makePage(layout = 'solo') {
  const count = LAYOUT_SLOTS[layout] || 1;
  return {
    id: uid('pg'),
    layout: LAYOUTS.includes(layout) ? layout : 'solo',
    slots: Array.from({ length: count }, emptySlot)
  };
}

const ArtStorage = {
  uid,
  LAYOUTS,
  LAYOUT_SLOTS,
  makePage,
  emptySlot,

  /* ---------------- 도록 ---------------- */

  async listCatalogs() {
    const rows = await db.catalogs.toArray();
    const items = rows.map((c) => {
      const pages = Array.isArray(c.pages) ? c.pages : [];
      const slots = pages.flatMap((p) => p.slots || []);
      const filled = slots.filter((s) => s.photoId);
      const coverSlot = (pages[0]?.slots || []).find((s) => s.photoId) || filled[0] || null;
      return {
        id: c.id,
        title: c.title || '',
        subtitle: c.subtitle || '',
        pageCount: pages.length,
        artworkCount: filled.length,
        coverPhotoId: coverSlot ? coverSlot.photoId : null,
        updatedAt: c.updatedAt || c.createdAt || '',
        createdAt: c.createdAt || ''
      };
    });
    items.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return items;
  },

  async getCatalog(id) {
    const catalog = await db.catalogs.get(Number(id));
    if (!catalog) return null;
    if (!Array.isArray(catalog.pages)) catalog.pages = [];
    return catalog;
  },

  async createCatalog({ title = '', subtitle = '', pages = null } = {}) {
    const now = nowISO();
    const record = {
      title,
      subtitle,
      pages: pages || [makePage('cover'), makePage('solo')],
      createdAt: now,
      updatedAt: now
    };
    const id = await db.catalogs.add(record);
    return { ...record, id };
  },

  async saveCatalog(catalog) {
    if (!catalog || !catalog.id) return;
    const payload = {
      title: catalog.title || '',
      subtitle: catalog.subtitle || '',
      pages: catalog.pages || [],
      updatedAt: nowISO()
    };
    if (catalog.migrated) payload.migrated = true;
    await db.catalogs.update(Number(catalog.id), payload);
    catalog.updatedAt = payload.updatedAt;
  },

  async renameCatalog(id, title, subtitle) {
    const payload = { updatedAt: nowISO() };
    if (title !== undefined) payload.title = title;
    if (subtitle !== undefined) payload.subtitle = subtitle;
    await db.catalogs.update(Number(id), payload);
  },

  async deleteCatalog(id) {
    const catalogId = Number(id);
    await db.transaction('rw', db.catalogs, db.photos, async () => {
      await db.photos.where('catalogId').equals(catalogId).delete();
      await db.catalogs.delete(catalogId);
    });
  },

  /* ---------------- 사진 ---------------- */

  async addPhoto({ catalogId, full, thumb, width = 0, height = 0 }) {
    const record = {
      catalogId: Number(catalogId),
      full: full || '',
      thumb: thumb || full || '',
      width: Number(width) || 0,
      height: Number(height) || 0,
      createdAt: nowISO()
    };
    const id = await db.photos.add(record);
    return { ...record, id };
  },

  async getPhoto(id) {
    return await db.photos.get(Number(id));
  },

  async getPhotosByCatalog(catalogId) {
    return await db.photos.where('catalogId').equals(Number(catalogId)).toArray();
  },

  async getPhotosByIds(ids) {
    const clean = (ids || []).filter((v) => v !== null && v !== undefined).map(Number);
    if (!clean.length) return [];
    return await db.photos.bulkGet(clean);
  },

  async updatePhoto(id, patch) {
    await db.photos.update(Number(id), patch);
  },

  async deletePhoto(id) {
    await db.photos.delete(Number(id));
  },

  /* ---------------- 예전 작품 기록 ---------------- */

  async getAllArtworks() {
    return await db.artworks.orderBy('createdAt').reverse().toArray();
  },

  async countArtworks() {
    return await db.artworks.count();
  },

  /**
   * 예전 버전에서 저장한 작품이 있고 도록이 하나도 없으면,
   * 그 기록을 '지난 작품' 도록 한 권으로 옮겨 보이게 한다. (원본 artworks 는 그대로 둔다)
   */
  async migrateLegacyArtworks() {
    const catalogCount = await db.catalogs.count();
    if (catalogCount > 0) return null;

    const artworks = await db.artworks.orderBy('createdAt').toArray();
    if (!artworks.length) return null;

    const now = nowISO();
    const pages = [makePage('cover')];
    const first = pages[0].slots[0];

    const photos = [];
    for (const art of artworks) {
      const full = art.image || '';
      if (!full) continue;
      photos.push({
        catalogId: 0,
        full,
        thumb: art.thumb || full,
        width: 0,
        height: 0,
        createdAt: art.createdAt || now,
        _legacy: { title: art.title || '', artist: art.artist || '', viewDate: art.viewDate || '' }
      });
    }
    if (!photos.length) return null;

    const catalogId = await db.catalogs.add({
      title: '지난 작품',
      subtitle: '이전 버전에 담아 둔 기록',
      pages: [],
      createdAt: now,
      updatedAt: now,
      migrated: true
    });

    const ids = [];
    for (const p of photos) {
      const { _legacy, ...rest } = p;
      ids.push({ id: await db.photos.add({ ...rest, catalogId }), legacy: _legacy });
    }

    first.photoId = ids[0].id;
    first.title = ids[0].legacy.title;
    first.artist = ids[0].legacy.artist;

    for (let i = 1; i < ids.length; i++) {
      const page = makePage('solo');
      page.slots[0].photoId = ids[i].id;
      page.slots[0].title = ids[i].legacy.title;
      page.slots[0].artist = ids[i].legacy.artist;
      pages.push(page);
    }

    await db.catalogs.update(catalogId, { pages });
    return catalogId;
  },

  /* ---------------- 백업 ---------------- */

  async exportBackup() {
    const [catalogs, photos, artworks] = await Promise.all([
      db.catalogs.toArray(),
      db.photos.toArray(),
      db.artworks.toArray()
    ]);

    const payload = {
      app: 'ART INSIGHT',
      version: '5.0',
      kind: 'catalog-backup',
      exportedAt: nowISO(),
      catalogs,
      photos,
      artworks
    };

    const dataStr = JSON.stringify(payload);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `art-insight-도록-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    return { catalogs: catalogs.length, photos: photos.length, artworks: artworks.length };
  },

  async importBackup(jsonString) {
    const data = JSON.parse(jsonString);
    if (!data || typeof data !== 'object') {
      throw new Error('ART INSIGHT 백업 파일이 아닙니다.');
    }

    // 1) 도록 백업 (v5)
    if (Array.isArray(data.catalogs)) {
      const photoMap = new Map();
      const addedPhotos = [];

      for (const photo of data.photos || []) {
        if (!photo || !photo.full) continue;
        const { id, ...rest } = photo;
        const newId = await db.photos.add({
          catalogId: 0,
          full: rest.full,
          thumb: rest.thumb || rest.full,
          width: Number(rest.width) || 0,
          height: Number(rest.height) || 0,
          createdAt: rest.createdAt || nowISO()
        });
        photoMap.set(String(id), newId);
        addedPhotos.push(newId);
      }

      let catalogsAdded = 0;
      let firstCatalogId = null;
      for (const catalog of data.catalogs) {
        const pages = (catalog.pages || []).map((page) => ({
          id: uid('pg'),
          layout: LAYOUTS.includes(page.layout) ? page.layout : 'solo',
          slots: (page.slots || []).map((slot) => ({
            id: uid('sl'),
            photoId: slot.photoId != null ? (photoMap.get(String(slot.photoId)) ?? null) : null,
            title: slot.title || '',
            artist: slot.artist || '',
            style: slot.style || '',
            docent: slot.docent || ''
          }))
        }));

        const newCatalogId = await db.catalogs.add({
          title: catalog.title || '',
          subtitle: catalog.subtitle || '',
          pages,
          createdAt: catalog.createdAt || nowISO(),
          updatedAt: nowISO()
        });

        if (firstCatalogId === null) firstCatalogId = newCatalogId;
        catalogsAdded += 1;
      }

      // 가져온 사진을 첫 도록에 연결하고, 연결되지 않은 사진은 정리한다
      for (const pid of addedPhotos) {
        const p = await db.photos.get(pid);
        if (!p) continue;
        if (firstCatalogId !== null && p.catalogId === 0) await db.photos.update(pid, { catalogId: firstCatalogId });
        else if (p.catalogId === 0) await db.photos.delete(pid);
      }

      return { catalogs: catalogsAdded, photos: photoMap.size };
    }

    // 2) 예전 작품 백업 (v4)
    if (Array.isArray(data.artworks)) {
      let added = 0;
      for (const item of data.artworks) {
        const { id, ...rest } = item;
        await db.artworks.add({
          title: rest.title || '제목 미상 (Untitled)',
          artist: rest.artist || '작가 미상 (Unknown)',
          location: rest.location || '',
          viewDate: rest.viewDate || '',
          rating: Number(rest.rating) || 0,
          notes: rest.notes || '',
          image: rest.image || '',
          thumb: rest.thumb || rest.image || '',
          labelImage: rest.labelImage || null,
          authorNotes: rest.authorNotes || '',
          analysisReport: rest.analysisReport || null,
          tags: rest.tags || [],
          createdAt: rest.createdAt || nowISO(),
          updatedAt: nowISO()
        });
        added += 1;
      }
      return { artworks: added };
    }

    throw new Error('ART INSIGHT 백업 파일 형식이 아닙니다.');
  }
};

/* ---------------- helpers ---------------- */

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

window.ArtStorage = ArtStorage;
