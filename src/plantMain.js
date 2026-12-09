import { BasilScene } from './basilScene.js';
import { AudioEngine } from './audioEngine.js';
import { SyncClient } from './syncClient.js';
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
const btnDemoDrawer = document.getElementById('btn-demo-drawer');
const demoDrawer = document.getElementById('demo-drawer');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const trayWater = document.getElementById('tray-water');
const traySun = document.getElementById('tray-sun');
const trayFert = document.getElementById('tray-fert');

const scene = new BasilScene(canvasWrap);
const audio = new AudioEngine();
const sync = new SyncClient();

let arStream = null;
let lastPromptNonce = 0;
let lastFeedbackNonce = 0;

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

btnDemoDrawer.addEventListener('click', () => {
  demoDrawer.classList.toggle('open');
  btnDemoDrawer.classList.toggle('active', demoDrawer.classList.contains('open'));
});

// Wire standalone mobile preview controls (active in Vercel static mode)
demoDrawer.querySelectorAll('[data-stage]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/control/preview', { growthStage: Number(b.dataset.stage), isOvernight: false })
  )
);
demoDrawer.querySelectorAll('[data-time]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/control/preview', { timeOfDay: b.dataset.time, isOvernight: false })
  )
);
demoDrawer.querySelectorAll('[data-need]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/control/preview', { visualNeed: b.dataset.need, isOvernight: false })
  )
);
demoDrawer.querySelectorAll('[data-cube]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/cube', { resource: b.dataset.cube, source: 'mobile_demo' })
  )
);

// Toggle Pseudo-AR Rear Camera Backdrop (works natively on HTTPS Vercel / Render!)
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
      alert('Camera AR requires HTTPS permission. Continuing in 3D Stage mode.');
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
  sync.post('/api/control/replay').catch(() => {});
});

const TIME_LABELS = {
  morning: { icon: '🌅', label: 'Morning' },
  afternoon: { icon: '☀️', label: 'Afternoon' },
  evening: { icon: '🌇', label: 'Evening' }
};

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

  const totalDots = Math.min(5, Math.max(p.totalDays, p.growthStage + 1));
  stageDotsEl.innerHTML = '';
  for (let i = 0; i < totalDots; i++) {
    const dot = document.createElement('span');
    dot.className = 'stage-dot';
    if (i < p.growthStage) dot.classList.add('done');
    if (i === p.growthStage) dot.classList.add('current');
    stageDotsEl.appendChild(dot);
  }

  if (state.boxInventory && state.boxInventory.remaining) {
    trayWater.textContent = `💧${state.boxInventory.remaining.water}`;
    traySun.textContent = `☀️${state.boxInventory.remaining.sunlight}`;
    trayFert.textContent = `🌱${state.boxInventory.remaining.fertilizer}`;
  }

  btnReplay.style.display = state.condition === 'spoken' ? 'inline-flex' : 'none';
  nightBanner.classList.toggle('visible', state.status === 'awaiting_clear');
  overnightBanner.classList.toggle('visible', Boolean(p.isOvernight));

  if (state.condition !== 'spoken') {
    audio.stopSpeech();
  }
}

function sendAck(type, trialId) {
  if (typeof trialId !== 'number') return;
  sync.post('/api/ack', { type, trialId, clientRole: 'plant_phone' }).catch(() => {});
}

sync.on('connection', ({ ok, mode, label }) => {
  connDot.classList.toggle('offline', !ok);
  connText.textContent = label;
  // Offer convenient standalone preview controls when opened directly on Vercel static hosting
  const inIframe = window.self !== window.top;
  if (mode === 'static' && !inIframe) {
    btnDemoDrawer.style.display = 'inline-flex';
  }
});

sync.on('state', renderState);

sync.on('prompt', (prompt) => {
  if (!prompt || prompt.nonce === lastPromptNonce) return;
  lastPromptNonce = prompt.nonce;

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
});

sync.on('feedback', (fb) => {
  if (!fb || fb.nonce === lastFeedbackNonce) return;
  lastFeedbackNonce = fb.nonce;

  scene.triggerFeedbackEffect(fb.resource, fb.isCorrect);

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
      setTimeout(() => audio.speakPrompt({ text: fb.wrongPromptText }), 360);
    }
  }
});

sync.on('overnight', (info) => {
  overnightSub.textContent = `Day ${info.fromDay} cubes cleared! Growing overnight into Day ${info.toDay}…`;
  audio.playSonification('overnight_chime');
});

sync.init();
