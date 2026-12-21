import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
import { SCENARIOS } from './shared/scenarios.mjs';
import {
  createInitialState,
  freshBoxInventory,
  getScenario,
  activateDay,
  enterNightClear,
  processCubePlacement,
  logsToCsv
} from './shared/engine.mjs';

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
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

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

const state = createInitialState('DEMO_001');

function getPublicState() {
  return {
    ...state,
    plant: { ...state.plant },
    boxInventory: {
      cubesOnBox: [...state.boxInventory.cubesOnBox],
      remaining: { ...state.boxInventory.remaining }
    },
    logsCount: state.logs.length,
    logs: state.logs.slice(-80),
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

function goToDay(index) {
  clearTimers();
  const { prompt } = activateDay(state, index);
  broadcast('state', getPublicState());
  if (prompt) broadcast('prompt', prompt);
}

function handleBoxCleared(source = 'sensor') {
  const hadCubes = state.boxInventory.cubesOnBox.length > 0;
  state.boxInventory = freshBoxInventory();

  if (state.status === 'awaiting_clear' && state.pendingNextIndex !== null) {
    clearTimers();
    const nextIndex = state.pendingNextIndex;
    const sc = getScenario(state);
    const nextSpec = sc.days[nextIndex];
    const fromDay = state.plant.day;
    const toDay = nextSpec ? nextSpec.day : fromDay + 1;

    state.status = 'overnight';
    state.plant.isOvernight = true;
    state.plant.timeOfDay = 'evening';

    broadcast('overnight', {
      fromDay,
      toDay,
      nextStage: nextSpec ? nextSpec.growthStage : state.plant.growthStage + 1,
      source
    });
    broadcast('state', getPublicState());

    autoNextTimer = setTimeout(() => {
      goToDay(nextIndex);
    }, 2400);

    return { ok: true, advancedToOvernight: true, fromDay, toDay };
  }

  broadcast('state', getPublicState());
  return { ok: true, cleared: hadCubes, status: state.status };
}

function handleCubePlaced(resource, source = 'sensor', markerId = null) {
  const res = processCubePlacement(state, resource, source, markerId);
  if (!res.ok || res.ignored) return res;

  if (res.logEntry) persistLogs();
  if (res.feedback) broadcast('feedback', res.feedback);
  broadcast('state', getPublicState());

  if (res.dayCompleted) {
    if (res.requireNightClearAfter) {
      transitionTimer = setTimeout(() => {
        const { prompt } = enterNightClear(state, res.nextIndex);
        broadcast('state', getPublicState());
        if (prompt) broadcast('prompt', prompt);
      }, 1700);
    } else {
      autoNextTimer = setTimeout(() => {
        goToDay(res.nextIndex);
      }, 2000);
    }
  }
  return res;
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
      state.scenarioId = SCENARIOS[body.scenarioId] ? body.scenarioId : 'study_5day_main';
      state.condition = ['spoken', 'written'].includes(body.condition) ? body.condition : 'spoken';
      state.sessionId = `${state.participantId}_${state.condition}_${state.scenarioId}_${Date.now()
        .toString()
        .slice(-4)}`;
      state.lastFeedback = null;
      state.boxInventory = freshBoxInventory();
      goToDay(0);
      return sendJson(res, 200, { ok: true, state: getPublicState() });
    } catch (err) {
      return sendJson(res, 400, { ok: false, error: err.message });
    }
  }

  if (pathname === '/api/control/next' && req.method === 'POST') {
    if (state.status === 'idle') {
      goToDay(0);
    } else if (state.status === 'awaiting_clear') {
      handleBoxCleared('experimenter_next');
    } else {
      goToDay(state.dayIndex + 1);
    }
    return sendJson(res, 200, { ok: true, state: getPublicState() });
  }

  if (pathname === '/api/control/replay' && req.method === 'POST') {
    if (state.activePrompt && state.status !== 'completed') {
      if (state.dayTiming && !state.dayTiming.completed && !state.activePrompt.isNightClear) {
        state.dayTiming.replayCount += 1;
      }
      state.activePrompt = { ...state.activePrompt, nonce: Date.now(), isReplay: true };
      broadcast('state', getPublicState());
      broadcast('prompt', state.activePrompt);
    }
    return sendJson(res, 200, { ok: true });
  }

  if (pathname === '/api/control/reset' && req.method === 'POST') {
    clearTimers();
    const sc = getScenario(state);
    state.status = 'idle';
    state.dayIndex = -1;
    state.pendingNextIndex = null;
    state.recipe = null;
    state.activePrompt = null;
    state.lastFeedback = null;
    state.dayTiming = null;
    state.boxInventory = freshBoxInventory();
    state.plant = {
      day: 1,
      totalDays: sc.totalDays,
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
      state.plant.visualNeed = 'healthy';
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
      if (state.dayTiming && state.dayTiming.trialId === body.trialId) {
        if (body.type === 'onset' && !state.dayTiming.promptOnsetTs) {
          state.dayTiming.promptOnsetTs = now;
          broadcast('state', getPublicState());
        } else if (body.type === 'end' && !state.dayTiming.promptEndTs) {
          state.dayTiming.promptEndTs = now;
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
      const idx = typeof body.logIndex === 'number' ? body.logIndex : state.logs.length - 1;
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

  const normalizedPath = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const routeMap = {
    '/': 'index.html',
    '/plant': 'plant/index.html',
    '/prompt': 'prompt/index.html',
    '/admin': 'admin/index.html',
    '/camera': 'camera/index.html',
    '/survey': 'survey/index.html',
    '/demo': 'demo/index.html'
  };

  let filePath = path.join(DIST_DIR, routeMap[normalizedPath] || normalizedPath.replace(/^\/+/, ''));
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const publicPath = path.join(__dirname, 'public', normalizedPath.replace(/^\/+/, ''));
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
  console.log('');
});
