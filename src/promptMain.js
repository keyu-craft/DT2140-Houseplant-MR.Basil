import { SyncClient } from './syncClient.js';

const bodyEl = document.body;
const metaEl = document.getElementById('prompt-meta');
const cardEl = document.getElementById('prompt-card');
const wrongBannerEl = document.getElementById('prompt-wrong-banner');
const speakerEmojiEl = document.getElementById('speaker-emoji');
const speakerLabelEl = document.getElementById('speaker-label');
const quoteEl = document.getElementById('prompt-quote');
const subnoteEl = document.getElementById('prompt-subnote');
const standbyBox = document.getElementById('standby-box');
const standbyTitle = document.getElementById('standby-title');
const standbySub = document.getElementById('standby-sub');
const connBadge = document.getElementById('conn-badge');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const btnDim = document.getElementById('btn-dim');
const btnPromptReplay = document.getElementById('btn-prompt-replay');

const sync = new SyncClient();
let lastNonce = 0;
let lastFeedbackNonce = 0;
let lastAckedKey = '';
let lastRenderedState = null;

btnDim.addEventListener('click', () => {
  bodyEl.classList.toggle('pure-dark');
  btnDim.textContent = bodyEl.classList.contains('pure-dark') ? '☀️ Show Standby' : '🌙 Dim Standby';
});

connBadge?.addEventListener('click', () => {
  sync.forceResync();
});

btnPromptReplay?.addEventListener('click', () => {
  clearWrongBanner();
  sync.post('/api/control/replay').catch(() => {});
});

function clearWrongBanner() {
  if (wrongBannerEl) {
    wrongBannerEl.style.display = 'none';
    wrongBannerEl.innerHTML = '';
  }
  cardEl.classList.remove('wrong');
  btnPromptReplay?.classList.remove('replay-nudge');
}

function sendOnsetAck(trialId, nonce) {
  if (typeof trialId !== 'number') return;
  const key = `${trialId}_${nonce}`;
  if (key === lastAckedKey) return;
  lastAckedKey = key;
  sync.post('/api/ack', { type: 'onset', trialId, clientRole: 'written_display' }).catch(() => {});
}

function showStandby(title, sub, { isComplete = false } = {}) {
  clearWrongBanner();
  bodyEl.classList.add('standby');
  cardEl.style.display = 'none';
  standbyBox.style.display = 'block';
  standbyBox.classList.toggle('complete', isComplete);
  standbyTitle.textContent = title;
  standbySub.innerHTML = sub;
}

function showWrittenCard(
  text,
  { isWrong = false, isNight = false, isComplete = false, subnote = '', speaker = 'Mr. Basil says', emoji = '🌱' } = {}
) {
  bodyEl.classList.remove('standby');
  standbyBox.style.display = 'none';
  standbyBox.classList.remove('complete');
  cardEl.style.display = 'block';
  cardEl.classList.remove('entering', 'wrong', 'night', 'complete');
  void cardEl.offsetWidth;
  cardEl.classList.add('entering');
  if (isWrong) cardEl.classList.add('wrong');
  if (isNight) cardEl.classList.add('night');
  if (isComplete) cardEl.classList.add('complete');

  speakerEmojiEl.textContent = emoji;
  speakerLabelEl.textContent = speaker;
  quoteEl.textContent = `“${text}”`;
  subnoteEl.textContent = subnote;
}

const TIME_NICE = {
  morning: '🌅 Morning',
  afternoon: '☀️ Afternoon',
  evening: '🌇 Evening'
};

function handlePromptEvent(prompt) {
  if (!prompt || prompt.condition !== 'written') return;
  if (prompt.nonce === lastNonce) return;
  lastNonce = prompt.nonce;

  if (!prompt.text) return;
  clearWrongBanner();

  if (prompt.isNightClear) {
    showWrittenCard(prompt.text, {
      isNight: true,
      emoji: '🌙',
      speaker: `Night of Day ${prompt.fromDay} · Clear the Box`,
      subnote: 'Remove all cubes from the transparent box to wake up in the next growth stage.'
    });
    return;
  }

  if (prompt.isFinale) {
    const isPractice = lastRenderedState?.scenarioId === 'mvp_2day';
    showWrittenCard(prompt.text, {
      isComplete: true,
      emoji: isPractice ? '✅' : '🎉',
      speaker: isPractice ? 'Practice Complete' : 'Experience Complete · Harvest Celebration',
      subnote: isPractice
        ? '✅ Status: Practice Complete — ready to start the 5-day study!'
        : '✅ Status: Experience Complete — thank you for taking care of Mr. Basil!'
    });
    return;
  }

  showWrittenCard(prompt.text, {
    emoji: '🌱',
    speaker: 'Mr. Basil says',
    subnote: prompt.isReplay
      ? '↺ Original instruction replayed — select the matching physical cube and place it on the box.'
      : 'Select the matching physical cube and place it on the transparent box.'
  });

  if (!prompt.isReplay && !prompt.isFinale) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => sendOnsetAck(prompt.trialId, prompt.nonce));
    });
  }
}

