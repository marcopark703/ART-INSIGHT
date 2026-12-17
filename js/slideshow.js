/**
 * ART INSIGHT — 감상 모드
 * 작품을 벽에 걸어 놓 듯 크게 보여 주고, 해설을 가사처럼 아래로 흐르게 한다.
 * 음악은 외부 파일 없이 Web Audio 로 만드는 조용한 패드. 기본은 꺼짐.
 */

const ArtSlideshow = {
  items: [],
  index: 0,
  timer: null,
  paused: false,
  rafId: null,
  startedAt: 0,
  duration: 9000,
  audio: null,
  musicOn: false,
  bound: false,
  switching: false,

  open(items) {
    if (!items || !items.length) {
      ArtUI.toast('감상할 작품이 없습니다');
      return;
    }
    this.items = items;
    this.index = 0;
    this.bind();

    const root = document.getElementById('slideshow');
    root.classList.remove('hidden');
    root.setAttribute('aria-hidden', 'false');
    document.body.classList.add('no-scroll');

    this.show(0, { immediate: true });
  },

  close() {
    const root = document.getElementById('slideshow');
    if (!root) return;
    root.classList.add('hidden');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('no-scroll');
    this.stopTimer();
    this.pauseMusic(true);
  },

  bind() {
    if (this.bound) return;
    this.bound = true;

    document.getElementById('ss-close')?.addEventListener('click', () => this.close());
    document.getElementById('ss-prev')?.addEventListener('click', () => this.go(-1));
    document.getElementById('ss-next')?.addEventListener('click', () => this.go(1));
    document.getElementById('ss-music')?.addEventListener('click', () => this.toggleMusic());

    document.addEventListener('keydown', (e) => {
      if (document.getElementById('slideshow')?.classList.contains('hidden')) return;
      if (e.key === 'Escape') this.close();
      if (e.key === 'ArrowRight') this.go(1);
      if (e.key === 'ArrowLeft') this.go(-1);
      if (e.key === ' ') { e.preventDefault(); this.paused = !this.paused; }
    });

    // 손가락으로 넘기기
    const stage = document.querySelector('.ss-stage');
    let startX = 0;
    let startY = 0;
    stage?.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }, { passive: true });
    stage?.addEventListener('touchend', (e) => {
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) this.go(dx < 0 ? 1 : -1);
    }, { passive: true });
  },

  go(step) {
    const next = this.index + step;
    if (next < 0 || next >= this.items.length) return;
    this.show(next);
  },

  show(index, { immediate = false } = {}) {
    const item = this.items[index];
    if (!item) return;
    this.index = index;

    const root = document.getElementById('slideshow');
    const apply = () => {
      const img = document.getElementById('ss-img');
      if (img) {
        img.src = item.src;
        img.alt = item.title || '작품';
      }
      this.setText('ss-style', item.style);
      this.setText('ss-title', item.title || '제목 없음');
      this.setText('ss-artist', item.artist);
      this.setText('ss-docent', item.docent || '');

      const count = document.getElementById('ss-count');
      if (count) count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(this.items.length).padStart(2, '0')}`;

      document.getElementById('ss-prev')?.toggleAttribute('disabled', index === 0);
      document.getElementById('ss-next')?.toggleAttribute('disabled', index === this.items.length - 1);

      const text = document.getElementById('ss-text');
      if (text) text.scrollTop = 0;

      this.preloadNext();
      this.restartTimer();
    };

    if (immediate) {
      root.classList.remove('is-fading');
      apply();
      return;
    }

    this.switching = true;
    root.classList.add('is-fading');
    setTimeout(() => {
      apply();
      root.classList.remove('is-fading');
      this.switching = false;
    }, 260);
  },

  setText(id, value) {
    const node = document.getElementById(id);
    if (!node) return;
    node.textContent = value || '';
    node.style.display = value ? '' : 'none';
  },

  preloadNext() {
    const next = this.items[this.index + 1];
    if (!next) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = next.src;
  },

  restartTimer() {
    this.stopTimer();
    this.startedAt = performance.now();
    const bar = document.getElementById('ss-progress-bar');
    const tick = () => {
      if (this.paused) {
        this.startedAt = performance.now();
      } else {
        const elapsed = performance.now() - this.startedAt;
        const progress = Math.min(1, elapsed / this.duration);
        if (bar) bar.style.width = `${progress * 100}%`;
        if (progress >= 1) {
          if (this.index < this.items.length - 1) this.show(this.index + 1);
          else { bar.style.width = '100%'; this.stopTimer(); }
          return;
        }
      }
      this.rafId = requestAnimationFrame(tick);
    };
    if (bar) bar.style.width = '0%';
    this.rafId = requestAnimationFrame(tick);
  },

  stopTimer() {
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  },

  /* ---------------- 음악 ---------------- */

  toggleMusic() {
    if (this.musicOn) {
      this.pauseMusic();
      ArtUI.toast('음악을 껐습니다');
      return;
    }
    this.playMusic();
  },

  playMusic() {
    try {
      if (!this.audio) this.audio = this.createPad();
      const ctx = this.audio.ctx;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;
      this.audio.master.gain.cancelScheduledValues(now);
      this.audio.master.gain.setValueAtTime(this.audio.master.gain.value, now);
      this.audio.master.gain.linearRampToValueAtTime(0.055, now + 2.4);
      this.musicOn = true;
      const btn = document.getElementById('ss-music');
      if (btn) { btn.classList.add('is-on'); btn.setAttribute('aria-pressed', 'true'); }
    } catch {
      ArtUI.toast('이 브라우저에서는 음악을 켤 수 없습니다');
    }
  },

  pauseMusic(silent) {
    if (!this.audio) return;
    const ctx = this.audio.ctx;
    const now = ctx.currentTime;
    this.audio.master.gain.cancelScheduledValues(now);
    this.audio.master.gain.setValueAtTime(this.audio.master.gain.value, now);
    this.audio.master.gain.linearRampToValueAtTime(0.0001, now + 1.1);
    this.musicOn = false;
    const btn = document.getElementById('ss-music');
    if (btn) { btn.classList.remove('is-on'); btn.setAttribute('aria-pressed', 'false'); }
    if (!silent) return;
  },

  /** 낮게 깔리는 화음과 아주 느린 물결 — 외부 오디오 파일 없이 만든다 */
  createPad() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();

    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 820;
    filter.Q.value = 0.4;

    master.connect(filter);
    filter.connect(ctx.destination);

    // C 단조의 열린 화음
    const voices = [
      { freq: 130.81, type: 'sine', gain: 0.5, detune: -4 },
      { freq: 196.00, type: 'sine', gain: 0.36, detune: 3 },
      { freq: 261.63, type: 'triangle', gain: 0.2, detune: -2 },
      { freq: 392.00, type: 'sine', gain: 0.12, detune: 5 }
    ];

    const oscillators = voices.map((voice, i) => {
      const osc = ctx.createOscillator();
      osc.type = voice.type;
      osc.frequency.value = voice.freq;
      osc.detune.value = voice.detune;

      const gain = ctx.createGain();
      gain.gain.value = voice.gain;

      // 아주 느린 숨쉬기 (8~13초 주기)
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08 + i * 0.017;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = voice.gain * 0.42;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);

      osc.connect(gain);
      gain.connect(master);
      osc.start();
      lfo.start();
      return { osc, lfo };
    });

    // 필터가 천천히 열렸다 닫힌다
    const filterLfo = ctx.createOscillator();
    filterLfo.frequency.value = 0.035;
    const filterDepth = ctx.createGain();
    filterDepth.gain.value = 220;
    filterLfo.connect(filterDepth);
    filterDepth.connect(filter.frequency);
    filterLfo.start();

    return { ctx, master, oscillators, filterLfo };
  }
};

window.ArtSlideshow = ArtSlideshow;
