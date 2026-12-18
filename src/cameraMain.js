import { SyncClient } from './syncClient.js';

const MARKER_TO_RESOURCE = {
  0: 'water',
  1: 'water',
  2: 'light',
  3: 'light',
  4: 'nutrients',
  5: 'nutrients'
};

const RESOURCE_COLORS = {
  water: '#38bdf8',
  light: '#facc15',
  nutrients: '#fb923c'
};

// Exact OpenCV DICT_4X4_50 bit codes for IDs 0-5 (verified against printed cubes)
const DICT_4X4_6_CODES = [
  [181, 50], // ID 0 -> water #1
  [15, 154], // ID 1 -> water #2
  [51, 45], // ID 2 -> light #1
  [153, 70], // ID 3 -> light #2
  [84, 158], // ID 4 -> nutrients #1
  [121, 205] // ID 5 -> nutrients #2
];

const videoEl = document.getElementById('cam-video');
const overlayCanvas = document.getElementById('cam-overlay');
const overlayCtx = overlayCanvas.getContext('2d');
const startCover = document.getElementById('start-cover');
const btnStart = document.getElementById('btn-start-cam');
const btnStop = document.getElementById('btn-stop-cam');
const btnFlip = document.getElementById('btn-flip-cam');
const btnDark = document.getElementById('btn-dark-mode');
const darkShield = document.getElementById('dark-shield');
const darkStatus = document.getElementById('dark-status');
const statusLine = document.getElementById('status-line');
const chipRow = document.getElementById('chip-row');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const fpsPill = document.getElementById('fps-pill');
const errBox = document.getElementById('err-box');
const inpStable = document.getElementById('inp-stable');
const inpClear = document.getElementById('inp-clear');
const camResEl = document.getElementById('cam-res');

// Offscreen processing canvas (kept <= 640px wide for fast 15-30 fps on mobile)
const procCanvas = document.createElement('canvas');
const procCtx = procCanvas.getContext('2d', { willReadFrequently: true });

const sync = new SyncClient({ isController: false });

sync.on('connection', ({ ok, label }) => {
  connDot.classList.toggle('offline', !ok);
  connText.textContent = ok ? `${label} (${sync.roomId})` : label;
});
sync.init();

let detector = null;
let stream = null;
let scanning = false;
let rafId = null;
let facingMode = 'environment'; // Rear camera default (wider angle inside box)
let wakeLock = null;
let lastScanTs = 0;
let fpsFrames = 0;
let fpsLastTs = performance.now();

// Debounce / latch state (mirrors detect_cubes.py)
const frameStreaks = new Map();
const activeOnBox = new Set();
const missingSince = new Map();
let hadCubesOnBox = false;
let emptySince = null;
const UNLATCH_SEC = 1.5;

function initDetector() {
  if (detector) return detector;
  if (!window.AR) {
    throw new Error('ArUco library failed to load. Please refresh the page.');
  }
  window.AR.DICTIONARIES.HOUSEPLANT_4X4_6 = {
    nBits: 16,
    tau: 1,
    codeList: DICT_4X4_6_CODES
  };
  detector = new window.AR.Detector({
    dictionaryName: 'HOUSEPLANT_4X4_6',
    maxHammingDistance: 1
  });
  return detector;
}

async function acquireWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    }
  } catch {
    // ignore on unsupported browsers
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && scanning) {
    acquireWakeLock();
  }
});

function setStatus(msg) {
  statusLine.textContent = msg;
  darkStatus.textContent = msg;
}

function renderChips(visibleSet, clearCountdownSec = null) {
  const parts = [];
  const sortedActive = [...activeOnBox].sort((a, b) => a - b);
  if (sortedActive.length === 0 && visibleSet.size === 0) {
    parts.push(`<span class="chip">Box empty — waiting for cubes</span>`);
  } else {
    sortedActive.forEach((id) => {
      const res = MARKER_TO_RESOURCE[id];
      const liveMark = visibleSet.has(id) ? '●' : '○';
      parts.push(`<span class="chip ${res}">${liveMark} ID ${id} · ${res.toUpperCase()}</span>`);
    });
    [...visibleSet]
      .filter((id) => !activeOnBox.has(id))
      .sort((a, b) => a - b)
      .forEach((id) => {
        const res = MARKER_TO_RESOURCE[id];
        parts.push(`<span class="chip">Scanning ID ${id} (${res})…</span>`);
      });
  }
  if (clearCountdownSec !== null) {
    parts.push(`<span class="chip">🌙 Clearing in ${clearCountdownSec.toFixed(1)}s…</span>`);
  }
  chipRow.innerHTML = parts.join('');
}