function handleFeedbackEvent(fb) {
  if (!fb || fb.nonce === lastFeedbackNonce) return;
  lastFeedbackNonce = fb.nonce;
  if (fb.condition && fb.condition !== 'written') return;

  if (!fb.isCorrect && fb.wrongPromptText) {
    // Scheme A: NEVER overwrite the original instruction! Show inline amber banner above it.
    if (bodyEl.classList.contains('standby') && lastRenderedState?.activePrompt?.text) {
      showWrittenCard(lastRenderedState.activePrompt.text, {
        emoji: '🌱',
        speaker: 'Mr. Basil says',
        subnote: 'Try placing another resource cube on the box.'
      });
    }
    if (wrongBannerEl) {
      wrongBannerEl.innerHTML = `
        <div class="prompt-wrong-title">⚠️ Not quite — Mr. Basil says: “${fb.wrongPromptText}”</div>
        <div class="prompt-wrong-hint">Your original instruction stays below, or tap <strong>↺ Replay</strong> to dismiss this hint.</div>
      `;
      wrongBannerEl.style.display = 'block';
    }
    cardEl.classList.remove('entering');
    void cardEl.offsetWidth;
    cardEl.classList.add('wrong');
    btnPromptReplay?.classList.add('replay-nudge');
    subnoteEl.textContent = 'Check the original instruction above and try another cube.';
  } else if (fb.isCorrect && !bodyEl.classList.contains('standby')) {
    clearWrongBanner();
    subnoteEl.textContent = fb.successNote ? `✅ ${fb.successNote}` : '✅ Cube accepted!';
  }
}

function renderState(state) {
  if (!state || !state.plant) return;
  lastRenderedState = state;
  const p = state.plant;
  const isPractice = state.scenarioId === 'mvp_2day';
  const isCompleted = state.status === 'completed';

  if (btnPromptReplay) {
    btnPromptReplay.style.display =
      state.condition === 'written' && state.status === 'active' ? 'inline-flex' : 'none';
  }

  if (isCompleted) {
    metaEl.textContent = isPractice ? '✅ Practice Complete' : '🎉 Experience Complete';
    metaEl.classList.add('badge-complete');
    clearWrongBanner();

    if (state.condition === 'written') {
      const finaleText = state.activePrompt?.text || 'You have reached the end of the experience.';
      if (state.activePrompt?.nonce) lastNonce = state.activePrompt.nonce;
      showWrittenCard(finaleText, {
        isComplete: true,
        emoji: isPractice ? '✅' : '🎉',
        speaker: isPractice ? 'Practice Complete' : 'Experience Complete · Harvest Celebration',
        subnote: isPractice
          ? '✅ Status: Practice Complete — ready to start the 5-day study!'
          : '✅ Status: Experience Complete — thank you for taking care of Mr. Basil!'
      });
    } else {
      showStandby(
        isPractice ? '✅ Practice Complete' : '🎉 Experience Complete',
        isPractice
          ? 'Status: <strong>Completed</strong> — Practice finished! Ready for the main 5-day study.'
          : 'Status: <strong>Completed</strong> — You have reached the end of the experience. Thank you for caring for Mr. Basil!',
        { isComplete: true }
      );
    }
    return;
  }

  metaEl.classList.remove('badge-complete');
  const timeLabel =
    p.isOvernight || state.status === 'awaiting_clear'
      ? '🌙 Night'
      : TIME_NICE[p.timeOfDay] || p.timeOfDay;
  metaEl.textContent = `Day ${p.day}/${p.totalDays} · ${timeLabel}`;

  if (state.status === 'idle') {
    showStandby(
      '🌱 Welcome to Mr. Basil! Quick Tips Before We Start',
      `<div style="text-align:left;max-width:680px;margin:14px auto 0;font-size:20px;line-height:1.65">
        <div style="margin-bottom:8px">✅ <strong>Mistakes are welcome!</strong> We are testing the system, not you—if you place the wrong cube, just follow Mr. Basil's hint and try again.</div>
        <div style="margin-bottom:8px">🧱 <strong>Place cubes one by one:</strong> Put one cube on the box and pause ~1 second for Mr. Basil's reaction before placing the next.</div>
        <div style="margin-bottom:8px">↺ <strong>Tap Replay anytime:</strong> Need the original instruction again? Tap <em>Replay</em> (on the phone in Voice mode, or top-right here in Text mode).</div>
        <div>🌙 <strong>Clear all cubes at Night:</strong> When nighttime arrives, take all cubes off the box so Mr. Basil can grow overnight.</div>
      </div>`
    );
    return;
  }
  if (state.condition === 'spoken') {
    showStandby('🎙️ Audio Guidance Active', 'Spoken mode is running — listen to Mr. Basil on the phone display.');
    return;
  }
  if (state.condition === 'transfer_no_prompt') {
    showStandby(
      '🧪 Independent Transfer Check',
      'No text or voice prompts — observe Mr. Basil visually and choose the resource cube yourself.'
    );
    return;
  }
  if (p.isOvernight) {
    clearWrongBanner();
    showWrittenCard('Resting overnight and growing new leaves…', {
      isNight: true,
      emoji: '🌙',
      speaker: 'Overnight Growth',
      subnote: 'All cubes cleared! Get ready for tomorrow morning.'
    });
    return;
  }

  if (state.activePrompt) {
    handlePromptEvent(state.activePrompt);
  }
}

sync.on('connection', ({ ok, label }) => {
  connDot.classList.toggle('offline', !ok);
  connText.textContent = label;
});
sync.on('state', renderState);
sync.on('prompt', handlePromptEvent);
sync.on('feedback', handleFeedbackEvent);

sync.init();
