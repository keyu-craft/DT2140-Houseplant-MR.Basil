/**
 * Shared Pure Game & Telemetry Engine (used identically by Node server.mjs & Vercel static syncClient.js)
 * Implements Group 12's Multi-Cube Daily Recipe Logic:
 * - Unified naming: water / light / nutrients (accepts sunlight / fertilizer aliases)
 * - Healthy 5-stage progression (Seed → Sprout → Leafy → Bushy → Mature) — zero deficiency spoilers
 * - Multi-cube progress tracking per day (e.g. 2 Nutrients + 2 Water)
 * - Comprehensive telemetry: firstPlacementCorrect, wrongPlacements, replayCount, rtFirstMs, rtCompleteMs, rtPostAudioMs, sensorError
 */

import {
  SCENARIOS,
  WRONG_FEEDBACK_PROMPTS,
  NIGHT_CLEAR_PROMPTS,
  MAX_CUBES_PER_RESOURCE,
  normalizeResource
} from './scenarios.mjs';

export function freshBoxInventory() {
  return {
    cubesOnBox: [],
    remaining: {
      water: MAX_CUBES_PER_RESOURCE,
      light: MAX_CUBES_PER_RESOURCE,
      nutrients: MAX_CUBES_PER_RESOURCE
    }
  };
}

export function formatRecipe(req) {
  if (!req) return '';
  const parts = [];
  if (req.water) parts.push(`${req.water}W`);
  if (req.light) parts.push(`${req.light}L`);
  if (req.nutrients) parts.push(`${req.nutrients}N`);
  return parts.join('+') || '0';
}

export function createInitialState(sessionId = 'DEMO_001') {
  const defaultSc = SCENARIOS.study_5day_main;
  return {
    sessionId,
    participantId: 'P01',
    scenarioId: defaultSc.id,
    scenarioName: defaultSc.name,
    condition: 'spoken', // 'spoken' | 'written'
    status: 'idle', // 'idle' | 'active' | 'awaiting_clear' | 'overnight' | 'completed'
    dayIndex: -1,
    totalDaysCount: defaultSc.days.length,
    pendingNextIndex: null,
    plant: {
      day: 1,
      totalDays: defaultSc.totalDays,
      timeOfDay: 'morning',
      growthStage: 0,
      visualNeed: 'healthy', // Strictly healthy during study rounds!
      isOvernight: false
    },
    recipe: null, // { required: {water,light,nutrients}, collected: {water,light,nutrients} }
    boxInventory: freshBoxInventory(),
    activePrompt: null,
    lastFeedback: null,
    dayTiming: null,
    logsCount: 0,
    logs: [],
    serverNow: Date.now()
  };
}

export function getScenario(state) {
  return SCENARIOS[state.scenarioId] || SCENARIOS.study_5day_main;
}

export function getCurrentDaySpec(state) {
  const sc = getScenario(state);
  if (state.dayIndex < 0 || state.dayIndex >= sc.days.length) return null;
  return sc.days[state.dayIndex];
}

export function activateDay(state, index) {
  const sc = getScenario(state);
  state.scenarioName = sc.name;
  state.totalDaysCount = sc.days.length;
  state.pendingNextIndex = null;

  if (index >= sc.days.length) {
    state.status = 'completed';
    state.dayIndex = sc.days.length;
    state.recipe = null;
    state.dayTiming = null;
    state.plant = {
      day: sc.finale.day,
      totalDays: sc.totalDays,
      timeOfDay: sc.finale.timeOfDay,
      growthStage: sc.finale.growthStage,
      visualNeed: 'healthy',
      isOvernight: false
    };
    state.activePrompt = {
      trialId: 'finale',
      promptId: sc.finale.promptId || `${sc.id}_finale`,
      text: sc.finale.text,
      condition: state.condition,
      isFinale: true,
      isNightClear: false,
      nonce: Date.now()
    };
    return { prompt: state.activePrompt };
  }

  const daySpec = sc.days[index];
  if (daySpec.conditionOverride) {
    state.condition = daySpec.conditionOverride;
  }
  const isNewDay = index === 0 || daySpec.day !== state.plant.day;
  state.status = 'active';
  state.dayIndex = index;
  // Keep placed cubes on the transparent box across Morning -> Afternoon -> Evening of the SAME day!
  if (isNewDay) {
    state.boxInventory = freshBoxInventory();
  }
  state.plant = {
    day: daySpec.day,
    totalDays: sc.totalDays,
    timeOfDay: daySpec.timeOfDay,
    growthStage: daySpec.growthStage,
    visualNeed: 'healthy',
    isOvernight: false
  };
  state.recipe = {
    required: { ...daySpec.required },
    collected: { water: 0, light: 0, nutrients: 0 }
  };
  state.activePrompt = {
    trialId: daySpec.trialId,
    day: daySpec.day,
    timeOfDay: daySpec.timeOfDay,
    stageLabel: daySpec.stageLabel,
    promptId: daySpec.promptId,
    text: daySpec.text,
    learningObjective: daySpec.learningObjective,
    required: { ...daySpec.required },
    condition: state.condition,
    isFinale: false,
    isNightClear: false,
    nonce: Date.now()
  };
  state.dayTiming = {
    trialId: daySpec.trialId,
    day: daySpec.day,
    timeOfDay: daySpec.timeOfDay,
    stageLabel: daySpec.stageLabel,
    promptId: daySpec.promptId,
    requiredRecipe: formatRecipe(daySpec.required),
    dispatchedTs: Date.now(),
    promptOnsetTs: null,
    promptEndTs: null,
    firstCubeTs: null,
    firstPlacedResource: null,
    firstPlacementCorrect: null,
    totalPlacements: 0,
    wrongPlacements: 0,
    replayCount: 0,
    completed: false
  };

  return { prompt: state.activePrompt };
}

