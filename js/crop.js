/**
 * ART INSIGHT — Artwork Crop Tool
 * 순수 HTML5 Canvas + Pointer Events. 외부 라이브러리 0개.
 * 사진 가장자리의 벽·여백을 잘라내 그림만 남긴다.
 */
(function () {
  'use strict';

  const MIN_SEL = 40;      // 최소 선택 크기 (css px)
  const HANDLE_HIT = 26;   // 모서리 잡기 반경 (css px)
  const MAX_OUT = 1200;    // 결과 이미지 긴 변 최대 (px)

  const dom = {};
  let ctx = null;
  let img = null;
  let onApply = null;
  let dpr = 1;
  let W = 0;
  let H = 0;
  let rect = null;
  let drag = null;
  let loadToken = 0;

  /* ---------------- helpers ---------------- */

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

  function isOpen() {
    return Boolean(dom.modal) && !dom.modal.classList.contains('hidden');
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.decoding = 'async';
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('이미지를 열 수 없습니다.'));
      image.src = src;
    });
  }

  /* ---------------- 초기화 ---------------- */

  function init() {
    dom.modal = document.getElementById('modal-crop');
    dom.stage = document.getElementById('crop-stage');
    dom.canvas = document.getElementById('crop-canvas');
    dom.hint = document.getElementById('crop-hint');
    dom.apply = document.getElementById('btn-crop-apply');
    dom.cancel = document.getElementById('btn-crop-cancel');
    dom.reset = document.getElementById('btn-crop-reset');
    dom.closeBtn = document.getElementById('btn-close-crop');

    if (!dom.modal || !dom.canvas || !dom.stage) return;
    ctx = dom.canvas.getContext('2d');

    dom.canvas.addEventListener('pointerdown', onDown);
    dom.canvas.addEventListener('pointermove', onMove);
    dom.canvas.addEventListener('pointerup', onUp);
    dom.canvas.addEventListener('pointercancel', onUp);
    dom.apply.addEventListener('click', applyCrop);
    dom.cancel.addEventListener('click', close);
    dom.closeBtn.addEventListener('click', close);
    dom.reset.addEventListener('click', selectAll);
    dom.modal.addEventListener('click', (e) => {
      if (e.target === dom.modal) close();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) close();
    });
    window.addEventListener('resize', () => {
      if (isOpen() && img) layout(false);
    });
  }

  /* ---------------- 열기 / 닫기 ---------------- */

  async function open(dataUrl, callback) {
    if (!dom.modal || !dataUrl) return;

    const token = ++loadToken;
    onApply = callback;
    img = null;
    rect = null;
    drag = null;
    W = 0;
    H = 0;
    if (dom.apply) dom.apply.disabled = true;
    if (dom.hint) dom.hint.textContent = '모서리를 끌어 그림만 남기세요';

    dom.modal.classList.remove('hidden');
    document.body.classList.add('no-scroll');

    try {
      const image = await loadImage(dataUrl);
      if (token !== loadToken) return;
      img = image;
      if (dom.apply) dom.apply.disabled = false;
      layout(true);
    } catch (err) {
      if (token !== loadToken) return;
      if (dom.hint) dom.hint.textContent = err.message || '이미지를 열 수 없습니다.';
    }
  }

  function close() {
    if (!dom.modal) return;
    loadToken += 1;
    img = null;
    rect = null;
    drag = null;
    onApply = null;
    dom.modal.classList.add('hidden');
    if (!document.querySelector('.modal-overlay:not(.hidden)')) {
      document.body.classList.remove('no-scroll');
    }
  }

  /* ---------------- 배치 / 그리기 ---------------- */

  function layout(resetSelection) {
    if (!img) return;

    const cs = getComputedStyle(dom.stage);
    const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
    const availW = Math.max(180, dom.stage.clientWidth - padX);
    const availH = Math.max(150, Math.min(window.innerHeight * 0.5, 560) - padY);

    const ar = img.naturalWidth / img.naturalHeight;
    let w = availW;
    let h = w / ar;
    if (h > availH) {
      h = availH;
      w = h * ar;
    }

    const prevW = W;
    const prevH = H;
    W = Math.max(120, Math.round(w));
    H = Math.max(120, Math.round(h));
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    dom.canvas.style.width = W + 'px';
    dom.canvas.style.height = H + 'px';
    dom.canvas.width = Math.round(W * dpr);
    dom.canvas.height = Math.round(H * dpr);

    if (resetSelection || !rect) {
      const inset = Math.round(Math.min(W, H) * 0.035);
      rect = { x: inset, y: inset, w: W - inset * 2, h: H - inset * 2 };
    } else if (prevW && prevH) {
      const fx = W / prevW;
      const fy = H / prevH;
      rect = { x: rect.x * fx, y: rect.y * fy, w: rect.w * fx, h: rect.h * fy };
    }

    draw();
  }

  function draw() {
    if (!img || !ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, W, H);

    const r = rect;

    // 선택 밖 어둡게
    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.fillRect(0, 0, W, r.y);
    ctx.fillRect(0, r.y + r.h, W, H - (r.y + r.h));
    ctx.fillRect(0, r.y, r.x, r.h);
    ctx.fillRect(r.x + r.w, r.y, W - (r.x + r.w), r.h);

    // 삼분할 안내선
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i < 3; i += 1) {
      const x = Math.round(r.x + (r.w * i) / 3) + 0.5;
      const y = Math.round(r.y + (r.h * i) / 3) + 0.5;
      ctx.moveTo(x, r.y);
      ctx.lineTo(x, r.y + r.h);
      ctx.moveTo(r.x, y);
      ctx.lineTo(r.x + r.w, y);
    }
    ctx.stroke();

    // 선택 테두리
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = 1.25;
    ctx.strokeRect(Math.round(r.x) + 0.5, Math.round(r.y) + 0.5, Math.round(r.w) - 1, Math.round(r.h) - 1);

    // 모서리 손잡이
    const half = 6;
    const corners = [
      [r.x, r.y],
      [r.x + r.w, r.y],
      [r.x, r.y + r.h],
      [r.x + r.w, r.y + r.h]
    ];
    corners.forEach(([cx, cy]) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 4;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(cx - half, cy - half, half * 2, half * 2);
      ctx.restore();
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - half + 0.5, cy - half + 0.5, half * 2 - 1, half * 2 - 1);
    });
  }

  /* ---------------- 좌표 / 히트 테스트 ---------------- */

  function point(e) {
    const box = dom.canvas.getBoundingClientRect();
    const sx = box.width ? W / box.width : 1;
    const sy = box.height ? H / box.height : 1;
    return {
      x: clamp((e.clientX - box.left) * sx, 0, W),
      y: clamp((e.clientY - box.top) * sy, 0, H)
    };
  }

  function cornerAt(p) {
    const r = rect;
    const pts = {
      nw: [r.x, r.y],
      ne: [r.x + r.w, r.y],
      sw: [r.x, r.y + r.h],
      se: [r.x + r.w, r.y + r.h]
    };
    for (const key of Object.keys(pts)) {
      const [cx, cy] = pts[key];
      if (Math.abs(p.x - cx) <= HANDLE_HIT && Math.abs(p.y - cy) <= HANDLE_HIT) return key;
    }
    return null;
  }

  function inside(p) {
    return p.x >= rect.x && p.x <= rect.x + rect.w && p.y >= rect.y && p.y <= rect.y + rect.h;
  }

  /* ---------------- 포인터 ---------------- */

  function onDown(e) {
    if (!img || !rect) return;
    const p = point(e);
    const corner = cornerAt(p);

    if (corner) {
      drag = { mode: 'resize', corner };
    } else if (inside(p)) {
      drag = { mode: 'move', start: p, origin: { ...rect } };
    } else {
      drag = { mode: 'new', start: p };
      rect = { x: p.x, y: p.y, w: 0, h: 0 };
    }

    if (dom.canvas.setPointerCapture) {
      try { dom.canvas.setPointerCapture(e.pointerId); } catch { /* noop */ }
    }
    e.preventDefault();
    draw();
  }

  function onMove(e) {
    if (!img || !rect) return;
    const p = point(e);

    if (!drag) {
      dom.canvas.style.cursor = cornerAt(p) ? 'nwse-resize' : (inside(p) ? 'move' : 'crosshair');
      return;
    }

    if (drag.mode === 'resize') {
      const x2 = rect.x + rect.w;
      const y2 = rect.y + rect.h;
      let left = rect.x;
      let top = rect.y;
      let right = x2;
      let bottom = y2;
      if (drag.corner.includes('w')) left = p.x;
      if (drag.corner.includes('e')) right = p.x;
      if (drag.corner.includes('n')) top = p.y;
      if (drag.corner.includes('s')) bottom = p.y;
      rect = {
        x: Math.min(left, right),
        y: Math.min(top, bottom),
        w: Math.abs(right - left),
        h: Math.abs(bottom - top)
      };
    } else if (drag.mode === 'move') {
      const dx = p.x - drag.start.x;
      const dy = p.y - drag.start.y;
      const w = drag.origin.w;
      const h = drag.origin.h;
      rect = {
        x: clamp(drag.origin.x + dx, 0, W - w),
        y: clamp(drag.origin.y + dy, 0, H - h),
        w,
        h
      };
    } else if (drag.mode === 'new') {
      rect = {
        x: Math.min(drag.start.x, p.x),
        y: Math.min(drag.start.y, p.y),
        w: Math.abs(p.x - drag.start.x),
        h: Math.abs(p.y - drag.start.y)
      };
    }

    e.preventDefault();
    draw();
  }

  function onUp(e) {
    if (!drag) return;
    drag = null;
    if (!rect) return;

    // 최소 크기 보정 + 경계 정리
    let { x, y, w, h } = rect;
    if (w < MIN_SEL) {
      const cx = x + w / 2;
      w = Math.min(MIN_SEL, W);
      x = clamp(cx - w / 2, 0, W - w);
    }
    if (h < MIN_SEL) {
      const cy = y + h / 2;
      h = Math.min(MIN_SEL, H);
      y = clamp(cy - h / 2, 0, H - h);
    }
    rect = {
      x: clamp(x, 0, Math.max(0, W - w)),
      y: clamp(y, 0, Math.max(0, H - h)),
      w: Math.min(w, W),
      h: Math.min(h, H)
    };

    if (e && e.pointerId !== undefined && dom.canvas.releasePointerCapture) {
      try { dom.canvas.releasePointerCapture(e.pointerId); } catch { /* noop */ }
    }
    draw();
  }

  function selectAll() {
    if (!img) return;
    rect = { x: 0, y: 0, w: W, h: H };
    draw();
  }

  /* ---------------- 적용 ---------------- */

  function applyCrop() {
    if (!img || !rect || !W || !H) return;

    const sx = (rect.x / W) * img.naturalWidth;
    const sy = (rect.y / H) * img.naturalHeight;
    const sw = (rect.w / W) * img.naturalWidth;
    const sh = (rect.h / H) * img.naturalHeight;

    let outW = Math.max(1, Math.round(sw));
    let outH = Math.max(1, Math.round(sh));
    const scale = Math.min(1, MAX_OUT / Math.max(outW, outH));
    outW = Math.max(1, Math.round(outW * scale));
    outH = Math.max(1, Math.round(outH * scale));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');
    octx.imageSmoothingQuality = 'high';
    octx.fillStyle = '#FFFFFF';
    octx.fillRect(0, 0, outW, outH);
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    const dataUrl = out.toDataURL('image/jpeg', 0.9);

    // 가벼운 썸네일 (목록용)
    const thumbMax = 400;
    const tScale = Math.min(1, thumbMax / Math.max(outW, outH));
    const tw = Math.max(1, Math.round(outW * tScale));
    const th = Math.max(1, Math.round(outH * tScale));
    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.width = tw;
    thumbCanvas.height = th;
    const tctx = thumbCanvas.getContext('2d');
    tctx.imageSmoothingQuality = 'high';
    tctx.drawImage(out, 0, 0, tw, th);
    const thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

    const callback = onApply;
    const result = { dataUrl, thumbUrl, width: outW, height: outH };
    close();
    if (typeof callback === 'function') callback(result);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.ArtCropper = { open, close };
})();
