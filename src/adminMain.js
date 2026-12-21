import QRCode from 'qrcode';
import { SyncClient } from './syncClient.js';
import { fetchTallyDashboard, getParticipantPlan } from './hubDashboard.js';

const pidInput = document.getElementById('inp-pid');
const pidAutoHint = document.getElementById('pid-auto-hint');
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
const remWater = document.getElementById('rem-water');
const remLight = document.getElementById('rem-light');
const remNutrients = document.getElementById('rem-nutrients');
const btnCubeWater = document.getElementById('btn-cube-water');
const btnCubeLight = document.getElementById('btn-cube-light');
const btnCubeNutrients = document.getElementById('btn-cube-nutrients');
const boxContents = document.getElementById('box-contents');
const chkAutoCsv = document.getElementById('chk-auto-csv');
const autoCsvBanner = document.getElementById('auto-csv-banner');
const activeRoomCode = document.getElementById('active-room-code');
const conflictBanner = document.getElementById('conflict-banner');
const btnRoomRandom = document.getElementById('btn-room-random');
const btnShowRoomQrs = document.getElementById('btn-show-room-qrs');
const roomQrModal = document.getElementById('room-qr-modal');
const roomQrHeading = document.getElementById('room-qr-heading');
const roomQrGrid = document.getElementById('room-qr-grid');
const btnCloseRoomQrs = document.getElementById('btn-close-room-qrs');

const sync = new SyncClient({ isController: true });

// ===================== SMART AUTO-INCREMENT PARTICIPANT ID =====================
const LOCAL_COMPLETED_KEY = 'houseplant_completed_participants_v1';
let tallyParticipantsMap = {};
let tallySyncedOk = false;
let pidManuallyEdited = false;
let latestStateRef = null;
const recordedCompletionSessions = new Set();

function normalizeNumberedPid(raw) {
  const s = String(raw || '').trim().toUpperCase();
  const m = s.match(/^P0*(\d+)$/);
  if (!m) return null;
  const num = Number(m[1]);
  if (!Number.isFinite(num) || num < 1 || num > 99) return null;
  return `P${String(num).padStart(2, '0')}`;
}

