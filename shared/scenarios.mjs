/**
 * DT2140 Houseplant Lab — Unified Multi-Cube Recipe Scenarios & Matched Prompt Bank
 * Aligned with Group 12 Google Doc Tab 2 ("prompt& logic") + Experimental Rigor Upgrades.
 *
 * Unified Resource Naming (6 Physical Cubes Total — 2 of each):
 *   ID 0 -> water     (Blue Cube #1)
 *   ID 1 -> water     (Blue Cube #2)
 *   ID 2 -> light     (Yellow Cube #1)
 *   ID 3 -> light     (Yellow Cube #2)
 *   ID 4 -> nutrients (Brown Cube #1)
 *   ID 5 -> nutrients (Brown Cube #2)
 *
 * Daily Multi-Cube Recipe Loop:
 *   - Each Day presents ONE composite prompt asking for 1–4 cubes (e.g., 2 Nutrients + 2 Water).
 *   - Placing a needed cube triggers immediate tactile particle + non-speech sonification feedback.
 *   - Placing a wrong/excess cube increments `wrongPlacements`, shakes gently, and logs the error.
 *   - Once the exact daily recipe is satisfied, Mr. Basil transitions to Nighttime (starry sky)
 *     and asks the player to remove all cubes from the box (auto-detected via `/api/box/cleared`
 *     or confirmed in `/admin`), preventing leftover cubes from mis-triggering the next day.
 */

export const MAX_CUBES_PER_RESOURCE = 2;

export const RESOURCE_ALIAS = {
  water: 'water',
  light: 'light',
  sunlight: 'light',
  nutrients: 'nutrients',
  fertilizer: 'nutrients'
};

export function normalizeResource(res) {
  return RESOURCE_ALIAS[String(res || '').toLowerCase()] || null;
}

export const MARKER_ID_MAP = {
  0: { resource: 'water', copy: 1, label: 'Water #1 (Blue)' },
  1: { resource: 'water', copy: 2, label: 'Water #2 (Blue)' },
  2: { resource: 'light', copy: 1, label: 'Light #1 (Yellow)' },
  3: { resource: 'light', copy: 2, label: 'Light #2 (Yellow)' },
  4: { resource: 'nutrients', copy: 1, label: 'Nutrients #1 (Brown)' },
  5: { resource: 'nutrients', copy: 2, label: 'Nutrients #2 (Brown)' }
};

export const GROWTH_STAGES = [
  {
    stage: 0,
    day: 1,
    name: 'Seedling',
    visualLabel: 'A seed',
    subtitle: 'Seed nestled in fresh soil'
  },
  {
    stage: 1,
    day: 2,
    name: 'Sprouting',
    visualLabel: 'A small sprout',
    subtitle: 'First tender sprout emerging'
  },
  {
    stage: 2,
    day: 3,
    name: 'Leafy',
    visualLabel: 'A few young leaves',
    subtitle: 'Fresh cupped young basil leaves'
  },
  {
    stage: 3,
    day: 4,
    name: 'Bushy',
    visualLabel: 'Several developed leaves',
    subtitle: 'Full branching basil stems'
  },
  {
    stage: 4,
    day: 5,
    name: 'Mature',
    visualLabel: 'A fully grown, leafy basil plant',
    subtitle: 'Thriving harvest-ready basil'
  }
];

export const NIGHT_CLEAR_PROMPT = 'Nighttime! Please remove all cubes from the box so I can grow overnight.';

export const FINAL_PROMPT =
  "We've reached the end of our growing journey! Thank you for taking care of me. Remember, healthy plants need the right balance of water, light, and nutrients. More isn't always better!";

export const WRONG_FEEDBACK_PROMPTS = {
  water: 'Oops, I do not need extra water right now! Please remove that water cube.',
  light: 'Oops, I have enough light right now! Please remove that light cube.',
  nutrients: 'Oops, I do not need extra nutrients right now! Please remove that nutrient cube.'
};

