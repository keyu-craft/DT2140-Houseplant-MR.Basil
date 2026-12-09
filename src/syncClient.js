/**
 * Dual-Mode Sync Client for Houseplant Lab
 * ----------------------------------------
 * 1) HUB MODE (Local `npm start` or Render/Railway cloud Node server):
 *    Connects via SSE (`/events`) + REST (`/api/*`) for true multi-device
 *    Phone <-> Secondary Display <-> Admin <-> Shri's OpenCV Camera sync.
 *    Supports optional `?hub=https://your-hub-url` query parameter!
 *
 * 2) STATIC / VERCEL MODE (Automatic fallback when no Node backend is present):
 *    Runs the complete scenario & 6-cube Night-Clear state machine right inside
 *    the browser and syncs across tabs/iframes (`/demo`, `/plant`, `/prompt`, `/admin`)
 *    via BroadcastChannel + localStorage, with in-browser CSV export!
 */

import {
  SCENARIOS,
  WRONG_FEEDBACK_PROMPTS,
  NIGHT_CLEAR_PROMPT,
  MAX_CUBES_PER_RESOURCE
} from '../shared/scenarios.mjs';

const STORAGE_KEY = 'houseplant_lab_static_state_v2';
const CHANNEL_NAME = 'houseplant_lab_sync_v2';

function freshBoxInventory() {
  return {
    cubesOnBox: [],
    remaining: {
      water: MAX_CUBES_PER_RESOURCE,
      sunlight: MAX_CUBES_PER_RESOURCE,
      fertilizer: MAX_CUBES_PER_RESOURCE
    }
  };
}

function makeDefaultState() {
  return {
    sessionId: 'STATIC_DEMO',
    participantId: 'P01',
    scenarioId: 'mvp_2day',
    scenarioName: SCENARIOS.mvp_2day.name,
    condition: 'spoken',
    status: 'idle',
    trialIndex: -1,
    totalTrials: SCENARIOS.mvp_2day.trials.length,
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
    logsCount: 0,
    logs: [],
    serverNow: Date.now()
  };
}

export function logsToCsv(logs) {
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
  const rows = (logs || []).map((row) => headers.map((h) => escape(row[h])).join(','));
  return [headers.join(','), ...rows].join('\n');
}

function loadStaticState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return makeDefaultState();
}

function saveStaticState(st) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore storage quota
  }
}

export class SyncClient {
  constructor() {
    this.mode = 'detecting'; // 'hub' | 'static'
    this.hubBase = this.resolveHubBase();
    this.listeners = {
      state: new Set(),
      prompt: new Set(),
      feedback: new Set(),
      overnight: new Set(),
      connection: new Set()
    };
    this.es = null;
    this.sseConnected = false;
    this.pollTimer = null;
    this.bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    this.staticTimers = [];
    this.currentState = loadStaticState();
  }

