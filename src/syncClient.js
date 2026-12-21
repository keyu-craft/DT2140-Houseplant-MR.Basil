/**
 * Triple-Mode Sync Client for Houseplant Lab
 * ------------------------------------------
 * 1) HUB MODE (Local `npm start` or Render Node server):
 *    Uses SSE (`/events`) + REST (`/api/*`) on the authoritative Node server.
 *
 * 2) CLOUD ROOM MODE (Automatic on Vercel `https://mrbasil.vercel.app`!):
 *    Uses zero-config HTTPS/WSS port-443 relay (`wss://ntfy.sh/houseplant_mrbasil_<room>/ws`)
 *    + same-browser `BroadcastChannel`, enabling REAL-TIME cross-device sync across
 *    Mac (`/admin`), Phone (`/plant`), Secondary Display (`/prompt`), and ArUco Camera
 *    even on KTH `eduroam` Wi-Fi or 4G/5G!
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

const STORAGE_KEY = 'houseplant_lab_static_state_v4';
const SENDER_ID_KEY = 'houseplant_sender_id_v1';
const CHANNEL_NAME = 'houseplant_lab_sync_v4';
const DEFAULT_ROOM = 'dt2140g12';
const CLOUD_PREFIX = 'houseplant_mrbasil_';

function isInIframe() {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return false;
  }
}

function normalizeRoomId(raw) {
  return (
    String(raw || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '')
      .slice(0, 24) || DEFAULT_ROOM
  );
}

function getOrCreateTabSenderId() {
  try {
    const existing = sessionStorage.getItem(SENDER_ID_KEY);
    if (existing) return existing;
    const fresh = `c_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(SENDER_ID_KEY, fresh);
    return fresh;
  } catch {
    return `c_${Math.random().toString(36).slice(2, 10)}`;
  }
}

function loadStaticState(allowStorage = true) {
  if (allowStorage && !isInIframe()) {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
  }
  return createInitialState('CLOUD_ROOM');
}

function saveStaticState(st, allowStorage = true) {
  if (!allowStorage || isInIframe()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  } catch {
    // ignore
  }
}

export class SyncClient {
  constructor({ isController = false } = {}) {
    this.isController = isController;
    this.mode = 'detecting'; // 'hub' | 'cloud'
    this.hubBase = this.resolveHubBase();
    this.roomId = this.resolveRoomId();
    this.cloudTopic = `${CLOUD_PREFIX}${this.roomId}`;
    // Persist senderId per browser tab so refreshing /admin never self-conflicts!
    this.senderId = getOrCreateTabSenderId();
    this.controllerMountedAt = Date.now();
    this.seenMsgIds = new Set();
    this.hasReceivedLiveState = false;
    this.requestStateRetryTimer = null;
    this.respondStateTimer = null;
    this.pushStateOnOpen = false;

    this.listeners = {
      state: new Set(),
      prompt: new Set(),
      feedback: new Set(),
      overnight: new Set(),
      connection: new Set(),
      conflict: new Set()
    };

    this.es = null;
    this.ws = null;
    this.wsConnected = false;
    this.lastWsActivityTs = Date.now();
    this.wsWatchdogTimer = null;
    this.sseConnected = false;
    this.pollTimer = null;
    this.bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(CHANNEL_NAME) : null;
    this.staticTimers = [];
    // Only the authoritative /admin controller loads/persists localStorage state!
    // Displays (/plant, /prompt, /camera) always start clean and sync live state from /admin.
    this.currentState = loadStaticState(this.isController);
  }

  switchRoom(rawRoom) {
    const clean = normalizeRoomId(rawRoom);
    if (clean === this.roomId) return clean;
    this.roomId = clean;
    this.cloudTopic = `${CLOUD_PREFIX}${this.roomId}`;
    this.controllerMountedAt = Date.now();
    this.hasReceivedLiveState = false;
    try {
      if (!isInIframe()) {
        localStorage.setItem('houseplant_cloud_room', clean);
      }
      const url = new URL(window.location.href);
      if (clean === DEFAULT_ROOM) url.searchParams.delete('room');
      else url.searchParams.set('room', clean);
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore
    }
    this.seenMsgIds.clear();
    if (this.mode === 'cloud') {
      this.pushStateOnOpen = this.isController;
      this.connectCloudWs(false);
    }
    this.emit('state', this.currentState);
    return clean;
  }

  takeOverRoom() {
    if (!this.isController) return;
    this.controllerMountedAt = Date.now();
    this.seenMsgIds.clear();
    if (this.mode === 'cloud') {
      this.publishCloud({
        event: 'controller_takeover',
        payload: { state: this.currentState }
      });
    }
  }

  forceResync() {
    this.seenMsgIds.clear();
    this.hasReceivedLiveState = false;
    if (this.mode === 'hub') {
      this.emit('connection', { ok: false, mode: 'hub', label: 'Syncing…' });
      this.fetchHubState();
      return;
    }
    if (this.mode === 'cloud') {
      this.emit('connection', { ok: false, mode: 'cloud', label: 'Syncing…' });
      this.connectCloudWs(false);
    }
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

  resolveRoomId() {
    try {
      const params = new URLSearchParams(window.location.search);
      const r = params.get('room');
      if (r) {
        const clean = normalizeRoomId(r);
        if (!isInIframe()) {
          localStorage.setItem('houseplant_cloud_room', clean);
        }
        return clean;
      }
      if (!isInIframe()) {
        const saved = localStorage.getItem('houseplant_cloud_room');
        if (saved) return normalizeRoomId(saved);
      }
    } catch {
      // ignore
    }
    return DEFAULT_ROOM;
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
      this.mode = 'cloud';
      this.startCloudSync();
    }
    return this.mode;
  }

  async probeHub() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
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

  // ===================== 1. LOCAL / RENDER HUB MODE =====================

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

  // ===================== 2. CLOUD ROOM SYNC MODE (VERCEL + EDUROAM + 5G!) =====================

  startCloudSync() {
    this.emit('connection', { ok: true, mode: 'cloud', label: 'Connecting…' });
    this.currentState = loadStaticState(this.isController);
    this.emit('state', this.currentState);

    // Same-browser fast path (/demo split-screen)
    if (this.bc) {
      this.bc.onmessage = (ev) => this.handleIncomingRelayMessage(ev.data);
    }

    // Cross-device real-time WebSocket over standard port 443 (works on eduroam, 5G, Safari, Chrome!)
    this.connectCloudWs(false);

    // Watchdog: ntfy.sh sends keepalives every ~45s. If iOS Safari silently stalls a socket >65s, auto-reconnect!
    if (this.wsWatchdogTimer) clearInterval(this.wsWatchdogTimer);
    this.wsWatchdogTimer = setInterval(() => {
      if (this.mode !== 'cloud') return;
      const silentMs = Date.now() - this.lastWsActivityTs;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN || silentMs > 65000) {
        this.connectCloudWs(true);
      }
    }, 15000);

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && this.mode === 'cloud') {
          if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
            this.connectCloudWs(true);
          } else if (!this.isController) {
            this.publishCloud({ event: 'request_state' });
          }
        }
      });
    }
  }

  connectCloudWs(isReconnect = false) {
    if (this.requestStateRetryTimer) {
      clearTimeout(this.requestStateRetryTimer);
      this.requestStateRetryTimer = null;
    }
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // ignore
      }
    }
    const qs = isReconnect ? '?since=10s' : '';
    const wsUrl = `wss://ntfy.sh/${this.cloudTopic}/ws${qs}`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.ws !== ws) return;
      this.wsConnected = true;
      this.lastWsActivityTs = Date.now();
      this.emit('connection', { ok: true, mode: 'cloud', label: `Cloud · ${this.roomId}` });
      // When a Phone or Secondary Display joins, ask /admin for the latest state immediately!
      if (!this.isController) {
        this.publishCloud({ event: 'request_state' });
        // Retry once after 1.8s if /admin hasn't replied yet (e.g., cold network wakeup)
        this.requestStateRetryTimer = setTimeout(() => {
          if (this.ws === ws && !this.hasReceivedLiveState) {
            this.publishCloud({ event: 'request_state' });
          }
        }, 1800);
      } else if (this.pushStateOnOpen) {
        this.pushStateOnOpen = false;
        this.publishCloud({ event: 'state', payload: this.currentState });
      }
    };

    ws.onmessage = (ev) => {
      if (this.ws !== ws) return;
      this.lastWsActivityTs = Date.now();
      try {
        const envelope = JSON.parse(ev.data);
        if (envelope.event !== 'message' || !envelope.message) return;
        const msg = JSON.parse(envelope.message);
        this.handleIncomingRelayMessage(msg);
      } catch {
        // Ignore non-JSON keepalive frames
      }
    };

    ws.onclose = () => {
      if (this.ws !== ws) return;
      this.wsConnected = false;
      this.emit('connection', { ok: false, mode: 'cloud', label: 'Reconnecting' });
      setTimeout(() => this.connectCloudWs(true), 1500);
    };

    ws.onerror = () => {
      if (this.ws !== ws) return;
      this.wsConnected = false;
    };
  }

  compactStateForWire(st) {
    if (!st || !Array.isArray(st.logs)) return st;
    const { logs, ...rest } = st;
    return { ...rest, logsCount: logs.length };
  }

  async publishCloud(msg) {
    // Hard safety guard: non-controllers may ONLY publish 'request_state' or 'action', never 'state'/'bundle'!
    if (!this.isController && ['state', 'bundle', 'controller_takeover'].includes(msg.event)) {
      return;
    }

    const now = Date.now();
    const packet = {
      ...msg,
      roomId: this.roomId,
      senderId: this.senderId,
      fromController: this.isController,
      sentAt: now,
      msgId: `${this.senderId}_${now}_${Math.random().toString(36).slice(2, 6)}`
    };
    this.seenMsgIds.add(packet.msgId);
    if (this.seenMsgIds.size > 300) {
      const first = this.seenMsgIds.values().next().value;
      this.seenMsgIds.delete(first);
    }

    if (this.bc) {
      try {
        this.bc.postMessage(packet);
      } catch {
        // ignore
      }
    }

    // Keep wire payloads compact (< 2 KB) so ntfy.sh always delivers inline text (never >4KB attachment)
    let wirePacket = packet;
    if (packet.event === 'state' && packet.payload) {
      wirePacket = { ...packet, payload: this.compactStateForWire(packet.payload) };
    } else if (packet.event === 'bundle' && packet.payload?.state) {
      wirePacket = {
        ...packet,
        payload: { ...packet.payload, state: this.compactStateForWire(packet.payload.state) }
      };
    } else if (packet.event === 'controller_takeover' && packet.payload?.state) {
      wirePacket = {
        ...packet,
        payload: { ...packet.payload, state: this.compactStateForWire(packet.payload.state) }
      };
    }

    const bodyStr = JSON.stringify(wirePacket);
    const url = `/api/relay?topic=${encodeURIComponent(this.cloudTopic)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          body: bodyStr
        });
        if (res.ok) return;
        if (attempt === 0) await new Promise((r) => setTimeout(r, 350));
      } catch (err) {
        if (attempt === 1) console.warn('Cloud relay publish failed:', err.message);
        else await new Promise((r) => setTimeout(r, 350));
      }
    }
  }

  handleIncomingRelayMessage(msg) {
    if (!msg || !msg.event) return;
    if (msg.roomId && normalizeRoomId(msg.roomId) !== this.roomId) return;
    if (msg.senderId === this.senderId) return;
    if (msg.msgId && this.seenMsgIds.has(msg.msgId)) return;
    if (msg.msgId) this.seenMsgIds.add(msg.msgId);

    if (msg.event === 'request_state') {
      if (this.isController) {
        // Slight 120ms coalesce so phone + secondary display joining together trigger one clean broadcast
        if (this.respondStateTimer) clearTimeout(this.respondStateTimer);
        this.respondStateTimer = setTimeout(() => {
          this.respondStateTimer = null;
          this.publishCloud({ event: 'state', payload: this.currentState });
        }, 120);
      }
      return;
    }

    // Remote action from Phone (Replay/ACK), Secondary Display (Replay/ACK), or Camera!
    if (msg.event === 'action' && msg.endpoint) {
      if (this.isController) {
        this.handleLocalEngineAction(msg.endpoint, msg.body || {});
      }
      return;
    }

    // Explicit room takeover by another /admin controller
    if (msg.event === 'controller_takeover') {
      if (this.isController) {
        if (msg.sentAt && msg.sentAt < this.controllerMountedAt - 2000) return;
        this.emit('conflict', {
          otherSenderId: msg.senderId,
          roomId: this.roomId,
          reason: 'taken_over'
        });
      } else if (msg.payload?.state) {
        this.hasReceivedLiveState = true;
        this.currentState = msg.payload.state;
        this.emit('state', msg.payload.state);
      }
      return;
    }

    // Detect if a genuine second /admin controller is active right now in the same room!
    // Ignore stale cached messages from before this tab opened (ntfy ?since=10s) and ignore non-controllers.
    if (this.isController && (msg.event === 'state' || msg.event === 'bundle')) {
      if (msg.fromController === false) return;
      if (msg.sentAt && msg.sentAt < this.controllerMountedAt - 2000) return;
      this.emit('conflict', {
        otherSenderId: msg.senderId,
        roomId: this.roomId,
        reason: 'active_peer'
      });
      return; // Do NOT let another /admin overwrite our authoritative controller state!
    }

    if (msg.event === 'bundle' && msg.payload) {
      const { state, feedback, overnight, prompt } = msg.payload;
      if (state) {
        this.hasReceivedLiveState = true;
        this.currentState = state;
        // Displays NEVER overwrite controller localStorage!
        this.emit('state', state);
      }
      if (feedback) this.emit('feedback', feedback);
      if (overnight) this.emit('overnight', overnight);
      if (prompt) this.emit('prompt', prompt);
      return;
    }

    if (msg.event === 'state' && msg.payload) {
      this.hasReceivedLiveState = true;
      this.currentState = msg.payload;
      this.emit('state', msg.payload);
      return;
    }

    if (['prompt', 'feedback', 'overnight'].includes(msg.event)) {
      this.emit(msg.event, msg.payload);
    }
  }

  clearStaticTimers() {
    this.staticTimers.forEach((id) => clearTimeout(id));
    this.staticTimers = [];
  }

  updateLocalOnly(st) {
    st.serverNow = Date.now();
    st.logsCount = (st.logs || []).length;
    this.currentState = st;
    saveStaticState(st, this.isController);
    this.emit('state', st);
  }

  broadcastBundle(st, extras = {}) {
    st.serverNow = Date.now();
    st.logsCount = (st.logs || []).length;
    this.currentState = st;
    saveStaticState(st, this.isController);
    this.emit('state', st);
    if (extras.feedback) this.emit('feedback', extras.feedback);
    if (extras.overnight) this.emit('overnight', extras.overnight);
    if (extras.prompt) this.emit('prompt', extras.prompt);
    if (this.isController) {
      this.publishCloud({ event: 'bundle', payload: { state: st, ...extras } });
    }
  }

  broadcastCloud(event, payload) {
    if (event === 'state') {
      this.broadcastBundle(payload);
      return;
    }
    this.emit(event, payload);
    if (this.isController) {
      this.publishCloud({ event, payload });
    }
  }

  // ===================== UNIFIED ACTIONS =====================

  async post(endpoint, body = {}, { localDirect = false } = {}) {
    if (this.mode === 'hub') {
      const res = await fetch(`${this.hubBase}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      return res.json();
    }

    // In Cloud Mode:
    // - Controller (/admin) executes engine & broadcasts to the Cloud Room.
    // - Standalone localDirect preview (?demo=1 on phone) executes locally ONLY (never broadcasts to Cloud Room!).
    // - Displays (/plant, /prompt, /camera) forward Replay/ACK/Cube actions to /admin over the Cloud Room!
    if (this.isController || localDirect) {
      return this.handleLocalEngineAction(endpoint, body);
    }
    await this.publishCloud({ event: 'action', endpoint, body });
    return { ok: true, relayed: true };
  }

  downloadCsv({ sessionId = null, filename = null, logsOverride = null } = {}) {
    const sourceLogs = Array.isArray(logsOverride)
      ? logsOverride
      : Array.isArray(this.currentState?.logs) && this.currentState.logs.length > 0
        ? this.currentState.logs
        : loadStaticState(this.isController).logs || [];

    const filtered = sessionId ? sourceLogs.filter((row) => row.sessionId === sessionId) : sourceLogs;
    const rows = filtered.length > 0 ? filtered : sourceLogs;

    if (rows.length === 0 && this.mode === 'hub' && !sessionId) {
      window.location.href = `${this.hubBase}/api/logs.csv`;
      return { filename: 'houseplant_lab_logs.csv', count: 0 };
    }

    const csv = '\uFEFF' + logsToCsv(rows);
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
    const finalName = filename || `houseplant_lab_all_logs_${stamp}.csv`;

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { filename: finalName, count: rows.length };
  }

  handleLocalEngineAction(endpoint, body) {
    const st = this.currentState || loadStaticState(this.isController);
    if (!Array.isArray(st.logs)) st.logs = [];

    const goToDay = (index) => {
      this.clearStaticTimers();
      const { prompt } = activateDay(st, index);
      this.broadcastBundle(st, prompt ? { prompt } : {});
    };

    const clearBox = () => {
      const hadCubes = (st.boxInventory?.cubesOnBox || []).length > 0;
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
        this.broadcastBundle(st, {
          overnight: {
            fromDay,
            toDay,
            nextStage: nextSpec ? nextSpec.growthStage : st.plant.growthStage + 1
          }
        });
        this.staticTimers.push(setTimeout(() => goToDay(nextIndex), 2200));
        return { ok: true, advancedToOvernight: true };
      }
      if (hadCubes) {
        this.updateLocalOnly(st);
      }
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
      if (st.activePrompt && st.status !== 'completed') {
        if (st.dayTiming && !st.dayTiming.completed && !st.activePrompt.isNightClear) {
          st.dayTiming.replayCount += 1;
        }
        st.activePrompt = { ...st.activePrompt, nonce: Date.now(), isReplay: true };
        this.broadcastBundle(st, { prompt: st.activePrompt });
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
      this.broadcastCloud('state', st);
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
      this.broadcastCloud('state', st);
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
          this.updateLocalOnly(st);
        } else if (body.type === 'end' && !st.dayTiming.promptEndTs) {
          st.dayTiming.promptEndTs = now;
          this.updateLocalOnly(st);
        }
      }
      return { ok: true };
    }

    if (endpoint === '/api/log/flag-sensor-error') {
      const idx = typeof body.logIndex === 'number' ? body.logIndex : st.logs.length - 1;
      if (st.logs[idx]) {
        st.logs[idx].sensorError = !st.logs[idx].sensorError;
        this.updateLocalOnly(st);
      }
      return { ok: true };
    }

    if (endpoint === '/api/logs/clear') {
      st.logs = [];
      this.updateLocalOnly(st);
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
      this.broadcastBundle(st, res.feedback ? { feedback: res.feedback } : {});

      if (res.dayCompleted) {
        if (res.requireNightClearAfter) {
          this.staticTimers.push(
            setTimeout(() => {
              const { prompt } = enterNightClear(st, res.nextIndex);
              this.broadcastBundle(st, prompt ? { prompt } : {});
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
