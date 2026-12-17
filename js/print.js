/**
 * ART INSIGHT — Museum Catalogue Printer
 * html2pdf(약 400KB)를 쓰지 않고 @media print 도록 레이아웃 + window.print()로 인쇄한다.
 * 결과물은 캔버스 이미지가 아닌 실제 텍스트 벡터라 확대해도 선명하다.
 */
const ArtCatalogPrinter = {
  sheet: null,

  init() {
    this.sheet = document.getElementById('print-sheet');
    // afterprint 직후에는 브라우저가 PDF 파일명을 아직 읽고 있을 수 있어 잠시 뒤에 정리한다
    window.addEventListener('afterprint', () => setTimeout(() => this.reset(), 1500));
  },

  async print(artwork) {
    if (!artwork || !this.sheet) return;

    this.sheet.innerHTML = this.build(artwork);
    document.body.classList.add('is-printing');

    // window.print()는 문서 제목을 PDF 파일명으로 쓰기 때문에 도록 제목으로 바꿔 둔다
    this._prevTitle = document.title;
    document.title = ['ART INSIGHT', artwork.artist, artwork.title].filter(Boolean).join(' — ');

    // 이미지 디코딩을 기다려 빈 페이지를 막는다
    const imgs = Array.from(this.sheet.querySelectorAll('img'));
    await Promise.all(imgs.map(img => new Promise(resolve => {
      if (img.complete) return resolve();
      img.onload = resolve;
      img.onerror = resolve;
      setTimeout(resolve, 2500);
    })));
    if (imgs[0] && imgs[0].decode) {
      try { await imgs[0].decode(); } catch { /* noop */ }
    }
    await new Promise(r => setTimeout(r, 80));

    window.print();

    // afterprint가 오지 않는 브라우저를 위한 안전장치 (화면에는 영향 없음)
    setTimeout(() => this.reset(), 60000);
  },

  reset() {
    document.body.classList.remove('is-printing');
    if (this.sheet) this.sheet.innerHTML = '';
    if (this._prevTitle) {
      document.title = this._prevTitle;
      this._prevTitle = '';
    }
  },

  build(artwork) {
    const esc = escapeHtml;
    const r = artwork.analysisReport || null;
    const rating = Number(artwork.rating) || 0;
    const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
    const no = artwork.id ? String(artwork.id).padStart(4, '0') : '0001';

    const block = (label, body, modifier = '') => body
      ? `<section class="sheet__block">
           <h2 class="sheet__label">${esc(label)}</h2>
           <div class="${modifier}">${body}</div>
         </section>`
      : '';

    const paragraph = (text) => text ? `<p>${esc(text)}</p>` : '';

    const historical = r?.artHistoricalContext
      ? `${(r.artHistoricalContext.movements || []).length
            ? `<p style="font-size:7.4pt;color:#6E6A63;letter-spacing:.04em">${esc(r.artHistoricalContext.movements.join(' · '))}</p>`
            : ''}
         ${paragraph(r.artHistoricalContext.narrative)}`
      : '';

    const formal = r?.formalElements
      ? `<div class="sheet__cols">
           <div>
             ${paragraph('색채 · ' + (r.formalElements.color || ''))}
             ${paragraph('구도 · ' + (r.formalElements.composition || ''))}
             ${paragraph('형태 · ' + (r.formalElements.form || ''))}
           </div>
           <div>
             ${paragraph('붓질 · ' + (r.formalElements.brushworkAndTexture || ''))}
             ${paragraph('빛과 명암 · ' + (r.formalElements.lightAndShadow || ''))}
           </div>
         </div>`
      : '';

    const artists = Array.isArray(r?.similarArtists) && r.similarArtists.length
      ? `<div class="sheet__artists">
           ${r.similarArtists.slice(0, 3).map(a => `
             <div class="sheet__artist-card">
               <b>${esc(a.name || '')}</b><br />
               <span style="color:#6E6A63">${esc(a.artisticStyle || '')}</span><br />
               ${esc(a.similarities || '')}<br />
               <span style="color:#6E6A63">대표작 · ${esc(a.keyWork || '')}</span>
             </div>`).join('')}
         </div>`
      : '';

    const interpretation = r?.interpretation
      ? `${paragraph(r.interpretation.symbolsAndThemes)}
         ${paragraph(r.interpretation.multiplePerspectives)}`
      : '';

    const compare = r?.authorIntentVsAiPerspective?.hasAuthorNote
      ? `${paragraph('작가의 의도 · ' + (r.authorIntentVsAiPerspective.authorIntent || ''))}
         ${paragraph('AI의 관찰 · ' + (r.authorIntentVsAiPerspective.aiObservation || ''))}
         ${paragraph(r.authorIntentVsAiPerspective.comparativeAnalysis)}`
      : '';

    const guide = r?.appreciationGuide
      ? `<div class="sheet__cols">
           <div>
             <h2 class="sheet__label" style="border:0;margin:0 0 2pt">주목할 지점</h2>
             ${(r.appreciationGuide.focusPoints || []).map(t => `<p>· ${esc(t)}</p>`).join('')}
           </div>
           <div>
             <h2 class="sheet__label" style="border:0;margin:0 0 2pt">스스로에게 던지는 질문</h2>
             ${(r.appreciationGuide.reflectiveQuestions || []).map(t => `<p>· ${esc(t)}</p>`).join('')}
           </div>
         </div>`
      : '';

    return `
      <div class="sheet">
        <div class="sheet__head">
          <div>
            <span class="sheet__brand">ART INSIGHT</span>
            <span class="sheet__kicker">Exhibition Curatorial Catalogue</span>
          </div>
          <span class="sheet__no">Cat. No. ${esc(no)}</span>
        </div>

        <figure class="sheet__figure">
          <img src="${artwork.image || artwork.thumb || ''}" alt="${esc(artwork.title || '작품')}" />
        </figure>

        <p class="sheet__artist">${esc(artwork.artist || '작가 미상')}</p>
        <h1>${esc(artwork.title || '제목 미상')}</h1>

        <div class="sheet__meta">
          <span><b>관람 장소</b> ${esc(artwork.location || '기록 없음')}</span>
          <span><b>관람 일자</b> ${esc(artwork.viewDate || '기록 없음')}</span>
          ${rating ? `<span><b>개인 평점</b> <span style="color:#5C1D24;letter-spacing:1pt">${stars}</span></span>` : ''}
        </div>

        ${artwork.notes ? block('Curator’s Reflection', `<div class="sheet__quote">${paragraph(artwork.notes)}</div>`) : ''}
        ${r?.docentVoice ? block('Docent’s Voice', `<div class="sheet__quote">${paragraph(r.docentVoice)}</div>`) : ''}
        ${r?.viewingPoint ? block('Viewing Point', `<div class="sheet__quote sheet__quote--brass">${paragraph(r.viewingPoint)}</div>`) : ''}
        ${block('Art Historical Context', historical)}
        ${block('Formal Elements', formal)}
        ${block('Kindred Artists', artists)}
        ${block('Symbols & Interpretation', interpretation)}
        ${block('Author’s Intent × AI’s Gaze', compare)}
        ${block('Appreciation Guide', guide)}

        <div class="sheet__foot">
          <span>ART INSIGHT — See beyond the canvas</span>
          <span>Printed ${new Date().getFullYear()}</span>
        </div>
      </div>`;
  }
};

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

window.ArtCatalogPrinter = ArtCatalogPrinter;
