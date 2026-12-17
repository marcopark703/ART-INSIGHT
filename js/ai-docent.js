/**
 * ART INSIGHT — Fast Docent & In-Depth Curatorial Engine
 * 1단계 퀵 도슨트 + 2단계 심층 평론, Gemini v1beta generateContent 전용 (표준 모델)
 */
const ArtAiDocent = {
  STORAGE_KEY: 'art_insight_gemini_api_key',
  MODEL_STORAGE_KEY: 'art_insight_gemini_model',
  DEFAULT_MODEL: 'gemini-2.5-flash-lite',
  FALLBACK_MODEL: 'gemini-2.5-flash',
  API_BASE: 'https://generativelanguage.googleapis.com/v1beta',
  TIMEOUT_MS: 15000,

  /* ---------------- 설정 ---------------- */

  getApiKey() {
    return (localStorage.getItem(this.STORAGE_KEY) || '').trim();
  },

  setApiKey(key) {
    if (!key || !key.trim()) localStorage.removeItem(this.STORAGE_KEY);
    else localStorage.setItem(this.STORAGE_KEY, key.trim());
  },

  hasApiKey() {
    const key = this.getApiKey();
    return Boolean(key && key.length > 15);
  },

  getSelectedModel() {
    const stored = (localStorage.getItem(this.MODEL_STORAGE_KEY) || '').trim();
    if (!stored) return this.DEFAULT_MODEL;
    // 이전 버전이 저장해 둔 존재하지 않는 모델명(gemini-3.x)이나 느린 2.5-flash 기본값은 초고속 lite로 전환
    if (/^gemini-3\.[0-9]/.test(stored) || stored === 'gemini-2.5-flash') {
      localStorage.setItem(this.MODEL_STORAGE_KEY, this.DEFAULT_MODEL);
      return this.DEFAULT_MODEL;
    }
    return stored;
  },

  setSelectedModel(modelName) {
    const name = (modelName || this.DEFAULT_MODEL).trim() || this.DEFAULT_MODEL;
    localStorage.setItem(this.MODEL_STORAGE_KEY, name);
  },

  /* ---------------- 이미지 ---------------- */

  parseBase64(dataUrl) {
    if (!dataUrl || typeof dataUrl !== 'string') {
      throw new Error('유효한 이미지 데이터가 전달되지 않았습니다.');
    }
    const m = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!m) throw new Error('이미지 데이터 형식을 읽을 수 없습니다.');
    return { mimeType: m[1], data: m[2] };
  },

  /* ---------------- 모델 목록 조회 (설정 화면) ---------------- */

  async fetchAvailableModels(apiKey) {
    const key = (apiKey || this.getApiKey()).trim();
    if (!key) throw new Error('API 키가 입력되지 않았습니다.');

    const res = await this.withTimeout(
      (signal) => fetch(`${this.API_BASE}/models?pageSize=100`, {
        headers: { 'x-goog-api-key': key },
        signal
      }),
      this.TIMEOUT_MS
    );

    if (!res.ok) {
      const detail = await this.readError(res);
      throw new Error(detail || `모델 목록을 가져오지 못했습니다 (HTTP ${res.status}).`);
    }

    const data = await res.json();
    return (data.models || [])
      .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map(m => String(m.name || '').replace(/^models\//, ''))
      .filter(n => n && !/embedding|aqa|imagen|veo|tts/i.test(n));
  },

  /* ---------------- 프롬프트 ---------------- */

  buildQuickDocentPrompt(authorNotes = '') {
    return `당신은 관람객 바로 옆에서 다정하고 세련되게 귀띔해 주는 미술관 수석 도슨트입니다.
업로드된 그림을 보고, 전시장에서 바로 감상에 도움이 될 핵심만 품격 있는 목소리로 전해 주세요.

[작성 원칙]
1. 논문이나 블로그처럼 길게 쓰지 마십시오.
2. "이 작품은요..." 하고 조곤조곤 짚어 주는 자연스러운 대화체(~입니다, ~해 보세요)를 쓰십시오.
3. 미술사조를 숫자나 백분율로 표기하지 마십시오.
4. 설명이나 코드블록 없이 아래 JSON만 출력하십시오.

JSON 구조:
{
  "suggestedTitle": "작품명 (추정 제목, 모르면 어울리는 제목)",
  "suggestedArtist": "작가명 (추정, 모르면 작자 미상)",
  "artStyle": "핵심 화풍 한 줄 (예: 인상주의적 빛과 표현주의적 색채)",
  "docentVoice": "도슨트의 핵심 해설 (첫인상, 분위기, 어떤 마음으로 그렸을지 2~3문장)",
  "viewingPoint": "지금 눈여겨볼 감상 팁 (어느 부분의 색채·붓터치·형태를 보면 좋을지 1~2문장)"
}
${authorNotes ? `[참고자료 / 작가 노트]: ${authorNotes}` : ''}`;
  },

  buildDeepDocentPrompt(quickData, authorNotes = '', labelText = '') {
    return `당신은 권위 있는 아트 매거진의 미술 평론가이자 미술사학자입니다.
퀵 도슨트 정보("${quickData?.suggestedTitle || '작품'}" / "${quickData?.suggestedArtist || '작가'}")를 바탕으로
이 작품의 미술사적 맥락, 조형 요소, 시각적으로 닮은 거장 3인, 다각적 해석을 심층 분석하십시오.
미술사조를 백분율이나 숫자로 분류하지 마십시오. 설명 없이 아래 JSON만 출력하십시오.

JSON 구조:
{
  "artHistoricalContext": {
    "movements": ["관련 미술사조 1", "사조 2"],
    "narrative": "미술사적 맥락과 사조들의 상호작용 평론 (4~6문장)"
  },
  "formalElements": {
    "color": "주요 색상과 색채 대비의 정서적 효과",
    "composition": "화면 구성과 시선의 흐름",
    "form": "형태의 왜곡과 구상/추상성",
    "brushworkAndTexture": "붓질과 마티에르, 재료의 물성",
    "lightAndShadow": "빛과 명암의 운용"
  },
  "similarArtists": [
    { "name": "작가 1", "artisticStyle": "대표 화풍", "similarities": "시각적 유사점", "differences": "화풍의 차이", "keyWork": "대표 참고작" },
    { "name": "작가 2", "artisticStyle": "대표 화풍", "similarities": "시각적 유사점", "differences": "화풍의 차이", "keyWork": "대표 참고작" },
    { "name": "작가 3", "artisticStyle": "대표 화풍", "similarities": "시각적 유사점", "differences": "화풍의 차이", "keyWork": "대표 참고작" }
  ],
  "interpretation": {
    "symbolsAndThemes": "상징과 철학적 사유",
    "multiplePerspectives": "열린 다각적 해석과 사유의 질문"
  },
  "authorIntentVsAiPerspective": {
    "hasAuthorNote": ${Boolean(authorNotes || labelText)},
    "authorIntent": "작가가 밝힌 의도 (자료 없으면 '자료 미첨부')",
    "aiObservation": "AI가 시각적으로 관찰한 특징",
    "comparativeAnalysis": "작가의 의도와 시각적 관찰의 비교"
  },
  "appreciationGuide": {
    "focusPoints": ["심층 주목 포인트 1", "포인트 2"],
    "reflectiveQuestions": ["사유의 질문 1", "질문 2"]
  }
}`;
  },

  // 1단계 퀵 도슨트 전용: 긴 변 640px로 가볍게 줄여 전송 속도 단축
  shrinkDataUrl(dataUrl, maxDim = 640, quality = 0.75) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h || (w <= maxDim && h <= maxDim)) { resolve(dataUrl); return; }
        const scale = maxDim / Math.max(w, h);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  },

  /* ---------------- 1단계: 퀵 도슨트 ---------------- */

  async analyzeQuickDocent({ mainImageDataUrl, authorNotes = '' }) {
    if (!this.hasApiKey()) throw new Error('API_KEY_REQUIRED: Gemini API 키가 설정되지 않았습니다.');
    const lightUrl = await this.shrinkDataUrl(mainImageDataUrl, 640, 0.75);
    const img = this.parseBase64(lightUrl);

    return this.generate({
      parts: [
        { text: this.buildQuickDocentPrompt(authorNotes) },
        { inlineData: { mimeType: img.mimeType, data: img.data } }
      ],
      temperature: 0.25,
      maxOutputTokens: 900
    });
  },

  /* ---------------- 2단계: 심층 평론 ---------------- */

  async analyzeDeepDocent({ mainImageDataUrl, quickData, authorNotes = '', labelText = '' }) {
    if (!this.hasApiKey()) throw new Error('API_KEY_REQUIRED: Gemini API 키가 설정되지 않았습니다.');
    const img = this.parseBase64(mainImageDataUrl);

    return this.generate({
      parts: [
        { text: this.buildDeepDocentPrompt(quickData, authorNotes, labelText) },
        { inlineData: { mimeType: img.mimeType, data: img.data } }
      ],
      temperature: 0.3,
      maxOutputTokens: 8192
    });
  },

  /* ---------------- 호출 코어 ---------------- */

  buildBodyForModel(model, baseBody) {
    if (/^gemini-2\.5-flash/i.test(model)) {
      return {
        ...baseBody,
        generationConfig: {
          ...baseBody.generationConfig,
          thinkingConfig: { thinkingBudget: 0 }
        }
      };
    }
    return baseBody;
  },

  async generate({ parts, temperature = 0.3, maxOutputTokens = 2048 }) {
    const baseBody = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature,
        topP: 0.95,
        maxOutputTokens,
        responseMimeType: 'application/json'
      }
    };

    const selected = this.getSelectedModel();

    try {
      const data = await this.requestModel(selected, this.buildBodyForModel(selected, baseBody));
      return this.extractJson(data);
    } catch (err) {
      if (err.code === 'API_KEY_INVALID' || err.code === 'API_KEY_REQUIRED') throw err;

      // 404 / 503 / 타임아웃 시 다른 Flash 모델로 1회 자동 전환
      if (err.code === 'MODEL_NOT_FOUND' || err.code === 'SERVER_BUSY' || err.code === 'TIMEOUT') {
        try {
          const discovered = await this.discoverBestFlashModel(selected);
          if (discovered && discovered !== selected) {
            if (err.code === 'MODEL_NOT_FOUND') this.setSelectedModel(discovered);
            const data = await this.requestModel(discovered, this.buildBodyForModel(discovered, baseBody));
            return this.extractJson(data);
          }
        } catch (fallbackErr) {
          if (fallbackErr.code === 'API_KEY_INVALID') throw fallbackErr;
          throw new Error(fallbackErr.message || err.message);
        }
      }
      throw err;
    }
  },

  async discoverBestFlashModel(excludeModel = '') {
    const models = await this.fetchAvailableModels();
    const candidates = models.filter(m => m !== excludeModel && /gemini/i.test(m));
    if (!candidates.length) return '';

    // 최신 flash 계열 우선 (vision/multimodal 지원 모델)
    const flash = candidates.filter(m => /flash/i.test(m) && !/lite|8b|tts|audio|live/i.test(m));
    const pool = flash.length ? flash : candidates.filter(m => /flash/i.test(m));
    const finalPool = pool.length ? pool : candidates;

    // 버전 숫자 내림차순 정렬 (예: gemini-2.5-flash, gemini-3-flash 등)
    finalPool.sort((a, b) => {
      const va = parseFloat((a.match(/gemini-(\d+(?:\.\d+)?)/i) || [0, '0'])[1]);
      const vb = parseFloat((b.match(/gemini-(\d+(?:\.\d+)?)/i) || [0, '0'])[1]);
      return vb - va;
    });
    return finalPool[0];
  },

  async requestModel(model, body) {
    const url = `${this.API_BASE}/models/${encodeURIComponent(model)}:generateContent`;
    let res;

    try {
      res = await this.withTimeout(
        (signal) => fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.getApiKey()
          },
          body: JSON.stringify(body),
          signal
        }),
        this.TIMEOUT_MS
      );
    } catch (err) {
      if (err.name === 'AbortError') {
        const e = new Error('서버 응답이 늦어 15초에서 요청을 멈췄습니다. 네트워크를 확인하고 다시 시도해 주세요.');
        e.code = 'TIMEOUT';
        throw e;
      }
      throw new Error('네트워크에 연결하지 못했습니다. 연결 상태를 확인해 주세요.');
    }

    if (!res.ok) {
      const detail = await this.readError(res);
      const message = detail || `HTTP ${res.status}`;

      if (res.status === 400 && /API key not valid|API_KEY_INVALID/i.test(message)) {
        const e = new Error('입력하신 Gemini API 키가 올바르지 않습니다. Google AI Studio에서 키를 다시 확인해 주세요.');
        e.code = 'API_KEY_INVALID';
        throw e;
      }
      if (res.status === 429) {
        throw new Error('요청이 잠시 몰렸습니다(무료 한도). 1분쯤 뒤에 다시 시도해 주세요.');
      }
      if (res.status === 503) {
        const e = new Error('구글 서버가 잠시 혼잡합니다. 잠시 뒤 다시 시도해 주세요.');
        e.code = 'SERVER_BUSY';
        throw e;
      }
      if (res.status === 404) {
        const e = new Error(`선택한 모델(${model})을 이 키로 쓸 수 없습니다. 설정에서 다른 모델을 골라 주세요.`);
        e.code = 'MODEL_NOT_FOUND';
        throw e;
      }
      throw new Error(message);
    }

    return res.json();
  },

  async readError(res) {
    try {
      const data = await res.json();
      return data?.error?.message || '';
    } catch {
      return '';
    }
  },

  // 주어진 요청을 ms 안에 끝내지 못하면 중단한다 (12회 재시도 같은 정지 방지)
  async withTimeout(makeRequest, ms) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ms);
    try {
      return await makeRequest(controller.signal);
    } finally {
      clearTimeout(timer);
    }
  },

  /* ---------------- 응답 파싱 ---------------- */

  extractJson(data) {
    const candidate = data?.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const text = parts.filter(p => typeof p.text === 'string').map(p => p.text).join('').trim();

    if (!text) {
      if (candidate?.finishReason === 'SAFETY') {
        throw new Error('이 이미지는 안전 정책상 분석할 수 없습니다. 다른 작품 사진으로 시도해 주세요.');
      }
      if (candidate?.finishReason === 'MAX_TOKENS') {
        throw new Error('AI 응답이 길이 제한에서 잘렸습니다. 잠시 후 다시 시도해 주세요.');
      }
      throw new Error('AI 응답이 비어 있습니다. 다시 시도해 주세요.');
    }

    const cleaned = text
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    try {
      return JSON.parse(cleaned);
    } catch {
      const start = cleaned.indexOf('{');
      const end = cleaned.lastIndexOf('}');
      if (start !== -1 && end > start) {
        try { return JSON.parse(cleaned.slice(start, end + 1)); } catch { /* fall through */ }
      }
      throw new Error('AI 응답을 해석하지 못했습니다. 다시 시도해 주세요.');
    }
  },

  /* ---------------- 도록 한 칸: 작품 하나 ---------------- */

  buildArtworkPrompt({ catalogTitle = '', note = '' } = {}) {
    return `당신은 전시장에서 관람객 옆에 조용히 서서 귀띔해 주는 미술관 도슨트입니다.
사진 속 작품을 보고, 도록의 한 칸에 들어갈 짧은 글을 씁니다.

[원칙]
1. 사진으로 확인할 수 없는 사실(작가의 실명, 제작 연도, 소장처)은 단정하지 마십시오. 모르면 작가를 '작자 미상'으로 두십시오.
2. 담백한 존댓말(~입니다, ~해 보세요)로 2~4문장.
3. 미술사조를 숫자나 백분율로 쓰지 마십시오.
4. 설명이나 코드블록 없이 아래 JSON만 출력하십시오.

JSON 구조:
{
  "title": "작품명 (사진에서 읽히지 않으면 보는 이에게 어울리는 짧은 제목)",
  "artist": "작가명 (모르면 '작자 미상')",
  "style": "화풍·사조 한 줄 (예: 인상주의의 빛, 표현주의적 색채)",
  "docent": "첫인상과 눈여겨볼 지점을 담은 해설 (2~4문장)"
}
${catalogTitle ? `도록 제목: ${catalogTitle}` : ''}
${note ? `참고: ${note}` : ''}`;
  },

  async describeArtwork({ imageDataUrl, catalogTitle = '', note = '' }) {
    if (!this.hasApiKey()) {
      const e = new Error('Gemini API 키가 설정되지 않았습니다.');
      e.code = 'API_KEY_REQUIRED';
      throw e;
    }
    const lightUrl = await this.shrinkDataUrl(imageDataUrl, 640, 0.78);
    const img = this.parseBase64(lightUrl);

    const data = await this.generate({
      parts: [
        { text: this.buildArtworkPrompt({ catalogTitle, note }) },
        { inlineData: { mimeType: img.mimeType, data: img.data } }
      ],
      temperature: 0.35,
      maxOutputTokens: 700
    });

    const str = (v) => (typeof v === 'string' ? v.trim() : '');
    return {
      title: str(data.title) || str(data.suggestedTitle),
      artist: str(data.artist) || str(data.suggestedArtist),
      style: str(data.style) || str(data.artStyle),
      docent: str(data.docent) || str(data.docentVoice)
    };
  },

  /* ---------------- 체험용 샘플 ---------------- */

  sampleArtwork(index = 0) {
    const pool = [
      {
        title: '아르장퇴유의 센강', artist: '클로드 모네',
        style: '인상주의 · 빛의 순간',
        docent: '수면 위로 흔들리는 빛을 붓질 하나하나로 붙잡아 둔 그림입니다. 물결의 반짝임과 하늘의 옅은 구름을 나란히 놓고 보시면, 화가가 같은 순간을 서로 다른 두 빛으로 나누어 담은 것이 보입니다.'
      },
      {
        title: '별이 빛나는 밤', artist: '빈센트 반 고흐',
        style: '후기 인상주의 · 표현주의',
        docent: '밤하늘을 소용돌이치는 붓질로 가득 채웠습니다. 왼쪽 전면의 짙은 사이프러스가 화면을 세로로 가르며 시선을 위로 끌어올리고, 그 위로 노란 별빛이 흩어져 있습니다.'
      },
      {
        title: '춤 (La Danse)', artist: '앙리 마티스',
        style: '야수파 · 원색의 평면',
        docent: '손을 맞잡은 다섯 사람이 원을 그리며 도는 장면입니다. 배경의 파랑과 초록, 인물의 붉음이 서로 부딪히지 않고 같은 리듬 위에 놓인 점을 눈여겨보세요.'
      },
      {
        title: '그네', artist: '장 오노레 프라고나르',
        style: '로코코 · 부드러운 빛',
        docent: '나뭇가지 사이로 스며드는 빛이 그네에 앉은 인물을 감싸고 있습니다. 표정과 시선의 방향이 만들어 내는 은근한 이야기를 따라가 보시면 그림이 한 폭의 무대처럼 느껴집니다.'
      },
      {
        title: '여름 저녁', artist: '조르주 쇠라',
        style: '신인상주의 · 점묘',
        docent: '멀리서 보면 하나의 색면이지만 가까이 다가가면 수많은 점이 모여 있습니다. 물가에 앉은 사람들의 윤곽을 이루는 점들의 온도를 비교해 보시면 강가의 공기가 눈앞에 서는 듯합니다.'
      },
      {
        title: '산책', artist: '피에르 오귀스트 르누아르',
        style: '인상주의 · 인물의 온기',
        docent: '햇빛을 받은 모자와 옷자락의 경계가 부드럽게 번집니다. 사람의 얼굴보다 그 주변의 빛을 더 자세히 그린 화가의 습관이 이 장면을 따뜻하게 만듭니다.'
      },
      {
        title: '밤의 사색', artist: '에드바르 뭉크',
        style: '표현주의 · 내면의 풍경',
        docent: '어두운 화면 한켠에 선 인물의 어깨선이 길게 늘어져 있습니다. 배경의 색을 따라가 보시면 인물이 서 있는 공간보다 그가 느끼는 시간이 먼저 보입니다.'
      },
      {
        title: '정원이 있는 창', artist: '앙리 마티스',
        style: '실내의 빛 · 장식적 구성',
        docent: '창틀과 화분, 벽지의 무늬가 같은 평면 위에 놓여 있습니다. 안과 밖의 경계가 흐려지는 지점을 찾아보시면 화가가 방 안의 공기를 어떻게 그렸는지 알 수 있습니다.'
      },
      {
        title: '고요한 오후', artist: '에드워드 호퍼',
        style: '리얼리즘 · 도시의 정적',
        docent: '창문으로 들어온 빛이 방 안의 사물을 하나씩 골라 비추고 있습니다. 사람이 없는 공간인데도 누군가 막 나간 듯한 기척이 남아 있는 것이 이 화가의 방식입니다.'
      },
      {
        title: '겨울 산', artist: '김환기',
        style: '한국 추상 · 점과 선',
        docent: '산의 형태를 남기지 않고 점과 선만으로 겨울의 공기를 옮겼습니다. 색이 옅어지는 자리에서 여백이 생기고, 그 여백이 다시 풍경처럼 읽히는 것을 느껴 보세요.'
      }
    ];
    const i = Number.isFinite(index) && index >= 0 ? index : 0;
    return { ...pool[i % pool.length] };
  },

  generateSampleQuickDocent() {
    return {
      suggestedTitle: '별이 빛나는 밤 (The Starry Night)',
      suggestedArtist: '빈센트 반 고흐 (Vincent van Gogh)',
      artStyle: '후기 인상주의와 표현주의의 격정적 소용돌이',
      docentVoice: '어둠이 내려앉은 밤하늘을 소용돌이치는 붓질과 찬란한 노란 별빛으로 가득 채운 작품입니다. 고흐가 생레미 요양원 창밖을 바라보며 느꼈던 깊은 고독과, 그래도 꺼지지 않는 자연의 생명력이 화면 가득 흐릅니다.',
      viewingPoint: '하늘 한가운데 크게 회오리치는 코발트 블루의 물결과, 왼쪽 전면에 솟아오른 짙은 사이프러스 나무의 상승하는 실루엣을 눈여겨보세요.'
    };
  },

  generateSampleDocentReport() {
    const quick = this.generateSampleQuickDocent();
    return {
      ...quick,
      firstImpression: quick.docentVoice,
      artHistoricalContext: {
        movements: ['후기 인상주의 (Post-Impressionism)', '표현주의 (Expressionism)'],
        narrative: '이 작품은 인상주의의 순간적 빛 관찰에서 출발했지만, 작가의 내면과 영적 감정을 드러내기 위해 형태를 주관적으로 왜곡한 후기 인상주의의 정점입니다. 격정적인 붓질과 원색의 대비는 훗날 독일 표현주의와 현대 추상미술로 이어지는 징검다리가 되었습니다.'
      },
      formalElements: {
        color: '울트라마린과 코발트 블루의 깊은 밤빛, 크롬 옐로우의 별빛이 극적인 보색 대비를 이룹니다.',
        composition: '왼쪽 전경의 수직적 사이프러스와 오른쪽으로 굽이치는 수평적 밤하늘이 시각적 균형을 만듭니다.',
        form: '자연의 모습을 넘어 소용돌이치는 리듬과 왜곡된 타원으로 단순화되었습니다.',
        brushworkAndTexture: '물감을 두껍게 덧바른 임파스토 기법으로 붓의 속도감과 거친 생명력이 살아 있습니다.',
        lightAndShadow: '자연의 광원 대신 화가의 내면에서 뿜어져 나오는 영적인 빛의 진동이 화면을 지배합니다.'
      },
      similarArtists: [
        {
          name: '에드바르 뭉크 (Edvard Munch)',
          artisticStyle: '초기 표현주의 · 상징주의',
          similarities: '물결치는 곡선과 왜곡된 공간으로 내면의 불안을 캔버스에 투영한 점',
          differences: '고흐가 자연의 생명력과 영성을 찬미한 반면, 뭉크는 실존적 불안과 죽음에 집중',
          keyWork: '절규 (The Scream, 1893)'
        },
        {
          name: '폴 고갱 (Paul Gauguin)',
          artisticStyle: '종합주의 · 후기 인상주의',
          similarities: '사실적 색채를 거부하고 감정과 상징을 담은 주관적 색채를 쓴 점',
          differences: '거칠고 역동적인 붓질 대신 평면적이고 장식적인 색면 구성을 추구',
          keyWork: '설교 후의 환영 (Vision after the Sermon, 1888)'
        },
        {
          name: '클로드 모네 (Claude Monet)',
          artisticStyle: '인상주의',
          similarities: '빛의 변화와 대기의 움직임을 포착하려는 시각적 탐구',
          differences: '모네가 객관적 자연광을 포착했다면, 고흐는 주관적 영혼의 파동을 그려 냄',
          keyWork: '수련 (Water Lilies, 1916)'
        }
      ],
      interpretation: {
        symbolsAndThemes: '하늘과 땅을 잇는 사이프러스는 영원과 슬픔을, 밤하늘의 별과 달은 고독 속에서도 꺼지지 않는 희망을 상징합니다.',
        multiplePerspectives: '정신적 고통 속의 발작적 환각이라는 해석과, 천문학적 관측과 성경적 상징이 결합된 계산된 성취라는 해석이 함께 존재합니다.'
      },
      authorIntentVsAiPerspective: {
        hasAuthorNote: true,
        authorIntent: '"지도에서 도시를 가리키는 검은 점을 보면 꿈을 꾸게 되듯, 별이 총총한 밤하늘을 볼 때마다 나는 늘 꿈을 꾼다."',
        aiObservation: '캔버스 전체에 반복된 짧고 굽이치는 붓터치는 감정의 폭발이 아니라 화면 전체를 엮는 조형적 일관성을 보여 줍니다.',
        comparativeAnalysis: '동생 테오에게 보낸 편지의 고요한 밤 묵상과 달리, 완성된 화면은 거대한 생명력이 요동치는 긴장감을 품고 있습니다.'
      },
      appreciationGuide: {
        focusPoints: [
          '하늘을 가로지르는 은하수 같은 소용돌이의 붓터치 방향',
          '고요한 마을 첨탑과 대비되는 전면 사이프러스의 거대한 어둠'
        ],
        reflectiveQuestions: [
          '화가는 왜 칠흑 같은 밤을 어둠이 아닌 노란빛과 푸른빛의 교향곡으로 그렸을까요?',
          '당신에게 가장 깊은 위안을 주는 밤하늘의 색채는 어떤 모습인가요?'
        ]
      }
    };
  }
};

window.ArtAiDocent = ArtAiDocent;
