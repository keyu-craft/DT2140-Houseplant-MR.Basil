import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import {
  SCENARIOS,
  WRONG_FEEDBACK_PROMPTS,
  NIGHT_CLEAR_PROMPT,
  MAX_CUBES_PER_RESOURCE
} from './shared/scenarios.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.join(__dirname, 'dist');
const LOGS_DIR = path.join(__dirname, 'logs');
const PORT = Number(process.env.PORT || 3000);

if (!fs.existsSync(LOGS_DIR)) {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

// Connected SSE clients + periodic heartbeat to keep mobile Safari/Chrome connections alive
const sseClients = new Set();

function broadcast(eventName, payload) {
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

setInterval(() => {
  for (const res of sseClients) {
    try {
      res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      sseClients.delete(res);
    }
  }
}, 15000);

function freshBoxInventory() {
  return {
    cubesOnBox: [], // [{ resource, markerId, placedAt }]
    remaining: {
      water: MAX_CUBES_PER_RESOURCE,
      sunlight: MAX_CUBES_PER_RESOURCE,
      fertilizer: MAX_CUBES_PER_RESOURCE
    }
  };
}

// Authoritative session & experiment state
const state = {
  sessionId: 'DEMO_001',
  participantId: 'P01',
  scenarioId: 'mvp_2day',
  condition: 'spoken', // 'spoken' | 'written' | 'transfer_no_prompt'
  status: 'idle', // 'idle' | 'active' | 'awaiting_clear' | 'overnight' | 'completed'
  trialIndex: -1,
  pendingNextIndex: null,
  plant: {
    day: 1,
    totalDays: 2,
    timeOfDay: 'morning',
    growthStage: 0,
    visualNeed: 'healthy',
    isOvernight: false
  },
  boxInventory: freshBoxInventory(),
  activePrompt: null,
  lastFeedback: null,
  trialTiming: null,
  logs: []
};

function getCurrentScenario() {
  return SCENARIOS[state.scenarioId] || SCENARIOS.mvp_2day;
}

function getCurrentTrial() {
  const scenario = getCurrentScenario();
  if (state.trialIndex < 0 || state.trialIndex >= scenario.trials.length) return null;
  return scenario.trials[state.trialIndex];
}

function getPublicState() {
  const scenario = getCurrentScenario();
  return {
    sessionId: state.sessionId,
    participantId: state.participantId,
    scenarioId: state.scenarioId,
    scenarioName: scenario.name,
    condition: state.condition,
    status: state.status,
    trialIndex: state.trialIndex,
    totalTrials: scenario.trials.length,
    plant: { ...state.plant },
    boxInventory: {
      cubesOnBox: [...state.boxInventory.cubesOnBox],
      remaining: { ...state.boxInventory.remaining }
    },
    activePrompt: state.activePrompt,
    lastFeedback: state.lastFeedback,
    trialTiming: state.trialTiming,
    logsCount: state.logs.length,
    logs: state.logs.slice(-60),
    serverNow: Date.now()
  };
}

function persistLogs() {
  try {
    fs.writeFileSync(
      path.join(LOGS_DIR, 'session_logs.json'),
      JSON.stringify(state.logs, null, 2),
      'utf-8'
    );
  } catch (err) {
    console.error('Failed to persist logs:', err.message);
  }
}

let transitionTimer = null;
let autoNextTimer = null;

function clearTimers() {
  if (transitionTimer) {
    clearTimeout(transitionTimer);
    transitionTimer = null;
  }
  if (autoNextTimer) {
    clearTimeout(autoNextTimer);
    autoNextTimer = null;
  }
}

function activateTrial(index) {
  clearTimers();
  state.pendingNextIndex = null;
  const scenario = getCurrentScenario();

  if (index >= scenario.trials.length) {
    state.status = 'completed';
    state.trialIndex = scenario.trials.length;
    state.plant = {
      day: scenario.finale.day,
      totalDays: scenario.totalDays,
      timeOfDay: scenario.finale.timeOfDay,
      growthStage: scenario.finale.growthStage,
      visualNeed: 'healthy',
      isOvernight: false
    };
    state.activePrompt = {
      trialId: 'finale',
      promptId: `${scenario.id}_finale`,
      text: scenario.finale.text,
      condition: state.condition,
      isFinale: true,
      nonce: Date.now()
    };
    state.trialTiming = null;
    broadcast('state', getPublicState());
    broadcast('prompt', state.activePrompt);
    return;
  }

  const trial = scenario.trials[index];
  // If starting a brand-new day, ensure daily box inventory is fresh (2 of each cube!)
  if (trial.day !== state.plant.day || index === 0) {
    state.boxInventory = freshBoxInventory();
  }

  state.status = 'active';
  state.trialIndex = index;
  state.plant = {
    day: trial.day,
    totalDays: scenario.totalDays,
    timeOfDay: trial.timeOfDay,
    growthStage: trial.growthStage,
    visualNeed: trial.visualNeed,
    isOvernight: false
  };

  const effectiveCondition =
    scenario.id === 'transfer_check' ? 'transfer_no_prompt' : state.condition;

  state.activePrompt = {
    trialId: trial.trialId,
    promptId: trial.promptId,
    text: effectiveCondition === 'transfer_no_prompt' ? '' : trial.text,
    expectedResource: trial.expectedResource,
    educationalTakeaway: trial.educationalTakeaway,
    condition: effectiveCondition,
    isFinale: false,
    isNightClear: false,
    nonce: Date.now()
  };

  state.trialTiming = {
    trialId: trial.trialId,
    promptId: trial.promptId,
    expectedResource: trial.expectedResource,
    dispatchedTs: Date.now(),
    promptOnsetTs: effectiveCondition === 'transfer_no_prompt' ? Date.now() : null,
    promptEndTs: null,
    attempts: 0,
    wrongAttempts: 0,
    firstPlacedResource: null,
    firstAttemptCorrect: null,
    resolved: false
  };

  broadcast('state', getPublicState());
  broadcast('prompt', state.activePrompt);
}

/**
 * Enters Nighttime Cube-Retrieval Phase (waiting for participant to take all cubes off the transparent box)
 */
function enterAwaitingClear(nextIndex) {
  clearTimers();
  const scenario = getCurrentScenario();
  const nextTrial = scenario.trials[nextIndex];
  state.status = 'awaiting_clear';
  state.pendingNextIndex = nextIndex;
  state.plant.timeOfDay = 'evening';
  state.plant.visualNeed = 'healthy';
  state.plant.isOvernight = false;

  const effectiveCondition =
    scenario.id === 'transfer_check' ? 'transfer_no_prompt' : state.condition;

  state.activePrompt = {
    trialId: `night_clear_d${state.plant.day}`,
    promptId: `night_clear_d${state.plant.day}`,
    text: effectiveCondition === 'transfer_no_prompt' ? '' : NIGHT_CLEAR_PROMPT,
    condition: effectiveCondition,
    isNightClear: true,
    isFinale: false,
    fromDay: state.plant.day,
    toDay: nextTrial ? nextTrial.day : state.plant.day + 1,
    nonce: Date.now()
  };

  broadcast('state', getPublicState());
  broadcast('prompt', state.activePrompt);
}

/**
 * Triggered automatically by ArUco camera when box becomes empty, or manually from /admin
 */
function handleBoxCleared(source = 'sensor') {
  const hadCubes = state.boxInventory.cubesOnBox.length > 0;
  state.boxInventory = freshBoxInventory();

  if (state.status === 'awaiting_clear' && state.pendingNextIndex !== null) {
    clearTimers();
    const nextIndex = state.pendingNextIndex;
    const scenario = getCurrentScenario();
    const nextTrial = scenario.trials[nextIndex];
    const fromDay = state.plant.day;
    const toDay = nextTrial ? nextTrial.day : fromDay + 1;

    state.status = 'overnight';
    state.plant.isOvernight = true;
    state.plant.timeOfDay = 'evening';

    broadcast('overnight', {
      fromDay,
      toDay,
      nextStage: nextTrial ? nextTrial.growthStage : state.plant.growthStage + 1,
      source
    });
    broadcast('state', getPublicState());

    autoNextTimer = setTimeout(() => {
      activateTrial(nextIndex);
    }, 2800);

    return { ok: true, advancedToOvernight: true, fromDay, toDay };
  }

  broadcast('state', getPublicState());
  return { ok: true, cleared: hadCubes, status: state.status };
}

function recordCubeOnBox(resource, markerId = null) {
  if (state.boxInventory.remaining[resource] > 0) {
    state.boxInventory.remaining[resource] -= 1;
  }
  state.boxInventory.cubesOnBox.push({
    resource,
    markerId,
    placedAt: Date.now()
  });
}

function handleCubePlaced(resource, source = 'sensor', markerId = null) {
  const validResources = ['water', 'sunlight', 'fertilizer'];
  if (!validResources.includes(resource)) {
    return { ok: false, error: `Invalid resource: ${resource}` };
  }

  const now = Date.now();
  const trial = getCurrentTrial();

  // If currently waiting for cubes to be cleared at night, ignore extra placements cleanly
  if (state.status === 'awaiting_clear' || state.status === 'overnight') {
    return {
      ok: true,
      ignored: true,
      reason: 'Nighttime rest active — please remove all cubes from the transparent box.'
    };
  }

  // Sandbox / Freeplay preview mode
  if (state.status !== 'active' || !trial || !state.trialTiming || state.trialTiming.resolved) {
    recordCubeOnBox(resource, markerId);
    const feedback = {
      resource,
      isCorrect: true,
      sonification: `${resource === 'sunlight' ? 'sun' : resource === 'fertilizer' ? 'fert' : 'water'}_success`,
      message: `Applied ${resource} in sandbox mode.`,
      leveledUp: false,
      nonce: now
    };
    state.plant.visualNeed = 'healthy';
    state.lastFeedback = feedback;
    broadcast('feedback', feedback);
    broadcast('state', getPublicState());
    return { ok: true, mode: 'sandbox', feedback };
  }

  const timing = state.trialTiming;
  timing.attempts += 1;

  const isCorrect =
    state.scenarioId === 'transfer_check' ? true : resource === trial.expectedResource;
  const trueMatch = resource === trial.expectedResource;

  if (timing.attempts === 1) {
    timing.firstPlacedResource = resource;
    timing.firstAttemptCorrect = trueMatch;
  }

  const onsetTs = timing.promptOnsetTs || timing.dispatchedTs;
  const rtTotalMs = Math.max(0, now - onsetTs);
  const rtPostAudioMs = timing.promptEndTs ? now - timing.promptEndTs : null;

  if (!isCorrect) {
    timing.wrongAttempts += 1;
    const wrongText = WRONG_FEEDBACK_PROMPTS[resource] || 'Try another resource cube!';
    const logEntry = {
      logIndex: state.logs.length,
      timestampIso: new Date(now).toISOString(),
      participantId: state.participantId,
      sessionId: state.sessionId,
      scenarioId: state.scenarioId,
      condition: state.condition,
      trialId: trial.trialId,
      day: trial.day,
      timeOfDay: trial.timeOfDay,
      growthStage: trial.growthStage,
      promptId: trial.promptId,
      expectedResource: trial.expectedResource,
      placedResource: resource,
      markerId,
      attemptNumber: timing.attempts,
      isCorrect: false,
      firstAttemptCorrect: false,
      promptOnsetTs: onsetTs,
      promptEndTs: timing.promptEndTs,
      cubePlacedTs: now,
      rtTotalMs,
      rtPostAudioMs,
      inputSource: source,
      sensorError: false
    };
    state.logs.push(logEntry);
    persistLogs();

    const feedback = {
      trialId: trial.trialId,
      resource,
      isCorrect: false,
      sonification: 'wrong_gentle',
      wrongPromptText: wrongText,
      condition: state.condition,
      leveledUp: false,
      nonce: now
    };
    state.lastFeedback = feedback;
    broadcast('feedback', feedback);
    broadcast('state', getPublicState());
    return { ok: true, isCorrect: false, logEntry, feedback };
  }

  // Correct placement -> Cube stays on the transparent box for the rest of today!
  timing.resolved = true;
  recordCubeOnBox(resource, markerId);

  const logEntry = {
    logIndex: state.logs.length,
    timestampIso: new Date(now).toISOString(),
    participantId: state.participantId,
    sessionId: state.sessionId,
    scenarioId: state.scenarioId,
    condition: state.scenarioId === 'transfer_check' ? 'transfer_no_prompt' : state.condition,
    trialId: trial.trialId,
    day: trial.day,
    timeOfDay: trial.timeOfDay,
    growthStage: trial.growthStage,
    promptId: trial.promptId,
    expectedResource: trial.expectedResource,
    placedResource: resource,
    markerId,
    attemptNumber: timing.attempts,
    isCorrect: trueMatch,
    firstAttemptCorrect: timing.firstAttemptCorrect,
    promptOnsetTs: onsetTs,
    promptEndTs: timing.promptEndTs,
    cubePlacedTs: now,
    rtTotalMs,
    rtPostAudioMs,
    inputSource: source,
    sensorError: false
  };
  state.logs.push(logEntry);
  persistLogs();

  state.plant.visualNeed = 'healthy';
  const nextIndex = state.trialIndex + 1;
  const scenario = getCurrentScenario();
  const nextTrial = scenario.trials[nextIndex];
  const willLevelUp = Boolean(nextTrial && nextTrial.growthStage > trial.growthStage);

  const sonificationMap = {
    water: 'water_success',
    sunlight: 'sun_success',
    fertilizer: 'fert_success'
  };

  const feedback = {
    trialId: trial.trialId,
    resource,
    isCorrect: true,
    trueMatch,
    sonification: sonificationMap[resource],
    successNote: trial.successNote,
    educationalTakeaway: trial.educationalTakeaway,
    leveledUp: willLevelUp,
    requireNightClearAfter: Boolean(trial.requireNightClearAfter),
    nonce: now
  };
  state.lastFeedback = feedback;
  broadcast('feedback', feedback);
  broadcast('state', getPublicState());

  if (trial.requireNightClearAfter) {
    // Pause briefly to let particle animation play, then ask user to retrieve cubes off the box!
    transitionTimer = setTimeout(() => {
      enterAwaitingClear(nextIndex);
    }, 2200);
  } else {
    autoNextTimer = setTimeout(() => {
      activateTrial(nextIndex);
    }, 2600);
  }

  return { ok: true, isCorrect: true, logEntry, feedback };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1e6) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res, statusCode, data) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(JSON.stringify(data));
}

