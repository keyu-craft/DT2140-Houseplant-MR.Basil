/**
 * Dual-Mode Sync Client for Houseplant Lab (Hub Mode + Vercel Static BroadcastChannel Mode)
 * Shares the exact pure multi-cube engine (`shared/engine.mjs`) with `server.mjs`.
 */

import { SCENARIOS } from '../shared/scenarios.mjs';
import {
  createInitialState,
  freshBoxInventory,
  getScenario,
  activateDay,
  enterNightClear,
  processCubePlacement,
  logsToCsv
} from '../shared/engine.mjs';

const STORAGE_KEY = 'houseplant_lab_static_state_v3';
const CHANNEL_NAME = 'houseplant_lab_sync_v3';

function loadStaticState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return createInitialState('STATIC_DEMO');
}

function saveStaticState(st) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore
  }
}

export class SyncClient {
  constructor() {
    this.mode = 'detecting';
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
    return '';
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

    const goToDay = (index) => {
      this.clearStaticTimers();
      const { prompt } = activateDay(st, index);
      this.broadcastStatic('state', st);
      if (prompt) this.broadcastStatic('prompt', prompt);
    };

    const clearBox = () => {
      st.boxInventory = freshBoxInventory();
      if (st.status === 'awaiting_clear' && st.pendingNextIndex !== null) {
        this.clearStaticTimers();
        const nextIndex = st.pendingNextIndex;
        const sc = getScenario(st);
        const nextSpec = sc.days[nextIndex];
        const fromDay = st.plant.day;
        const toDay = nextSpec ? nextSpec.day : fromDay + 1;
        st.status = 'overnight';
        st.plant.isOvernight = true;
        st.plant.timeOfDay = 'evening';
        this.broadcastStatic('overnight', {
          fromDay,
          toDay,
          nextStage: nextSpec ? nextSpec.growthStage : st.plant.growthStage + 1
        });
        this.broadcastStatic('state', st);
        this.staticTimers.push(setTimeout(() => goToDay(nextIndex), 2200));
        return { ok: true, advancedToOvernight: true };
      }
      this.broadcastStatic('state', st);
      return { ok: true };
    };

    if (endpoint === '/api/session/start') {
      this.clearStaticTimers();
      st.participantId = (body.participantId || 'P01').trim();
      st.scenarioId = SCENARIOS[body.scenarioId] ? body.scenarioId : 'study_5day_main';
      st.condition = ['spoken', 'written'].includes(body.condition) ? body.condition : 'spoken';
      st.sessionId = `${st.participantId}_${st.condition}_${st.scenarioId}_${Date.now().toString().slice(-4)}`;
      st.lastFeedback = null;
      st.boxInventory = freshBoxInventory();
      goToDay(0);
      return { ok: true };
    }

    if (endpoint === '/api/control/next') {
      if (st.status === 'idle') goToDay(0);
      else if (st.status === 'awaiting_clear') clearBox();
      else goToDay(st.dayIndex + 1);
      return { ok: true };
    }

    if (endpoint === '/api/control/replay') {
      if (st.activePrompt) {
        if (st.dayTiming && !st.dayTiming.completed && !st.activePrompt.isNightClear) {
          st.dayTiming.replayCount += 1;
        }
        st.activePrompt = { ...st.activePrompt, nonce: Date.now(), isReplay: true };
        this.broadcastStatic('state', st);
        this.broadcastStatic('prompt', st.activePrompt);
      }
      return { ok: true };
    }

    if (endpoint === '/api/control/reset') {
      this.clearStaticTimers();
      const sc = getScenario(st);
      st.status = 'idle';
      st.dayIndex = -1;
      st.pendingNextIndex = null;
      st.recipe = null;
      st.activePrompt = null;
      st.lastFeedback = null;
      st.dayTiming = null;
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
      st.plant.visualNeed = 'healthy';
      st.plant.isOvernight = Boolean(body.isOvernight);
      this.broadcastStatic('state', st);
      return { ok: true };
    }

    if (endpoint === '/api/box/cleared') {
      return clearBox();
    }

    if (endpoint === '/api/ack') {
      if (st.dayTiming && st.dayTiming.trialId === body.trialId) {
        const now = Date.now();
        if (body.type === 'onset' && !st.dayTiming.promptOnsetTs) {
          st.dayTiming.promptOnsetTs = now;
          this.broadcastStatic('state', st);
        } else if (body.type === 'end' && !st.dayTiming.promptEndTs) {
          st.dayTiming.promptEndTs = now;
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
      const res = processCubePlacement(
        st,
        body.resource,
        body.source || 'wizard_of_oz',
        typeof body.markerId === 'number' ? body.markerId : null
      );
      if (!res.ok || res.ignored) return res;
      if (res.feedback) this.broadcastStatic('feedback', res.feedback);
      this.broadcastStatic('state', st);

      if (res.dayCompleted) {
        if (res.requireNightClearAfter) {
          this.staticTimers.push(
            setTimeout(() => {
              const { prompt } = enterNightClear(st, res.nextIndex);
              this.broadcastStatic('state', st);
              if (prompt) this.broadcastStatic('prompt', prompt);
            }, 1600)
          );
        } else {
          this.staticTimers.push(setTimeout(() => goToDay(res.nextIndex), 1900));
        }
      }
      return res;
    }

    return { ok: false, error: `Unknown endpoint: ${endpoint}` };
  }
}
