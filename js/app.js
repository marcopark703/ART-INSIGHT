/**
 * ART INSIGHT — Core Application Controller (v4)
 * 2단계 도슨트: 퀵 도슨트 → 심층 평론, 그리고 개인 아카이브
 */
document.addEventListener('DOMContentLoaded', () => {
  const state = {
    currentTab: 'analysis',
    mainImageDataUrl: null,
    mainThumbUrl: null,
    labelImageDataUrl: null,
    currentAnalysisResult: null,
    deepDocentResult: null,
    isDeepLoading: false,
    saveRating: 5,
    editRating: 5,
    artworks: [],
    selectedArtwork: null,
    currentSavedId: null,
    searchKeyword: '',
    ratingFilter: 0,
    sortBy: 'latest'
  };

  const el = (id) => document.getElementById(id);

  const elements = {
    // nav
    navAnalysis: el('nav-analysis'),
    navArchive: el('nav-archive'),
    navAnalysisMobile: el('nav-analysis-mobile'),
    navArchiveMobile: el('nav-archive-mobile'),
    viewAnalysis: el('view-analysis'),
    viewArchive: el('view-archive'),

    // api settings
    btnOpenApiKey: el('btn-open-api-key'),
    btnOpenApiKeyMobile: el('btn-open-api-key-mobile'),
    btnBannerOpenApiKey: el('btn-banner-open-api-key'),
    modalApiKey: el('modal-api-key'),
    btnCloseApiKey: el('btn-close-api-key'),
    btnCancelApiKey: el('btn-cancel-api-key'),
    inputGeminiApiKey: el('input-gemini-api-key'),
    selectGeminiModel: el('select-gemini-model'),
    inputCustomGeminiModel: el('input-custom-gemini-model'),
    btnTestApiConnection: el('btn-test-api-connection'),
    apiTestResultBox: el('api-test-result-box'),
    btnSaveApiKey: el('btn-save-api-key'),
    btnDeleteApiKey: el('btn-delete-api-key'),
    apiStatusDot: el('api-status-dot'),
    apiStatusLabel: el('api-status-label'),
    bannerApiKeyWarning: el('banner-api-key-warning'),

    // error help
    modalErrorHelp: el('modal-error-help'),
    errorHelpTitle: el('error-help-title'),
    errorHelpDesc: el('error-help-desc'),
    btnActionOpenApiFromError: el('btn-action-open-api-from-error'),
    btnActionTryDemo: el('btn-action-try-demo'),
    btnCloseErrorHelp: el('btn-close-error-help'),

    // upload
    analysisInputContainer: el('analysis-input-container'),
    analysisCameraInput: el('analysis-camera-input'),
    analysisGalleryInput: el('analysis-gallery-input'),
    analysisDropzoneWrapper: el('analysis-dropzone-wrapper'),
    analysisDropzone: el('analysis-dropzone'),
    analysisMainPreviewBox: el('analysis-main-preview-box'),
    analysisMainPreviewImg: el('analysis-main-preview-img'),
    compressionInfoText: el('compression-info-text'),
    analysisCompressionBadge: el('analysis-compression-badge'),
    btnRemoveMainImg: el('btn-remove-main-img'),
    analysisAuthorNotes: el('analysis-author-notes'),
    analysisLabelImageInput: el('analysis-label-image-input'),
    labelImageStatus: el('label-image-status'),
    btnRemoveLabelImg: el('btn-remove-label-img'),
    btnStartAnalysis: el('btn-start-analysis'),

    // loading
    analysisLoading: el('analysis-loading'),
    loadingStageText: el('loading-stage-text'),

    // result
    analysisResultView: el('analysis-result-view'),
    btnResultReset: el('btn-result-reset'),
    resultDisplayImage: el('result-display-image'),
    resultDisplayTitle: el('result-display-title'),
    resultDisplayArtist: el('result-display-artist'),
    resultQuickArtstyle: el('result-quick-artstyle'),
    resultQuickVoice: el('result-quick-voice'),
    resultQuickPoint: el('result-quick-point'),
    btnQuickNextPhoto: el('btn-quick-next-photo'),
    btnQuickSaveScroll: el('btn-quick-save-scroll'),
    btnToggleDeepAnalysis: el('btn-toggle-deep-analysis'),
    btnToggleDeepText: el('btn-toggle-deep-text'),

    // deep report
    deepAnalysisSection: el('deep-analysis-section'),
    btnResultExportPdf: el('btn-result-export-pdf'),
    resultMovementsTags: el('result-movements-tags'),
    resultHistoricalNarrative: el('result-historical-narrative'),
    resultFormalColor: el('result-formal-color'),
    resultFormalComposition: el('result-formal-composition'),
    resultFormalForm: el('result-formal-form'),
    resultFormalTexture: el('result-formal-texture'),
    resultFormalLight: el('result-formal-light'),
    resultSimilarArtistsContainer: el('result-similar-artists-container'),
    resultInterpSymbols: el('result-interp-symbols'),
    resultInterpPerspectives: el('result-interp-perspectives'),
    resultAuthorVsAi: el('result-author-vs-ai'),
    resultGuideFocus: el('result-guide-focus'),
    resultGuideQuestions: el('result-guide-questions'),

    // save form
    archiveSaveSection: el('archive-save-section'),
    archiveSaveTitle: el('archive-save-title'),
    archiveSaveArtist: el('archive-save-artist'),
    archiveSaveLocation: el('archive-save-location'),
    archiveSaveDate: el('archive-save-date'),
    saveStarRating: el('save-star-rating'),
    archiveSaveNotes: el('archive-save-notes'),
    btnConfirmSaveArchive: el('btn-confirm-save-archive'),

    // archive
    archiveGrid: el('archive-grid'),
    emptyState: el('empty-state'),
    searchInput: el('search-input'),
    ratingFilterSelect: el('rating-filter'),
    sortSelect: el('sort-select'),
    totalCountBadge: el('total-count-badge'),
    btnBackupExport: el('btn-backup-export'),
    inputBackupImport: el('input-backup-import'),

    // detail
    modalDetail: el('modal-detail'),
    btnCloseDetail: el('btn-close-detail'),
    btnDetailExportPdf: el('btn-detail-export-pdf'),
    btnDetailEdit: el('btn-detail-edit'),
    btnDetailDelete: el('btn-detail-delete'),
    detailBodyContainer: el('detail-body-container'),

    // edit
    modalEditArtwork: el('modal-edit-artwork'),
    btnCloseEditArtwork: el('btn-close-edit-artwork'),
    btnCancelEditArtwork: el('btn-cancel-edit-artwork'),
    btnSaveEditArtwork: el('btn-save-edit-artwork'),
    editArtworkTitle: el('edit-artwork-title'),
    editArtworkArtist: el('edit-artwork-artist'),
    editArtworkLocation: el('edit-artwork-location'),
    editArtworkDate: el('edit-artwork-date'),
    editStarRating: el('edit-star-rating'),
    editArtworkNotes: el('edit-artwork-notes'),

    toastHost: el('toast-host')
  };

  /* =================== 공통 유틸 =================== */

  function icon(name) {
    return `<svg class="ic" aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function todayISO() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function showToast(message, type = 'ok') {
    if (!elements.toastHost) return;
    const node = document.createElement('div');
    node.className = `toast toast--${type}`;
    node.textContent = message;
    elements.toastHost.appendChild(node);
    setTimeout(() => {
      node.classList.add('is-out');
      setTimeout(() => node.remove(), 260);
    }, 2600);
  }

  function openModal(modal) {
    if (!modal) return;
    modal.classList.remove('hidden');
    document.body.classList.add('no-scroll');
  }

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.add('hidden');
    if (!document.querySelector('.modal-overlay:not(.hidden)')) {
      document.body.classList.remove('no-scroll');
    }
  }

  /* =================== 초기화 =================== */

  async function init() {
    if (el('footer-year')) el('footer-year').textContent = String(new Date().getFullYear());

    updateApiKeyStatusUI();
    setupStarRating(elements.saveStarRating, (r) => { state.saveRating = r; });
    updateStarUI(elements.saveStarRating, state.saveRating);

    if (elements.archiveSaveDate && !elements.archiveSaveDate.value) {
      elements.archiveSaveDate.value = todayISO();
    }

    if (window.ArtCatalogPrinter) window.ArtCatalogPrinter.init();

    setupEventListeners();
    await loadArchive();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {});
    });
  }

  /* =================== 탭 =================== */

  function switchTab(tab) {
    state.currentTab = tab;
    const isAnalysis = tab === 'analysis';

    elements.viewAnalysis.classList.toggle('hidden', !isAnalysis);
    elements.viewArchive.classList.toggle('hidden', isAnalysis);

    elements.navAnalysis.classList.toggle('is-active', isAnalysis);
    elements.navArchive.classList.toggle('is-active', !isAnalysis);
    elements.navAnalysisMobile.classList.toggle('is-active', isAnalysis);
    elements.navArchiveMobile.classList.toggle('is-active', !isAnalysis);

    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!isAnalysis) loadArchive();
  }

  /* =================== API 키 상태 =================== */

  function updateApiKeyStatusUI() {
    const hasKey = ArtAiDocent.hasApiKey();
    elements.apiStatusDot.classList.toggle('is-live', hasKey);
    elements.apiStatusDot.classList.toggle('is-warn', !hasKey);
    if (elements.apiStatusLabel) {
      elements.apiStatusLabel.textContent = hasKey ? 'AI 연결됨' : 'AI 모델 설정';
    }
    elements.bannerApiKeyWarning.classList.toggle('hidden', hasKey);
  }

  /* =================== 이미지 최적화 =================== */

  async function loadBitmap(file) {
    if (typeof createImageBitmap === 'function') {
      try {
        return await createImageBitmap(file, { imageOrientation: 'from-image' });
      } catch { /* fall through */ }
    }
    // 폴백: <img> 디코딩 (EXIF 회전은 브라우저가 처리)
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

  function drawToDataUrl(source, maxDimension, quality) {
    const sw = source.width || source.naturalWidth;
    const sh = source.height || source.naturalHeight;
    let width = sw;
    let height = sh;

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
    return canvas.toDataURL('image/jpeg', quality);
  }

  function dataUrlBytes(dataUrl) {
    const i = dataUrl.indexOf(',');
    return Math.round(((dataUrl.length - i - 1) * 3) / 4);
  }

  /**
   * 원본 → AI 전송/보관용 1200px JPEG + 아카이브 그리드용 400px 썸네일을 한 번에 만든다.
   */
  async function optimizeImage(file, { maxDimension = 1200, quality = 0.82, thumbDimension = 400, thumbQuality = 0.72 } = {}) {
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('이미지 파일(JPG · PNG 등)만 등록할 수 있습니다.');
    }

    const source = await loadBitmap(file);
    try {
      const dataUrl = drawToDataUrl(source, maxDimension, quality);
      const thumbUrl = drawToDataUrl(source, thumbDimension, thumbQuality);

      const originalBytes = file.size;
      const compressedBytes = dataUrlBytes(dataUrl);
      const savedPct = originalBytes > 0
        ? Math.max(0, Math.round((1 - compressedBytes / originalBytes) * 100))
        : 0;

      return {
        dataUrl,
        thumbUrl,
        stats: {
          origMb: (originalBytes / (1024 * 1024)).toFixed(1),
          compKb: Math.round(compressedBytes / 1024),
          savedPct
        }
      };
    } finally {
      if (source.close) source.close();
    }
  }

  async function handleMainArtworkFile(file) {
    if (!file) return;
    try {
      if (elements.compressionInfoText) elements.compressionInfoText.textContent = '사진을 최적화하는 중…';

      const result = await optimizeImage(file);
      state.mainImageDataUrl = result.dataUrl;
      state.mainThumbUrl = result.thumbUrl;
      state.currentSavedId = null;

      elements.analysisMainPreviewImg.src = result.dataUrl;
      elements.analysisDropzoneWrapper.classList.add('hidden');
      elements.analysisMainPreviewBox.classList.remove('hidden');

      if (elements.compressionInfoText) {
        elements.compressionInfoText.textContent =
          `${result.stats.origMb}MB → ${result.stats.compKb}KB · ${result.stats.savedPct}% 절약`;
      }
    } catch (err) {
      showToast(err.message, 'err');
    }
  }

  /* =================== 별점 =================== */

  function setupStarRating(container, onSelect) {
    if (!container) return;
    container.innerHTML = [1, 2, 3, 4, 5]
      .map(v => `<button type="button" class="star-btn" data-value="${v}" aria-label="${v}점">★</button>`)
      .join('');

    container.querySelectorAll('.star-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const val = Number(btn.dataset.value);
        onSelect(val);
        updateStarUI(container, val);
      });
    });
  }

  function updateStarUI(container, rating) {
    if (!container) return;
    container.querySelectorAll('.star-btn').forEach(btn => {
      btn.classList.toggle('is-on', Number(btn.dataset.value) <= rating);
    });
  }

  /* =================== 에러 도움말 =================== */

  function showErrorHelp(title, desc) {
    elements.errorHelpTitle.textContent = title;
    elements.errorHelpDesc.textContent = desc;
    openModal(elements.modalErrorHelp);
  }

  /* =================== 1단계 분석 =================== */

  async function startAnalysis() {
    if (!state.mainImageDataUrl) {
      showToast('분석할 작품 사진을 먼저 촬영하거나 선택해 주세요.', 'err');
      return;
    }
    if (!ArtAiDocent.hasApiKey()) {
      showErrorHelp(
        'Gemini API 키가 등록되지 않았습니다',
        '실시간 AI 도슨트를 쓰려면 Google AI Studio에서 받은 무료 Gemini API 키가 필요합니다. 키를 등록하거나, 아래 버튼으로 체험용 도슨트를 먼저 확인해 보세요.'
      );
      return;
    }

    elements.analysisInputContainer.classList.add('hidden');
    elements.analysisResultView.classList.add('hidden');
    elements.analysisLoading.classList.remove('hidden');
    elements.loadingStageText.textContent = '첫인상과 화풍을 짚어보고 있습니다 (보통 2~5초)…';
    elements.btnStartAnalysis.disabled = true;
    window.scrollTo({ top: 60, behavior: 'smooth' });

    try {
      const authorNotes = elements.analysisAuthorNotes.value.trim();
      const quickReport = await ArtAiDocent.analyzeQuickDocent({
        mainImageDataUrl: state.mainImageDataUrl,
        authorNotes
      });

      state.currentAnalysisResult = quickReport;
      state.deepDocentResult = null;
      state.currentSavedId = null;

      renderQuickDocentCard(quickReport);

      elements.deepAnalysisSection.classList.add('hidden');
      elements.btnToggleDeepText.textContent = '심층 평론 보기';
      resetDeepFields();

      elements.analysisLoading.classList.add('hidden');
      elements.analysisResultView.classList.remove('hidden');
      elements.bannerApiKeyWarning.classList.add('hidden');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      elements.analysisLoading.classList.add('hidden');
      elements.analysisInputContainer.classList.remove('hidden');
      showErrorHelp('AI 분석 연결 오류', `${err.message}\n\nAPI 키를 확인하시거나, 체험용 도슨트로 화면 구성을 먼저 볼 수 있습니다.`);
    } finally {
      elements.btnStartAnalysis.disabled = false;
    }
  }

  function renderQuickDocentCard(quickData) {
    elements.resultDisplayImage.src = state.mainImageDataUrl || '';
    elements.resultDisplayTitle.textContent = quickData.suggestedTitle || '작품명 미상';
    elements.resultDisplayArtist.textContent = quickData.suggestedArtist || '작가 미상';
    elements.resultQuickArtstyle.textContent = `# ${quickData.artStyle || '화풍 분석'}`;
    elements.resultQuickVoice.textContent = quickData.docentVoice || '작품의 분위기를 천천히 감상해 보세요.';
    elements.resultQuickPoint.textContent = quickData.viewingPoint || '색채와 형태가 만나는 지점을 눈여겨보세요.';

    elements.archiveSaveTitle.value = quickData.suggestedTitle || '';
    elements.archiveSaveArtist.value = quickData.suggestedArtist || '';
    state.saveRating = 5;
    updateStarUI(elements.saveStarRating, 5);
  }

  function resetDeepFields() {
    elements.resultMovementsTags.innerHTML = '';
    elements.resultHistoricalNarrative.textContent = '';
    [elements.resultFormalColor, elements.resultFormalComposition, elements.resultFormalForm,
      elements.resultFormalTexture, elements.resultFormalLight].forEach(node => { if (node) node.textContent = ''; });
    elements.resultSimilarArtistsContainer.innerHTML = '';
    elements.resultInterpSymbols.textContent = '';
    elements.resultInterpPerspectives.textContent = '';
    elements.resultAuthorVsAi.innerHTML = '';
    elements.resultGuideFocus.innerHTML = '';
    elements.resultGuideQuestions.innerHTML = '';
  }

  /* =================== 2단계 심층 =================== */

  async function toggleDeepAnalysis() {
    const isHidden = elements.deepAnalysisSection.classList.contains('hidden');

    if (!isHidden) {
      elements.deepAnalysisSection.classList.add('hidden');
      elements.btnToggleDeepText.textContent = '심층 평론 보기';
      return;
    }

    if (state.deepDocentResult) {
      elements.deepAnalysisSection.classList.remove('hidden');
      elements.btnToggleDeepText.textContent = '심층 평론 접기';
      elements.deepAnalysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (state.isDeepLoading) return;
    state.isDeepLoading = true;
    const originalLabel = elements.btnToggleDeepText.textContent;
    elements.btnToggleDeepText.textContent = '평론가가 읽는 중…';
    elements.btnToggleDeepAnalysis.disabled = true;

    try {
      const authorNotes = elements.analysisAuthorNotes.value.trim();
      const deepReport = await ArtAiDocent.analyzeDeepDocent({
        mainImageDataUrl: state.mainImageDataUrl,
        quickData: state.currentAnalysisResult,
        authorNotes,
        labelText: ''
      });

      state.deepDocentResult = deepReport;
      state.currentAnalysisResult = { ...state.currentAnalysisResult, ...deepReport };

      renderDeepAnalysisView(deepReport);
      elements.deepAnalysisSection.classList.remove('hidden');
      elements.btnToggleDeepText.textContent = '심층 평론 접기';
      elements.deepAnalysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      elements.btnToggleDeepText.textContent = originalLabel;
      showToast(`심층 분석을 불러오지 못했습니다. ${err.message}`, 'err');
    } finally {
      state.isDeepLoading = false;
      elements.btnToggleDeepAnalysis.disabled = false;
    }
  }

  function renderDeepAnalysisView(report) {
    const hist = report.artHistoricalContext || {};
    const movements = Array.isArray(hist.movements) ? hist.movements : [];
    elements.resultMovementsTags.innerHTML = movements
      .map(m => `<span class="tag tag--brass">${escapeHtml(m)}</span>`)
      .join('');
    elements.resultHistoricalNarrative.textContent = hist.narrative || '';

    const fe = report.formalElements || {};
    const setText = (node, value) => { if (node) node.textContent = value || '—'; };
    setText(elements.resultFormalColor, fe.color);
    setText(elements.resultFormalComposition, fe.composition);
    setText(elements.resultFormalForm, fe.form);
    setText(elements.resultFormalTexture, fe.brushworkAndTexture);
    setText(elements.resultFormalLight, fe.lightAndShadow);

    const artists = Array.isArray(report.similarArtists) ? report.similarArtists : [];
    elements.resultSimilarArtistsContainer.innerHTML = artists.map(a => `
      <article class="similar-card">
        <p class="similar-card__kicker">Kindred Artist</p>
        <h4 class="similar-card__name">${escapeHtml(a.name || '')}</h4>
        <p class="similar-card__style">${escapeHtml(a.artisticStyle || '')}</p>
        <div class="similar-card__rows">
          <p><b>유사점</b> ${escapeHtml(a.similarities || '')}</p>
          <p><b>차이</b> ${escapeHtml(a.differences || '')}</p>
          <p class="similar-card__work">대표작 · ${escapeHtml(a.keyWork || '')}</p>
        </div>
      </article>
    `).join('');

    const interp = report.interpretation || {};
    elements.resultInterpSymbols.textContent = interp.symbolsAndThemes || '';
    elements.resultInterpPerspectives.textContent = interp.multiplePerspectives || '';

    const comp = report.authorIntentVsAiPerspective || {};
    if (comp.hasAuthorNote) {
      elements.resultAuthorVsAi.innerHTML = `
        <div class="compare__row">
          <span class="compare__k">작가가 밝힌 의도</span>
          <p>${escapeHtml(comp.authorIntent || '')}</p>
        </div>
        <div class="compare__row">
          <span class="compare__k">AI가 관찰한 화면</span>
          <p>${escapeHtml(comp.aiObservation || '')}</p>
        </div>
        <p class="compare__sum">${escapeHtml(comp.comparativeAnalysis || '')}</p>
      `;
    } else {
      elements.resultAuthorVsAi.innerHTML = `
        <p class="compare__empty">첨부된 작가 자료가 없어 의도를 앞서 단정하지 않고, 화면에서 관찰되는 시각 요소와 조형 질서에 집중해 읽었습니다.</p>
      `;
    }

    const guide = report.appreciationGuide || {};
    elements.resultGuideFocus.innerHTML = (guide.focusPoints || [])
      .map(t => `<li>${escapeHtml(t)}</li>`).join('');
    elements.resultGuideQuestions.innerHTML = (guide.reflectiveQuestions || [])
      .map(t => `<li>${escapeHtml(t)}</li>`).join('');
  }

  /* =================== 새 작품 / 체험 =================== */

  function startNextScan() {
    state.mainImageDataUrl = null;
    state.mainThumbUrl = null;
    state.labelImageDataUrl = null;
    state.currentAnalysisResult = null;
    state.deepDocentResult = null;
    state.currentSavedId = null;

    if (elements.analysisCameraInput) elements.analysisCameraInput.value = '';
    if (elements.analysisGalleryInput) elements.analysisGalleryInput.value = '';
    if (elements.analysisLabelImageInput) elements.analysisLabelImageInput.value = '';
    elements.analysisAuthorNotes.value = '';
    elements.analysisMainPreviewImg.src = '';
    elements.analysisMainPreviewBox.classList.add('hidden');
    elements.analysisDropzoneWrapper.classList.remove('hidden');
    elements.deepAnalysisSection.classList.add('hidden');
    elements.analysisResultView.classList.add('hidden');
    elements.analysisInputContainer.classList.remove('hidden');
    elements.btnToggleDeepText.textContent = '심층 평론 보기';
    resetDeepFields();
    updateApiKeyStatusUI();

    elements.labelImageStatus.textContent = '첨부된 라벨 없음';
    elements.btnRemoveLabelImg.classList.add('hidden');
    elements.archiveSaveNotes.value = '';
    elements.archiveSaveLocation.value = '';
    elements.archiveSaveDate.value = todayISO();

    window.scrollTo({ top: 0, behavior: 'smooth' });

    // 모바일에서는 바로 카메라가 열리도록
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      setTimeout(() => elements.analysisCameraInput?.click(), 160);
    }
  }

  function runDemoReport() {
    closeModal(elements.modalErrorHelp);
    elements.analysisInputContainer.classList.add('hidden');
    elements.analysisLoading.classList.add('hidden');

    if (!state.mainImageDataUrl) {
      state.mainImageDataUrl = 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=1200&q=80';
      state.mainThumbUrl = 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=500&q=70';
    }

    const demoQuick = ArtAiDocent.generateSampleQuickDocent();
    const demoFull = ArtAiDocent.generateSampleDocentReport();

    state.currentAnalysisResult = { ...demoQuick, ...demoFull };
    state.deepDocentResult = demoFull;
    state.currentSavedId = null;

    renderQuickDocentCard(demoQuick);
    renderDeepAnalysisView(demoFull);

    elements.deepAnalysisSection.classList.add('hidden');
    elements.btnToggleDeepText.textContent = '심층 평론 보기';
    elements.analysisResultView.classList.remove('hidden');
    elements.bannerApiKeyWarning.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* =================== 저장 =================== */

  async function saveAnalysisToArchive() {
    if (!state.mainImageDataUrl || !state.currentAnalysisResult) {
      showToast('저장할 분석 결과가 없습니다.', 'err');
      return;
    }

    const payload = {
      title: elements.archiveSaveTitle.value || '제목 미상',
      artist: elements.archiveSaveArtist.value || '작가 미상',
      location: elements.archiveSaveLocation.value.trim(),
      viewDate: elements.archiveSaveDate.value || todayISO(),
      rating: state.saveRating,
      notes: elements.archiveSaveNotes.value.trim(),
      image: state.mainImageDataUrl,
      thumb: state.mainThumbUrl || state.mainImageDataUrl,
      labelImage: state.labelImageDataUrl,
      authorNotes: elements.analysisAuthorNotes.value.trim(),
      analysisReport: state.currentAnalysisResult
    };

    try {
      if (state.currentSavedId) {
        await ArtStorage.updateArtwork(state.currentSavedId, payload);
        showToast('보관함의 기록을 업데이트했습니다.');
      } else {
        const saved = await ArtStorage.addArtwork(payload);
        state.currentSavedId = saved.id;
        showToast('보관함에 저장했습니다.');
      }
      switchTab('archive');
    } catch (err) {
      showToast(`저장하지 못했습니다. ${err.message}`, 'err');
    }
  }

  /* =================== 아카이브 =================== */

  async function loadArchive() {
    let items = [];
    try {
      items = await ArtStorage.listArtworks({
        keyword: state.searchKeyword,
        rating: state.ratingFilter,
        sort: state.sortBy
      });
    } catch (err) {
      console.error(err);
      showToast('보관함을 읽지 못했습니다.', 'err');
    }

    state.artworks = items;
    if (elements.totalCountBadge) {
      elements.totalCountBadge.textContent = `${items.length} works`;
    }

    if (!items.length) {
      elements.archiveGrid.innerHTML = '';
      const filtered = Boolean(state.searchKeyword.trim()) || state.ratingFilter > 0;
      const heading = elements.emptyState.querySelector('h3');
      const desc = elements.emptyState.querySelector('p');
      if (heading) heading.textContent = filtered ? '조건에 맞는 작품이 없습니다' : '아직 보관된 작품이 없습니다';
      if (desc) {
        desc.textContent = filtered
          ? '검색어를 줄이거나 별점 필터를 바꿔 보세요.'
          : '작품 분석 탭에서 사진을 올리고 도슨트 해설을 들어 보세요. 저장한 작품이 이곳에 명패처럼 걸립니다.';
      }
      elements.emptyState.classList.remove('hidden');
      return;
    }

    elements.emptyState.classList.add('hidden');
    elements.archiveGrid.innerHTML = items.map(artworkCardHtml).join('');

    elements.archiveGrid.querySelectorAll('.art-card').forEach(card => {
      const open = () => openDetailModal(card.dataset.id);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
  }

  function artworkCardHtml(item) {
    const rating = Number(item.rating) || 0;
    const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));
    const voice = item.docentVoice
      ? `<p class="art-card__voice">${escapeHtml(item.docentVoice)}</p>`
      : (item.notes ? `<p class="art-card__note">${escapeHtml(item.notes)}</p>` : '');

    return `
      <article class="art-card" data-id="${item.id}" tabindex="0" role="button" aria-label="${escapeHtml(item.title)} 상세 보기">
        <div class="art-card__mat">
          <img src="${item.thumb || ''}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" />
          ${rating ? `<span class="art-card__stars">${stars}</span>` : ''}
          ${item.hasReport ? `<span class="art-card__badge">AI Docent</span>` : ''}
        </div>
        <div class="art-card__body">
          <p class="art-card__artist">${escapeHtml(item.artist)}</p>
          <h3 class="art-card__title">${escapeHtml(item.title)}</h3>
          ${voice}
          <footer class="art-card__meta">
            <span>${escapeHtml(item.location) || '장소 미입력'}</span>
            <span>${escapeHtml(item.viewDate) || ''}</span>
          </footer>
        </div>
      </article>`;
  }

  /* =================== 상세 =================== */

  async function openDetailModal(id) {
    const artwork = await ArtStorage.getArtworkById(id);
    if (!artwork) return;

    state.selectedArtwork = artwork;
    elements.detailBodyContainer.innerHTML = detailHtml(artwork);
    openModal(elements.modalDetail);
    elements.detailBodyContainer.scrollTop = 0;
  }

  function detailHtml(artwork) {
    const r = artwork.analysisReport;
    const rating = Number(artwork.rating) || 0;
    const stars = '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating));

    const voice = r?.docentVoice || r?.firstImpression;
    const report = r ? `
      <div class="detail__kicker">
        <span>AI Docent Record</span>
        ${r.artStyle ? `<span class="tag"># ${escapeHtml(r.artStyle)}</span>` : ''}
      </div>

      ${voice ? `
        <section class="detail__block">
          <h4>${icon('sparkles')} 도슨트의 한마디</h4>
          <p class="detail__text detail__text--voice">${escapeHtml(voice)}</p>
        </section>` : ''}

      ${r.viewingPoint ? `
        <section class="detail__block">
          <h4>${icon('eye')} 시각적 감상 팁</h4>
          <p class="detail__text detail__text--eye">${escapeHtml(r.viewingPoint)}</p>
        </section>` : ''}

      ${r.artHistoricalContext?.narrative ? `
        <section class="detail__block">
          <p class="detail__section-head">Art Historical Context</p>
          <h4>미술사적 맥락</h4>
          <p class="detail__text">${escapeHtml(r.artHistoricalContext.narrative)}</p>
        </section>` : ''}

      ${Array.isArray(r.similarArtists) && r.similarArtists.length ? `
        <section class="detail__block">
          <p class="detail__section-head">Kindred Artists</p>
          <h4>시각적으로 닮은 작가</h4>
          <div class="similar-grid">
            ${r.similarArtists.map(a => `
              <article class="similar-card">
                <p class="similar-card__kicker">Kindred Artist</p>
                <h4 class="similar-card__name">${escapeHtml(a.name || '')}</h4>
                <p class="similar-card__style">${escapeHtml(a.artisticStyle || '')}</p>
                <div class="similar-card__rows">
                  <p><b>유사점</b> ${escapeHtml(a.similarities || '')}</p>
                  <p><b>차이</b> ${escapeHtml(a.differences || '')}</p>
                  <p class="similar-card__work">대표작 · ${escapeHtml(a.keyWork || '')}</p>
                </div>
              </article>`).join('')}
          </div>
        </section>` : ''}

      ${r.interpretation?.symbolsAndThemes ? `
        <section class="detail__block">
          <p class="detail__section-head">Interpretation</p>
          <h4>상징과 다각적 해석</h4>
          <p class="detail__text">${escapeHtml(r.interpretation.symbolsAndThemes)}</p>
          ${r.interpretation.multiplePerspectives ? `<p class="detail__text">${escapeHtml(r.interpretation.multiplePerspectives)}</p>` : ''}
        </section>` : ''}
    ` : '';

    return `
      <figure class="detail__mat">
        <img src="${artwork.image || artwork.thumb || ''}" alt="${escapeHtml(artwork.title)}" />
      </figure>

      <header>
        <p class="detail__artist">${escapeHtml(artwork.artist)}</p>
        <h2 class="detail__title">${escapeHtml(artwork.title)}</h2>
      </header>

      <dl class="detail__meta">
        <div><dt>관람 장소</dt><dd>${escapeHtml(artwork.location) || '기록 없음'}</dd></div>
        <div><dt>관람 일자</dt><dd>${escapeHtml(artwork.viewDate) || '기록 없음'}</dd></div>
        <div><dt>개인 평점</dt><dd><span class="stars--read">${stars}</span></dd></div>
      </dl>

      ${artwork.notes ? `
        <section class="detail__block">
          <p class="detail__section-head">My Reflection</p>
          <h4>${icon('edit')} 나의 감상</h4>
          <p class="detail__text">${escapeHtml(artwork.notes)}</p>
        </section>` : ''}

      ${report}
    `;
  }

  /* =================== 이벤트 =================== */

  function setupEventListeners() {
    // 탭
    elements.navAnalysis.addEventListener('click', () => switchTab('analysis'));
    elements.navArchive.addEventListener('click', () => switchTab('archive'));
    elements.navAnalysisMobile.addEventListener('click', () => switchTab('analysis'));
    elements.navArchiveMobile.addEventListener('click', () => switchTab('archive'));

    // API 설정 모달
    const openApiKeyModal = () => {
      elements.inputGeminiApiKey.value = ArtAiDocent.getApiKey();
      elements.apiTestResultBox.classList.add('hidden');
      elements.apiTestResultBox.className = 'test-box hidden';

      const current = ArtAiDocent.getSelectedModel();
      const preset = ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
      if (preset.includes(current)) {
        elements.selectGeminiModel.value = current;
        elements.inputCustomGeminiModel.classList.add('hidden');
        elements.inputCustomGeminiModel.value = '';
      } else {
        elements.selectGeminiModel.value = 'custom';
        elements.inputCustomGeminiModel.classList.remove('hidden');
        elements.inputCustomGeminiModel.value = current;
      }

      openModal(elements.modalApiKey);
      closeModal(elements.modalErrorHelp);
    };

    elements.btnOpenApiKey.addEventListener('click', openApiKeyModal);
    elements.btnOpenApiKeyMobile.addEventListener('click', openApiKeyModal);
    elements.btnBannerOpenApiKey.addEventListener('click', openApiKeyModal);
    elements.btnActionOpenApiFromError.addEventListener('click', openApiKeyModal);

    const closeApiKeyModal = () => closeModal(elements.modalApiKey);
    elements.btnCloseApiKey.addEventListener('click', closeApiKeyModal);
    elements.btnCancelApiKey.addEventListener('click', closeApiKeyModal);

    elements.selectGeminiModel.addEventListener('change', (e) => {
      const isCustom = e.target.value === 'custom';
      elements.inputCustomGeminiModel.classList.toggle('hidden', !isCustom);
      if (isCustom) elements.inputCustomGeminiModel.focus();
    });

    elements.btnTestApiConnection.addEventListener('click', async () => {
      const key = elements.inputGeminiApiKey.value.trim();
      const box = elements.apiTestResultBox;

      if (!key) {
        elements.inputGeminiApiKey.focus();
        showToast('API 키를 먼저 입력해 주세요.', 'err');
        return;
      }

      box.className = 'test-box';
      box.textContent = '구글 서버에서 사용할 수 있는 모델을 확인하는 중…';
      elements.btnTestApiConnection.disabled = true;

      try {
        const available = await ArtAiDocent.fetchAvailableModels(key);
        if (!available.length) {
          box.className = 'test-box test-box--warn';
          box.textContent = '키는 유효하지만 generateContent 지원 모델을 찾지 못했습니다.';
          return;
        }

        elements.selectGeminiModel.innerHTML = available
          .map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
          .join('') + '<option value="custom">직접 모델명 입력…</option>';

        const best = available.find(m => m === 'gemini-2.5-flash')
          || available.find(m => /2\.5-flash(?!-lite)/.test(m))
          || available.find(m => /flash/.test(m) && !/lite|image|tts/.test(m))
          || available.find(m => /flash/.test(m))
          || available[0];

        elements.selectGeminiModel.value = best;
        elements.inputCustomGeminiModel.classList.add('hidden');

        box.className = 'test-box test-box--ok';
        box.innerHTML = `<strong>연결 성공.</strong> 사용 가능 모델 ${available.length}개 · <span class="input--mono">${escapeHtml(best)}</span> 자동 선택`;
      } catch (err) {
        box.className = 'test-box test-box--err';
        box.textContent = `연결 실패 · ${err.message}`;
      } finally {
        elements.btnTestApiConnection.disabled = false;
      }
    });

    elements.btnSaveApiKey.addEventListener('click', () => {
      const key = elements.inputGeminiApiKey.value.trim();
      if (!key) {
        showToast('API 키를 입력해 주세요.', 'err');
        return;
      }
      let model = elements.selectGeminiModel.value;
      if (model === 'custom') {
        model = elements.inputCustomGeminiModel.value.trim() || ArtAiDocent.DEFAULT_MODEL;
      }

      ArtAiDocent.setApiKey(key);
      ArtAiDocent.setSelectedModel(model);
      updateApiKeyStatusUI();
      closeApiKeyModal();
      showToast(`API 키와 모델(${model})을 저장했습니다.`);
    });

    elements.btnDeleteApiKey.addEventListener('click', () => {
      if (!confirm('저장된 API 키를 삭제할까요?')) return;
      ArtAiDocent.setApiKey('');
      elements.inputGeminiApiKey.value = '';
      updateApiKeyStatusUI();
      closeApiKeyModal();
      showToast('API 키를 삭제했습니다.');
    });

    elements.btnActionTryDemo.addEventListener('click', runDemoReport);
    elements.btnCloseErrorHelp.addEventListener('click', () => closeModal(elements.modalErrorHelp));

    // 업로드
    elements.analysisCameraInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files[0]) await handleMainArtworkFile(e.target.files[0]);
    });
    elements.analysisGalleryInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files[0]) await handleMainArtworkFile(e.target.files[0]);
    });

    // 드래그 앤 드롭 (PC)
    const dropzone = elements.analysisDropzone;
    ['dragenter', 'dragover'].forEach(evt => {
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add('is-dragover');
      });
    });
    ['dragleave', 'dragend'].forEach(evt => {
      dropzone.addEventListener(evt, () => dropzone.classList.remove('is-dragover'));
    });
    dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.[0]) await handleMainArtworkFile(e.dataTransfer.files[0]);
    });

    elements.btnRemoveMainImg.addEventListener('click', (e) => {
      e.stopPropagation();
      state.mainImageDataUrl = null;
      state.mainThumbUrl = null;
      state.currentSavedId = null;
      elements.analysisCameraInput.value = '';
      elements.analysisGalleryInput.value = '';
      elements.analysisMainPreviewImg.src = '';
      elements.analysisMainPreviewBox.classList.add('hidden');
      elements.analysisDropzoneWrapper.classList.remove('hidden');
    });

    // 라벨 사진
    elements.analysisLabelImageInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const result = await optimizeImage(file, { maxDimension: 1000, quality: 0.8, thumbDimension: 240, thumbQuality: 0.7 });
        state.labelImageDataUrl = result.dataUrl;
        elements.labelImageStatus.textContent = file.name;
        elements.btnRemoveLabelImg.classList.remove('hidden');
      } catch (err) {
        showToast(err.message, 'err');
      }
    });
    elements.btnRemoveLabelImg.addEventListener('click', (e) => {
      e.stopPropagation();
      state.labelImageDataUrl = null;
      elements.analysisLabelImageInput.value = '';
      elements.labelImageStatus.textContent = '첨부된 라벨 없음';
      elements.btnRemoveLabelImg.classList.add('hidden');
    });

    // 분석 / 결과
    elements.btnStartAnalysis.addEventListener('click', startAnalysis);
    elements.btnQuickNextPhoto.addEventListener('click', startNextScan);
    elements.btnResultReset.addEventListener('click', startNextScan);

    elements.btnQuickSaveScroll.addEventListener('click', () => {
      elements.archiveSaveSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
      elements.archiveSaveTitle.focus({ preventScroll: true });
    });

    elements.btnToggleDeepAnalysis.addEventListener('click', toggleDeepAnalysis);
    elements.btnConfirmSaveArchive.addEventListener('click', saveAnalysisToArchive);

    // 인쇄 (도록)
    elements.btnResultExportPdf.addEventListener('click', () => {
      if (!state.currentAnalysisResult || !state.mainImageDataUrl) return;
      const printable = {
        id: state.currentSavedId,
        title: elements.archiveSaveTitle.value || state.currentAnalysisResult.suggestedTitle,
        artist: elements.archiveSaveArtist.value || state.currentAnalysisResult.suggestedArtist,
        location: elements.archiveSaveLocation.value,
        viewDate: elements.archiveSaveDate.value,
        rating: state.saveRating,
        notes: elements.archiveSaveNotes.value,
        image: state.mainImageDataUrl,
        thumb: state.mainThumbUrl || state.mainImageDataUrl,
        analysisReport: state.currentAnalysisResult
      };
      ArtCatalogPrinter.print(printable);
    });

    // 상세 모달
    elements.btnCloseDetail.addEventListener('click', () => closeModal(elements.modalDetail));

    elements.btnDetailExportPdf.addEventListener('click', () => {
      if (state.selectedArtwork) ArtCatalogPrinter.print(state.selectedArtwork);
    });

    elements.btnDetailDelete.addEventListener('click', async () => {
      if (!state.selectedArtwork) return;
      if (!confirm('이 작품과 도슨트 기록을 보관함에서 삭제할까요?')) return;
      await ArtStorage.deleteArtwork(state.selectedArtwork.id);
      closeModal(elements.modalDetail);
      await loadArchive();
      showToast('작품을 삭제했습니다.');
    });

    elements.btnDetailEdit.addEventListener('click', () => {
      if (!state.selectedArtwork) return;
      const a = state.selectedArtwork;
      elements.editArtworkTitle.value = a.title || '';
      elements.editArtworkArtist.value = a.artist || '';
      elements.editArtworkLocation.value = a.location || '';
      elements.editArtworkDate.value = a.viewDate || '';
      elements.editArtworkNotes.value = a.notes || '';
      state.editRating = Number(a.rating) || 5;

      setupStarRating(elements.editStarRating, (r) => { state.editRating = r; });
      updateStarUI(elements.editStarRating, state.editRating);

      openModal(elements.modalEditArtwork);
    });

    const closeEditModal = () => closeModal(elements.modalEditArtwork);
    elements.btnCloseEditArtwork.addEventListener('click', closeEditModal);
    elements.btnCancelEditArtwork.addEventListener('click', closeEditModal);

    elements.btnSaveEditArtwork.addEventListener('click', async () => {
      if (!state.selectedArtwork) return;
      const updated = await ArtStorage.updateArtwork(state.selectedArtwork.id, {
        title: elements.editArtworkTitle.value.trim() || '제목 미상',
        artist: elements.editArtworkArtist.value.trim() || '작가 미상',
        location: elements.editArtworkLocation.value.trim(),
        viewDate: elements.editArtworkDate.value,
        rating: state.editRating,
        notes: elements.editArtworkNotes.value.trim()
      });

      state.selectedArtwork = updated;
      closeEditModal();
      await openDetailModal(updated.id);
      await loadArchive();
      showToast('수정한 내용을 저장했습니다.');
    });

    // 백업 / 복원
    elements.btnBackupExport.addEventListener('click', async () => {
      try {
        const count = await ArtStorage.exportBackup();
        showToast(`작품 ${count}개의 백업 파일(.json)을 내려받았습니다.`);
      } catch (err) {
        showToast(`백업하지 못했습니다. ${err.message}`, 'err');
      }
    });

    elements.inputBackupImport.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (!confirm('선택한 백업 파일의 작품을 지금 보관함에 더할까요?')) {
        e.target.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = async (evt) => {
        try {
          const added = await ArtStorage.importBackup(evt.target.result);
          showToast(`작품 ${added}개를 복원했습니다.`);
          await loadArchive();
        } catch (err) {
          showToast(`복원하지 못했습니다. ${err.message}`, 'err');
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    // 검색 / 필터
    let searchTimer;
    elements.searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchKeyword = e.target.value;
        loadArchive();
      }, 220);
    });

    elements.ratingFilterSelect.addEventListener('change', (e) => {
      state.ratingFilter = Number(e.target.value);
      loadArchive();
    });

    elements.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      loadArchive();
    });

    // 배경 클릭 / ESC로 닫기
    const modals = [elements.modalApiKey, elements.modalErrorHelp, elements.modalDetail, elements.modalEditArtwork];
    modals.forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal(modal);
      });
    });

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelector('.modal-overlay:not(.hidden)');
      if (open) closeModal(open);
    });
  }

  init();
});
