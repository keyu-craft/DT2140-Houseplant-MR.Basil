import { SyncClient } from './syncClient.js';

const pidInput = document.getElementById('inp-pid');
const condSelect = document.getElementById('sel-cond');
const scenarioSelect = document.getElementById('sel-scenario');
const btnStart = document.getElementById('btn-start');
const btnNext = document.getElementById('btn-next');
const btnReplay = document.getElementById('btn-replay');
const btnReset = document.getElementById('btn-reset');
const btnClearLogs = document.getElementById('btn-clear-logs');
const btnClearBox = document.getElementById('btn-clear-box');
const liveStatus = document.getElementById('live-status');
const liveInfo = document.getElementById('live-info');
const logTbody = document.getElementById('log-tbody');
const apiSnippet = document.getElementById('api-snippet');
const remWater = document.getElementById('rem-water');
const remSun = document.getElementById('rem-sun');
const remFert = document.getElementById('rem-fert');
const btnCubeWater = document.getElementById('btn-cube-water');
const btnCubeSun = document.getElementById('btn-cube-sun');
const btnCubeFert = document.getElementById('btn-cube-fert');
const boxContents = document.getElementById('box-contents');

const sync = new SyncClient();

// Intercept CSV download links so they work seamlessly on Vercel static mode too!
document.querySelectorAll('a[href="/api/logs.csv"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    if (sync.mode === 'static') {
      e.preventDefault();
      sync.downloadCsv();
    }
  });
});

btnStart.addEventListener('click', () => {
  sync.post('/api/session/start', {
    participantId: pidInput.value || 'P01',
    condition: condSelect.value,
    scenarioId: scenarioSelect.value
  });
});

btnNext.addEventListener('click', () => sync.post('/api/control/next'));
btnReplay.addEventListener('click', () => sync.post('/api/control/replay'));
btnReset.addEventListener('click', () => sync.post('/api/control/reset'));
btnClearBox.addEventListener('click', () => sync.post('/api/box/cleared', { source: 'wizard_of_oz' }));

btnClearLogs.addEventListener('click', () => {
  if (confirm('Clear all session logs?')) {
    sync.post('/api/logs/clear');
  }
});

document.querySelectorAll('[data-cube]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.post('/api/cube', {
      resource: btn.dataset.cube,
      source: 'wizard_of_oz'
    });
  });
});

document.querySelectorAll('[data-stage]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.post('/api/control/preview', {
      growthStage: Number(btn.dataset.stage),
      isOvernight: false
    });
  });
});

document.querySelectorAll('[data-time]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.post('/api/control/preview', {
      timeOfDay: btn.dataset.time,
      isOvernight: false
    });
  });
});

document.querySelectorAll('[data-overnight]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.post('/api/control/preview', {
      timeOfDay: 'evening',
      isOvernight: true
    });
  });
});

document.querySelectorAll('[data-need]').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.post('/api/control/preview', {
      visualNeed: btn.dataset.need,
      isOvernight: false
    });
  });
});

