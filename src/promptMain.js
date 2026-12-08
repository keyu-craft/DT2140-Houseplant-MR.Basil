const bodyEl = document.body;
const metaEl = document.getElementById('prompt-meta');
const cardEl = document.getElementById('prompt-card');
const speakerEmojiEl = document.getElementById('speaker-emoji');
const speakerLabelEl = document.getElementById('speaker-label');
const quoteEl = document.getElementById('prompt-quote');
const subnoteEl = document.getElementById('prompt-subnote');
const standbyBox = document.getElementById('standby-box');
const standbyTitle = document.getElementById('standby-title');
const standbySub = document.getElementById('standby-sub');
const connDot = document.getElementById('conn-dot');
const connText = document.getElementById('conn-text');
const btnDim = document.getElementById('btn-dim');

let lastNonce = 0;
let lastFeedbackNonce = 0;
let sseConnected = false;

btnDim.addEventListener('click', () => {
  bodyEl.classList.toggle('pure-dark');
  btnDim.textContent = bodyEl.classList.contains('pure-dark') ? '☀️ Show Standby' : '🌙 Dim Standby';
});

function setConnStatus(ok, label) {
  connDot.classList.toggle('offline', !ok);
  connText.textContent = label;
}

function sendOnsetAck(trialId) {
  if (typeof trialId !== 'number') return;
  fetch('/api/ack', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ type: 'onset', trialId, clientRole: 'written_display' })
  }).catch(() => {});
}

function showStandby(title, sub) {
  bodyEl.classList.add('standby');
  cardEl.style.display = 'none';
  standbyBox.style.display = 'block';
  standbyTitle.textContent = title;
  standbySub.innerHTML = sub;
}

function showWrittenCard(
  text,
  { isWrong = false, isNight = false, subnote = '', speaker = 'Mr. Basil says', emoji = '🌱' } = {}
) {
  bodyEl.classList.remove('standby');
  standbyBox.style.display = 'none';
  cardEl.style.display = 'block';
  cardEl.classList.remove('entering', 'wrong', 'night');
  void cardEl.offsetWidth;
  cardEl.classList.add('entering');
  if (isWrong) cardEl.classList.add('wrong');
  if (isNight) cardEl.classList.add('night');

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

  if (prompt.isNightClear) {
    showWrittenCard(prompt.text, {
      isNight: true,
      emoji: '🌙',
      speaker: `Night of Day ${prompt.fromDay} · Clear the Box`,
      subnote: 'Remove all cubes from the transparent box to wake up in the next growth stage.'
    });
    return;
  }

  showWrittenCard(prompt.text, {
    emoji: prompt.isFinale ? '🌿' : '🌱',
    speaker: prompt.isFinale ? 'Harvest Celebration' : 'Mr. Basil says',
    subnote: prompt.isFinale
      ? 'Great job caring for Mr. Basil!'
      : 'Select the matching physical cube and place it on the transparent box.'
  });

  if (!prompt.isReplay && !prompt.isFinale) {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => sendOnsetAck(prompt.trialId));
    });
  }
}

function handleFeedbackEvent(fb) {
  if (!fb || fb.nonce === lastFeedbackNonce) return;
  lastFeedbackNonce = fb.nonce;
  if (fb.condition && fb.condition !== 'written') return;

  if (!fb.isCorrect && fb.wrongPromptText) {
    showWrittenCard(fb.wrongPromptText, {
      isWrong: true,
      emoji: '🌱',
      speaker: 'Mr. Basil says',
      subnote: 'Try placing another resource cube on the box.'
    });
  } else if (fb.isCorrect && fb.successNote && !bodyEl.classList.contains('standby')) {
    subnoteEl.textContent = `✅ ${fb.successNote}`;
  }
}

function renderState(state) {
  if (!state || !state.plant) return;
  const p = state.plant;
  const timeLabel =
    p.isOvernight || state.status === 'awaiting_clear'
      ? '🌙 Night'
      : TIME_NICE[p.timeOfDay] || p.timeOfDay;
  metaEl.textContent = `Day ${p.day}/${p.totalDays} · ${timeLabel}`;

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
  if (state.status === 'idle') {
    showStandby(
      '📝 Ready for Written Condition',
      'Waiting for the researcher to press <strong>Start Round</strong> in <code>/admin</code>.'
    );
    return;
  }
  if (p.isOvernight) {
    showWrittenCard('Resting overnight and growing new leaves…', {
      isNight: true,
      emoji: '🌙',
      speaker: 'Overnight Growth',
      subnote: 'All cubes cleared! Get ready for tomorrow morning.'
    });
    return;
  }

  // Hydrate currently active prompt if user opened /prompt mid-round!
  if (state.activePrompt) {
    handlePromptEvent(state.activePrompt);
  }
}

async function syncStateViaRest() {
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    renderState(data);
    if (!sseConnected) setConnStatus(true, 'Synced');
  } catch {
    if (!sseConnected) setConnStatus(false, 'Offline');
  }
}

syncStateViaRest();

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

setInterval(() => {
  if (!sseConnected) syncStateViaRest();
}, 1500);