function logsToCsv(logs) {
  const headers = [
    'logIndex',
    'timestampIso',
    'participantId',
    'sessionId',
    'scenarioId',
    'condition',
    'trialId',
    'day',
    'timeOfDay',
    'growthStage',
    'promptId',
    'expectedResource',
    'placedResource',
    'markerId',
    'attemptNumber',
    'isCorrect',
    'firstAttemptCorrect',
    'promptOnsetTs',
    'promptEndTs',
    'cubePlacedTs',
    'rtTotalMs',
    'rtPostAudioMs',
    'inputSource',
    'sensorError'
  ];
  const escape = (v) => {
    if (v === null || v === undefined) return '';
    const str = String(v);
    if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const rows = logs.map((row) => headers.map((h) => escape(row[h])).join(','));
  return [headers.join(','), ...rows].join('\n');
}

function getLocalIps() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push({ iface: name, address: net.address });
      }
    }
  }
  // Prefer Wi-Fi (en0/en1) first
  ips.sort((a, b) => (a.iface.startsWith('en') ? -1 : 1) - (b.iface.startsWith('en') ? -1 : 1));
  return ips.map((x) => x.address);
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  // SSE stream
  if (pathname === '/events' && req.method === 'GET') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
      'Access-Control-Allow-Origin': '*'
    });
    res.write(`retry: 2000\n`);
    res.write(`event: state\ndata: ${JSON.stringify(getPublicState())}\n\n`);
    sseClients.add(res);
    req.on('close', () => sseClients.delete(res));
    return;
  }

  // Health check
  if (pathname === '/api/health' && req.method === 'GET') {
    return sendJson(res, 200, { ok: true, serverNow: Date.now(), clients: sseClients.size });
  }

  if (pathname === '/api/state' && req.method === 'GET') {
    return sendJson(res, 200, getPublicState());
  }

  if (pathname === '/api/network' && req.method === 'GET') {
    const ips = getLocalIps();
    const forwardedProto = req.headers['x-forwarded-proto'];
    const isCloudHttps = forwardedProto === 'https' || Boolean(process.env.RENDER_EXTERNAL_URL);
    const primaryIp = ips[0] || 'localhost';
    const baseUrl = isCloudHttps
      ? process.env.RENDER_EXTERNAL_URL?.replace(/\/+$/, '') || `https://${req.headers.host}`
      : `http://${primaryIp}:${PORT}`;
    try {
      const [plantQr, promptQr, adminQr] = await Promise.all([
        QRCode.toDataURL(`${baseUrl}/plant`, { margin: 1, width: 180 }),
        QRCode.toDataURL(`${baseUrl}/prompt`, { margin: 1, width: 180 }),
        QRCode.toDataURL(`${baseUrl}/admin`, { margin: 1, width: 180 })
      ]);
      return sendJson(res, 200, {
        port: PORT,
        hostname: os.hostname(),
        isCloudHttps,
        ips: isCloudHttps ? [] : ips,
        primaryIp,
        baseUrl,
        urls: {
          plant: `${baseUrl}/plant`,
          prompt: `${baseUrl}/prompt`,
          admin: `${baseUrl}/admin`,
          demo: `${baseUrl}/demo`
        },
        qrs: { plant: plantQr, prompt: promptQr, admin: adminQr }
      });
    } catch {
      return sendJson(res, 200, { port: PORT, hostname: os.hostname(), ips, primaryIp, baseUrl });
    }
  }

  if (pathname === '/api/scenarios' && req.method === 'GET') {
    return sendJson(res, 200, SCENARIOS);
  }

  if (pathname === '/api/session/start' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      clearTimers();
      state.participantId = (body.participantId || 'P01').trim();
      state.scenarioId = SCENARIOS[body.scenarioId] ? body.scenarioId : 'mvp_2day';
      state.condition = ['spoken', 'written', 'transfer_no_prompt'].includes(body.condition)
        ? body.condition
        : 'spoken';
      if (state.scenarioId === 'transfer_check') {
        state.condition = 'transfer_no_prompt';
      }
      state.sessionId = `${state.participantId}_${state.condition}_${state.scenarioId}_${Date.now()
        .toString()
        .slice(-4)}`;
      state.lastFeedback = null;
      state.boxInventory = freshBoxInventory();
      activateTrial(0);
      return sendJson(res, 200, { ok: true, state: getPublicState() });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/control/next' && req.method === 'POST') {
    if (state.status === 'idle') {
      activateTrial(0);
    } else if (state.status === 'awaiting_clear') {
      handleBoxCleared('experimenter_next');
    } else {
      activateTrial(state.trialIndex + 1);
    }
    return sendJson(res, 200, { ok: true, state: getPublicState() });
  }

  if (pathname === '/api/control/replay' && req.method === 'POST') {
    if (state.activePrompt) {
      state.activePrompt = { ...state.activePrompt, nonce: Date.now(), isReplay: true };
      broadcast('prompt', state.activePrompt);
    }
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/control/reset' && req.method === 'POST') {
    clearTimers();
    const scenario = getCurrentScenario();
    state.status = 'idle';
    state.trialIndex = -1;
    state.pendingNextIndex = null;
    state.activePrompt = null;
    state.lastFeedback = null;
    state.trialTiming = null;
    state.boxInventory = freshBoxInventory();
    state.plant = {
      day: 1,
      totalDays: scenario.totalDays,
      timeOfDay: 'morning',
      growthStage: 0,
      visualNeed: 'healthy',
      isOvernight: false
    };
    broadcast('state', getPublicState());
    return sendJson(res, 200, { ok: true, state: getPublicState() });
  }

  if (pathname === '/api/control/preview' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      clearTimers();
      if (typeof body.growthStage === 'number') {
        state.plant.growthStage = Math.max(0, Math.min(4, body.growthStage));
        state.plant.day = state.plant.growthStage + 1;
        state.plant.totalDays = Math.max(state.plant.totalDays, 5);
      }
      if (['morning', 'afternoon', 'evening'].includes(body.timeOfDay)) {
        state.plant.timeOfDay = body.timeOfDay;
      }
      if (['healthy', 'thirsty', 'low_light', 'low_nutrient'].includes(body.visualNeed)) {
        state.plant.visualNeed = body.visualNeed;
      }
      state.plant.isOvernight = Boolean(body.isOvernight);
      broadcast('state', getPublicState());
      return sendJson(res, 200, { ok: true, state: getPublicState() });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/cube' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const result = handleCubePlaced(
        body.resource,
        body.source || 'sensor',
        typeof body.markerId === 'number' ? body.markerId : null
      );
      return sendJson(res, result.ok ? 200 : 400, result);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/box/cleared' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const result = handleBoxCleared(body.source || 'sensor');
      return sendJson(res, 200, result);
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/ack' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const now = Date.now();
      if (state.trialTiming && state.trialTiming.trialId === body.trialId) {
        if (body.type === 'onset' && !state.trialTiming.promptOnsetTs) {
          state.trialTiming.promptOnsetTs = now;
          broadcast('state', getPublicState());
        } else if (body.type === 'end' && !state.trialTiming.promptEndTs) {
          state.trialTiming.promptEndTs = now;
          broadcast('state', getPublicState());
        }
      }
      return sendJson(res, 200, { ok: true, serverNow: now });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/log/flag-sensor-error' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const idx =
        typeof body.logIndex === 'number' ? body.logIndex : state.logs.length - 1;
      if (state.logs[idx]) {
        state.logs[idx].sensorError = !state.logs[idx].sensorError;
        persistLogs();
        broadcast('state', getPublicState());
        return sendJson(res, 200, { ok: true, entry: state.logs[idx] });
      }
      return sendJson(res, 404, { ok: false, error: 'Log entry not found' });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/logs/clear' && req.method === 'POST') {
    state.logs = [];
    persistLogs();
    broadcast('state', getPublicState());
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/logs.csv' && req.method === 'GET') {
    const csv = logsToCsv(state.logs);
    res.writeHead(200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="houseplant_lab_logs_${new Date()
        .toISOString()
        .slice(0, 10)}.csv"`,
      'Access-Control-Allow-Origin': '*'
    });
    res.end(csv);
    return;
  }

  // Static file serving from dist/ with clean directory-index route aliases
  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const routeMap = {
    '/': 'index.html',
    '/plant': 'plant/index.html',
    '/prompt': 'prompt/index.html',
    '/admin': 'admin/index.html',
    '/demo': 'demo/index.html'
  };

  let filePath = path.join(DIST_DIR, routeMap[normalizedPath] || normalizedPath.replace(/^\/+/, ''));
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const publicPath = path.join(__dirname, 'public', pathname.replace(/^\/+/, ''));
    if (fs.existsSync(publicPath) && !fs.statSync(publicPath).isDirectory()) {
      filePath = publicPath;
    } else {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found. Run `npm run build` first if dist/ is missing.');
      return;
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300'
  });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIps();
  console.log('\n🌿 Houseplant Lab Hub is live!');
  console.log(`   Local Hub (with QR): http://localhost:${PORT}/`);
  console.log(`   Split Preview:       http://localhost:${PORT}/demo`);
  console.log(`   Admin Console:       http://localhost:${PORT}/admin`);
  for (const ip of ips) {
    console.log(`\n📱 Open on Phone / Secondary Display (same Wi-Fi or Phone Hotspot):`);
    console.log(`   Phone (3D Plant):    http://${ip}:${PORT}/plant`);
    console.log(`   Sub Display:         http://${ip}:${PORT}/prompt`);
    console.log(`   Admin / WoZ:         http://${ip}:${PORT}/admin`);
  }
  console.log('\n💡 Tip: If university Wi-Fi (e.g. eduroam) blocks LAN IPs, connect Mac + devices to a Phone Personal Hotspot!\n');
});
