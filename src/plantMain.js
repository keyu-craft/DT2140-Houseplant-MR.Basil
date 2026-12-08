import { BasilScene } from './basilScene.js';
import { AudioEngine } from './audioEngine.js';
import { GROWTH_STAGES } from '../shared/scenarios.mjs';

const canvasWrap = document.getElementById('canvas-wrap');
const arVideo = document.getElementById('ar-video');
const timeIconEl = document.getElementById('time-icon');
const timeDayEl = document.getElementById('time-day');
const stageNameEl = document.getElementById('stage-name');
const stageDotsEl = document.getElementById('stage-dots');
const speakingPill = document.getElementById('speaking-pill');
const nightBanner = document.getElementById('night-banner');
const overnightBanner = document.getElementById('overnight-banner');
const overnightSub = document.getElementById('overnight-sub');
const wrongVignette = document.getElementById('wrong-vignette');
const btnUnlock = document.getElementById('btn-unlock');
const btnAr = document.getElementById('btn-ar');
const btnReplay = document.getElementById('btn-replay');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const trayWater = document.getElementById('tray-water');
const traySun = document.getElementById('tray-sun');
const trayFert = document.getElementById('tray-fert');

const scene = new BasilScene(canvasWrap);
const audio = new AudioEngine();

let arStream = null;
let lastPromptNonce = 0;
let lastFeedbackNonce = 0;
let sseConnected = false;

audio.onSpeakingChange = (flag) => {
  scene.setSpeaking(flag);
  speakingPill.classList.toggle('visible', flag);
};

async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator) {
      await navigator.wakeLock.request('screen');
    }
  } catch {
    // Ignore on unsupported browsers
  }
}

btnUnlock.addEventListener('click', async () => {
  await audio.unlock();
  requestWakeLock();
  btnUnlock.classList.add('hidden');
});

// Toggle Pseudo-AR Rear Camera Backdrop
btnAr.addEventListener('click', async () => {
  if (!scene.arMode) {
    try {
      arStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
      arVideo.srcObject = arStream;
      arVideo.classList.add('active');
      scene.setArMode(true);
      btnAr.classList.add('active');
      btnAr.textContent = '🪟 3D';
    } catch {
      alert('Camera AR requires HTTPS or localhost permission. Continuing in 3D Stage mode.');
    }
  } else {
    if (arStream) {
      arStream.getTracks().forEach((t) => t.stop());
      arStream = null;
    }
    arVideo.srcObject = null;
    arVideo.classList.remove('active');
    scene.setArMode(false);
    btnAr.classList.remove('active');
    btnAr.textContent = '📷 AR';
  }
});

btnReplay.addEventListener('click', () => {
  fetch('/api/control/replay', { method: 'POST' }).catch(() => {});
});

const TIME_LABELS = {
  morning: { icon: '🌅', label: 'Morning' },
  afternoon: { icon: '☀️', label: 'Afternoon' },
  evening: { icon: '🌇', label: 'Evening' }
};

function setConnStatus(ok, label) {
  connDot.classList.toggle('offline', !ok);
  connText.textContent = label;
}

function renderState(state) {
  if (!state || !state.plant) return;
  scene.setState(state.plant);

  const p = state.plant;
  const tMeta =
    p.isOvernight || state.status === 'awaiting_clear'
      ? { icon: '🌙', label: state.status === 'awaiting_clear' ? 'Night · Clear Box' : 'Night' }
      : TIME_LABELS[p.timeOfDay] || TIME_LABELS.morning;

  timeIconEl.textContent = tMeta.icon;
  timeDayEl.textContent = `Day ${p.day} / ${p.totalDays} · ${tMeta.label}`;

  const stageInfo = GROWTH_STAGES[p.growthStage] || GROWTH_STAGES[0];
  stageNameEl.textContent = `Stage ${p.growthStage + 1} · ${stageInfo.name}`;

  // Growth progress dots
  const totalDots = Math.min(5, Math.max(p.totalDays, p.growthStage + 1));
  stageDotsEl.innerHTML = '';
  for (let i = 0; i < totalDots; i++) {
    const dot = document.createElement('span');
    dot.className = 'stage-dot';
    if (i < p.growthStage) dot.classList.add('done');
    if (i === p.growthStage) dot.classList.add('current');
    stageDotsEl.appendChild(dot);
  }

  // Remaining physical cubes for today (2 each, reset after night clear)
  if (state.boxInventory && state.boxInventory.remaining) {
    trayWater.textContent = `💧${state.boxInventory.remaining.water}`;
    traySun.textContent = `☀️${state.boxInventory.remaining.sunlight}`;
    trayFert.textContent = `🌱${state.boxInventory.remaining.fertilizer}`;
  }

  // Only show replay button in Spoken mode
  btnReplay.style.display = state.condition === 'spoken' ? 'inline-flex' : 'none';
  nightBanner.classList.toggle('visible', state.status === 'awaiting_clear');
  overnightBanner.classList.toggle('visible', Boolean(p.isOvernight));

  if (state.condition !== 'spoken') {
    audio.stopSpeech();
  }
}