async function sendCubePlaced(markerId, resource) {
  const nowStr = new Date().toLocaleTimeString([], { hour12: false });
  setStatus(`Sending ID ${markerId} (${resource.toUpperCase()})…`);
  try {
    await sync.post('/api/cube', { resource, markerId, source: 'sensor' });
    setStatus(`✅ PLACED ID ${markerId} (${resource.toUpperCase()}) · ${nowStr}`);
  } catch (err) {
    setStatus(`⚠️ Failed to send ID ${markerId}: ${err.message}`);
  }
}

async function sendBoxCleared() {
  const nowStr = new Date().toLocaleTimeString([], { hour12: false });
  setStatus('Sending Night Box-Clear…');
  try {
    await sync.post('/api/box/cleared', { source: 'sensor' });
    setStatus(`🌙 BOX CLEARED (Night Reset) · ${nowStr}`);
  } catch (err) {
    setStatus(`⚠️ Failed to send Box Clear: ${err.message}`);
  }
}

function drawOverlay(markers, procW, procH) {
  if (darkShield.classList.contains('active')) return;
  if (overlayCanvas.width !== procW || overlayCanvas.height !== procH) {
    overlayCanvas.width = procW;
    overlayCanvas.height = procH;
  }
  overlayCtx.clearRect(0, 0, procW, procH);

  for (const m of markers) {
    const id = Number(m.id);
    const res = MARKER_TO_RESOURCE[id];
    if (!res) continue;
    const color = RESOURCE_COLORS[res] || '#4ade80';
    const corners = m.corners;

    overlayCtx.lineWidth = 4;
    overlayCtx.strokeStyle = color;
    overlayCtx.beginPath();
    overlayCtx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < corners.length; i++) {
      overlayCtx.lineTo(corners[i].x, corners[i].y);
    }
    overlayCtx.closePath();
    overlayCtx.stroke();

    const cx = corners.reduce((s, c) => s + c.x, 0) / 4;
    const cy = corners.reduce((s, c) => s + c.y, 0) / 4;
    const label = `ID ${id} · ${res.toUpperCase()}`;

    overlayCtx.font = 'bold 16px -apple-system, sans-serif';
    const tw = overlayCtx.measureText(label).width;
    overlayCtx.fillStyle = 'rgba(10, 15, 12, 0.84)';
    overlayCtx.fillRect(cx - tw / 2 - 8, cy - 14, tw + 16, 26);
    overlayCtx.fillStyle = color;
    overlayCtx.textAlign = 'center';
    overlayCtx.textBaseline = 'middle';
    overlayCtx.fillText(label, cx, cy - 1);
  }
}

