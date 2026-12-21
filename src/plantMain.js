import { BasilScene } from './basilScene.js';
import { AudioEngine } from './audioEngine.js';
import { SyncClient } from './syncClient.js';
import { GROWTH_STAGES } from '../shared/scenarios.mjs';

const canvasWrap = document.getElementById('canvas-wrap');
const timePill = document.getElementById('time-pill');
const timeIconEl = document.getElementById('time-icon');
const timeDayEl = document.getElementById('time-day');
const stageNameEl = document.getElementById('stage-name');
const stageDotsEl = document.getElementById('stage-dots');
const speakingPill = document.getElementById('speaking-pill');
const nightBanner = document.getElementById('night-banner');
const overnightBanner = document.getElementById('overnight-banner');
const overnightSub = document.getElementById('overnight-sub');
const completeBanner = document.getElementById('complete-banner');
const completeTitle = document.getElementById('complete-title');
const completeSub = document.getElementById('complete-sub');
const wrongVignette = document.getElementById('wrong-vignette');
const btnUnlock = document.getElementById('btn-unlock');
const btnReplay = document.getElementById('btn-replay');
const btnDemoDrawer = document.getElementById('btn-demo-drawer');
const demoDrawer = document.getElementById('demo-drawer');
const connPill = document.getElementById('conn-pill');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');

const scene = new BasilScene(canvasWrap);
const audio = new AudioEngine();
const sync = new SyncClient();

let lastPromptNonce = 0;
let lastFeedbackNonce = 0;
let wrongSpeechTimer = null;

function clearWrongSpeechTimer() {
  if (wrongSpeechTimer) {
    clearTimeout(wrongSpeechTimer);
    wrongSpeechTimer = null;
  }
}

connPill?.addEventListener('click', () => {
  sync.forceResync();
});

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
    // ignore
  }
}

async function unlockOnUserGesture() {
  if (!audio.unlocked) {
    await audio.unlock();
    requestWakeLock();
  }
  btnUnlock.classList.add('hidden');
}

btnUnlock.addEventListener('click', unlockOnUserGesture);
window.addEventListener('pointerdown', unlockOnUserGesture, { once: true, passive: true });

btnDemoDrawer.addEventListener('click', () => {
  demoDrawer.classList.toggle('open');
  btnDemoDrawer.classList.toggle('active', demoDrawer.classList.contains('open'));
});

demoDrawer.querySelectorAll('[data-stage]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/control/preview', { growthStage: Number(b.dataset.stage), isOvernight: false }, { localDirect: true })
  )
);
demoDrawer.querySelectorAll('[data-time]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/control/preview', { timeOfDay: b.dataset.time, isOvernight: false }, { localDirect: true })
  )
);
demoDrawer.querySelectorAll('[data-cube]').forEach((b) =>
  b.addEventListener('click', () =>
    sync.post('/api/cube', { resource: b.dataset.cube, source: 'mobile_demo' }, { localDirect: true })
  )
);
document.getElementById('btn-mobile-start')?.addEventListener('click', async () => {
  await audio.unlock();
  btnUnlock.classList.add('hidden');
  sync.post(
    '/api/session/start',
    { participantId: 'MOBILE', condition: 'spoken', scenarioId: 'study_5day_main' },
    { localDirect: true }
  );
});
document.getElementById('btn-mobile-clear')?.addEventListener('click', () => {
  sync.post('/api/box/cleared', { source: 'mobile_demo' }, { localDirect: true });
});

btnReplay.addEventListener('click', () => {
  clearWrongSpeechTimer();
  btnReplay.classList.remove('replay-nudge');
  sync.post('/api/control/replay').catch(() => {});
});

const TIME_LABELS = {
  morning: { icon: '🌅', label: 'Morning' },
  afternoon: { icon: '☀️', label: 'Afternoon' },
  evening: { icon: '🌇', label: 'Evening' }
};

