/* Aelume Photo Booth - offline, no server, no build tools */
(() => {
  'use strict';

  // -------------------- DATA --------------------
  const LAYOUTS = [
    { id: 'strip4', name: 'Classic Strip', desc: '4 vertical shots', shots: 4, width: 600, height: 1800, slots: [[0,0,1,0.235],[0,0.255,1,0.235],[0,0.51,1,0.235],[0,0.765,1,0.235]], pad: 0.06, previewMax: 260 },
    { id: 'grid4', name: '2 × 2 Grid', desc: '4 shots in a grid', shots: 4, width: 1200, height: 1500, slots: [[0,0,0.485,0.42],[0.515,0,0.485,0.42],[0,0.46,0.485,0.42],[0.515,0.46,0.485,0.42]], pad: 0.05, previewMax: 360 },
    { id: 'strip3', name: 'Horizontal Strip', desc: '3 shots in a row', shots: 3, width: 1800, height: 800, slots: [[0,0.08,0.31,0.72],[0.345,0.08,0.31,0.72],[0.69,0.08,0.31,0.72]], pad: 0.05, previewMax: 520 },
    { id: 'polaroid', name: 'Single Polaroid', desc: '1 signature shot', shots: 1, width: 900, height: 1100, slots: [[0,0,1,0.78]], pad: 0.07, previewMax: 320 },
  ];
  const FILTERS = [
    { id: 'original', name: 'Original', css: 'none' },
    { id: 'mono', name: 'Monochrome', css: 'grayscale(100%) contrast(1.1)' },
    { id: 'vintage', name: 'Vintage', css: 'sepia(35%) contrast(1.05) saturate(0.85) brightness(1.02)' },
    { id: 'dreamy', name: 'Dreamy', css: 'brightness(1.06) saturate(1.15) contrast(0.95) sepia(10%)' },
    { id: 'y2k', name: 'Y2K', css: 'saturate(1.5) contrast(1.1) hue-rotate(-10deg) brightness(1.02)' },
    { id: 'grain', name: 'Film Grain', css: 'sepia(20%) contrast(1.1) saturate(0.9) brightness(0.98)' },
  ];
  const FRAMES = [
    { id: 'mist', name: 'Mist', color: '#F4F6FB' },
    { id: 'white', name: 'White', color: '#FFFFFF' },
    { id: 'lavender', name: 'Lavender', color: '#D8DDF2' },
    { id: 'slate', name: 'Slate Blue', color: '#C9D9EA' },
    { id: 'ink', name: 'Charcoal', color: '#302B2D' },
    { id: 'espresso', name: 'Espresso', color: '#5A3E2B' },
  ];
  const PATTERNS = [
    { id: 'solid', name: 'Solid' },
    { id: 'paper', name: 'Paper' },
    { id: 'dots', name: 'Dots' },
    { id: 'stripes', name: 'Stripes' },
  ];
  const BG_DESIGNS = [
    { id: 'paper', name: 'Paper' },
    { id: 'mesh', name: 'Gradient Mesh' },
    { id: 'bokeh', name: 'Bokeh' },
    { id: 'waves', name: 'Color Waves' },
    { id: 'starry', name: 'Starry' },
    { id: 'linen', name: 'Linen' },
    { id: 'sunset', name: 'Sunset' },
    { id: 'aurora', name: 'Aurora' },
    { id: 'confetti', name: 'Confetti' },
    { id: 'gingham', name: 'Gingham' },
  ];
  const STICKERS = ["?","?","?","?","?","?","?","?","?","?","??","??","??","??","??","??","??","??","??","??","??","??","???","??","??","??","??","??","??","?","LOVE","CUTE","XOXO","BESTIE","Y2K","LOL","OMG","#1"];
  const STEPS = ['Setup', 'Capture', 'Customize', 'Print'];

  const state = {
    page: 'home',
    stage: 'setup', // setup | capture | edit | print
    layoutId: 'strip4',
    countdownSec: 3,
    soundOn: true,
    mirror: true,
    bgDesign: 'paper',
    facing: 'user',
    filterId: 'original',
    frameColor: '#F4F6FB',
    framePattern: 'solid',
    borderThickness: 2,
    caption: '',
    includeDate: true,
    stickers: [],
    selectedSticker: null,
    photos: [null, null, null, null],
    activeShot: 0,
    isCapturing: false,
    countdown: null,
    stream: null,
    cameraReady: false,
    finalDataUrl: null,
  };

  let timerId = null;
  let captureRunId = 0;

  // -------------------- HELPERS --------------------
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root=document) => Array.from(root.querySelectorAll(sel));
  const layout = () => LAYOUTS.find(l => l.id === state.layoutId) || LAYOUTS[0];
  const filter = () => FILTERS.find(f => f.id === state.filterId) || FILTERS[0];
  const todayStr = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now());
  const esc = (s) => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function isDark(hex) {
    if (!hex) return false;
    const h = hex.replace('#','');
    const full = h.length === 3 ? h.split('').map(c=>c+c).join('') : h;
    const n = parseInt(full, 16);
    const r=(n>>16)&255, g=(n>>8)&255, b=n&255;
    return (r*299 + g*587 + b*114) / 1000 < 120;
  }
  function showNotice(msg, isError=false) {
    const el = $('notice');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.toggle('hidden', !msg);
  }
  function clearNotice(){ showNotice(''); }
  // -------------------- NAV / PAGES --------------------
  function goPage(page) {
    state.page = page;
    ['home','booth','gallery'].forEach(p => {
      $('page-' + p).classList.toggle('hidden', p !== page);
    });
    $$('.nav-btn').forEach(btn => btn.classList.toggle('active', btn.dataset.go === page));
    if (page === 'gallery') renderGallery();
    if (page !== 'booth') stopCamera();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setStage(stage) {
    state.stage = stage;
    ['setup','capture','edit','print'].forEach(s => {
      const el = $('stage-' + s);
      if (el) el.classList.toggle('hidden', s !== stage);
    });
    renderStepper();
    syncCaptureUI();
  }

  function renderStepper() {
    const stepIndex = state.stage === 'setup' ? 0 : (state.stage === 'capture' ? 1 : state.stage === 'edit' ? 2 : 3);
    const root = $('stepper');
    root.innerHTML = STEPS.map((s, i) => {
      const cls = i === stepIndex ? 'active' : (i < stepIndex ? 'done' : '');
      const dot = i < stepIndex ? '✓' : (i + 1);
      const line = i < STEPS.length - 1 ? '<div class="step-line"></div>' : '';
      return `<div class="step ${cls}"><span class="dot">${dot}</span><span>${s}</span></div>${line}`;
    }).join('');
  }

  // -------------------- SETUP --------------------
  function renderLayouts() {
    const root = $('layoutGrid');
    root.innerHTML = LAYOUTS.map(l => `
      <button class="layout-card ${state.layoutId===l.id?'selected':''}" data-layout="${l.id}">
        <div class="layout-card-top">
          <div>
            <p class="layout-name">${l.name}</p>
            <p class="layout-desc">${l.desc}</p>
          </div>
          <span class="radio-dot">${state.layoutId===l.id?'✓':''}</span>
        </div>
        <div class="layout-marks">${Array.from({length:l.shots}).map(()=>'<span></span>').join('')}</div>
      </button>
    `).join('');
    root.querySelectorAll('[data-layout]').forEach(btn => btn.addEventListener('click', () => {
      state.layoutId = btn.dataset.layout;
      state.photos = Array(layout().shots).fill(null);
      state.activeShot = 0;
    renderLayouts();
    renderSetupSummary();
    renderBgDesigns();
    applyBgDesign();
    renderEditorControls();
    renderStripPreview('liveStripPreview');
      renderStripPreview('editStripPreview');
    }));
  }

  function renderSetupSummary() {
    const l = layout();
    $('setupSummary').textContent = `You'll take ${l.shots} photo${l.shots>1?'s':''} for a ${l.name.toLowerCase()}.`;
  }

  function applyBgDesign() {
    BG_DESIGNS.filter(d => d.id !== 'paper').forEach(d => {
      document.body.classList.toggle(`bg-design-${d.id}`, state.bgDesign === d.id);
    });
    const paper = document.querySelector('.bg-paper');
    if (paper) paper.style.opacity = state.bgDesign === 'paper' ? '1' : '0.45';
  }

  function renderBgDesigns() {
    const root = $('bgDesignOptions');
    if (!root) return;
    root.innerHTML = BG_DESIGNS.map(d => `
      <button class="pill ${state.bgDesign===d.id?'selected':''}" data-bg="${d.id}">${d.name}</button>
    `).join('');
    root.querySelectorAll('[data-bg]').forEach(btn => btn.addEventListener('click', () => {
      state.bgDesign = btn.dataset.bg;
      renderBgDesigns();
      applyBgDesign();
    }));
  }

  function initSetup() {
    renderLayouts();
    renderSetupSummary();
    renderBgDesigns();
    applyBgDesign();
    $$('#countdownOptions [data-countdown]').forEach(btn => btn.addEventListener('click', () => {
      state.countdownSec = Number(btn.dataset.countdown);
      $$('#countdownOptions [data-countdown]').forEach(b => b.classList.toggle('selected', Number(b.dataset.countdown) === state.countdownSec));
    }));
    $('soundToggle').addEventListener('click', () => {
      state.soundOn = !state.soundOn;
      $('soundToggle').textContent = state.soundOn ? 'On' : 'Muted';
      $('soundToggle').classList.toggle('selected', state.soundOn);
    });
    $('soundToggle').classList.toggle('selected', state.soundOn);
    $('mirrorToggle').addEventListener('click', () => {
      state.mirror = !state.mirror;
      $('mirrorToggle').textContent = state.mirror ? 'Mirror on' : 'Mirror off';
      $('mirrorToggle').classList.toggle('selected', state.mirror);
      applyMirror();
    });
    $('enterCaptureBtn').addEventListener('click', () => {
      clearNotice();
      setStage('capture');
      renderStripPreview('liveStripPreview');
      syncCaptureUI();
    });
  }
  // -------------------- CAMERA --------------------
  function applyMirror() {
    $('video').classList.toggle('mirrored', !!state.mirror);
  }

  async function startCamera() {
    clearNotice();
    $('cameraError').classList.add('hidden');
    $('cameraError').textContent = '';
    stopStreamOnly();
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw Object.assign(new Error('unsupported'), { name: 'NotSupportedError' });
      }
      const constraints = {
        video: { facingMode: state.facing, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false
      };
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (err) {
        // fallback for picky/virtual cameras
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      state.stream = stream;
      const video = $('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('autoplay', '');
      video.muted = true;
      video.srcObject = stream;

      // wait for real frames (fixes white/grainy capture)
      await new Promise((resolve) => {
        let done = false;
        const finish = () => { if (done) return; done = true; cleanup(); resolve(); };
        const onMeta = () => { if (video.videoWidth) finish(); };
        const onPlaying = () => { if (video.videoWidth) finish(); };
        const cleanup = () => {
          video.removeEventListener('loadedmetadata', onMeta);
          video.removeEventListener('playing', onPlaying);
          video.removeEventListener('loadeddata', onMeta);
        };
        video.addEventListener('loadedmetadata', onMeta);
        video.addEventListener('loadeddata', onMeta);
        video.addEventListener('playing', onPlaying);
        setTimeout(finish, 2000);
      });
      try { await video.play(); } catch (e) { /* may already be playing */ }
      // extra settle time for some webcams
      await new Promise(r => setTimeout(r, 250));

      state.cameraReady = true;
      applyMirror();
      applyLiveFilter();
      $('cameraPlaceholder').classList.add('hidden');
      $('startCameraBtn').classList.add('hidden');
      $('captureBtn').classList.remove('hidden');
      $('cameraMessage').textContent = 'Click "Start camera" to begin. You can also upload photos.';
      const track = stream.getVideoTracks()[0];
      const label = track && track.label ? track.label : 'Camera';
      showNotice(`Camera ready: ${label}. If the preview is white/grainy, click "Switch camera" (laptops often pick the IR camera first) or turn off Mirror.`);
      syncCaptureUI();
    } catch (e) {
      state.cameraReady = false;
      let msg = 'Camera is not available. You can upload photos instead.';
      if (e && e.name === 'NotAllowedError') msg = 'Camera permission was denied. You can allow camera access in your browser settings, or use photo upload instead.';
      if (e && e.name === 'NotFoundError') msg = 'No camera was found. You can upload photos instead.';
      if (e && e.name === 'NotSupportedError') msg = 'Camera is not supported in this browser. You can upload photos instead.';
      $('cameraMessage').textContent = msg;
      $('cameraError').textContent = msg;
      $('cameraError').classList.remove('hidden');
      $('cameraPlaceholder').classList.remove('hidden');
      $('startCameraBtn').classList.remove('hidden');
      $('captureBtn').classList.add('hidden');
    }
  }

  function stopStreamOnly() {
    if (state.stream) {
      state.stream.getTracks().forEach(t => { try { t.stop(); } catch(e){} });
      state.stream = null;
    }
    const video = $('video');
    if (video) { video.srcObject = null; }
    state.cameraReady = false;
  }

  function stopCamera() {
    cancelCapture();
    stopStreamOnly();
    const v = $('video');
    if (v) { v.classList.toggle('mirrored', !!state.mirror); }
    const ph = $('cameraPlaceholder');
    if (ph) ph.classList.remove('hidden');
    const sc = $('startCameraBtn'); if (sc) sc.classList.remove('hidden');
    const cb = $('captureBtn'); if (cb) cb.classList.add('hidden');
    const badge = $('capturingBadge'); if (badge) badge.classList.add('hidden');
  }

  function clearTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

  function cancelCapture() {
    captureRunId++;
    clearTimer();
    state.isCapturing = false;
    state.countdown = null;
    const ov = $('countdownOverlay'); if (ov) ov.classList.add('hidden');
    const badge = $('capturingBadge'); if (badge) badge.classList.add('hidden');
    syncCaptureUI();
  }

  function beep() {
    if (!state.soundOn) return;
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square'; o.frequency.value = 900; g.gain.value = 0.04;
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + 0.06);
      setTimeout(() => { try { ctx.close(); } catch(e){} }, 250);
    } catch (e) {}
  }

  function captureFrame(index, runId) {
    const video = $('video');
    if (!video || runId !== captureRunId) return false;
    const w = video.videoWidth;
    const h = video.videoHeight;
    if (!w || !h) {
      showNotice('Camera frame was not ready. Please try again.', true);
      return false;
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    // Capture raw frame (no CSS filter). Mirror is baked in so export matches preview.
    ctx.save();
    if (state.mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();

    // Guard against black/white frames (camera not delivering real pixels yet)
    try {
      const sample = ctx.getImageData(0, 0, Math.min(w, 64), Math.min(h, 64)).data;
      let sum = 0, sumSq = 0, n = 0;
      for (let i = 0; i < sample.length; i += 16) { const v = (sample[i]+sample[i+1]+sample[i+2])/3; sum += v; sumSq += v*v; n++; }
      const mean = sum / n;
      const variance = (sumSq / n) - (mean * mean);
      if (variance < 2 && (mean < 8 || mean > 247)) {
        showNotice('Camera is on but not sending image frames yet (black/white). Try "Switch camera", turn Mirror off/on, or use Upload photos.', true);
        return false;
      }
    } catch (e) { /* ignore sampling errors */ }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    beep();
    state.photos[index] = dataUrl;
    const flash = $('flashOverlay');
    flash.classList.remove('hidden');
    setTimeout(() => flash.classList.add('hidden'), 150);
    renderStripPreview('liveStripPreview');
    renderStripPreview('editStripPreview');
    return true;
  }

  function runSequence(startIndex, singleIndex) {
    if (!state.cameraReady || !$('video').srcObject) {
      showNotice('Start the camera first, or upload photos instead.', true);
      return;
    }
    cancelCapture(); // reset any previous run
    const runId = ++captureRunId;
    state.isCapturing = true;
    $('capturingBadge').classList.remove('hidden');
    syncCaptureUI();

    let i = startIndex;
    const shootNext = () => {
      if (runId !== captureRunId) return;
      const done = singleIndex !== null ? (i > singleIndex) : (i >= layout().shots);
      if (done) {
        state.isCapturing = false;
        state.countdown = null;
        $('countdownOverlay').classList.add('hidden');
        $('capturingBadge').classList.add('hidden');
        syncCaptureUI();
        if (singleIndex === null) {
          $('captureTitle').textContent = 'Review your shots';
          $('captureSubtitle').textContent = 'Retake any frame, or keep going.';
          $('toEditBtn').classList.remove('hidden');
          $('captureBtn').classList.add('hidden');
        }
        return;
      }
      state.activeShot = i;
      syncCaptureUI();
      let c = state.countdownSec;
      state.countdown = c;
      $('countdownNum').textContent = String(c);
      $('countdownOverlay').classList.remove('hidden');
      clearTimer();
      timerId = setInterval(() => {
        if (runId !== captureRunId) return;
        c -= 1;
        if (c <= 0) {
          clearTimer();
          $('countdownOverlay').classList.add('hidden');
          const ok = captureFrame(i, runId);
          if (!ok) {
            state.isCapturing = false;
            $('capturingBadge').classList.add('hidden');
            syncCaptureUI();
            return;
          }
          if (singleIndex !== null) {
            state.isCapturing = false;
            $('capturingBadge').classList.add('hidden');
            syncCaptureUI();
            return;
          }
          i += 1;
          setTimeout(shootNext, 700);
        } else {
          state.countdown = c;
          $('countdownNum').textContent = String(c);
        }
      }, 1000);
    };
    if (singleIndex !== null) { i = singleIndex; shootNext(); return; }
    shootNext();
  }
  function syncCaptureUI() {
    const l = layout();
    $('captureTitle').textContent = state.photos.some(Boolean) && !state.isCapturing ? 'Review your shots' : 'Camera';
    $('captureSubtitle').textContent = state.isCapturing
      ? `Shot ${Math.min(state.activeShot + 1, l.shots)} of ${l.shots} · ${l.name}`
      : (state.photos.some(Boolean) ? 'Retake any frame, or keep going.' : `${l.shots} photo${l.shots>1?'s':''} · ${l.name}`);

    const hasPhotos = state.photos.some(Boolean);
    const allDone = state.photos.filter(Boolean).length >= l.shots;
    $('captureBtn').classList.toggle('hidden', state.isCapturing || !state.cameraReady);
    $('cancelCaptureBtn').classList.toggle('hidden', !state.isCapturing);
    $('toEditBtn').classList.toggle('hidden', state.isCapturing || !hasPhotos);
    $('startCameraBtn').classList.toggle('hidden', state.cameraReady);
    $('captureBtn').textContent = (hasPhotos && !allDone) ? 'Capture remaining' : 'Start capture';
  }

  // -------------------- UPLOADS --------------------
  function handleUpload(files) {
    const l = layout();
    const list = Array.from(files || []).slice(0, l.shots);
    if (!list.length) return;
    let pending = list.length;
    list.forEach(file => {
      const reader = new FileReader();
      reader.onload = () => {
        // place into first empty slot, else replace from start
        let placed = false;
        for (let i=0;i<l.shots;i++){ if (!state.photos[i]) { state.photos[i] = reader.result; placed = true; break; } }
        if (!placed) {
          // replace in order for overflow
          for (let i=0;i<l.shots;i++){ if (list.length >= l.shots) { state.photos[i] = state.photos[i]; } }
          // fallback: fill sequentially
          const empties = state.photos.map((p,i)=>p?null:i).filter(v=>v!==null);
          if (empties.length===0) { /* replace first nullish-none */ }
        }
        pending--;
        if (pending === 0) {
          // if we got files but didn't place because all full, replace from start
          // simpler: rebuild
          fillUploads(list);
        }
      };
      reader.readAsDataURL(file);
    });
  }

  function fillUploads(files) {
    const l = layout();
    // read all then assign
    Promise.all(files.map(file => new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => resolve(null);
      r.readAsDataURL(file);
    }))).then(urls => {
      const valid = urls.filter(Boolean);
      if (!valid.length) return;
      // fill empties first
      let j = 0;
      for (let i=0;i<l.shots && j<valid.length;i++) {
        if (!state.photos[i]) { state.photos[i] = valid[j++]; }
      }
      // if still remaining, replace from start
      for (let i=0;i<l.shots && j<valid.length;i++) {
        state.photos[i] = valid[j++];
      }
      renderStripPreview('liveStripPreview');
      renderStripPreview('editStripPreview');
      syncCaptureUI();
      $('captureTitle').textContent = 'Review your shots';
      $('captureSubtitle').textContent = 'Retake any frame, or keep going.';
      $('toEditBtn').classList.remove('hidden');
    });
  }
  // -------------------- STRIP PREVIEW RENDERING --------------------
  function getStripConfig(forExport) {
    const l = layout();
    const dark = isDark(state.frameColor);
    return { l, dark };
  }

  function renderStripPreview(containerId) {
    const container = $(containerId);
    if (!container) return;
    const { l, dark } = getStripConfig(false);
    const maxW = l.previewMax;
    const pad = 16 * (0.75 + state.borderThickness * 0.25);
    const frameClasses = ['strip-frame', `pattern-${state.framePattern}`];
    if (dark) { frameClasses.push('dark-pattern','dark-text'); }
    // build shots
    const shotsHtml = Array.from({length: l.shots}).map((_, i) => {
      const src = state.photos[i];
      const imgStyle = `style="filter:${esc(filter().css)}"`;
      const inner = src
        ? `<img src="${src}" alt="Shot ${i+1}" ${imgStyle}>`
        : `<div class="shot-empty">${state.isCapturing && state.activeShot===i ? '...' : `Shot ${i+1}`}</div>`;
      return `
        <button class="shot-slot" data-shot="${i}" title="Click to retake this shot">
          ${inner}
          <div class="retake-overlay"><span>Retake</span></div>
        </button>`;
    }).join('');

    const captionHtml = esc(state.caption || '');
    const dateHtml = state.includeDate ? `<div class="strip-date">${todayStr()}</div>` : '';
    const stickersHtml = state.stickers.map(s => {
      const sel = state.selectedSticker === s.id ? 'selected' : '';
      const sizePx = Math.max(18, Math.round(s.size * maxW));
      return `<div class="sticker-item ${sel}" data-sticker-id="${s.id}" style="left:${s.x*100}%;top:${s.y*100}%;font-size:${sizePx}px;">${esc(s.text)}</div>`;
    }).join('');

    container.innerHTML = `
      <div class="${frameClasses.join(' ')}" style="background:${state.frameColor}; max-width:${maxW}px; width:100%; padding:${pad}px;" data-frame-preview="${containerId}">
        <div class="strip-photos layout-${l.id}">${shotsHtml}</div>
        <div class="strip-footer">
          <div class="strip-caption">${captionHtml || '&nbsp;'}</div>
          ${dateHtml}
          <div class="strip-brand">AELUME</div>
        </div>
        <div class="sticker-layer" id="sticker-layer-${containerId}">${stickersHtml}</div>
      </div>
    `;

    // shot click -> retake
    container.querySelectorAll('[data-shot]').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.shot);
        if (state.isCapturing) return;
        // go to capture stage if needed
        if (state.stage !== 'capture') { setStage('capture'); }
        retakeOne(idx);
      });
    });

    // sticker drag (only in edit preview)
    if (containerId === 'editStripPreview') {
      bindStickerDrag(container);
    }
  }

  function bindStickerDrag(container) {
    const frame = container.querySelector('[data-frame-preview]');
    if (!frame) return;
    // deselect when clicking frame background
    frame.addEventListener('pointerdown', (e) => {
      if (!e.target.closest('[data-sticker-id]')) {
        state.selectedSticker = null;
        renderStripPreview('editStripPreview');
        syncStickerControls();
      }
    });
    container.querySelectorAll('[data-sticker-id]').forEach(el => {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const id = el.dataset.stickerId;
        state.selectedSticker = id;
        syncStickerControls();
        // update selection visuals
        container.querySelectorAll('[data-sticker-id]').forEach(x => x.classList.toggle('selected', x.dataset.stickerId === id));
        const box = frame.getBoundingClientRect();
        const move = (ev) => {
          const x = Math.min(0.98, Math.max(0.02, (ev.clientX - box.left) / box.width));
          const y = Math.min(0.98, Math.max(0.02, (ev.clientY - box.top) / box.height));
          const s = state.stickers.find(st => st.id === id);
          if (s) { s.x = x; s.y = y; el.style.left = (x*100)+'%'; el.style.top = (y*100)+'%'; }
        };
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
    });
  }

  function retakeOne(index) {
    cancelCapture();
    if (!state.cameraReady) {
      showNotice('Start the camera to retake a shot, or upload a replacement photo.', true);
      state.activeShot = index;
      state.photos[index] = null;
      renderStripPreview('liveStripPreview');
      renderStripPreview('editStripPreview');
      return;
    }
    state.activeShot = index;
    state.photos[index] = null;
    renderStripPreview('liveStripPreview');
    renderStripPreview('editStripPreview');
    $('captureTitle').textContent = 'Camera';
    $('toEditBtn').classList.add('hidden');
    // small delay so UI updates
    setTimeout(() => runSequence(index, index), 200);
  }
  // -------------------- EDITOR --------------------
  function renderEditorControls() {
    // filters
    const fp = $('filterPills');
    fp.innerHTML = FILTERS.map(f => `<button class="pill ${state.filterId===f.id?'selected':''}" data-filter="${f.id}">${f.name}</button>`).join('');
    fp.querySelectorAll('[data-filter]').forEach(btn => btn.addEventListener('click', () => {
      state.filterId = btn.dataset.filter;
      renderEditorControls();
      renderStripPreview('editStripPreview');
      renderStripPreview('liveStripPreview');
      $('liveFilter').value = state.filterId;
      applyLiveFilter();
    }));

    // frames
    const fc = $('frameColors');
    fc.innerHTML = FRAMES.map(fr => `
      <button class="color-swatch ${state.frameColor.toLowerCase()===fr.color.toLowerCase()?'selected':''}" data-frame="${fr.color}" title="${fr.name}" aria-label="${fr.name}" style="background:${fr.color}"></button>
    `).join('') + `
      <label class="color-custom" title="Custom color">+
        <input type="color" id="customFrameColor" value="${state.frameColor}" aria-label="Custom frame color">
      </label>`;
    fc.querySelectorAll('[data-frame]').forEach(btn => btn.addEventListener('click', () => {
      state.frameColor = btn.dataset.frame;
      renderEditorControls();
      renderStripPreview('editStripPreview');
      renderStripPreview('liveStripPreview');
    }));
    fc.querySelector('#customFrameColor').addEventListener('input', (e) => {
      state.frameColor = e.target.value;
      renderEditorControls();
      renderStripPreview('editStripPreview');
      renderStripPreview('liveStripPreview');
    });

    // patterns
    const pp = $('patternPills');
    pp.innerHTML = PATTERNS.map(p => `<button class="pill ${state.framePattern===p.id?'selected':''}" data-pattern="${p.id}">${p.name}</button>`).join('');
    pp.querySelectorAll('[data-pattern]').forEach(btn => btn.addEventListener('click', () => {
      state.framePattern = btn.dataset.pattern;
      renderEditorControls();
      renderStripPreview('editStripPreview');
    }));

    // stickers
    const sg = $('stickerGrid');
    sg.innerHTML = STICKERS.map(s => `<button class="sticker-btn" data-sticker="${esc(s)}" aria-label="Add sticker ${esc(s)}">${esc(s)}</button>`).join('');
    sg.querySelectorAll('[data-sticker]').forEach(btn => btn.addEventListener('click', () => {
      state.stickers.push({ id: uid(), text: btn.dataset.sticker, x: 0.2 + Math.random()*0.6, y: 0.2 + Math.random()*0.55, size: 0.065 });
      state.selectedSticker = state.stickers[state.stickers.length-1].id;
      renderStripPreview('editStripPreview');
      syncStickerControls();
    }));

    $('captionInput').value = state.caption;
    $('captionCount').textContent = String(state.caption.length);
    $('dateToggle').checked = state.includeDate;
    $('borderRange').value = String(state.borderThickness);
  }

  function syncStickerControls() {
    const hasSel = !!state.selectedSticker;
    const hasAny = state.stickers.length > 0;
    $('stickerSmaller').classList.toggle('hidden', !hasSel);
    $('stickerBigger').classList.toggle('hidden', !hasSel);
    $('stickerRemove').classList.toggle('hidden', !hasSel);
    $('clearStickers').classList.toggle('hidden', !hasAny);
  }

  function applyLiveFilter() {
    const css = filter().css;
    $('video').style.filter = css;
    // also re-render previews which apply filter inline
  }
  // -------------------- CANVAS EXPORT --------------------
  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  }

  function fitCover(sw, sh, dw, dh) {
    const sr = sw / sh, dr = dw / dh;
    let w, h, sx, sy;
    if (sr > dr) { h = sh; w = h * dr; sx = (sw - w) / 2; sy = 0; }
    else { w = sw; h = w / dr; sx = 0; sy = (sh - h) / 2; }
    return { sx, sy, sw: w, sh: h };
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    ctx.closePath();
  }

  async function renderStripDataUrl(format='image/png', quality=0.94) {
    const l = layout();
    const W = l.width;
    const H = l.height;
    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext('2d');
    const frameColor = state.frameColor || '#F4F6FB';
    const dark = isDark(frameColor);

    // background
    ctx.fillStyle = frameColor;
    ctx.fillRect(0,0,W,H);

    // pattern
    if (state.framePattern === 'dots') {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(48,43,45,0.06)';
      for (let y=18;y<H;y+=28){ for(let x=18;x<W;x+=28){ ctx.beginPath(); ctx.arc(x,y,2.2,0,Math.PI*2); ctx.fill(); } }
    } else if (state.framePattern === 'stripes') {
      ctx.strokeStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(48,43,45,0.05)';
      ctx.lineWidth = 2;
      for (let x=-H; x<W; x+=24){ ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x+H,H); ctx.stroke(); }
    } else {
      ctx.fillStyle = dark ? 'rgba(255,255,255,0.02)' : 'rgba(48,43,45,0.015)';
      for (let y=0;y<H;y+=18){ for(let x=(y%36===0?0:9);x<W;x+=18){ ctx.fillRect(x,y,1,1); } }
    }

    const pad = W * (l.pad || 0.06) * (0.75 + (state.borderThickness || 1) * 0.25);
    const innerX = pad, innerY = pad, innerW = W - pad*2, innerH = H - pad*2;
    const captionSpace = (state.caption || state.includeDate) ? H * 0.07 : H * 0.035;
    const photoAreaH = innerH - captionSpace;
    const cssFilter = filter().css || 'none';

    for (let i=0;i<l.slots.length;i++) {
      const slot = l.slots[i];
      const sx = innerX + slot[0]*innerW;
      const sy = innerY + slot[1]*photoAreaH;
      const sw = slot[2]*innerW;
      const sh = slot[3]*photoAreaH;
      ctx.save();
      const r = Math.min(18, sw*0.03);
      roundRect(ctx, sx, sy, sw, sh, r);
      ctx.clip();
      ctx.fillStyle = '#ddd6cf';
      ctx.fillRect(sx,sy,sw,sh);

      const src = state.photos[i];
      if (src) {
        const img = await loadImage(src);
        const crop = fitCover(img.naturalWidth, img.naturalHeight, sw, sh);
        ctx.filter = cssFilter;
        ctx.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, sx, sy, sw, sh);
        ctx.filter = 'none';
        if (state.filterId === 'grain' || state.filterId === 'vintage') {
          const g = ctx.createRadialGradient(sx+sw/2,sy+sh/2, Math.min(sw,sh)*0.2, sx+sw/2,sy+sh/2, Math.max(sw,sh)*0.75);
          g.addColorStop(0,'rgba(0,0,0,0)');
          g.addColorStop(1,'rgba(45,28,10,0.18)');
          ctx.fillStyle = g;
          ctx.fillRect(sx,sy,sw,sh);
        }
        if (state.filterId === 'grain') {
          ctx.globalAlpha = 0.08;
          for (let gy=sy; gy<sy+sh; gy+=4) {
            for (let gx=sx; gx<sx+sw; gx+=4) {
              const n = Math.floor(Math.random()*255);
              ctx.fillStyle = `rgb(${n},${n},${n})`;
              ctx.fillRect(gx,gy,2,2);
            }
          }
          ctx.globalAlpha = 1;
        }
      } else {
        ctx.fillStyle = '#b9b2ab';
        ctx.font = `${Math.floor(sw*0.08)}px "DM Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('Empty shot', sx+sw/2, sy+sh/2);
      }
      ctx.restore();
    }

    // stickers
    for (const s of state.stickers) {
      ctx.save();
      ctx.font = `${Math.floor((s.size || 0.06) * W)}px serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(s.text, s.x * W, s.y * H);
      ctx.restore();
    }

    // footer
    const footerY = H - pad - captionSpace * 0.25;
    ctx.textAlign = 'center';
    ctx.fillStyle = dark ? '#F6F1EA' : '#302B2D';
    if (state.caption) {
      ctx.font = `500 ${Math.floor(W*0.045)}px "Playfair Display", Georgia, serif`;
      ctx.fillText(state.caption, W/2, footerY - H*0.018);
    }
    if (state.includeDate) {
      ctx.font = `400 ${Math.floor(W*0.024)}px "DM Sans", sans-serif`;
      ctx.globalAlpha = 0.8;
      ctx.fillText(todayStr(), W/2, footerY + H*0.018);
      ctx.globalAlpha = 1;
    }
    ctx.font = `500 ${Math.floor(W*0.02)}px "DM Sans", sans-serif`;
    ctx.globalAlpha = 0.45;
    ctx.fillText('AELUME', W/2, H - pad*0.35);
    ctx.globalAlpha = 1;

    return canvas.toDataURL(format, quality);
  }

  function downloadDataUrl(dataUrl, filename) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }
  // -------------------- PRINT / EXPORT --------------------
  async function goToPrint() {
    const has = state.photos.some(Boolean);
    if (!has) { showNotice('Add at least one photo before printing.', true); return; }
    $('printBtn').disabled = true;
    $('printBtn').textContent = 'Preparing…';
    try {
      state.finalDataUrl = await renderStripDataUrl('image/png', 0.94);
      $('finalImage').src = state.finalDataUrl;
      setStage('print');
      stopCamera();
      const paper = $('printPaper');
      paper.classList.remove('printed');
      $('printingText').textContent = 'Printing…';
      $('printingText').classList.remove('hidden');
      const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) {
        paper.classList.add('printed');
        $('printingText').classList.add('hidden');
      } else {
        setTimeout(() => {
          paper.classList.add('printed');
          setTimeout(() => { $('printingText').classList.add('hidden'); }, 600);
        }, 250);
      }
    } catch (e) {
      console.error(e);
      showNotice('Could not render your photo strip. Please try again.', true);
    } finally {
      $('printBtn').disabled = false;
      $('printBtn').textContent = 'Print my strip';
    }
  }

  async function downloadPng() {
    const data = await renderStripDataUrl('image/png', 0.94);
    downloadDataUrl(data, `aelume-${layout().id}-${Date.now()}.png`);
  }
  async function downloadJpg() {
    // JPG needs a non-transparent background (we already fill it)
    const data = await renderStripDataUrl('image/jpeg', 0.94);
    downloadDataUrl(data, `aelume-${layout().id}-${Date.now()}.jpg`);
  }

  // -------------------- LOCAL GALLERY (localStorage) --------------------
  const GALLERY_KEY = 'aelume_gallery';

  function readGallery() {
    try {
      const raw = localStorage.getItem(GALLERY_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  }
  function writeGallery(items) {
    localStorage.setItem(GALLERY_KEY, JSON.stringify(items));
  }

  async function saveToGallery() {
    try {
      const dataUrl = await renderStripDataUrl('image/jpeg', 0.92); // JPEG to save space
      const items = readGallery();
      items.unshift({
        id: uid(),
        createdAt: Date.now(),
        layoutId: layout().id,
        caption: state.caption || '',
        dataUrl
      });
      // keep last 30 to avoid localStorage quota issues
      writeGallery(items.slice(0, 30));
      showNotice('Saved to your local gallery on this device.');
    } catch (e) {
      console.error(e);
      showNotice('Could not save locally. Your browser storage may be full.', true);
    }
  }

  function renderGallery() {
    const items = readGallery();
    const grid = $('galleryGrid');
    const empty = $('galleryEmpty');
    if (!items.length) {
      grid.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }
    empty.classList.add('hidden');
    grid.innerHTML = items.map(item => `
      <article class="gallery-card">
        <div class="gallery-thumb"><img src="${item.dataUrl}" alt="${esc(item.caption || 'Saved photo strip')}" loading="lazy"></div>
        <div class="gallery-meta">
          <div class="gallery-title">${esc(item.caption || 'Untitled strip')}</div>
          <div class="gallery-date">${new Date(item.createdAt).toLocaleString()}</div>
        </div>
        <div class="gallery-actions">
          <button class="btn btn-primary" data-dl="${item.id}">Download</button>
          <button class="btn btn-danger" data-del="${item.id}">Delete</button>
        </div>
      </article>
    `).join('');
    grid.querySelectorAll('[data-dl]').forEach(btn => btn.addEventListener('click', () => {
      const item = items.find(x => x.id === btn.dataset.dl);
      if (item) downloadDataUrl(item.dataUrl, `aelume-${item.layoutId || 'strip'}-${item.id.slice(0,8)}.jpg`);
    }));
    grid.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => {
      if (!confirm('Delete this photo strip from this device?')) return;
      const next = readGallery().filter(x => x.id !== btn.dataset.del);
      writeGallery(next);
      renderGallery();
    }));
  }
  // -------------------- RESET --------------------
  function resetAll() {
    cancelCapture();
    stopCamera();
    state.stage = 'setup';
    state.layoutId = 'strip4';
    state.countdownSec = 3;
    state.soundOn = true;
    state.mirror = true;
    state.bgDesign = 'paper';
    state.facing = 'user';
    state.filterId = 'original';
    state.frameColor = '#F4F6FB';
    state.framePattern = 'solid';
    state.borderThickness = 2;
    state.caption = '';
    state.includeDate = true;
    state.stickers = [];
    state.selectedSticker = null;
    state.photos = Array(layout().shots).fill(null);
    state.activeShot = 0;
    state.finalDataUrl = null;
    clearNotice();
    $('captionInput').value = '';
    $('captionCount').textContent = '0';
    $('dateToggle').checked = true;
    $('borderRange').value = '2';
    $('liveFilter').value = 'original';
    $('video').style.filter = 'none';
    $('mirrorToggle').textContent = 'Mirror on';
    $('mirrorToggle').classList.toggle('selected', true);
    $('soundToggle').textContent = 'On';
    $('soundToggle').classList.toggle('selected', true);
    $$('#countdownOptions [data-countdown]').forEach(b => b.classList.toggle('selected', Number(b.dataset.countdown)===3));
    renderLayouts();
    renderSetupSummary();
    renderEditorControls();
    renderStripPreview('liveStripPreview');
    renderStripPreview('editStripPreview');
    setStage('setup');
  }

  // -------------------- WIRE UP --------------------
  function init() {
    $('homeDate').textContent = todayStr();

    // nav
    $$('.nav-btn').forEach(btn => btn.addEventListener('click', () => goPage(btn.dataset.go)));
    $$('.brand').forEach(el => {
      el.addEventListener('click', () => goPage('home'));
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') goPage('home'); });
    });

    $('enterBoothBtn').addEventListener('click', () => { goPage('booth'); setStage('setup'); });
    $('howBtn').addEventListener('click', () => $('howSection').scrollIntoView({behavior:'smooth'}));
    $('startOverBtn').addEventListener('click', resetAll);

    // setup
    initSetup();

    // capture
    $('startCameraBtn').addEventListener('click', startCamera);
    $('captureBtn').addEventListener('click', () => {
      const l = layout();
      const firstEmpty = state.photos.findIndex(p => !p);
      runSequence(firstEmpty === -1 ? 0 : firstEmpty, null);
    });
    $('cancelCaptureBtn').addEventListener('click', cancelCapture);
    $('toEditBtn').addEventListener('click', () => { setStage('edit'); renderEditorControls(); renderStripPreview('editStripPreview'); stopCamera(); });
    $('uploadInput').addEventListener('change', (e) => { fillUploads(Array.from(e.target.files || []).slice(0, layout().shots)); e.target.value=''; });
    $('switchCamBtn').addEventListener('click', async () => {
      state.facing = state.facing === 'user' ? 'environment' : 'user';
      if (state.cameraReady || state.stream) await startCamera();
    });
    $('clearShotsBtn').addEventListener('click', () => {
      cancelCapture();
      state.photos = Array(layout().shots).fill(null);
      state.activeShot = 0;
      renderStripPreview('liveStripPreview');
      renderStripPreview('editStripPreview');
      syncCaptureUI();
      $('toEditBtn').classList.add('hidden');
      showNotice('Shots cleared.');
    });

    // live filter select
    const lf = $('liveFilter');
    lf.innerHTML = FILTERS.map(f => `<option value="${f.id}">${f.name}</option>`).join('');
    lf.value = state.filterId;
    lf.addEventListener('change', () => {
      state.filterId = lf.value;
      applyLiveFilter();
      renderStripPreview('liveStripPreview');
      renderStripPreview('editStripPreview');
      renderEditorControls();
    });

    // editor
    $('captionInput').addEventListener('input', (e) => { state.caption = e.target.value.slice(0,40); $('captionCount').textContent = String(state.caption.length); renderStripPreview('editStripPreview'); });
    $('dateToggle').addEventListener('change', (e) => { state.includeDate = e.target.checked; renderStripPreview('editStripPreview'); });
    $('borderRange').addEventListener('input', (e) => { state.borderThickness = Number(e.target.value); renderStripPreview('editStripPreview'); });
    $('backToReviewBtn').addEventListener('click', () => { setStage('capture'); renderStripPreview('liveStripPreview'); syncCaptureUI(); });
    $('printBtn').addEventListener('click', goToPrint);
    $('resetEditsBtn').addEventListener('click', () => {
      state.filterId='original'; state.frameColor='#F4F6FB'; state.framePattern='solid'; state.borderThickness=2;
      state.caption=''; state.includeDate=true; state.stickers=[]; state.selectedSticker=null;
      $('captionInput').value=''; $('captionCount').textContent='0'; $('dateToggle').checked=true; $('borderRange').value='2'; $('liveFilter').value='original';
      renderEditorControls(); renderStripPreview('editStripPreview'); renderStripPreview('liveStripPreview'); applyLiveFilter(); syncStickerControls();
    });
    $('retakeFromEditBtn').addEventListener('click', () => { setStage('capture'); renderStripPreview('liveStripPreview'); syncCaptureUI(); });

    $('stickerSmaller').addEventListener('click', () => { const s=state.stickers.find(x=>x.id===state.selectedSticker); if(s){ s.size=Math.max(0.03, s.size-0.01); renderStripPreview('editStripPreview'); } });
    $('stickerBigger').addEventListener('click', () => { const s=state.stickers.find(x=>x.id===state.selectedSticker); if(s){ s.size=Math.min(0.16, s.size+0.01); renderStripPreview('editStripPreview'); } });
    $('stickerRemove').addEventListener('click', () => { state.stickers = state.stickers.filter(x=>x.id!==state.selectedSticker); state.selectedSticker=null; renderStripPreview('editStripPreview'); syncStickerControls(); });
    $('clearStickers').addEventListener('click', () => { state.stickers=[]; state.selectedSticker=null; renderStripPreview('editStripPreview'); syncStickerControls(); });

    // print
    $('downloadPngBtn').addEventListener('click', downloadPng);
    $('downloadJpgBtn').addEventListener('click', downloadJpg);
    $('saveLocalBtn').addEventListener('click', saveToGallery);
    $('backToEditBtn').addEventListener('click', () => { setStage('edit'); renderEditorControls(); renderStripPreview('editStripPreview'); });
    $('newSessionBtn').addEventListener('click', resetAll);

    // initial render
    renderStepper();
    renderLayouts();
    renderSetupSummary();
    renderEditorControls();
    renderStripPreview('liveStripPreview');
    renderStripPreview('editStripPreview');
    syncStickerControls();
    applyMirror();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