function renderState(s) {
  if (!s) return;
  const modeTag = sync.mode === 'static' ? 'WEB DEMO' : 'LIVE HUB';
  liveStatus.textContent = `${modeTag} · ${s.status.toUpperCase()} · ${s.condition}`;

  if (s.boxInventory) {
    const r = s.boxInventory.remaining;
    remWater.textContent = `${r.water} / 2 left today`;
    remSun.textContent = `${r.sunlight} / 2 left today`;
    remFert.textContent = `${r.fertilizer} / 2 left today`;

    const isNightWait = s.status === 'awaiting_clear' || s.status === 'overnight';
    btnCubeWater.disabled = isNightWait || r.water <= 0;
    btnCubeSun.disabled = isNightWait || r.sunlight <= 0;
    btnCubeFert.disabled = isNightWait || r.fertilizer <= 0;

    const placedList = s.boxInventory.cubesOnBox.map((c) => c.resource).join(', ');
    boxContents.textContent = placedList
      ? `On transparent box (${s.boxInventory.cubesOnBox.length}): ${placedList}`
      : 'On transparent box: (empty — all 6 cubes available in hand)';
  }

  btnClearBox.classList.toggle('pulse', s.status === 'awaiting_clear');
  btnClearBox.textContent =
    s.status === 'awaiting_clear'
      ? '🌙 NIGHTTIME: Click Once Cubes Are Removed → Grow Overnight!'
      : '🌙 Remove All Cubes from Box (Clear Box / Reset Daily Tray)';

  if (s.status === 'idle') {
    liveInfo.innerHTML = `<strong>Ready.</strong> Day ${s.plant.day}/${s.plant.totalDays} · ${s.plant.timeOfDay} · Stage ${s.plant.growthStage + 1} · Need: <code>${s.plant.visualNeed}</code>`;
  } else if (s.status === 'awaiting_clear') {
    liveInfo.innerHTML = `
      <div>🌙 <strong>Night of Day ${s.plant.day} — Waiting for Cube Retrieval!</strong></div>
      <div style="margin-top:4px">Ask participant to take all cubes off the transparent box. The camera auto-advances via <code>/api/box/cleared</code>, or click the pulsing blue Night button below.</div>
    `;
  } else if (s.status === 'overnight') {
    liveInfo.innerHTML = `✨ <strong>Overnight Growth Animation…</strong> Advancing to Day ${s.plant.day + 1} with fresh 6-cube inventory.`;
  } else if (s.status === 'completed') {
    liveInfo.innerHTML = `🎉 <strong>Round Complete!</strong> Session <code>${s.sessionId}</code> finished. Ready to export CSV or switch condition.`;
  } else if (s.activePrompt) {
    const t = s.trialTiming;
    const onsetReady = t && t.promptOnsetTs ? '✅ ACKed' : '⏳ waiting display ACK';
    liveInfo.innerHTML = `
      <div><strong>Trial ${s.trialIndex + 1} / ${s.totalTrials}</strong> · Day ${s.plant.day}/${s.plant.totalDays} (${s.plant.timeOfDay}) · Stage ${s.plant.growthStage + 1}</div>
      <div style="margin-top:4px">Expected Cube: <strong style="text-transform:uppercase">${s.activePrompt.expectedResource || '-'}</strong> · Onset Clock: ${onsetReady}</div>
      <div style="margin-top:4px; color:#2b4a35">Prompt: <em>"${s.activePrompt.text || '(Silent Transfer Check — Visual Cues Only)'}"</em></div>
      <div style="margin-top:4px; font-size:12px; color:#54635b">💡 Takeaway: ${s.activePrompt.educationalTakeaway || ''}</div>
    `;
  }

  const logs = s.logs || [];
  if (logs.length === 0) {
    logTbody.innerHTML = `<tr><td colspan="12" style="color:var(--ink-muted);text-align:center;padding:18px">No logged trials yet. Start a round and place a cube!</td></tr>`;
    return;
  }

  logTbody.innerHTML = logs
    .slice()
    .reverse()
    .map(
      (row) => `
      <tr style="${row.sensorError ? 'background:#fff4f3;opacity:0.75' : ''}">
        <td>${row.logIndex + 1}</td>
        <td>${row.participantId}</td>
        <td>${row.condition}</td>
        <td>${row.scenarioId}</td>
        <td>D${row.day} ${row.timeOfDay}</td>
        <td><strong>${row.expectedResource}</strong></td>
        <td>${row.placedResource}</td>
        <td>${row.firstAttemptCorrect ? '✅' : '❌'}</td>
        <td><strong>${(row.rtTotalMs / 1000).toFixed(2)}s</strong></td>
        <td>${row.rtPostAudioMs !== null ? (row.rtPostAudioMs / 1000).toFixed(2) + 's' : '—'}</td>
        <td>${row.inputSource}</td>
        <td>
          <button class="btn ${row.sensorError ? 'btn-danger' : 'btn-outline'}" style="padding:4px 8px;font-size:11px" data-flag="${row.logIndex}">
            ${row.sensorError ? '⚠ Sensor Miss' : 'Flag Sensor'}
          </button>
        </td>
      </tr>
    `
    )
    .join('');

  logTbody.querySelectorAll('[data-flag]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sync.post('/api/log/flag-sensor-error', { logIndex: Number(btn.dataset.flag) });
    });
  });
}

sync.on('state', renderState);

sync.init().then((mode) => {
  if (mode === 'hub') {
    fetch(`${sync.hubBase}/api/network`)
      .then((r) => r.json())
      .then(({ port, primaryIp }) => {
        const origin = sync.hubBase || (primaryIp ? `http://${primaryIp}:${port}` : window.location.origin);
        apiSnippet.textContent =
          `# 1. When a NEW ArUco cube (ID 0-1=water, 2-3=sunlight, 4-5=fertilizer) is placed on the box:\n` +
          `curl -X POST ${origin}/api/cube -H "Content-Type: application/json" \\\n` +
          `  -d '{"resource": "water", "markerId": 0, "source": "sensor"}'\n\n` +
          `# 2. At Night, when ALL cubes are removed off the transparent box (triggers Overnight Growth):\n` +
          `curl -X POST ${origin}/api/box/cleared -H "Content-Type: application/json" \\\n` +
          `  -d '{"source": "sensor"}'`;
      })
      .catch(() => {});
  } else {
    apiSnippet.textContent =
      `# Running in Vercel Static Web Demo mode (syncs same-browser tabs & /demo via BroadcastChannel).\n` +
      `# For real Phone <-> Secondary Display <-> OpenCV Camera multi-device sync:\n` +
      `#   Option A: Run locally with \`npm start\` on the same Wi-Fi / Phone Hotspot\n` +
      `#   Option B: Deploy this repo as a Node Web Service on Render.com (render.yaml included!)`;
  }
});
