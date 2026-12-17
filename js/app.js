/**
 * ART INSIGHT — Core Application Controller (v5)
 * 사진 한 장 → 짧은 도슨트 해설 → 도록에 담기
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
    editRating: 0,
    artworks: [],
    selectedArtwork: null,
    currentSavedId: null,
    cropHistory: [],
    searchKeyword: '',
    ratingFilter: 0,
    sortBy: 'latest'
  };

  const el = (id) => document.getElementById(id);

  const elements = {
    navAnalysis: el('nav-analysis'),
    navArchive: el('nav-archive'),
    navAnalysisMobile: el('nav-analysis-mobile'),
    navArchiveMobile: el('nav-archive-mobile'),
    viewAnalysis: el('view-analysis'),
    viewArchive: el('view-archive'),

    btnOpenApiKey: el('btn-open-api-key'),
    modalApiKey: el('modal-api-key'),
    btnCloseApiKey: el('btn-close-api-key'),
    inputGeminiApiKey: el('input-gemini-api-key'),
    selectGeminiModel: el('select-gemini-model'),
    inputCustomGeminiModel: el('input-custom-gemini-model'),
    btnTestApiConnection: el('btn-test-api-connection'),
    apiTestResultBox: el('api-test-result-box'),
    btnSaveApiKey: el('btn-save-api-key'),
    btnDeleteApiKey: el('btn-delete-api-key'),

    modalErrorHelp: el('modal-error-help'),
    errorHelpTitle: el('error-help-title'),
    errorHelpDesc: el('error-help-desc'),
    btnActionOpenApiFromError: el('btn-action-open-api-from-error'),
    btnActionTryDemo: el('btn-action-try-demo'),
    btnCloseErrorHelp: el('btn-close-error-help'),

    analysisInputContainer: el('analysis-input-container'),
    analysisCameraInput: el('analysis-camera-input'),
    analysisGalleryInput: el('analysis-gallery-input'),
    analysisDropzoneWrapper: el('analysis-dropzone-wrapper'),
    analysisDropzone: el('analysis-dropzone'),
    analysisMainPreviewBox: el('analysis-main-preview-box'),
    analysisMainPreviewImg: el('analysis-main-preview-img'),
    analysisPreviewFigure: document.querySelector('#analysis-main-preview-box .plate--frame'),
    btnCropMainImg: el('btn-crop-main-img'),
    btnUndoCrop: el('btn-undo-crop'),
    btnRemoveMainImg: el('btn-remove-main-img'),
    analysisAuthorNotes: el('analysis-author-notes'),
    analysisLabelImageInput: el('analysis-label-image-input'),
    labelImageStatus: el('label-image-status'),
    btnRemoveLabelImg: el('btn-remove-label-img'),
    btnStartAnalysis: el('btn-start-analysis'),

    analysisLoading: el('analysis-loading'),
    loadingStageText: el('loading-stage-text'),

    analysisResultView: el('analysis-result-view'),
    resultFrame: document.querySelector('#analysis-result-view .plate--frame'),
    resultDisplayImage: el('result-display-image'),
    resultDisplayTitle: el('result-display-title'),
    resultDisplayArtist: el('result-display-artist'),
    resultQuickArtstyle: el('result-quick-artstyle'),
    resultQuickVoice: el('result-quick-voice'),
    resultQuickPoint: el('result-quick-point'),
    btnQuickNextPhoto: el('btn-quick-next-photo'),
    btnToggleDeepAnalysis: el('btn-toggle-deep-analysis'),
    btnToggleDeepText: el('btn-toggle-deep-text'),
    btnConfirmSaveArchive: el('btn-confirm-save-archive'),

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

    archiveGrid: el('archive-grid'),
    emptyState: el('empty-state'),
    totalCountBadge: el('total-count-badge'),
    btnOpenArchiveTools: el('btn-open-archive-tools'),
    modalArchiveTools: el('modal-archive-tools'),
    btnCloseArchiveTools: el('btn-close-archive-tools'),
    searchInput: el('search-input'),
    ratingFilterSelect: el('rating-filter'),
    sortSelect: el('sort-select'),
    btnBackupExport: el('btn-backup-export'),
    inputBackupImport: el('input-backup-import'),

    modalDetail: el('modal-detail'),
    btnCloseDetail: el('btn-close-detail'),
    btnDetailExportPdf: el('btn-detail-export-pdf'),
    btnDetailEdit: el('btn-detail-edit'),
    btnDetailDelete: el('btn-detail-delete'),
    detailBodyContainer: el('detail-body-container'),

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

  /* ================= 공통 ================= */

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

  function showToast(message) {
    if (!elements.toastHost) return;
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = message;
    elements.toastHost.appendChild(node);
    setTimeout(() => {
      node.classList.add('is-out');
      setTimeout(() => node.remove(), 240);
    }, 2200);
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

  /* ================= 액자 프레임 ================= */

  // 사진의 원래 비율에 맞춰 액자와 매트 두께를 잡는다 (찌그러뜨리지 않음)
  function layoutFrame(figure) {
    if (!figure) return;
    const image = figure.querySelector('img');
    if (!image || !image.naturalWidth || !figure.offsetParent) return;

    const host = figure.parentElement;
    let availW = host ? host.clientWidth : 0;
    if (host) {
      const hcs = getComputedStyle(host);
      availW -= (parseFloat(hcs.paddingLeft) || 0) + (parseFloat(hcs.paddingRight) || 0);
    }
    if (!availW) availW = figure.clientWidth;
    if (!availW) return;

    const ar = image.naturalWidth / image.naturalHeight;
    const maxPct = Number(figure.dataset.artMax || 62);
    const compact = maxPct <= 40;

    const frameW = Math.round(compact
      ? Math.min(9, Math.max(4, availW * 0.014))
      : Math.min(16, Math.max(7, availW * 0.026)));
    const matW = Math.round(compact
      ? Math.min(11, Math.max(5, availW * 0.022))
      : Math.min(24, Math.max(9, availW * 0.05)));

    const chrome = 2 * (frameW + matW);
    const maxH = Math.min(window.innerHeight * (maxPct / 100), 680);

    let artW = Math.min(availW - chrome, (maxH - chrome) * ar);
    artW = Math.max(120, Math.round(artW));

    figure.style.setProperty('--frame-w', frameW + 'px');
    figure.style.setProperty('--mat-w', matW + 'px');
    figure.style.width = (artW + chrome) + 'px';
    image.style.width = artW + 'px';
    image.style.height = 'auto';
  }

  function renderFrameImage(figure, dataUrl) {
    if (!figure) return;
    const image = figure.querySelector('img');
    if (!image) return;
    image.addEventListener('load', () => layoutFrame(figure), { once: true });
    image.src = dataUrl || '';
    if (image.complete && image.naturalWidth) layoutFrame(figure);
  }

  function layoutAllFrames() {
    document.querySelectorAll('.plate--frame').forEach(layoutFrame);
  }

  /* ================= 초기화 ================= */

  async function init() {
    updateApiKeyStatusUI();
    if (window.ArtCatalogPrinter) window.ArtCatalogPrinter.init();
    setupEventListeners();
    await loadArchive();
    registerServiceWorker();
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (!/^https?:$/.test(location.protocol)) return;

    const register = () => {
      navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }) 
        .catch(() => { /* 등록 실패해도 앱은 그대로 동작 */ });
    };

    // init이 늦게 끝나 load가 이미 지나갔을 수 있으므로 현재 상태를 먼저 본다
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
  }

  function updateApiKeyStatusUI() {
    elements.btnOpenApiKey.classList.toggle('is-set', ArtAiDocent.hasApiKey());
  }

  /* ================= 탭 ================= */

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

  /* ================= 이미지 ================= */

  async function loadBitmap(file) {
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

  function drawToDataUrl(source, maxDimension, quality) {
    let width = source.width || source.naturalWidth;
    let height = source.height || source.naturalHeight;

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

  async function optimizeImage(file, { maxDimension = 1200, quality = 0.82, thumbDimension = 400, thumbQuality = 0.72 } = {}) {
    if (!file || !file.type.startsWith('image/')) {
      throw new Error('이미지 파일만 올릴 수 있습니다.');
    }
    const source = await loadBitmap(file);
    try {
      return {
        dataUrl: drawToDataUrl(source, maxDimension, quality),
        thumbUrl: drawToDataUrl(source, thumbDimension, thumbQuality)
      };
    } finally {
      if (source.close) source.close();
    }
  }

  async function handleMainArtworkFile(file) {
    if (!file) return;
    try {
      const result = await optimizeImage(file);
      state.mainImageDataUrl = result.dataUrl;
      state.mainThumbUrl = result.thumbUrl;
      state.currentSavedId = null;
      state.cropHistory = [];
      updateUndoCropUI();
      resetSaveButton();

      renderFrameImage(elements.analysisPreviewFigure, result.dataUrl);
      elements.analysisDropzoneWrapper.classList.add('hidden');
      elements.analysisMainPreviewBox.classList.remove('hidden');
      layoutFrame(elements.analysisPreviewFigure);
    } catch (err) {
      showToast(err.message);
    }
  }

  /* ================= 자르기 ================= */

  function updateUndoCropUI() {
    if (!elements.btnUndoCrop) return;
    elements.btnUndoCrop.classList.toggle('hidden', state.cropHistory.length === 0);
  }

  function applyCropResult(result) {
    if (!result || !result.dataUrl || !state.mainImageDataUrl) return;

    state.cropHistory.push({
      dataUrl: state.mainImageDataUrl,
      thumbUrl: state.mainThumbUrl
    });
    state.mainImageDataUrl = result.dataUrl;
    state.mainThumbUrl = result.thumbUrl;
    state.currentSavedId = null;
    resetSaveButton();

    renderFrameImage(elements.analysisPreviewFigure, result.dataUrl);
    updateUndoCropUI();
    showToast('자른 이미지를 적용했습니다');
  }

  function undoLastCrop() {
    const prev = state.cropHistory.pop();
    if (!prev) return;
    state.mainImageDataUrl = prev.dataUrl;
    state.mainThumbUrl = prev.thumbUrl;
    state.currentSavedId = null;
    resetSaveButton();
    renderFrameImage(elements.analysisPreviewFigure, prev.dataUrl);
    updateUndoCropUI();
  }

  /* ================= 별점 ================= */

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

  /* ================= 알림 ================= */

  function showErrorHelp(title, desc) {
    elements.errorHelpTitle.textContent = title;
    elements.errorHelpDesc.textContent = desc;
    openModal(elements.modalErrorHelp);
  }

  /* ================= 1단계 ================= */

  async function startAnalysis() {
    if (!state.mainImageDataUrl) return;
    if (!ArtAiDocent.hasApiKey()) {
      showErrorHelp('API 키가 필요합니다', 'Google AI Studio에서 무료로 받은 Gemini API 키를 등록하면 바로 해설이 시작됩니다.');
      return;
    }

    elements.analysisInputContainer.classList.add('hidden');
    elements.analysisResultView.classList.add('hidden');
    elements.analysisLoading.classList.remove('hidden');
    elements.loadingStageText.textContent = '해설을 쓰고 있습니다';
    elements.btnStartAnalysis.disabled = true;
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      const quickReport = await ArtAiDocent.analyzeQuickDocent({
        mainImageDataUrl: state.mainImageDataUrl,
        authorNotes: elements.analysisAuthorNotes.value.trim()
      });

      state.currentAnalysisResult = quickReport;
      state.deepDocentResult = null;
      state.currentSavedId = null;
      resetSaveButton();

      renderQuickDocentCard(quickReport);
      resetDeepFields();
      elements.deepAnalysisSection.classList.add('hidden');
      elements.btnToggleDeepText.textContent = '더 보기';

      elements.analysisLoading.classList.add('hidden');
      elements.analysisResultView.classList.remove('hidden');
      layoutAllFrames();
    } catch (err) {
      elements.analysisLoading.classList.add('hidden');
      elements.analysisInputContainer.classList.remove('hidden');
      showErrorHelp('해설을 불러오지 못했습니다', err.message);
    } finally {
      elements.btnStartAnalysis.disabled = false;
    }
  }

  function renderQuickDocentCard(quickData) {
    renderFrameImage(elements.resultFrame, state.mainImageDataUrl || '');
    elements.resultDisplayTitle.textContent = quickData.suggestedTitle || '작품명 미상';
    elements.resultDisplayArtist.textContent = quickData.suggestedArtist || '작가 미상';
    elements.resultQuickArtstyle.textContent = quickData.artStyle || '';
    elements.resultQuickVoice.textContent = quickData.docentVoice || '';
    elements.resultQuickPoint.textContent = quickData.viewingPoint || '';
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

  /* ================= 2단계 ================= */

  async function toggleDeepAnalysis() {
    const isHidden = elements.deepAnalysisSection.classList.contains('hidden');

    if (!isHidden) {
      elements.deepAnalysisSection.classList.add('hidden');
      elements.btnToggleDeepText.textContent = '더 보기';
      return;
    }

    if (state.deepDocentResult) {
      elements.deepAnalysisSection.classList.remove('hidden');
      elements.btnToggleDeepText.textContent = '접기';
      elements.deepAnalysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    if (state.isDeepLoading) return;
    state.isDeepLoading = true;
    elements.btnToggleDeepText.textContent = '쓰는 중…';
    elements.btnToggleDeepAnalysis.disabled = true;

    try {
      const deepReport = await ArtAiDocent.analyzeDeepDocent({
        mainImageDataUrl: state.mainImageDataUrl,
        quickData: state.currentAnalysisResult,
        authorNotes: elements.analysisAuthorNotes.value.trim(),
        labelText: ''
      });

      state.deepDocentResult = deepReport;
      state.currentAnalysisResult = { ...state.currentAnalysisResult, ...deepReport };

      renderDeepAnalysisView(deepReport);
      elements.deepAnalysisSection.classList.remove('hidden');
      elements.btnToggleDeepText.textContent = '접기';
      elements.deepAnalysisSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      elements.btnToggleDeepText.textContent = '더 보기';
      showToast(err.message);
    } finally {
      state.isDeepLoading = false;
      elements.btnToggleDeepAnalysis.disabled = false;
    }
  }

  function renderDeepAnalysisView(report) {
    const hist = report.artHistoricalContext || {};
    const movements = Array.isArray(hist.movements) ? hist.movements : [];
    elements.resultMovementsTags.innerHTML = movements
      .map(m => `<span class="tag">${escapeHtml(m)}</span>`)
      .join('');
    elements.resultHistoricalNarrative.textContent = hist.narrative || '';

    const fe = report.formalElements || {};
    const setText = (node, value) => { if (node) node.textContent = value || ''; };
    setText(elements.resultFormalColor, fe.color);
    setText(elements.resultFormalComposition, fe.composition);
    setText(elements.resultFormalForm, fe.form);
    setText(elements.resultFormalTexture, fe.brushworkAndTexture);
    setText(elements.resultFormalLight, fe.lightAndShadow);

    const artists = Array.isArray(report.similarArtists) ? report.similarArtists : [];
    elements.resultSimilarArtistsContainer.innerHTML = artists.map(a => `
      <article class="similar__item">
        <h4 class="similar__name">${escapeHtml(a.name || '')}</h4>
        <p class="similar__style">${escapeHtml(a.artisticStyle || '')}</p>
        <p class="similar__line">${escapeHtml(a.similarities || '')}</p>
        <p class="similar__line">${escapeHtml(a.differences || '')}</p>
        <p class="similar__work">${escapeHtml(a.keyWork || '')}</p>
      </article>
    `).join('');

    const interp = report.interpretation || {};
    elements.resultInterpSymbols.textContent = interp.symbolsAndThemes || '';
    elements.resultInterpPerspectives.textContent = interp.multiplePerspectives || '';

    const comp = report.authorIntentVsAiPerspective || {};
    if (comp.hasAuthorNote) {
      elements.resultAuthorVsAi.innerHTML = `
        <div>
          <span class="compare__k">작가의 의도</span>
          <p>${escapeHtml(comp.authorIntent || '')}</p>
        </div>
        <div>
          <span class="compare__k">AI가 본 화면</span>
          <p>${escapeHtml(comp.aiObservation || '')}</p>
        </div>
        <p class="compare__sum">${escapeHtml(comp.comparativeAnalysis || '')}</p>
      `;
    } else {
      elements.resultAuthorVsAi.innerHTML = `
        <p>작가 자료가 없어 의도를 앞서 단정하지 않고, 화면에서 관찰되는 시각 요소에 집중했습니다.</p>
      `;
    }

    const guide = report.appreciationGuide || {};
    elements.resultGuideFocus.innerHTML = (guide.focusPoints || [])
      .map(t => `<li>${escapeHtml(t)}</li>`).join('');
    elements.resultGuideQuestions.innerHTML = (guide.reflectiveQuestions || [])
      .map(t => `<li>${escapeHtml(t)}</li>`).join('');
  }

  /* ================= 새 작품 / 체험 ================= */

  function resetSaveButton() {
    if (!elements.btnConfirmSaveArchive) return;
    elements.btnConfirmSaveArchive.textContent = '도록에 담기';
    elements.btnConfirmSaveArchive.disabled = false;
  }

  function startNextScan() {
    state.mainImageDataUrl = null;
    state.mainThumbUrl = null;
    state.labelImageDataUrl = null;
    state.currentAnalysisResult = null;
    state.deepDocentResult = null;
    state.currentSavedId = null;
    state.cropHistory = [];
    updateUndoCropUI();

    elements.analysisCameraInput.value = '';
    elements.analysisGalleryInput.value = '';
    elements.analysisLabelImageInput.value = '';
    elements.analysisAuthorNotes.value = '';
    elements.analysisMainPreviewImg.src = '';
    elements.analysisMainPreviewBox.classList.add('hidden');
    elements.analysisDropzoneWrapper.classList.remove('hidden');
    elements.deepAnalysisSection.classList.add('hidden');
    elements.analysisResultView.classList.add('hidden');
    elements.analysisInputContainer.classList.remove('hidden');
    elements.btnToggleDeepText.textContent = '더 보기';
    elements.labelImageStatus.textContent = '';
    elements.btnRemoveLabelImg.classList.add('hidden');
    resetDeepFields();
    resetSaveButton();

    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
      setTimeout(() => elements.analysisCameraInput.click(), 160);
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
    resetSaveButton();

    elements.deepAnalysisSection.classList.add('hidden');
    elements.btnToggleDeepText.textContent = '더 보기';
    elements.analysisResultView.classList.remove('hidden');
    layoutAllFrames();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ================= 담기 ================= */

  async function saveToCatalog() {
    if (!state.mainImageDataUrl || !state.currentAnalysisResult) return;

    const payload = {
      title: state.currentAnalysisResult.suggestedTitle || '제목 미상',
      artist: state.currentAnalysisResult.suggestedArtist || '작가 미상',
      location: '',
      viewDate: todayISO(),
      rating: 0,
      notes: '',
      image: state.mainImageDataUrl,
      thumb: state.mainThumbUrl || state.mainImageDataUrl,
      labelImage: state.labelImageDataUrl,
      authorNotes: elements.analysisAuthorNotes.value.trim(),
      analysisReport: state.currentAnalysisResult
    };

    try {
      if (state.currentSavedId) {
        await ArtStorage.updateArtwork(state.currentSavedId, payload);
      } else {
        const saved = await ArtStorage.addArtwork(payload);
        state.currentSavedId = saved.id;
      }
      elements.btnConfirmSaveArchive.textContent = '담김';
      elements.btnConfirmSaveArchive.disabled = true;
      showToast('도록에 담았습니다');
      await loadArchive();
    } catch (err) {
      showToast(`담지 못했습니다. ${err.message}`);
    }
  }

  /* ================= 내 도록 ================= */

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
    }

    state.artworks = items;
    if (elements.totalCountBadge) {
      elements.totalCountBadge.textContent = items.length ? `${items.length}점` : '';
    }

    if (!items.length) {
      elements.archiveGrid.innerHTML = '';
      const filtered = Boolean(state.searchKeyword.trim()) || state.ratingFilter > 0;
      const desc = elements.emptyState.querySelector('p');
      if (desc) desc.textContent = filtered ? '조건에 맞는 작품이 없습니다' : '아직 담은 작품이 없습니다';
      elements.emptyState.classList.remove('hidden');
      return;
    }

    elements.emptyState.classList.add('hidden');
    elements.archiveGrid.innerHTML = items.map(cardHtml).join('');

    elements.archiveGrid.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', () => openDetailModal(card.dataset.id));
    });
  }

  function cardHtml(item) {
    return `
      <button class="card" type="button" data-id="${item.id}" aria-label="${escapeHtml(item.title)}">
        <span class="card__img"><img src="${item.thumb || ''}" alt="" loading="lazy" decoding="async" /></span>
        <span class="card__artist">${escapeHtml(item.artist)}</span>
        <span class="card__title">${escapeHtml(item.title)}</span>
      </button>`;
  }

  /* ================= 상세 ================= */

  async function openDetailModal(id) {
    const artwork = await ArtStorage.getArtworkById(id);
    if (!artwork) return;

    state.selectedArtwork = artwork;
    elements.detailBodyContainer.innerHTML = detailHtml(artwork);
    openModal(elements.modalDetail);
    elements.detailBodyContainer.scrollTop = 0;

    const detailFrame = elements.detailBodyContainer.querySelector('.plate--frame');
    if (detailFrame) {
      const image = detailFrame.querySelector('img');
      if (image && image.complete && image.naturalWidth) layoutFrame(detailFrame);
      else if (image) image.addEventListener('load', () => layoutFrame(detailFrame), { once: true });
    }
  }

  function detailHtml(artwork) {
    const r = artwork.analysisReport || null;
    const rating = Number(artwork.rating) || 0;
    const stars = rating ? '★'.repeat(rating) + '☆'.repeat(Math.max(0, 5 - rating)) : '';
    const voice = r?.docentVoice || r?.firstImpression || '';

    return `
      <figure class="plate--frame detail-plate" data-art-max="34">
        <div class="frame__mat">
          <img src="${artwork.image || artwork.thumb || ''}" alt="${escapeHtml(artwork.title)}" />
        </div>
      </figure>

      <header class="detail-head">
        <p class="detail-artist">${escapeHtml(artwork.artist)}</p>
        <h2 class="detail-title">${escapeHtml(artwork.title)}</h2>
      </header>

      <div class="detail-meta">
        ${artwork.location ? `<span>${escapeHtml(artwork.location)}</span>` : ''}
        ${artwork.viewDate ? `<span>${escapeHtml(artwork.viewDate)}</span>` : ''}
        ${stars ? `<span class="stars--read">${stars}</span>` : ''}
      </div>

      ${artwork.notes ? `
        <section class="detail-block">
          <p class="detail-label">나의 감상</p>
          <p class="detail-text">${escapeHtml(artwork.notes)}</p>
        </section>` : ''}

      ${voice ? `
        <section class="detail-block">
          <p class="detail-label">도슨트</p>
          <p class="detail-text">${escapeHtml(voice)}</p>
        </section>` : ''}

      ${r?.viewingPoint ? `
        <section class="detail-block">
          <p class="detail-label">보는 법</p>
          <p class="detail-text">${escapeHtml(r.viewingPoint)}</p>
        </section>` : ''}

      ${r?.artHistoricalContext?.narrative ? `
        <section class="detail-block">
          <p class="detail-label">미술사적 맥락</p>
          <p class="detail-text">${escapeHtml(r.artHistoricalContext.narrative)}</p>
        </section>` : ''}

      ${r?.interpretation?.symbolsAndThemes ? `
        <section class="detail-block">
          <p class="detail-label">해석</p>
          <p class="detail-text">${escapeHtml(r.interpretation.symbolsAndThemes)}</p>
        </section>` : ''}
    `;
  }

  /* ================= 이벤트 ================= */

  function setupEventListeners() {
    elements.navAnalysis.addEventListener('click', () => switchTab('analysis'));
    elements.navArchive.addEventListener('click', () => switchTab('archive'));
    elements.navAnalysisMobile.addEventListener('click', () => switchTab('analysis'));
    elements.navArchiveMobile.addEventListener('click', () => switchTab('archive'));

    let frameTimer;
    window.addEventListener('resize', () => {
      clearTimeout(frameTimer);
      frameTimer = setTimeout(layoutAllFrames, 120);
    });

    /* --- API 키 --- */
    const openApiKeyModal = () => {
      elements.inputGeminiApiKey.value = ArtAiDocent.getApiKey();
      elements.apiTestResultBox.classList.add('hidden');
      elements.apiTestResultBox.textContent = '';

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
    };

    elements.btnOpenApiKey.addEventListener('click', openApiKeyModal);
    elements.btnActionOpenApiFromError.addEventListener('click', () => {
      closeModal(elements.modalErrorHelp);
      openApiKeyModal();
    });

    elements.btnCloseApiKey.addEventListener('click', () => closeModal(elements.modalApiKey));

    elements.selectGeminiModel.addEventListener('change', (e) => {
      const isCustom = e.target.value === 'custom';
      elements.inputCustomGeminiModel.classList.toggle('hidden', !isCustom);
      if (isCustom) elements.inputCustomGeminiModel.focus();
    });

    elements.btnTestApiConnection.addEventListener('click', async () => {
      const key = elements.inputGeminiApiKey.value.trim();
      const box = elements.apiTestResultBox;
      if (!key) { elements.inputGeminiApiKey.focus(); return; }

      box.classList.remove('hidden');
      box.textContent = '확인 중…';
      elements.btnTestApiConnection.disabled = true;

      try {
        const available = await ArtAiDocent.fetchAvailableModels(key);
        const best = available.find(m => m === 'gemini-2.5-flash')
          || available.find(m => /2\.5-flash(?!-lite)/.test(m))
          || available.find(m => /flash/.test(m))
          || available[0];

        if (!best) throw new Error('사용 가능한 모델이 없습니다.');

        elements.selectGeminiModel.innerHTML = available
          .map(m => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`)
          .join('') + '<option value="custom">직접 입력…</option>';
        elements.selectGeminiModel.value = best;

        box.textContent = `연결됨 · ${best}`;
      } catch (err) {
        box.textContent = err.message;
      } finally {
        elements.btnTestApiConnection.disabled = false;
      }
    });

    elements.btnSaveApiKey.addEventListener('click', () => {
      const key = elements.inputGeminiApiKey.value.trim();
      if (!key) { elements.inputGeminiApiKey.focus(); return; }

      let model = elements.selectGeminiModel.value;
      if (model === 'custom') model = elements.inputCustomGeminiModel.value.trim() || ArtAiDocent.DEFAULT_MODEL;

      ArtAiDocent.setApiKey(key);
      ArtAiDocent.setSelectedModel(model);
      updateApiKeyStatusUI();
      closeModal(elements.modalApiKey);
      showToast('저장했습니다');
    });

    elements.btnDeleteApiKey.addEventListener('click', () => {
      ArtAiDocent.setApiKey('');
      elements.inputGeminiApiKey.value = '';
      updateApiKeyStatusUI();
      closeModal(elements.modalApiKey);
      showToast('삭제했습니다');
    });

    /* --- 알림 --- */
    elements.btnActionTryDemo.addEventListener('click', runDemoReport);
    elements.btnCloseErrorHelp.addEventListener('click', () => closeModal(elements.modalErrorHelp));

    /* --- 업로드 --- */
    elements.analysisCameraInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files[0]) await handleMainArtworkFile(e.target.files[0]);
    });
    elements.analysisGalleryInput.addEventListener('change', async (e) => {
      if (e.target.files && e.target.files[0]) await handleMainArtworkFile(e.target.files[0]);
    });

    const dropzone = elements.analysisDropzone;
    ['dragenter', 'dragover'].forEach(evt => dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      dropzone.classList.add('is-dragover');
    }));
    ['dragleave', 'dragend'].forEach(evt => dropzone.addEventListener(evt, () => dropzone.classList.remove('is-dragover')));
    dropzone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropzone.classList.remove('is-dragover');
      if (e.dataTransfer?.files?.[0]) await handleMainArtworkFile(e.dataTransfer.files[0]);
    });

    elements.btnRemoveMainImg.addEventListener('click', () => {
      state.mainImageDataUrl = null;
      state.mainThumbUrl = null;
      state.currentSavedId = null;
      state.cropHistory = [];
      updateUndoCropUI();
      elements.analysisCameraInput.value = '';
      elements.analysisGalleryInput.value = '';
      elements.analysisMainPreviewImg.src = '';
      elements.analysisMainPreviewBox.classList.add('hidden');
      elements.analysisDropzoneWrapper.classList.remove('hidden');
    });

    elements.btnCropMainImg.addEventListener('click', () => {
      if (!state.mainImageDataUrl || !window.ArtCropper) return;
      window.ArtCropper.open(state.mainImageDataUrl, applyCropResult);
    });

    elements.btnUndoCrop.addEventListener('click', undoLastCrop);

    elements.analysisLabelImageInput.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const result = await optimizeImage(file, { maxDimension: 1000, quality: 0.8, thumbDimension: 240, thumbQuality: 0.7 });
        state.labelImageDataUrl = result.dataUrl;
        elements.labelImageStatus.textContent = file.name;
        elements.btnRemoveLabelImg.classList.remove('hidden');
      } catch (err) {
        showToast(err.message);
      }
    });

    elements.btnRemoveLabelImg.addEventListener('click', () => {
      state.labelImageDataUrl = null;
      elements.analysisLabelImageInput.value = '';
      elements.labelImageStatus.textContent = '';
      elements.btnRemoveLabelImg.classList.add('hidden');
    });

    /* --- 분석 / 결과 --- */
    elements.btnStartAnalysis.addEventListener('click', startAnalysis);
    elements.btnQuickNextPhoto.addEventListener('click', startNextScan);
    elements.btnToggleDeepAnalysis.addEventListener('click', toggleDeepAnalysis);
    elements.btnConfirmSaveArchive.addEventListener('click', saveToCatalog);

    elements.btnResultExportPdf.addEventListener('click', () => {
      if (!state.currentAnalysisResult || !state.mainImageDataUrl) return;
      ArtCatalogPrinter.print({
        id: state.currentSavedId,
        title: state.currentAnalysisResult.suggestedTitle,
        artist: state.currentAnalysisResult.suggestedArtist,
        location: '',
        viewDate: todayISO(),
        rating: 0,
        notes: '',
        image: state.mainImageDataUrl,
        thumb: state.mainThumbUrl || state.mainImageDataUrl,
        analysisReport: state.currentAnalysisResult
      });
    });

    /* --- 내 도록 --- */
    elements.btnOpenArchiveTools.addEventListener('click', () => openModal(elements.modalArchiveTools));
    elements.btnCloseArchiveTools.addEventListener('click', () => closeModal(elements.modalArchiveTools));

    let searchTimer;
    elements.searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        state.searchKeyword = e.target.value;
        loadArchive();
      }, 200);
    });
    elements.ratingFilterSelect.addEventListener('change', (e) => {
      state.ratingFilter = Number(e.target.value);
      loadArchive();
    });
    elements.sortSelect.addEventListener('change', (e) => {
      state.sortBy = e.target.value;
      loadArchive();
    });

    elements.btnBackupExport.addEventListener('click', async () => {
      try {
        const count = await ArtStorage.exportBackup();
        showToast(`백업 파일을 내려받았습니다 (${count}점)`);
      } catch (err) {
        showToast(err.message);
      }
    });

    elements.inputBackupImport.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (evt) => {
        try {
          const added = await ArtStorage.importBackup(evt.target.result);
          showToast(`${added}점을 복원했습니다`);
          await loadArchive();
        } catch (err) {
          showToast(err.message);
        } finally {
          e.target.value = '';
        }
      };
      reader.readAsText(file);
    });

    /* --- 상세 --- */
    elements.btnCloseDetail.addEventListener('click', () => closeModal(elements.modalDetail));

    elements.btnDetailExportPdf.addEventListener('click', () => {
      if (state.selectedArtwork) ArtCatalogPrinter.print(state.selectedArtwork);
    });

    elements.btnDetailDelete.addEventListener('click', async () => {
      if (!state.selectedArtwork) return;
      if (!confirm('이 작품을 지울까요?')) return;
      await ArtStorage.deleteArtwork(state.selectedArtwork.id);
      closeModal(elements.modalDetail);
      await loadArchive();
      showToast('지웠습니다');
    });

    elements.btnDetailEdit.addEventListener('click', () => {
      if (!state.selectedArtwork) return;
      const a = state.selectedArtwork;
      elements.editArtworkTitle.value = a.title || '';
      elements.editArtworkArtist.value = a.artist || '';
      elements.editArtworkLocation.value = a.location || '';
      elements.editArtworkDate.value = a.viewDate || '';
      elements.editArtworkNotes.value = a.notes || '';
      state.editRating = Number(a.rating) || 0;

      setupStarRating(elements.editStarRating, (r) => { state.editRating = r; });
      updateStarUI(elements.editStarRating, state.editRating);

      openModal(elements.modalEditArtwork);
    });

    elements.btnCloseEditArtwork.addEventListener('click', () => closeModal(elements.modalEditArtwork));
    elements.btnCancelEditArtwork.addEventListener('click', () => closeModal(elements.modalEditArtwork));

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
      closeModal(elements.modalEditArtwork);
      await openDetailModal(updated.id);
      await loadArchive();
    });

    /* --- 닫기 동작 --- */
    const modals = [
      elements.modalApiKey, elements.modalErrorHelp, elements.modalArchiveTools,
      elements.modalDetail, elements.modalEditArtwork
    ];
    modals.forEach(modal => modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    }));
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const open = document.querySelector('.modal-overlay:not(.hidden)');
      if (open) closeModal(open);
    });
  }

  init();
});