export function enterNightClear(state, nextIndex) {
  const sc = getScenario(state);
  const nextDaySpec = sc.days[nextIndex];
  const nightPromptObj =
    (sc.nightClearPrompts && sc.nightClearPrompts[state.plant.day]) ||
    NIGHT_CLEAR_PROMPTS[state.plant.day] ||
    NIGHT_CLEAR_PROMPTS[1];
  state.status = 'awaiting_clear';
  state.pendingNextIndex = nextIndex;
  state.plant.timeOfDay = 'evening';
  state.plant.isOvernight = true;
  state.plant.visualNeed = 'healthy';

  state.activePrompt = {
    trialId: `night_clear_d${state.plant.day}`,
    promptId: nightPromptObj.promptId,
    text: nightPromptObj.text,
    condition: state.condition,
    isNightClear: true,
    isFinale: false,
    fromDay: state.plant.day,
    toDay: nextDaySpec ? nextDaySpec.day : state.plant.day + 1,
    nonce: Date.now()
  };
  return { prompt: state.activePrompt };
}

export function processCubePlacement(state, rawResource, source = 'sensor', markerId = null) {
  const resource = normalizeResource(rawResource);
  if (!resource) {
    return { ok: false, error: `Invalid resource: ${rawResource}` };
  }

  const now = Date.now();

  if (state.status === 'awaiting_clear' || state.status === 'overnight') {
    return {
      ok: true,
      ignored: true,
      reason: 'Nighttime active — please remove all cubes from the transparent box.'
    };
  }

  if (state.status === 'completed') {
    return {
      ok: true,
      ignored: true,
      reason: 'Experience is complete — click Reset or Start Round for the next session.'
    };
  }

  const daySpec = getCurrentDaySpec(state);
  const sonificationMap = {
    water: 'water_success',
    light: 'sun_success',
    nutrients: 'fert_success'
  };

  // Sandbox / Preview mode when idle or already completed
  if (state.status !== 'active' || !daySpec || !state.recipe || !state.dayTiming || state.dayTiming.completed) {
    if (state.boxInventory.remaining[resource] > 0) state.boxInventory.remaining[resource] -= 1;
    state.boxInventory.cubesOnBox.push({ resource, markerId, placedAt: now });
    const fb = {
      resource,
      isCorrect: true,
      sonification: sonificationMap[resource],
      leveledUp: false,
      nonce: now
    };
    state.lastFeedback = fb;
    return { ok: true, mode: 'sandbox', feedback: fb };
  }

  const timing = state.dayTiming;
  const { required, collected } = state.recipe;
  const onsetTs = timing.promptOnsetTs || timing.dispatchedTs;

  timing.totalPlacements += 1;
  const isCorrectCube = collected[resource] < required[resource];

  if (timing.totalPlacements === 1) {
    timing.firstCubeTs = now;
    timing.firstPlacedResource = resource;
    timing.firstPlacementCorrect = isCorrectCube;
  }

  if (!isCorrectCube) {
    timing.wrongPlacements += 1;
    const wrongObj = WRONG_FEEDBACK_PROMPTS[resource] || {
      promptId: null,
      text: 'Oops, try another resource cube!'
    };
    const fb = {
      trialId: daySpec.trialId,
      resource,
      isCorrect: false,
      sonification: 'wrong_gentle',
      wrongPromptId: wrongObj.promptId,
      wrongPromptText: wrongObj.text,
      condition: state.condition,
      leveledUp: false,
      nonce: now
    };
    state.lastFeedback = fb;

    // Record wrong attempt immediately as an error event row
    const errRow = {
      logIndex: state.logs.length,
      rowType: 'wrong_attempt',
      timestampIso: new Date(now).toISOString(),
      participantId: state.participantId,
      sessionId: state.sessionId,
      scenarioId: state.scenarioId,
      condition: state.condition,
      day: daySpec.day,
      stageLabel: daySpec.stageLabel,
      promptId: daySpec.promptId,
      requiredRecipe: timing.requiredRecipe,
      placedResource: resource,
      markerId,
      firstPlacementCorrect: timing.firstPlacementCorrect,
      wrongPlacements: timing.wrongPlacements,
      replayCount: timing.replayCount,
      promptOnsetTs: onsetTs,
      promptEndTs: timing.promptEndTs,
      firstCubeTs: timing.firstCubeTs,
      completedTs: null,
      rtFirstMs: Math.max(0, timing.firstCubeTs - onsetTs),
      rtCompleteMs: null,
      rtPostAudioMs: timing.promptEndTs ? now - timing.promptEndTs : null,
      inputSource: source,
      sensorError: false
    };
    state.logs.push(errRow);

    return { ok: true, isCorrect: false, feedback: fb, logEntry: errRow };
  }

  // Valid needed cube!
  collected[resource] += 1;
  if (state.boxInventory.remaining[resource] > 0) {
    state.boxInventory.remaining[resource] -= 1;
  }
  state.boxInventory.cubesOnBox.push({ resource, markerId, placedAt: now });

  const allSatisfied =
    collected.water === required.water &&
    collected.light === required.light &&
    collected.nutrients === required.nutrients;

  const fb = {
    trialId: daySpec.trialId,
    resource,
    isCorrect: true,
    dayCompleted: allSatisfied,
    sonification: sonificationMap[resource],
    leveledUp: allSatisfied,
    collected: { ...collected },
    required: { ...required },
    nonce: now
  };
  state.lastFeedback = fb;

  if (!allSatisfied) {
    return { ok: true, isCorrect: true, dayCompleted: false, feedback: fb };
  }

  // Day's full multi-cube recipe satisfied!
  timing.completed = true;
  const rtFirstMs = Math.max(0, timing.firstCubeTs - onsetTs);
  const rtCompleteMs = Math.max(0, now - onsetTs);
  const rtPostAudioMs = timing.promptEndTs ? timing.firstCubeTs - timing.promptEndTs : null;

  const summaryRow = {
    logIndex: state.logs.length,
    rowType: 'day_complete',
    timestampIso: new Date(now).toISOString(),
    participantId: state.participantId,
    sessionId: state.sessionId,
    scenarioId: state.scenarioId,
    condition: state.condition,
    day: daySpec.day,
    stageLabel: daySpec.stageLabel,
    promptId: daySpec.promptId,
    requiredRecipe: timing.requiredRecipe,
    placedResource: formatRecipe(collected),
    markerId,
    firstPlacementCorrect: timing.firstPlacementCorrect,
    wrongPlacements: timing.wrongPlacements,
    replayCount: timing.replayCount,
    promptOnsetTs: onsetTs,
    promptEndTs: timing.promptEndTs,
    firstCubeTs: timing.firstCubeTs,
    completedTs: now,
    rtFirstMs,
    rtCompleteMs,
    rtPostAudioMs,
    inputSource: source,
    sensorError: false
  };
  state.logs.push(summaryRow);

  return {
    ok: true,
    isCorrect: true,
    dayCompleted: true,
    requireNightClearAfter: Boolean(daySpec.requireNightClearAfter),
    nextIndex: state.dayIndex + 1,
    feedback: fb,
    logEntry: summaryRow
  };
}

export function logsToCsv(logs) {
  const headers = [
    'logIndex',
    'rowType',
    'timestampIso',
    'participantId',
    'sessionId',
    'scenarioId',
    'condition',
    'day',
    'stageLabel',
    'promptId',
    'requiredRecipe',
    'placedResource',
    'markerId',
    'firstPlacementCorrect',
    'wrongPlacements',
    'replayCount',
    'promptOnsetTs',
    'promptEndTs',
    'firstCubeTs',
    'completedTs',
    'rtFirstMs',
    'rtCompleteMs',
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