  resolveHubBase() {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = params.get('hub');
      if (fromQuery) {
        const clean = fromQuery.replace(/\/+$/, '');
        sessionStorage.setItem('houseplant_hub_url', clean);
        return clean;
      }
      const saved = sessionStorage.getItem('houseplant_hub_url');
      if (saved) return saved;
    } catch {
      // ignore
    }
    return ''; // same-origin
  }

  on(event, fn) {
    if (this.listeners[event]) this.listeners[event].add(fn);
    return () => this.listeners[event]?.delete(fn);
  }

  emit(event, payload) {
    if (this.listeners[event]) {
      this.listeners[event].forEach((fn) => {
        try {
          fn(payload);
        } catch (err) {
          console.error(err);
        }
      });
    }
  }

  async init() {
    const hubAlive = await this.probeHub();
    if (hubAlive) {
      this.mode = 'hub';
      this.startHubSync();
    } else {
      this.mode = 'static';
      this.startStaticSync();
    }
    return this.mode;
  }

  async probeHub() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1600);
    try {
      const res = await fetch(`${this.hubBase}/api/health`, {
        cache: 'no-store',
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) return false;
      const json = await res.json();
      return Boolean(json && json.ok);
    } catch {
      clearTimeout(timer);
      return false;
    }
  }

  // ===================== HUB MODE (Local / Render Node Server) =====================

  startHubSync() {
    this.emit('connection', { ok: true, mode: 'hub', label: 'Live' });
    this.fetchHubState();

    this.es = new EventSource(`${this.hubBase}/events`);
    this.es.onopen = () => {
      this.sseConnected = true;
      this.emit('connection', { ok: true, mode: 'hub', label: 'Live' });
    };
    this.es.onerror = () => {
      this.sseConnected = false;
      this.emit('connection', { ok: false, mode: 'hub', label: 'Reconnecting' });
    };
    this.es.addEventListener('state', (e) => {
      this.sseConnected = true;
      this.emit('connection', { ok: true, mode: 'hub', label: 'Live' });
      const data = JSON.parse(e.data);
      this.currentState = data;
      this.emit('state', data);
    });
    this.es.addEventListener('prompt', (e) => this.emit('prompt', JSON.parse(e.data)));
    this.es.addEventListener('feedback', (e) => this.emit('feedback', JSON.parse(e.data)));
    this.es.addEventListener('overnight', (e) => this.emit('overnight', JSON.parse(e.data)));

    this.pollTimer = setInterval(() => {
      if (!this.sseConnected) this.fetchHubState();
    }, 1500);
  }

  async fetchHubState() {
    try {
      const res = await fetch(`${this.hubBase}/api/state`, { cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      this.currentState = data;
      this.emit('state', data);
      if (!this.sseConnected) {
        this.emit('connection', { ok: true, mode: 'hub', label: 'Synced' });
        if (data.activePrompt) this.emit('prompt', data.activePrompt);
        if (data.lastFeedback) this.emit('feedback', data.lastFeedback);
      }
    } catch {
      if (!this.sseConnected) {
        this.emit('connection', { ok: false, mode: 'hub', label: 'Offline' });
      }
    }
  }

  // ===================== STATIC / VERCEL MODE (BroadcastChannel + Local Engine) =====================

  startStaticSync() {
    this.emit('connection', { ok: true, mode: 'static', label: 'Web Demo' });
    this.currentState = loadStaticState();
    this.emit('state', this.currentState);

    if (this.bc) {
      this.bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || !msg.event) return;
        if (msg.event === 'state') this.currentState = msg.payload;
        this.emit(msg.event, msg.payload);
      };
    }

    window.addEventListener('storage', (ev) => {
      if (ev.key === STORAGE_KEY && ev.newValue) {
        try {
          const parsed = JSON.parse(ev.newValue);
          this.currentState = parsed;
          this.emit('state', parsed);
        } catch {
          // ignore
        }
      }
    });
  }

  clearStaticTimers() {
    this.staticTimers.forEach((id) => clearTimeout(id));
    this.staticTimers = [];
  }

  broadcastStatic(event, payload) {
    if (event === 'state') {
      payload.serverNow = Date.now();
      payload.logsCount = (payload.logs || []).length;
      this.currentState = payload;
      saveStaticState(payload);
    }
    this.emit(event, payload);
    if (this.bc) {
      try {
        this.bc.postMessage({ event, payload });
      } catch {
        // ignore
      }
    }
  }

  // ===================== UNIFIED ACTIONS =====================

  async post(endpoint, body = {}) {
    if (this.mode === 'hub') {
      const res = await fetch(`${this.hubBase}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return res.json();
    }
    return this.handleStaticAction(endpoint, body);
  }

  downloadCsv() {
    if (this.mode === 'hub') {
      window.location.href = `${this.hubBase}/api/logs.csv`;
      return;
    }
    const st = loadStaticState();
    const csv = logsToCsv(st.logs || []);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `houseplant_lab_logs_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  handleStaticAction(endpoint, body) {
    const st = loadStaticState();
    const getScenario = () => SCENARIOS[st.scenarioId] || SCENARIOS.mvp_2day;
    const getTrial = () => {
      const sc = getScenario();
      return st.trialIndex >= 0 && st.trialIndex < sc.trials.length ? sc.trials[st.trialIndex] : null;
    };

    const activateTrial = (index) => {
      this.clearStaticTimers();
      st.pendingNextIndex = null;
      const sc = getScenario();
      st.scenarioName = sc.name;
      st.totalTrials = sc.trials.length;

      if (index >= sc.trials.length) {
        st.status = 'completed';
        st.trialIndex = sc.trials.length;
        st.plant = {
          day: sc.finale.day,
          totalDays: sc.totalDays,
          timeOfDay: sc.finale.timeOfDay,
          growthStage: sc.finale.growthStage,
          visualNeed: 'healthy',
          isOvernight: false
        };
        st.activePrompt = {
          trialId: 'finale',
          promptId: `${sc.id}_finale`,
          text: sc.finale.text,
          condition: st.condition,
          isFinale: true,
          nonce: Date.now()
        };
        st.trialTiming = null;
        this.broadcastStatic('state', st);
        this.broadcastStatic('prompt', st.activePrompt);
        return;
      }

      const trial = sc.trials[index];
      if (trial.day !== st.plant.day || index === 0) {
        st.boxInventory = freshBoxInventory();
      }
      st.status = 'active';
      st.trialIndex = index;
      st.plant = {
        day: trial.day,
        totalDays: sc.totalDays,
        timeOfDay: trial.timeOfDay,
        growthStage: trial.growthStage,
        visualNeed: trial.visualNeed,
        isOvernight: false
      };

      const effCond = sc.id === 'transfer_check' ? 'transfer_no_prompt' : st.condition;
      st.activePrompt = {
        trialId: trial.trialId,
        promptId: trial.promptId,
        text: effCond === 'transfer_no_prompt' ? '' : trial.text,
        expectedResource: trial.expectedResource,
        educationalTakeaway: trial.educationalTakeaway,
        condition: effCond,
        isFinale: false,
        isNightClear: false,
        nonce: Date.now()
      };
      st.trialTiming = {
        trialId: trial.trialId,
        promptId: trial.promptId,
        expectedResource: trial.expectedResource,
        dispatchedTs: Date.now(),
        promptOnsetTs: effCond === 'transfer_no_prompt' ? Date.now() : null,
        promptEndTs: null,
        attempts: 0,
        wrongAttempts: 0,
        firstPlacedResource: null,
        firstAttemptCorrect: null,
        resolved: false
      };

      this.broadcastStatic('state', st);
      this.broadcastStatic('prompt', st.activePrompt);
    };

    const enterAwaitingClear = (nextIndex) => {
      this.clearStaticTimers();
      const sc = getScenario();
      const nextTrial = sc.trials[nextIndex];
      st.status = 'awaiting_clear';
      st.pendingNextIndex = nextIndex;
      st.plant.timeOfDay = 'evening';
      st.plant.visualNeed = 'healthy';
      st.plant.isOvernight = false;

      const effCond = sc.id === 'transfer_check' ? 'transfer_no_prompt' : st.condition;
      st.activePrompt = {
        trialId: `night_clear_d${st.plant.day}`,
        promptId: `night_clear_d${st.plant.day}`,
        text: effCond === 'transfer_no_prompt' ? '' : NIGHT_CLEAR_PROMPT,
        condition: effCond,
        isNightClear: true,
        isFinale: false,
        fromDay: st.plant.day,
        toDay: nextTrial ? nextTrial.day : st.plant.day + 1,
        nonce: Date.now()
      };
      this.broadcastStatic('state', st);
      this.broadcastStatic('prompt', st.activePrompt);
    };

    const clearBox = () => {
      st.boxInventory = freshBoxInventory();
      if (st.status === 'awaiting_clear' && st.pendingNextIndex !== null) {
        this.clearStaticTimers();
        const nextIndex = st.pendingNextIndex;
        const sc = getScenario();
        const nextTrial = sc.trials[nextIndex];
        const fromDay = st.plant.day;
        const toDay = nextTrial ? nextTrial.day : fromDay + 1;
        st.status = 'overnight';
        st.plant.isOvernight = true;
        st.plant.timeOfDay = 'evening';
        this.broadcastStatic('overnight', {
          fromDay,
          toDay,
          nextStage: nextTrial ? nextTrial.growthStage : st.plant.growthStage + 1
        });
        this.broadcastStatic('state', st);
        this.staticTimers.push(setTimeout(() => activateTrial(nextIndex), 2600));
        return { ok: true, advancedToOvernight: true };
      }
      this.broadcastStatic('state', st);
      return { ok: true };
    };

    if (endpoint === '/api/session/start') {
      st.participantId = (body.participantId || 'P01').trim();
      st.scenarioId = SCENARIOS[body.scenarioId] ? body.scenarioId : 'mvp_2day';
      st.condition = ['spoken', 'written', 'transfer_no_prompt'].includes(body.condition)
        ? body.condition
        : 'spoken';
      if (st.scenarioId === 'transfer_check') st.condition = 'transfer_no_prompt';
      st.sessionId = `${st.participantId}_${st.condition}_${st.scenarioId}_${Date.now().toString().slice(-4)}`;
      st.lastFeedback = null;
      st.boxInventory = freshBoxInventory();
      activateTrial(0);
      return { ok: true };
    }

    if (endpoint === '/api/control/next') {
      if (st.status === 'idle') activateTrial(0);
      else if (st.status === 'awaiting_clear') clearBox();
      else activateTrial(st.trialIndex + 1);
      return { ok: true };
    }

    if (endpoint === '/api/control/replay') {
      if (st.activePrompt) {
        st.activePrompt = { ...st.activePrompt, nonce: Date.now(), isReplay: true };
        this.broadcastStatic('prompt', st.activePrompt);
      }
      return { ok: true };
    }

    if (endpoint === '/api/control/reset') {
      this.clearStaticTimers();
      const sc = getScenario();
      st.status = 'idle';
      st.trialIndex = -1;
      st.pendingNextIndex = null;
      st.activePrompt = null;
      st.lastFeedback = null;
      st.trialTiming = null;
      st.boxInventory = freshBoxInventory();
      st.plant = {
        day: 1,
        totalDays: sc.totalDays,
        timeOfDay: 'morning',
        growthStage: 0,
        visualNeed: 'healthy',
        isOvernight: false
      };
      this.broadcastStatic('state', st);
      return { ok: true };
    }

    if (endpoint === '/api/control/preview') {
      this.clearStaticTimers();
      if (typeof body.growthStage === 'number') {
        st.plant.growthStage = Math.max(0, Math.min(4, body.growthStage));
        st.plant.day = st.plant.growthStage + 1;
        st.plant.totalDays = Math.max(st.plant.totalDays, 5);
      }
      if (['morning', 'afternoon', 'evening'].includes(body.timeOfDay)) {
        st.plant.timeOfDay = body.timeOfDay;
      }
      if (['healthy', 'thirsty', 'low_light', 'low_nutrient'].includes(body.visualNeed)) {
        st.plant.visualNeed = body.visualNeed;
      }
      st.plant.isOvernight = Boolean(body.isOvernight);
      this.broadcastStatic('state', st);
      return { ok: true };
    }

    if (endpoint === '/api/box/cleared') {
      return clearBox();
    }

    if (endpoint === '/api/ack') {
      if (st.trialTiming && st.trialTiming.trialId === body.trialId) {
        const now = Date.now();
        if (body.type === 'onset' && !st.trialTiming.promptOnsetTs) {
          st.trialTiming.promptOnsetTs = now;
          this.broadcastStatic('state', st);
        } else if (body.type === 'end' && !st.trialTiming.promptEndTs) {
          st.trialTiming.promptEndTs = now;
          this.broadcastStatic('state', st);
        }
      }
      return { ok: true };
    }

    if (endpoint === '/api/log/flag-sensor-error') {
      const idx = typeof body.logIndex === 'number' ? body.logIndex : st.logs.length - 1;
      if (st.logs[idx]) {
        st.logs[idx].sensorError = !st.logs[idx].sensorError;
        this.broadcastStatic('state', st);
      }
      return { ok: true };
    }

    if (endpoint === '/api/logs/clear') {
      st.logs = [];
      this.broadcastStatic('state', st);
      return { ok: true };
    }

    if (endpoint === '/api/cube') {
      const resource = body.resource;
      const now = Date.now();
      const trial = getTrial();
      if (st.status === 'awaiting_clear' || st.status === 'overnight') {
        return { ok: true, ignored: true };
      }
      if (st.status !== 'active' || !trial || !st.trialTiming || st.trialTiming.resolved) {
        if (st.boxInventory.remaining[resource] > 0) st.boxInventory.remaining[resource] -= 1;
        st.boxInventory.cubesOnBox.push({ resource, markerId: body.markerId ?? null, placedAt: now });
        const fb = {
          resource,
          isCorrect: true,
          sonification: `${resource === 'sunlight' ? 'sun' : resource === 'fertilizer' ? 'fert' : 'water'}_success`,
          leveledUp: false,
          nonce: now
        };
        st.plant.visualNeed = 'healthy';
        st.lastFeedback = fb;
        this.broadcastStatic('feedback', fb);
        this.broadcastStatic('state', st);
        return { ok: true, mode: 'sandbox' };
      }

      const timing = st.trialTiming;
      timing.attempts += 1;
      const isCorrect = st.scenarioId === 'transfer_check' ? true : resource === trial.expectedResource;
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
        st.logs.push({
          logIndex: st.logs.length,
          timestampIso: new Date(now).toISOString(),
          participantId: st.participantId,
          sessionId: st.sessionId,
          scenarioId: st.scenarioId,
          condition: st.condition,
          trialId: trial.trialId,
          day: trial.day,
          timeOfDay: trial.timeOfDay,
          growthStage: trial.growthStage,
          promptId: trial.promptId,
          expectedResource: trial.expectedResource,
          placedResource: resource,
          markerId: body.markerId ?? null,
          attemptNumber: timing.attempts,
          isCorrect: false,
          firstAttemptCorrect: false,
          promptOnsetTs: onsetTs,
          promptEndTs: timing.promptEndTs,
          cubePlacedTs: now,
          rtTotalMs,
          rtPostAudioMs,
          inputSource: body.source || 'wizard_of_oz',
          sensorError: false
        });
        const fb = {
          trialId: trial.trialId,
          resource,
          isCorrect: false,
          sonification: 'wrong_gentle',
          wrongPromptText: WRONG_FEEDBACK_PROMPTS[resource],
          condition: st.condition,
          leveledUp: false,
          nonce: now
        };
        st.lastFeedback = fb;
        this.broadcastStatic('feedback', fb);
        this.broadcastStatic('state', st);
        return { ok: true, isCorrect: false };
      }

      timing.resolved = true;
      if (st.boxInventory.remaining[resource] > 0) st.boxInventory.remaining[resource] -= 1;
      st.boxInventory.cubesOnBox.push({ resource, markerId: body.markerId ?? null, placedAt: now });
      st.logs.push({
        logIndex: st.logs.length,
        timestampIso: new Date(now).toISOString(),
        participantId: st.participantId,
        sessionId: st.sessionId,
        scenarioId: st.scenarioId,
        condition: st.scenarioId === 'transfer_check' ? 'transfer_no_prompt' : st.condition,
        trialId: trial.trialId,
        day: trial.day,
        timeOfDay: trial.timeOfDay,
        growthStage: trial.growthStage,
        promptId: trial.promptId,
        expectedResource: trial.expectedResource,
        placedResource: resource,
        markerId: body.markerId ?? null,
        attemptNumber: timing.attempts,
        isCorrect: trueMatch,
        firstAttemptCorrect: timing.firstAttemptCorrect,
        promptOnsetTs: onsetTs,
        promptEndTs: timing.promptEndTs,
        cubePlacedTs: now,
        rtTotalMs,
        rtPostAudioMs,
        inputSource: body.source || 'wizard_of_oz',
        sensorError: false
      });

      st.plant.visualNeed = 'healthy';
      const nextIndex = st.trialIndex + 1;
      const sc = getScenario();
      const nextTrial = sc.trials[nextIndex];
      const willLevelUp = Boolean(nextTrial && nextTrial.growthStage > trial.growthStage);
      const sonificationMap = { water: 'water_success', sunlight: 'sun_success', fertilizer: 'fert_success' };
      const fb = {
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
      st.lastFeedback = fb;
      this.broadcastStatic('feedback', fb);
      this.broadcastStatic('state', st);

      if (trial.requireNightClearAfter) {
        this.staticTimers.push(setTimeout(() => enterAwaitingClear(nextIndex), 2000));
      } else {
        this.staticTimers.push(setTimeout(() => activateTrial(nextIndex), 2400));
      }
      return { ok: true, isCorrect: true };
    }

    return { ok: false, error: `Unknown endpoint: ${endpoint}` };
  }
}
