/**
 * ART INSIGHT — 도록 인쇄
 * html2pdf 없이 @media print 로 실제 텍스트를 인쇄한다. A4 도록 / 엽서(A6 100×148mm).
 */

const ArtPrint = {
  size: 'a4',
  catalog: null,
  pages: [],
  _title: '',

  open(catalog, pages) {
    this.catalog = catalog;
    this.pages = Array.isArray(pages) ? pages : [];
    if (!this.pages.length) {
      ArtUI.toast('인쇄할 페이지가 없습니다');
      return;
    }
    this.renderPreview();
    ArtUI.openSheet('modal-print');
  },

  setSize(size) {
    if (size !== 'a4' && size !== 'a6') return;
    this.size = size;
    this.renderPreview();
    document.querySelectorAll('#print-size .segmented__item').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.size === size);
    });
  },

  buildHTML() {
    const title = ArtUI.esc(this.catalog?.title || '도록');
    const total = this.pages.length;
    return this.pages.map((page, index) => `<div class="sheet-page">
      ${page.html}
      <div class="pg__foot"><span>${title}</span><span>${index + 1} / ${total}</span></div>
    </div>`).join('');
  },

  renderPreview() {
    const host = document.getElementById('print-preview');
    if (!host) return;
    host.dataset.size = this.size;
    host.innerHTML = this.buildHTML();
    requestAnimationFrame(() => this.fitPreview());
  },

  fitPreview() {
    const host = document.getElementById('print-preview');
    if (!host) return;
    const availableW = host.clientWidth - 28;
    const availableH = host.clientHeight - 24;
    const mmW = this.size === 'a6' ? 100 : 210;
    const mmH = this.size === 'a6' ? 148 : 297;
    const pxW = (mmW * 96) / 25.4;
    const pxH = (mmH * 96) / 25.4;
    const zoom = Math.min(1, Math.max(0.16, Math.min(availableW / pxW, availableH / pxH)));
    host.querySelectorAll('.sheet-page').forEach((el) => { el.style.zoom = zoom; });
  },

  async run() {
    const sheet = document.getElementById('print-sheet');
    const style = document.getElementById('print-page-style');
    if (!sheet) return;

    const pageRule = this.size === 'a6'
      ? '@page { size: 100mm 148mm; margin: 0; }'
      : '@page { size: A4; margin: 0; }';
    if (style) style.textContent = pageRule + `
      .print-sheet[data-size="${this.size}"] .sheet-page { width: ${this.size === 'a6' ? '100mm' : '210mm'}; height: ${this.size === 'a6' ? '148mm' : '297mm'}; }`;

    sheet.dataset.size = this.size;
    sheet.innerHTML = this.buildHTML();

    const images = Array.from(sheet.querySelectorAll('img'));
    await Promise.all(images.map((img) => new Promise((resolve) => {
      if (img.complete && img.naturalWidth) return resolve();
      img.onload = resolve;
      img.onerror = resolve;
      setTimeout(resolve, 3000);
    })));
    await Promise.all(images.map((img) => (img.decode ? img.decode().catch(() => {}) : Promise.resolve())));

    this._title = document.title;
    document.title = ['ART INSIGHT', this.catalog?.title].filter(Boolean).join(' — ');

    const cleanup = () => {
      document.title = this._title || 'ART INSIGHT — 도록';
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(cleanup, 60000);

    window.print();
  }
};

window.ArtPrint = ArtPrint;