export const SCENARIOS = {
  /**
   * Main 5-Day Study Script (Verbatim from Group 12 Google Doc Tab 2)
   * Total cubes across 5 days: 13 cubes (6 Water, 4 Light, 3 Nutrients) — loads: 4, 1, 2, 3, 3.
   */
  study_5day_main: {
    id: 'study_5day_main',
    name: '5-Day Main Study (Tab 2 Script · 13 Cubes)',
    description:
      'Official Group 12 5-day multi-cube recipe script (Day 1 Seed → Day 5 Mature). Healthy stage visuals only; no deficiency spoilers.',
    totalDays: 5,
    days: [
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        stageLabel: 'Day 1 — Seedling',
        learningObjective: 'Soil preparation',
        required: { water: 2, light: 0, nutrients: 2 },
        promptId: 'main_d1_seedling',
        text: "Good morning! I'm Mr. Basil, and this is my new home! I need nutrient-rich soil for my roots and enough water to keep the soil moist. Please give me two nutrient cubes and two water cubes.",
        requireNightClearAfter: true
      },
      {
        trialId: 2,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        stageLabel: 'Day 2 — Sprouting',
        learningObjective: 'Watering frequency and amount',
        required: { water: 1, light: 0, nutrients: 0 },
        promptId: 'main_d2_sprouting',
        text: "Look! I'm starting to grow! My soil is a little dry this morning, but too much water can harm my roots. Please give me one water cube.",
        requireNightClearAfter: true
      },
      {
        trialId: 3,
        day: 3,
        timeOfDay: 'afternoon',
        growthStage: 2,
        stageLabel: 'Day 3 — Leafy',
        learningObjective: 'Supplemental lighting',
        required: { water: 0, light: 2, nutrients: 0 },
        promptId: 'main_d3_leafy',
        text: "Look at my new leaves! My soil is still moist, but I haven't received enough light today. Light helps me produce energy and grow healthy leaves. Please give me two light cubes.",
        requireNightClearAfter: true
      },
      {
        trialId: 4,
        day: 4,
        timeOfDay: 'afternoon',
        growthStage: 3,
        stageLabel: 'Day 4 — Bushy',
        learningObjective: 'Resource balance',
        required: { water: 2, light: 1, nutrients: 0 },
        promptId: 'main_d4_bushy',
        text: "I'm getting bigger! My soil has become quite dry, and I could use some extra light. Please give me two water cubes and one light cube. I still have enough nutrients.",
        requireNightClearAfter: true
      },
      {
        trialId: 5,
        day: 5,
        timeOfDay: 'morning',
        growthStage: 4,
        stageLabel: 'Day 5 — Mature',
        learningObjective: 'Daily plant-care routine',
        required: { water: 1, light: 1, nutrients: 1 },
        promptId: 'main_d5_mature',
        text: "Look how much I've grown! My soil is slightly dry, I need a little extra light, and my nutrients are running low. Please give me one cube of each resource.",
        requireNightClearAfter: false
      }
    ],
    finale: {
      day: 5,
      timeOfDay: 'afternoon',
      growthStage: 4,
      text: FINAL_PROMPT
    }
  },

  /**
   * Optional Parallel Isomorphic Set B (Exact same {4, 1, 2, 3, 3} = 13 cube difficulty loads!)
   * Available if the group decides to run 2x2 Latin-square counterbalancing to avoid memorization carryover.
   */
  study_5day_setB: {
    id: 'study_5day_setB',
    name: '5-Day Study — Optional Parallel Set B (Isomorphic · 13 Cubes)',
    description:
      'Exact same difficulty load (4, 1, 2, 3, 3 cubes = 13 total) and similar word length as Main Script, with varied resource combinations.',
    totalDays: 5,
    days: [
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        stageLabel: 'Day 1 — Seedling',
        learningObjective: 'Soil & warmth preparation',
        required: { water: 2, light: 2, nutrients: 0 },
        promptId: 'setB_d1_seedling',
        text: "Good morning! I'm Mr. Basil, starting in my new pot! I need moist soil to wake up and bright warmth to sprout. Please give me two water cubes and two light cubes.",
        requireNightClearAfter: true
      },
      {
        trialId: 2,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        stageLabel: 'Day 2 — Sprouting',
        learningObjective: 'Gentle early feeding',
        required: { water: 0, light: 0, nutrients: 1 },
        promptId: 'setB_d2_sprouting',
        text: "Look! My tiny sprout is here! My soil moisture and light are good, and a tiny nutrient boost will help my roots. Please give me one nutrient cube.",
        requireNightClearAfter: true
      },
      {
        trialId: 3,
        day: 3,
        timeOfDay: 'afternoon',
        growthStage: 2,
        stageLabel: 'Day 3 — Leafy',
        learningObjective: 'Consistent hydration for new leaves',
        required: { water: 2, light: 0, nutrients: 0 },
        promptId: 'setB_d3_leafy',
        text: "Look at my fresh young leaves! I have plenty of light today, but my soil dried out quickly while growing. Please give me two water cubes.",
        requireNightClearAfter: true
      },
      {
        trialId: 4,
        day: 4,
        timeOfDay: 'afternoon',
        growthStage: 3,
        stageLabel: 'Day 4 — Bushy',
        learningObjective: 'Balancing light and nutrients',
        required: { water: 0, light: 2, nutrients: 1 },
        promptId: 'setB_d4_bushy',
        text: "I'm getting much bushier! My soil is still nicely damp, so I need bright light and a gentle soil boost. Please give me two light cubes and one nutrient cube.",
        requireNightClearAfter: true
      },
      {
        trialId: 5,
        day: 5,
        timeOfDay: 'morning',
        growthStage: 4,
        stageLabel: 'Day 5 — Mature',
        learningObjective: 'Daily plant-care routine',
        required: { water: 1, light: 1, nutrients: 1 },
        promptId: 'setB_d5_mature',
        text: "Look how lush I've become! To keep my mature leaves thriving, I need a balanced mix today. Please give me one cube of each resource.",
        requireNightClearAfter: false
      }
    ],
    finale: {
      day: 5,
      timeOfDay: 'afternoon',
      growthStage: 4,
      text: FINAL_PROMPT
    }
  },

  /**
   * 2-Day Quick MVP (~1.5 min, uses exact Day 1 & Day 2 from Tab 2!)
   */
  mvp_2day: {
    id: 'mvp_2day',
    name: '2-Day Quick MVP (Day 1 + Day 2 · 5 Cubes)',
    description: 'Fast integration test using Day 1 (2 Nutrients + 2 Water) → Night Clear → Day 2 (1 Water).',
    totalDays: 2,
    days: [
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        stageLabel: 'Day 1 — Seedling',
        learningObjective: 'Soil preparation',
        required: { water: 2, light: 0, nutrients: 2 },
        promptId: 'main_d1_seedling',
        text: "Good morning! I'm Mr. Basil, and this is my new home! I need nutrient-rich soil for my roots and enough water to keep the soil moist. Please give me two nutrient cubes and two water cubes.",
        requireNightClearAfter: true
      },
      {
        trialId: 2,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        stageLabel: 'Day 2 — Sprouting',
        learningObjective: 'Watering frequency and amount',
        required: { water: 1, light: 0, nutrients: 0 },
        promptId: 'main_d2_sprouting',
        text: "Look! I'm starting to grow! My soil is a little dry this morning, but too much water can harm my roots. Please give me one water cube.",
        requireNightClearAfter: false
      }
    ],
    finale: {
      day: 2,
      timeOfDay: 'afternoon',
      growthStage: 2,
      text: FINAL_PROMPT
    }
  }
};