function renderState(state) {
  if (!state || !state.plant) return;
  // Always keep plant visuals healthy (no deficiency spoilers during study!)
  scene.setState({ ...state.plant, visualNeed: 'healthy' });

  const p = state.plant;
  const isCompleted = state.status === 'completed';
  const isPractice = state.scenarioId === 'mvp_2day';
  const isNight = Boolean(p.isOvernight || state.status === 'awaiting_clear');

  if (isCompleted) {
    timePill?.classList.add('complete');
    timeIconEl.textContent = isPractice ? '✅' : '🎉';
    timeDayEl.textContent = isPractice ? 'Practice Complete' : 'Experience Complete';
    stageNameEl.textContent = isPractice ? 'Ready for 5-Day Study' : 'Session Finished · Mature Basil';
    if (completeTitle) {
      completeTitle.textContent = isPractice ? '✅ Practice Complete' : '🎉 Experience Complete';
    }
    if (completeSub) {
      completeSub.textContent = isPractice
        ? 'Great job! Ready to start the main 5-day study.'
        : 'You have reached the end of the experience. Thank you for caring for Mr. Basil!';
    }
  } else {
    timePill?.classList.remove('complete');
    const tMeta = isNight ? { icon: '🌙', label: 'Nighttime' } : TIME_LABELS[p.timeOfDay] || TIME_LABELS.morning;
    timeIconEl.textContent = tMeta.icon;
    timeDayEl.textContent = `Day ${p.day} / ${p.totalDays} · ${tMeta.label}`;
    const stageInfo = GROWTH_STAGES[p.growthStage] || GROWTH_STAGES[0];
    stageNameEl.textContent = stageInfo.name;
  }

  const totalDots = Math.min(5, Math.max(p.totalDays, p.growthStage + 1));
  stageDotsEl.innerHTML = '';
  for (let i = 0; i < totalDots; i++) {
    const dot = document.createElement('span');
    dot.className = 'stage-dot';
    if (isCompleted || i < p.growthStage) dot.classList.add('done');
    else if (i === p.growthStage) dot.classList.add('current');
    stageDotsEl.appendChild(dot);
  }

  // Show Replay button ONLY in Spoken condition while round is active / night clear
  const showReplay =
    state.condition === 'spoken' && (state.status === 'active' || state.status === 'awaiting_clear');
  btnReplay.style.display = showReplay ? 'inline-flex' : 'none';
  if (!showReplay) {
    btnReplay.classList.remove('replay-nudge');
  }

  nightBanner.classList.toggle('visible', state.status === 'awaiting_clear');
  overnightBanner.classList.toggle('visible', state.status === 'overnight');
  completeBanner?.classList.toggle('visible', isCompleted);

  if (state.condition !== 'spoken') {
    clearWrongSpeechTimer();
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
  // Show standalone Demo drawer ONLY when explicitly requested via ?demo=1 (prevents accidental phone study interference)
  const inIframe = window.self !== window.top;
  const allowDemo = new URLSearchParams(window.location.search).get('demo') === '1';
  if (mode === 'cloud' && !inIframe && allowDemo) {
    btnDemoDrawer.style.display = 'inline-flex';
  }
});

sync.on('state', renderState);

sync.on('prompt', (prompt) => {
  if (!prompt || prompt.nonce === lastPromptNonce) return;
  lastPromptNonce = prompt.nonce;
  clearWrongSpeechTimer();
  btnReplay.classList.remove('replay-nudge');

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
  if (fb.dayCompleted) {
    setTimeout(() => audio.playSonification('level_up'), 550);
  }

  if (fb.isCorrect) {
    clearWrongSpeechTimer();
    btnReplay.classList.remove('replay-nudge');
    return;
  }

  wrongVignette.classList.add('flash');
  setTimeout(() => wrongVignette.classList.remove('flash'), 650);
  if (fb.condition === 'spoken') {
    // Symmetric Replay nudge: highlight ↺ Replay so participant knows they can re-hear the original instruction
    btnReplay.classList.add('replay-nudge');
    if (fb.wrongPromptText) {
      clearWrongSpeechTimer();
      wrongSpeechTimer = setTimeout(() => {
        wrongSpeechTimer = null;
        audio.speakPrompt({ promptId: fb.wrongPromptId, text: fb.wrongPromptText });
      }, 360);
    }
  }
});

sync.on('overnight', (info) => {
  overnightSub.textContent = `Day ${info.fromDay} cubes cleared! Sprouting into Day ${info.toDay}…`;
  audio.playSonification('overnight_chime');
});

sync.init();