function processFrame(nowMs) {
  if (!scanning) return;
  rafId = requestAnimationFrame(processFrame);

  // Cap scan rate at ~15 fps (65ms) to keep mobile battery & thermals cool
  if (nowMs - lastScanTs < 65) return;
  if (videoEl.readyState < 2 || !videoEl.videoWidth) return;
  lastScanTs = nowMs;

  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  const scale = Math.min(1, 640 / Math.max(vw, vh));
  const pw = Math.max(160, Math.round(vw * scale));
  const ph = Math.max(120, Math.round(vh * scale));

  if (procCanvas.width !== pw || procCanvas.height !== ph) {
    procCanvas.width = pw;
    procCanvas.height = ph;
    camResEl.textContent = `${pw}×${ph}`;
  }

  procCtx.drawImage(videoEl, 0, 0, pw, ph);
  const imageData = procCtx.getImageData(0, 0, pw, ph);
  const markers = detector.detect(imageData) || [];

  drawOverlay(markers, pw, ph);

  const visibleIds = new Set();
  for (const m of markers) {
    const id = Number(m.id);
    if (id in MARKER_TO_RESOURCE) {
      visibleIds.add(id);
    }
  }

  const nowSec = nowMs / 1000;
  const stableTarget = Math.max(1, Number(inpStable.value) || 3);
  const clearTargetSec = Math.max(0.5, Number(inpClear.value) || 3.0);

  // Reset streaks for non-visible markers
  for (const id of [...frameStreaks.keys()]) {
    if (!visibleIds.has(id)) {
      frameStreaks.set(id, 0);
    }
  }

  // Unlatch individual cube if removed from box for >= 1.5s
  for (const id of [...activeOnBox]) {
    if (visibleIds.has(id)) {
      missingSince.delete(id);
    } else if (!missingSince.has(id)) {
      missingSince.set(id, nowSec);
    } else if (nowSec - missingSince.get(id) >= UNLATCH_SEC) {
      activeOnBox.delete(id);
      missingSince.delete(id);
    }
  }

  // Latch newly placed cubes after stableTarget consecutive frames
  for (const id of visibleIds) {
    missingSince.delete(id);
    const streak = (frameStreaks.get(id) || 0) + 1;
    frameStreaks.set(id, streak);
    if (streak >= stableTarget && !activeOnBox.has(id)) {
      const resource = MARKER_TO_RESOURCE[id];
      activeOnBox.add(id);
      hadCubesOnBox = true;
      emptySince = null;
      sendCubePlaced(id, resource);
    }
  }

  // Detect fully emptied box for Night Reset
  let clearCountdown = null;
  if (visibleIds.size === 0) {
    if (hadCubesOnBox) {
      if (emptySince === null) {
        emptySince = nowSec;
      }
      const elapsed = nowSec - emptySince;
      if (elapsed >= clearTargetSec) {
        activeOnBox.clear();
        missingSince.clear();
        hadCubesOnBox = false;
        emptySince = null;
        sendBoxCleared();
      } else {
        clearCountdown = Math.max(0, clearTargetSec - elapsed);
      }
    }
  } else {
    emptySince = null;
  }

  renderChips(visibleIds, clearCountdown);

  // Update FPS badge once per second
  fpsFrames += 1;
  if (nowMs - fpsLastTs >= 1000) {
    const fps = Math.round((fpsFrames * 1000) / (nowMs - fpsLastTs));
    fpsPill.textContent = `Live · ${fps} fps`;
    fpsFrames = 0;
    fpsLastTs = nowMs;
  }
}

function stopCamera() {
  scanning = false;
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (stream) {
    stream.getTracks().forEach((t) => t.stop());
    stream = null;
  }
  videoEl.srcObject = null;
  overlayCtx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  fpsPill.textContent = 'Stopped';
  startCover.classList.remove('hidden');
  darkShield.classList.remove('active');
}

async function startCamera() {
  errBox.textContent = '';
  try {
    initDetector();
    stopCamera();

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 640 },
        height: { ideal: 480 }
      },
      audio: false
    });

    videoEl.srcObject = stream;
    const isFront = facingMode === 'user';
    videoEl.classList.toggle('mirrored', isFront);
    overlayCanvas.classList.toggle('mirrored', isFront);
    btnFlip.textContent = isFront ? '🔄 Front Cam' : '🔄 Rear Cam';

    await videoEl.play();
    await acquireWakeLock();

    startCover.classList.add('hidden');
    scanning = true;
    setStatus('Camera active — place cubes on transparent box');
    fpsLastTs = performance.now();
    fpsFrames = 0;
    rafId = requestAnimationFrame(processFrame);
  } catch (err) {
    errBox.textContent = `Camera error: ${err.message || err}. Make sure you opened via HTTPS (mrbasil.vercel.app) and allowed camera access.`;
    startCover.classList.remove('hidden');
  }
}

btnStart.addEventListener('click', startCamera);
btnStop.addEventListener('click', () => {
  stopCamera();
  setStatus('Camera stopped.');
});
btnFlip.addEventListener('click', () => {
  facingMode = facingMode === 'environment' ? 'user' : 'environment';
  if (scanning) {
    startCamera();
  } else {
    btnFlip.textContent = facingMode === 'user' ? '🔄 Front Cam' : '🔄 Rear Cam';
  }
});
btnDark.addEventListener('click', () => {
  if (!scanning) return;
  darkShield.classList.add('active');
});
darkShield.addEventListener('click', () => {
  darkShield.classList.remove('active');
});