function sendAck(type, trialId) {
  if (typeof trialId !== 'number') return;
  fetch('/api/ack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type, trialId, clientRole: 'plant_phone' })
  }).catch(() => {});
}

function handlePromptEvent(prompt) {
  if (!prompt || prompt.nonce === lastPromptNonce) return;
  lastPromptNonce = prompt.nonce;

  // STRICT MODALITY ISOLATION: Only speak in Spoken condition!
  if (prompt.condition === 'spoken' && prompt.text) {
    audio.speakPrompt({
      promptId: prompt.promptId,
      text: prompt.text,
      onStart: () => {
        if (!prompt.isReplay && !prompt.isFinale && !prompt.isNightClear) {
          sendAck('onset', prompt.trialId);
        }
      },
      onEnd: () => {
        if (!prompt.isReplay && !prompt.isFinale && !prompt.isNightClear) {
          sendAck('end', prompt.trialId);
        }
      }
    });
  } else {
    audio.stopSpeech();
  }
}

function handleFeedbackEvent(fb) {
  if (!fb || fb.nonce === lastFeedbackNonce) return;
  lastFeedbackNonce = fb.nonce;

  scene.triggerFeedbackEffect(fb.resource, fb.isCorrect);

  // SHARED SONIFICATION: Identical across BOTH Spoken & Written conditions!
  if (fb.sonification) {
    audio.playSonification(fb.sonification);
  }
  if (fb.leveledUp) {
    setTimeout(() => audio.playSonification('level_up'), 650);
  }

  if (!fb.isCorrect) {
    wrongVignette.classList.add('flash');
    setTimeout(() => wrongVignette.classList.remove('flash'), 650);

    if (fb.condition === 'spoken' && fb.wrongPromptText) {
      setTimeout(() => {
        audio.speakPrompt({ text: fb.wrongPromptText });
      }, 360);
    }
  }
}

// 1) Immediate REST state hydration so mobile browsers ALWAYS render live state right away
async function syncStateViaRest() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    renderState(data);
    if (!sseConnected) {
      setConnStatus(true, 'Synced');
      if (data.activePrompt) handlePromptEvent(data.activePrompt);
      if (data.lastFeedback) handleFeedbackEvent(data.lastFeedback);
    }
  } catch {
    if (!sseConnected) setConnStatus(false, 'Offline');
  }
}

syncStateViaRest();

// 2) Primary real-time SSE stream + automatic fallback polling if Wi-Fi drops SSE
const es = new EventSource('/events');

es.onopen = () => {
  sseConnected = true;
  setConnStatus(true, 'Live');
};

es.onerror = () => {
  sseConnected = false;
  setConnStatus(false, 'Reconnecting');
};

es.addEventListener('state', (e) => {
  sseConnected = true;
  setConnStatus(true, 'Live');
  renderState(JSON.parse(e.data));
});

es.addEventListener('prompt', (e) => handlePromptEvent(JSON.parse(e.data)));
es.addEventListener('feedback', (e) => handleFeedbackEvent(JSON.parse(e.data)));

es.addEventListener('overnight', (e) => {
  const info = JSON.parse(e.data);
  overnightSub.textContent = `Day ${info.fromDay} cubes cleared! Growing overnight into Day ${info.toDay}…`;
  audio.playSonification('overnight_chime');
});

setInterval(() => {
  if (!sseConnected) syncStateViaRest();
}, 1500);
