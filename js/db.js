/**
 * ART INSIGHT — IndexedDB Storage Layer (Dexie)
 * v3: 썸네일(thumb) 필드를 추가하되, 예전 기록(image만 있는 항목)도 그대로 읽는다.
 */

const DB_NAME = 'ArtInsightDB';
const ARTWORKS_SCHEMA = {
  artworks: '++id, title, artist, location, viewDate, rating, createdAt, updatedAt'
};

const db = new Dexie(DB_NAME);
// v2로 저장된 기존 보관함을 잃지 않도록 두 버전을 모두 선언한다 (스키마는 동일, 레코드에 thumb만 추가)
db.version(2).stores(ARTWORKS_SCHEMA);
db.version(3).stores(ARTWORKS_SCHEMA);

const ArtStorage = {
  // 전체 조회 (레코드 원본 — 상세/백업용)
  async getAllArtworks() {
    return await db.artworks.orderBy('createdAt').reverse().toArray();
  },

  async getArtworkById(id) {
    return await db.artworks.get(Number(id));
  },

  // 목록용 경량 레코드: Base64 원본 이미지를 메모리에 올리지 않고 썸네일만 넘긴다
  async listArtworks({ keyword = '', rating = 0, sort = 'latest' } = {}) {
    const rows = await db.artworks.toArray();
    const q = keyword.trim().toLowerCase();

    let items = rows.map(toLightRecord);

    if (q) items = items.filter(item => item.searchIndex.includes(q));
    if (rating > 0) items = items.filter(item => (item.rating || 0) >= rating);

    const time = (v) => {
      const t = new Date(v || 0).getTime();
      return Number.isFinite(t) ? t : 0;
    };

    if (sort === 'rating') {
      items.sort((a, b) => (b.rating - a.rating) || (time(b.viewDate) - time(a.viewDate)));
    } else if (sort === 'date') {
      items.sort((a, b) => time(b.viewDate) - time(a.viewDate));
    } else {
      items.sort((a, b) => time(b.createdAt) - time(a.createdAt));
    }
    return items;
  },

  // 새 작품 + AI 리포트 등록
  async addArtwork(artworkData) {
    const now = new Date().toISOString();
    const image = artworkData.image || '';
    const entry = {
      title: (artworkData.title && artworkData.title.trim()) || '제목 미상 (Untitled)',
      artist: (artworkData.artist && artworkData.artist.trim()) || '작가 미상 (Unknown)',
      location: artworkData.location || '',
      viewDate: artworkData.viewDate || todayISO(),
      rating: Number(artworkData.rating) || 0,
      notes: artworkData.notes || '',
      image,
      thumb: artworkData.thumb || image,
      labelImage: artworkData.labelImage || null,
      authorNotes: artworkData.authorNotes || '',
      analysisReport: artworkData.analysisReport || null,
      tags: artworkData.tags || [],
      createdAt: artworkData.createdAt || now,
      updatedAt: now
    };
    const id = await db.artworks.add(entry);
    return { ...entry, id };
  },

  async updateArtwork(id, updatedFields) {
    const payload = { ...updatedFields, updatedAt: new Date().toISOString() };
    if (payload.title !== undefined) payload.title = payload.title.trim() || '제목 미상 (Untitled)';
    if (payload.artist !== undefined) payload.artist = payload.artist.trim() || '작가 미상 (Unknown)';
    if (payload.rating !== undefined) payload.rating = Number(payload.rating) || 0;
    await db.artworks.update(Number(id), payload);
    return await this.getArtworkById(id);
  },

  async deleteArtwork(id) {
    return await db.artworks.delete(Number(id));
  },

  // 전체 백업 (JSON 다운로드)
  async exportBackup() {
    const all = await db.artworks.toArray();
    const dataStr = JSON.stringify({
      app: 'ART INSIGHT',
      version: '4.0',
      exportedAt: new Date().toISOString(),
      artworksCount: all.length,
      artworks: all
    }, null, 2);

    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `art_insight_backup_${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return all.length;
  },

  // 백업 복원
  async importBackup(jsonString) {
    const data = JSON.parse(jsonString);
    if (!data || !Array.isArray(data.artworks)) {
      throw new Error('ART INSIGHT 백업 파일 형식이 아닙니다.');
    }

    let added = 0;
    for (const item of data.artworks) {
      const { id, ...rest } = item;
      const record = {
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
        createdAt: rest.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      await db.artworks.add(record);
      added++;
    }
    return added;
  }
};

/* ---------------- helpers ---------------- */

function todayISO() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLightRecord(item) {
  const r = item.analysisReport || null;
  const movements = Array.isArray(r?.artHistoricalContext?.movements)
    ? r.artHistoricalContext.movements.join(' ')
    : '';

  return {
    id: item.id,
    title: item.title || '',
    artist: item.artist || '',
    location: item.location || '',
    viewDate: item.viewDate || '',
    rating: Number(item.rating) || 0,
    createdAt: item.createdAt || '',
    notes: item.notes || '',
    thumb: item.thumb || item.image || '',
    hasReport: Boolean(r),
    docentVoice: r?.docentVoice || r?.firstImpression || '',
    searchIndex: [
      item.title, item.artist, item.location, item.notes,
      r?.artStyle, r?.docentVoice, r?.viewingPoint, movements,
      r?.artHistoricalContext?.narrative,
      r?.interpretation?.symbolsAndThemes,
      r?.interpretation?.multiplePerspectives
    ].filter(Boolean).join(' ').toLowerCase()
  };
}

window.ArtStorage = ArtStorage;