function loadLocalCompletedMap() {
  try {
    const raw = localStorage.getItem(LOCAL_COMPLETED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveLocalCompletedMap(map) {
  try {
    localStorage.setItem(LOCAL_COMPLETED_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function recordCompletedRound(rawPid, condition) {
  const pid = normalizeNumberedPid(rawPid);
  if (!pid || pid === 'P01') return false;
  const cond = ['spoken', 'written'].includes(condition) ? condition : null;
  if (!cond) return false;
  const map = loadLocalCompletedMap();
  const prev = Array.isArray(map[pid]?.completedModes) ? map[pid].completedModes : [];
  if (!prev.includes(cond)) {
    map[pid] = {
      completedModes: [...prev, cond],
      updatedAt: new Date().toISOString()
    };
    saveLocalCompletedMap(map);
    return true;
  }
  return false;
}

function buildMergedParticipants() {
  const merged = {
    P02: { completedModes: ['spoken', 'written'] }
  };
  const addModes = (rawPid, modes = []) => {
    const pid = normalizeNumberedPid(rawPid);
    if (!pid) return;
    if (!merged[pid]) merged[pid] = { completedModes: [] };
    for (const m of modes) {
      if ((m === 'spoken' || m === 'written') && !merged[pid].completedModes.includes(m)) {
        merged[pid].completedModes.push(m);
      }
    }
  };

  // 1. Live Tally archive (authoritative across all teammates & devices)
  for (const [pid, rec] of Object.entries(tallyParticipantsMap || {})) {
    addModes(pid, rec?.completedModes || []);
  }
  // 2. Local browser archive (immediate even before Tally form is submitted)
  const localMap = loadLocalCompletedMap();
  for (const [pid, rec] of Object.entries(localMap)) {
    addModes(pid, rec?.completedModes || []);
  }
  return merged;
}

function computeNextPidSuggestion() {
  const merged = buildMergedParticipants();
  let highestFullyDoneNum = 2;
  for (const [pid, rec] of Object.entries(merged)) {
    const num = Number(pid.slice(1));
    if (num >= 2 && (rec.completedModes?.length || 0) >= 2 && num > highestFullyDoneNum) {
      highestFullyDoneNum = num;
    }
  }

  for (let n = 2; n <= 99; n++) {
    const pid = `P${String(n).padStart(2, '0')}`;
    const modes = merged[pid]?.completedModes || [];
    if (modes.length < 2) {
      const plan = getParticipantPlan(n);
      const nextAfterPid = `P${String(Math.min(99, n + 1)).padStart(2, '0')}`;
      return {
        pid,
        plan,
        inProgress: modes.length === 1,
        doneMode: modes[0] || null,
        remainingMode: modes[0] === 'spoken' ? 'written' : modes[0] === 'written' ? 'spoken' : null,
        nextAfterPid,
        lastCompletedPid: `P${String(highestFullyDoneNum).padStart(2, '0')}`
      };
    }
  }
  return {
    pid: 'P99',
    plan: getParticipantPlan(99),
    inProgress: false,
    doneMode: null,
    remainingMode: null,
    nextAfterPid: 'P99',
    lastCompletedPid: 'P98'
  };
}

function applyAutoPid({ force = false, state = latestStateRef } = {}) {
  const suggestion = computeNextPidSuggestion();
  if (pidInput) {
    pidInput.placeholder = `e.g. ${suggestion.pid}`;
  }

  const isRunning = state && ['active', 'awaiting_clear', 'overnight'].includes(state.status);
  if (pidInput && (force || !pidManuallyEdited)) {
    if (isRunning && state.participantId && !force) {
      pidInput.value = state.participantId;
    } else {
      pidInput.value = suggestion.pid;
    }
  }

  if (!pidAutoHint) return;
  const sourceLabel = tallySyncedOk ? 'Tally + Local' : 'Local archive';
  if (suggestion.inProgress) {
    const doneNice = suggestion.doneMode === 'spoken' ? 'Spoken' : 'Written';
    const remNice = suggestion.remainingMode === 'spoken' ? 'Spoken (Set B)' : 'Written (Set B)';
    pidAutoHint.innerHTML = `
      🔁 <strong>${suggestion.pid}</strong> finished ${doneNice} (1/2) — next: <strong>${remNice}</strong>
      · <button id="btn-skip-next-pid" type="button" style="background:none;border:none;color:#1b6b3a;text-decoration:underline;font-size:11.5px;padding:0;font-weight:700">Use ${suggestion.nextAfterPid}</button>
    `;
    document.getElementById('btn-skip-next-pid')?.addEventListener('click', () => {
      if (pidInput) {
        pidInput.value = suggestion.nextAfterPid;
        pidManuallyEdited = true;
      }
    });
  } else {
    pidAutoHint.innerHTML = `✨ Auto-default: <strong>${suggestion.pid}</strong> (${suggestion.lastCompletedPid} done · ${sourceLabel} · ${suggestion.plan.shortOrder})`;
  }
}

async function refreshTallyParticipantAutoPid({ force = false } = {}) {
  const data = await fetchTallyDashboard();
  if (data && data.ok && data.participants) {
    tallyParticipantsMap = data.participants;
    tallySyncedOk = true;
  }
  applyAutoPid({ force });
}

pidInput?.addEventListener('input', () => {
  pidManuallyEdited = pidInput.value.trim().length > 0;
});

applyAutoPid({ force: true });
refreshTallyParticipantAutoPid({ force: false });

function updateRoomUi() {
  if (activeRoomCode) activeRoomCode.textContent = sync.roomId;
  document.querySelectorAll('.room-pill').forEach((btn) => {
    const isActive = btn.dataset.room === sync.roomId;
    btn.classList.toggle('btn-primary', isActive);
    btn.classList.toggle('btn-outline', !isActive);
  });
}

async function openRoomQrModal() {
  if (!roomQrModal || !roomQrGrid) return;
  const origin = window.location.origin;
  const qs = `?room=${encodeURIComponent(sync.roomId)}`;
  const items = [
    { badge: '📱 Phone · 3D Plant (WoZ Required)', cls: 'badge-blue', url: `${origin}/plant${qs}` },
    { badge: '📺 Secondary · Written (WoZ Required)', cls: 'badge-amber', url: `${origin}/prompt${qs}` },
    { badge: '📷 Box Camera (Optional CV Backup)', cls: 'badge-green', url: `${origin}/camera${qs}` }
  ];
  roomQrHeading.textContent = `📱 Scan Device QRs · Room "${sync.roomId}"`;
  roomQrGrid.innerHTML = '<div class="qr-card">Generating QRs…</div>';
  roomQrModal.style.display = 'flex';

  const qrs = await Promise.all(
    items.map((it) => QRCode.toDataURL(it.url, { width: 220, margin: 1 }))
  );
  roomQrGrid.innerHTML = items
    .map(
      (it, i) => `
      <div class="qr-card">
        <div class="badge ${it.cls}">${it.badge}</div>
        <img src="${qrs[i]}" alt="${it.badge}" style="width:170px;height:170px" />
        <div style="font-size:11.5px;word-break:break-all"><code>${it.url}</code></div>
      </div>`
    )
    .join('');
}

document.querySelectorAll('.room-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    sync.switchRoom(btn.dataset.room);
    if (conflictBanner) conflictBanner.style.display = 'none';
    updateRoomUi();
  });
});

btnRoomRandom?.addEventListener('click', () => {
  const rand = `r_${Math.random().toString(36).slice(2, 6)}`;
  sync.switchRoom(rand);
  if (conflictBanner) conflictBanner.style.display = 'none';
  updateRoomUi();
  openRoomQrModal();
});

btnShowRoomQrs?.addEventListener('click', openRoomQrModal);
btnCloseRoomQrs?.addEventListener('click', () => {
  if (roomQrModal) roomQrModal.style.display = 'none';
});
roomQrModal?.addEventListener('click', (e) => {
  if (e.target === roomQrModal) roomQrModal.style.display = 'none';
});

sync.on('conflict', ({ roomId, reason }) => {
  if (!conflictBanner) return;
  conflictBanner.style.display = 'block';
  const msg =
    reason === 'taken_over'
      ? `⚠️ <strong>Another <code>/admin</code> tab took over room <code>${roomId}</code>.</strong> Close this tab, or switch to a fresh private room.`
      : `⚠️ <strong>Conflict detected!</strong> Another active <code>/admin</code> tab (or teammate) is controlling room <code>${roomId}</code>.`;
  conflictBanner.innerHTML = `
    <div>${msg}</div>
    <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
      <button id="btn-conflict-takeover" class="btn btn-primary" style="padding:5px 11px;font-size:12px">👑 Take Over This Room</button>
      <button id="btn-conflict-fresh" class="btn btn-outline" style="padding:5px 11px;font-size:12px;background:#fff">✨ Fresh Private Room &amp; Show QRs</button>
    </div>
  `;
  document.getElementById('btn-conflict-takeover')?.addEventListener('click', () => {
    sync.takeOverRoom();
    conflictBanner.style.display = 'none';
  });
  document.getElementById('btn-conflict-fresh')?.addEventListener('click', () => {
    const rand = `r_${Math.random().toString(36).slice(2, 6)}`;
    sync.switchRoom(rand);
    conflictBanner.style.display = 'none';
    updateRoomUi();
    openRoomQrModal();
  });
});

updateRoomUi();
const AUTO_CSV_KEY = 'houseplant_auto_csv_sessions_v1';
const autoDownloadedSessions = new Set(
  (() => {
    try {
      return JSON.parse(sessionStorage.getItem(AUTO_CSV_KEY) || '[]');
    } catch {
      return [];
    }
  })()
);
let lastAutoCsvInfo = null;

function buildRoundFilename(s) {
  const safePid = String(s.participantId || 'P01').replace(/[^a-zA-Z0-9_-]/g, '') || 'P01';
  const cond = String(s.condition || 'spoken').replace(/[^a-zA-Z0-9_-]/g, '');
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
  return `${safePid}_${cond}_${stamp}.csv`;
}

function triggerRoundCsvDownload(s, isAuto = false) {
  const filename = buildRoundFilename(s);
  const res = sync.downloadCsv({
    sessionId: s.sessionId,
    filename,
    logsOverride: s.logs
  });
  lastAutoCsvInfo = { sessionId: s.sessionId, filename: res.filename, count: res.count };
  if (autoCsvBanner) {
    autoCsvBanner.textContent = `${isAuto ? '📥 Auto-downloaded' : '⬇️ Downloaded'}: ${res.filename} (${res.count} rows)`;
  }
}

document.querySelectorAll('a[href="/api/logs.csv"]').forEach((link) => {
  link.addEventListener('click', (e) => {
    e.preventDefault();
    sync.downloadCsv();
  });
});

btnStart.addEventListener('click', () => {
  if (conflictBanner) conflictBanner.style.display = 'none';
  const pidVal = (pidInput.value || '').trim() || computeNextPidSuggestion().pid;
  pidInput.value = pidVal;
  sync.post('/api/session/start', {
    participantId: pidVal,
    condition: condSelect.value,
    scenarioId: scenarioSelect.value
  });
});

btnNext.addEventListener('click', () => sync.post('/api/control/next'));
btnReplay.addEventListener('click', () => sync.post('/api/control/replay'));
btnReset.addEventListener('click', () => {
  if (conflictBanner) conflictBanner.style.display = 'none';
  sync.post('/api/control/reset');
});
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

function renderState(s) {
  if (!s) return;
  latestStateRef = s;
  const modeTag = sync.mode === 'cloud' ? `CLOUD SYNC (${sync.roomId})` : 'LIVE HUB';
  const isCompleted = s.status === 'completed';
  const isPractice = s.scenarioId === 'mvp_2day' || String(s.participantId || '').toUpperCase() === 'PRACTICE';

  if (isCompleted) {
    liveStatus.className = 'badge badge-complete';
    liveStatus.textContent = `${modeTag} · ${isPractice ? '✅ PRACTICE COMPLETE' : '🎉 EXPERIENCE COMPLETE'} · ${s.condition}`;
  } else {
    liveStatus.className = 'badge badge-green';
    liveStatus.textContent = `${modeTag} · ${s.status.toUpperCase()} · ${s.condition}`;
  }

  btnNext.disabled = isCompleted;
  btnReplay.disabled = isCompleted || (s.status !== 'active' && s.status !== 'awaiting_clear');
  btnClearBox.disabled = isCompleted;

  if (s.boxInventory) {
    const r = s.boxInventory.remaining;
    remWater.textContent = `${r.water} / 2 left`;
    remLight.textContent = `${r.light} / 2 left`;
    remNutrients.textContent = `${r.nutrients} / 2 left`;

    const lockedForCubes = isCompleted || s.status === 'awaiting_clear' || s.status === 'overnight';
    btnCubeWater.disabled = lockedForCubes || r.water <= 0;
    btnCubeLight.disabled = lockedForCubes || r.light <= 0;
    btnCubeNutrients.disabled = lockedForCubes || r.nutrients <= 0;

    if (isCompleted) {
      boxContents.textContent = '✅ Experience complete — click "Reset" or "Start Round" for the next participant.';
    } else {
      const placedList = s.boxInventory.cubesOnBox.map((c) => c.resource).join(', ');
      boxContents.textContent = placedList
        ? `On transparent box (${s.boxInventory.cubesOnBox.length}): ${placedList}`
        : 'On transparent box: (empty — all 6 cubes available in hand)';
    }
  }

  btnClearBox.classList.toggle('pulse', s.status === 'awaiting_clear');
  btnClearBox.textContent = isCompleted
    ? '✅ Experience Complete (Cube Controls Locked)'
    : s.status === 'awaiting_clear'
      ? '🌙 NIGHTTIME: Click Once All Cubes Are Removed → Grow Overnight!'
      : '🌙 Remove All Cubes from Box (Clear Box / Reset Daily Tray)';

  if (s.status === 'idle') {
    liveInfo.innerHTML = `<strong>Ready.</strong> Day ${s.plant.day}/${s.plant.totalDays} · Stage ${s.plant.growthStage + 1} · Choose Condition &amp; click <strong>Start Round</strong>.`;
  } else if (s.status === 'awaiting_clear') {
    liveInfo.innerHTML = `
      <div>🌙 <strong>Night of Day ${s.plant.day} — Waiting for Cube Retrieval!</strong></div>
      <div style="margin-top:4px">Ask participant to remove all cubes from the transparent box. Camera auto-advances via <code>/api/box/cleared</code>, or click the pulsing blue Night button below.</div>
    `;
  } else if (s.status === 'overnight') {
    liveInfo.innerHTML = `✨ <strong>Overnight Growth…</strong> Advancing to Day ${s.plant.day + 1} with fresh 6-cube inventory.`;
  } else if (isCompleted) {
    const inIframe = window.self !== window.top;
    if (!isPractice && !inIframe && s.sessionId && !recordedCompletionSessions.has(s.sessionId)) {
      recordedCompletionSessions.add(s.sessionId);
      const changed = recordCompletedRound(s.participantId, s.condition);
      if (changed) {
        pidManuallyEdited = false;
        applyAutoPid({ force: true, state: s });
      }
    }

    const shouldAuto =
      !isPractice &&
      !inIframe &&
      (!chkAutoCsv || chkAutoCsv.checked) &&
      s.sessionId &&
      !autoDownloadedSessions.has(s.sessionId) &&
      (s.logs || []).some((row) => row.sessionId === s.sessionId);

    if (shouldAuto) {
      autoDownloadedSessions.add(s.sessionId);
      try {
        sessionStorage.setItem(AUTO_CSV_KEY, JSON.stringify([...autoDownloadedSessions].slice(-50)));
      } catch {
        // ignore
      }
      triggerRoundCsvDownload(s, true);
    }

    if (isPractice) {
      const nextHintPid = computeNextPidSuggestion().pid;
      liveInfo.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge badge-complete">✅ STATUS: PRACTICE COMPLETE</span>
          <strong>2-Day Combined Practice Finished</strong>
        </div>
        <div style="margin-top:6px;color:#1f4d30">Next: switch Scenario to <strong>5-Day Full Study</strong>, confirm <strong>Participant ID</strong> (auto-suggested: <code>${nextHintPid}</code>), pick Condition 1, and click <strong>Clear Logs</strong> before starting!</div>
      `;
    } else {
      const savedNote =
        lastAutoCsvInfo && lastAutoCsvInfo.sessionId === s.sessionId
          ? `<div style="margin-top:6px;color:#1f6e3d;font-weight:700">📥 Auto-saved: <code>${lastAutoCsvInfo.filename}</code> (${lastAutoCsvInfo.count} rows)</div>`
          : '';

      liveInfo.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge badge-complete">🎉 STATUS: EXPERIENCE COMPLETE</span>
          <span>Session <code>${s.sessionId}</code> finished.</span>
        </div>
        ${savedNote}
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">
          <button id="btn-redownload-round" class="btn btn-primary" style="padding:5px 10px;font-size:12px">⬇️ Download This Round CSV</button>
          <button id="btn-complete-reset" class="btn btn-outline" style="padding:5px 10px;font-size:12px;background:#fff">↺ Reset for Next Participant</button>
        </div>
      `;
      document.getElementById('btn-redownload-round')?.addEventListener('click', () => triggerRoundCsvDownload(s, false));
      document.getElementById('btn-complete-reset')?.addEventListener('click', () => {
        if (conflictBanner) conflictBanner.style.display = 'none';
        pidManuallyEdited = false;
        sync.post('/api/control/reset');
        refreshTallyParticipantAutoPid({ force: true });
      });
    }
  } else if (s.activePrompt && s.recipe) {
    const t = s.dayTiming;
    const { required, collected } = s.recipe;
    const onsetReady = t && t.promptOnsetTs ? '✅ ACKed' : '⏳ waiting ACK';
    liveInfo.innerHTML = `
      <div><strong>${s.activePrompt.stageLabel || 'Day ' + s.plant.day}</strong> (${s.plant.day}/${s.plant.totalDays}) · Onset Clock: ${onsetReady}</div>
      <div style="margin-top:5px">
        Progress:
        <strong>💧 Water ${collected.water}/${required.water}</strong> ·
        <strong>☀️ Light ${collected.light}/${required.light}</strong> ·
        <strong>🌱 Nutrients ${collected.nutrients}/${required.nutrients}</strong>
        ${t ? ` · ❌ Wrong: <strong>${t.wrongPlacements}</strong> · 🔊 Replays: <strong>${t.replayCount}</strong>` : ''}
      </div>
      <div style="margin-top:5px; color:#2b4a35">Prompt: <em>"${s.activePrompt.text}"</em></div>
      <div style="margin-top:4px; font-size:12px; color:#54635b">🎯 Learning Objective: ${s.activePrompt.learningObjective || ''}</div>
    `;
  }

  const logs = s.logs || [];
  if (logs.length === 0) {
    logTbody.innerHTML = `<tr><td colspan="13" style="color:var(--ink-muted);text-align:center;padding:18px">No logged events yet. Start a round and place a cube!</td></tr>`;
    return;
  }

  logTbody.innerHTML = logs
    .slice()
    .reverse()
    .map(
      (row) => `
      <tr style="${
        row.sensorError
          ? 'background:#fff4f3;opacity:0.7'
          : row.rowType === 'wrong_attempt'
            ? 'background:#fffaf0'
            : ''
      }">
        <td>${row.logIndex + 1}</td>
        <td><span class="badge" style="padding:2px 7px;font-size:11px">${
          row.rowType === 'wrong_attempt' ? '❌ wrong' : '✅ done'
        }</span></td>
        <td>${row.participantId}</td>
        <td>${row.condition}</td>
        <td>D${row.day}</td>
        <td><strong>${row.requiredRecipe}</strong></td>
        <td>${row.placedResource}</td>
        <td>${row.firstPlacementCorrect ? '✅' : '❌'}</td>
        <td><strong>${row.wrongPlacements}</strong></td>
        <td>${row.replayCount}</td>
        <td>${row.rtFirstMs !== null && row.rtFirstMs !== undefined ? (row.rtFirstMs / 1000).toFixed(2) + 's' : '—'}</td>
        <td><strong>${row.rtCompleteMs !== null && row.rtCompleteMs !== undefined ? (row.rtCompleteMs / 1000).toFixed(2) + 's' : '—'}</strong></td>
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

sync.init();
