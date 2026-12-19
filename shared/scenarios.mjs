/**
 * DT2140 Houseplant Lab — Botanically Authentic 5-Day × Time-of-Day Logic (v3 Anti-Skim Prompts)
 *
 * Key UX & Experimental Refinements (v3):
 * 1. Natural Integrated Prompts (NO mechanical "Please give me X cube(s)" suffix!):
 *    Resource needs and dose cues (single/light vs. double/strong boost) are woven naturally
 *    at varying positions inside each sentence so Written-condition participants actually read
 *    the educational content rather than skimming the last 5 words.
 * 2. Authentic Genovese Sweet Basil clay visuals (cupped quilted leaves, multi-stem bushy
 *    culinary dome on Day 5, NO flowers!).
 * 3. Warm, calm, natural conversational voice growth arc (no theatrical cartoon exaggeration).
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
  { stage: 0, day: 1, name: 'Seed', visualLabel: 'A seed in fresh soil' },
  { stage: 1, day: 2, name: 'Sprout', visualLabel: 'A small sprout with baby cotyledons' },
  { stage: 2, day: 3, name: 'Leafy', visualLabel: 'First cupped sweet-basil true leaves' },
  { stage: 3, day: 4, name: 'Bushy', visualLabel: 'Branching sweet-basil stems' },
  { stage: 4, day: 5, name: 'Mature', visualLabel: 'Lush culinary sweet-basil mound (no flowers)' }
];

export const NIGHT_CLEAR_PROMPTS = {
  1: {
    promptId: 'night_clear_d1',
    text: 'Nighttime has arrived. Please clear everything off the box so I can rest and sprout overnight.'
  },
  2: {
    promptId: 'night_clear_d2',
    text: 'Time to rest for the night. Please clear the box so I can grow new leaves by morning.'
  },
  3: {
    promptId: 'night_clear_d3',
    text: 'It is getting dark now. Please clear everything off the box so my stems can branch out overnight.'
  },
  4: {
    promptId: 'night_clear_d4',
    text: 'Night has fallen. Please clear the box for my final night of growth.'
  }
};

export const FINAL_PROMPT = {
  promptId: 'finale_mature',
  text: "We've reached the end of our growing journey! Thank you for taking care of me. Remember: morning watering, plenty of daily light, and gentle nutrients only when growing—more isn't always better."
};

export const WRONG_FEEDBACK_PROMPTS = {
  water: {
    promptId: 'wrong_water',
    text: 'Hmm, I do not need extra water right now—too much moisture can harm my roots.'
  },
  light: {
    promptId: 'wrong_light',
    text: 'I already have enough light right now—check what else I might need instead.'
  },
  nutrients: {
    promptId: 'wrong_nutrients',
    text: 'Easy on the nutrients—my soil has plenty right now, so let us skip that.'
  }
};

const FULL_5DAY_STEPS = [
  // --- DAY 1: SEED (2 moments -> Daily Total: 1W, 1L · 0 Nutrients) ---
  {
    trialId: 1,
    day: 1,
    timeOfDay: 'morning',
    growthStage: 0,
    stageLabel: 'Day 1 — Seed',
    learningObjective: "Damp (not soggy) soil for germination; don't fertilize seeds",
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'd1_morning_water',
    text: "Good morning! I'm Mr. Basil, just planted in my new pot. Could you gently moisten my soil with a bit of water? Since I'm still a seed, I don't need any nutrients yet.",
    requireNightClearAfter: false
  },
  {
    trialId: 2,
    day: 1,
    timeOfDay: 'afternoon',
    growthStage: 0,
    stageLabel: 'Day 1 — Seed',
    learningObjective: 'Gentle warmth & light support sprouting',
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'd1_afternoon_light',
    text: 'The afternoon is here, and a little gentle light right now will help my seed warm up and wake up inside the soil.',
    requireNightClearAfter: true
  },

  // --- DAY 2: SPROUT (2 moments -> Daily Total: 1W, 2L · 0 Nutrients) ---
  {
    trialId: 3,
    day: 2,
    timeOfDay: 'morning',
    growthStage: 1,
    stageLabel: 'Day 2 — Sprout',
    learningObjective: 'Morning watering prevents overnight root rot',
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'd2_morning_water',
    text: 'Look, I sprouted! A small drink of water this morning will keep my baby roots fresh without leaving the soil soggy overnight.',
    requireNightClearAfter: false
  },
  {
    trialId: 4,
    day: 2,
    timeOfDay: 'afternoon',
    growthStage: 1,
    stageLabel: 'Day 2 — Sprout',
    learningObjective: 'Newly sprouted basil needs 6–8h bright direct light',
    required: { water: 0, light: 2, nutrients: 0 },
    promptId: 'd2_afternoon_light',
    text: 'Now that my sprout is out, I need a double boost of bright light this afternoon so my stem grows sturdy instead of stretching tall and weak.',
    requireNightClearAfter: true
  },

  // --- DAY 3: LEAFY (3 moments -> Daily Total: 2W, 1L, 1N · First light feeding!) ---
  {
    trialId: 5,
    day: 3,
    timeOfDay: 'morning',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'Start light nutrients only after true leaves appear',
    required: { water: 1, light: 0, nutrients: 1 },
    promptId: 'd3_morning_water_nutrients',
    text: "My first true leaves are opening! Along with a gentle morning drink of water, I'm finally ready for a mild touch of nutrients to support my new growth.",
    requireNightClearAfter: false
  },
  {
    trialId: 6,
    day: 3,
    timeOfDay: 'afternoon',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'Light powers photosynthesis & leaf expansion',
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'd3_afternoon_light',
    text: 'Some bright afternoon light right now will help me turn that morning meal into rich, healthy green leaves.',
    requireNightClearAfter: false
  },
  {
    trialId: 7,
    day: 3,
    timeOfDay: 'evening',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'More leaves = faster drying; water soil base, not leaves',
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'd3_evening_water',
    text: 'Growing new leaves makes me drink faster—my top soil feels dry again, so a little more water at my roots will keep me comfortable before night.',
    requireNightClearAfter: true
  },

  // --- DAY 4: BUSHY (2 combo moments -> Daily Total: 2W, 2L · Skip nutrients today!) ---
  {
    trialId: 8,
    day: 4,
    timeOfDay: 'morning',
    growthStage: 3,
    stageLabel: 'Day 4 — Bushy',
    learningObjective: 'Daily morning routine (hydration + sun)',
    required: { water: 1, light: 1, nutrients: 0 },
    promptId: 'd4_morning_water_light',
    text: "I'm getting bushy now! To kick off the morning, I need some fresh water for my roots and a bit of bright light on my leaves.",
    requireNightClearAfter: false
  },
  {
    trialId: 9,
    day: 4,
    timeOfDay: 'afternoon',
    growthStage: 3,
    stageLabel: 'Day 4 — Bushy',
    learningObjective: "High transpiration in bushy basil; don't fertilize daily",
    required: { water: 1, light: 1, nutrients: 0 },
    promptId: 'd4_afternoon_light_water',
    text: "It's a warm afternoon—my wide canopy is working hard and needs another helping of light and water, though my soil still has plenty of nutrients for today.",
    requireNightClearAfter: true
  },

  // --- DAY 5: MATURE (2 moments -> Daily Total: 1W, 1L, 1N · Harvest ready!) ---
  {
    trialId: 10,
    day: 5,
    timeOfDay: 'morning',
    growthStage: 4,
    stageLabel: 'Day 5 — Mature',
    learningObjective: 'Periodic mild nutrients sustain mature potted basil',
    required: { water: 1, light: 0, nutrients: 1 },
    promptId: 'd5_morning_water_nutrients',
    text: 'Look how full I have grown! Potted basil thrives on occasional feeding, so fresh morning water together with a gentle dose of nutrients will keep my leaves lush.',
    requireNightClearAfter: false
  },
  {
    trialId: 11,
    day: 5,
    timeOfDay: 'afternoon',
    growthStage: 4,
    stageLabel: 'Day 5 — Mature',
    learningObjective: "Daily sun boosts basil's essential oils & flavor",
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'd5_afternoon_light',
    text: 'One more dose of bright afternoon light will fill my mature leaves with rich sweet aroma, ready for harvest.',
    requireNightClearAfter: false
  }
];

const FULL_5DAY_SET_B_STEPS = [
  // --- DAY 1: SEED (2 moments -> Daily Total: 1L, 1W · 0 Nutrients) ---
  {
    trialId: 1,
    day: 1,
    timeOfDay: 'morning',
    growthStage: 0,
    stageLabel: 'Day 1 — Seed',
    learningObjective: 'Gentle warmth & light support sprouting',
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'setb_d1_morning_light',
    text: "Good morning! I'm Mr. Basil, freshly planted in my pot. Some gentle morning light will help my seed warm up and wake up inside the soil.",
    requireNightClearAfter: false
  },
  {
    trialId: 2,
    day: 1,
    timeOfDay: 'afternoon',
    growthStage: 0,
    stageLabel: 'Day 1 — Seed',
    learningObjective: "Damp (not soggy) soil for germination; don't fertilize seeds",
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'setb_d1_afternoon_water',
    text: "Now that it's afternoon, could you gently moisten my soil with a bit of water? Since I'm still a seed, I don't need any nutrients yet.",
    requireNightClearAfter: true
  },

  // --- DAY 2: SPROUT (2 moments -> Daily Total: 2L, 1W · 0 Nutrients) ---
  {
    trialId: 3,
    day: 2,
    timeOfDay: 'morning',
    growthStage: 1,
    stageLabel: 'Day 2 — Sprout',
    learningObjective: 'Newly sprouted basil needs 6–8h bright direct light',
    required: { water: 0, light: 2, nutrients: 0 },
    promptId: 'setb_d2_morning_light2',
    text: 'Look, I sprouted! This morning I need a double boost of bright light so my tiny stem grows sturdy instead of stretching tall and weak.',
    requireNightClearAfter: false
  },
  {
    trialId: 4,
    day: 2,
    timeOfDay: 'afternoon',
    growthStage: 1,
    stageLabel: 'Day 2 — Sprout',
    learningObjective: 'Controlled watering prevents overnight root rot',
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'setb_d2_afternoon_water',
    text: 'A small drink of water this afternoon will keep my baby roots fresh without leaving the soil soggy before night.',
    requireNightClearAfter: true
  },

  // --- DAY 3: LEAFY (3 moments -> Daily Total: 1L, 2W, 1N · First mild feeding!) ---
  {
    trialId: 5,
    day: 3,
    timeOfDay: 'morning',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'Light powers photosynthesis & leaf expansion',
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'setb_d3_morning_light',
    text: 'My first true leaves are opening! Some bright morning light right now will wake up my new leaves and power my growth.',
    requireNightClearAfter: false
  },
  {
    trialId: 6,
    day: 3,
    timeOfDay: 'afternoon',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'Start mild nutrients only after true leaves appear',
    required: { water: 1, light: 0, nutrients: 1 },
    promptId: 'setb_d3_afternoon_water_nutrients',
    text: "Now that my true leaves are out, I'm finally ready for a mild touch of nutrients along with a gentle afternoon drink of water.",
    requireNightClearAfter: false
  },
  {
    trialId: 7,
    day: 3,
    timeOfDay: 'evening',
    growthStage: 2,
    stageLabel: 'Day 3 — Leafy',
    learningObjective: 'More leaves = faster drying; water soil base, not leaves',
    required: { water: 1, light: 0, nutrients: 0 },
    promptId: 'setb_d3_evening_water',
    text: 'Growing new leaves makes me drink faster—my top soil feels dry again, so a little more water at my roots will keep me comfortable before night.',
    requireNightClearAfter: true
  },

  // --- DAY 4: BUSHY (2 combo moments -> Daily Total: 2L, 2W · Skip nutrients today!) ---
  {
    trialId: 8,
    day: 4,
    timeOfDay: 'morning',
    growthStage: 3,
    stageLabel: 'Day 4 — Bushy',
    learningObjective: 'Daily morning routine (sun + hydration)',
    required: { water: 1, light: 1, nutrients: 0 },
    promptId: 'setb_d4_morning_light_water',
    text: "I'm getting bushy now! To start the morning, I'd love some bright light on my wide leaves and fresh water for my roots.",
    requireNightClearAfter: false
  },
  {
    trialId: 9,
    day: 4,
    timeOfDay: 'afternoon',
    growthStage: 3,
    stageLabel: 'Day 4 — Bushy',
    learningObjective: "High transpiration in bushy basil; don't fertilize daily",
    required: { water: 1, light: 1, nutrients: 0 },
    promptId: 'setb_d4_afternoon_water_light',
    text: "It's a warm afternoon—my fuller canopy needs another helping of water and light, though my soil still has plenty of nutrients for today.",
    requireNightClearAfter: true
  },

  // --- DAY 5: MATURE (2 moments -> Daily Total: 1L, 1W, 1N · Harvest ready!) ---
  {
    trialId: 10,
    day: 5,
    timeOfDay: 'morning',
    growthStage: 4,
    stageLabel: 'Day 5 — Mature',
    learningObjective: "Daily sun boosts basil's essential oils & flavor",
    required: { water: 0, light: 1, nutrients: 0 },
    promptId: 'setb_d5_morning_light',
    text: 'Look how full I have grown! A bright dose of morning light will fill my mature leaves with rich sweet aroma.',
    requireNightClearAfter: false
  },
  {
    trialId: 11,
    day: 5,
    timeOfDay: 'afternoon',
    growthStage: 4,
    stageLabel: 'Day 5 — Mature',
    learningObjective: 'Periodic mild nutrients sustain mature potted basil',
    required: { water: 1, light: 0, nutrients: 1 },
    promptId: 'setb_d5_afternoon_water_nutrients',
    text: 'Potted basil thrives on occasional feeding—fresh afternoon water together with a gentle dose of nutrients will keep my leaves lush and ready for harvest.',
    requireNightClearAfter: false
  }
];

const PRACTICE_2DAY_STEPS = [
  // Day 1: Spoken practice (neutral, zero basil-care spoilers)
  {
    trialId: 1,
    day: 1,
    timeOfDay: 'morning',
    growthStage: 0,
    stageLabel: 'Practice Day 1 — Spoken',
    learningObjective: 'Practice single cube placement (Water)',
    required: { water: 1, light: 0, nutrients: 0 },
    conditionOverride: 'spoken',
    promptId: 'prac_d1_morning_water',
    text: "Hi! This is our quick practice round. Let's start by giving me some water—place one blue water cube on the box.",
    requireNightClearAfter: false
  },
  {
    trialId: 2,
    day: 1,
    timeOfDay: 'afternoon',
    growthStage: 0,
    stageLabel: 'Practice Day 1 — Spoken',
    learningObjective: 'Practice Light cube & Replay button',
    required: { water: 0, light: 1, nutrients: 0 },
    conditionOverride: 'spoken',
    promptId: 'prac_d1_afternoon_light',
    text: 'Nice! Now let us try light—place one yellow light cube on the box. Remember, you can tap Replay anytime to hear me again.',
    requireNightClearAfter: true
  },
  // Day 2: Written practice (neutral, introduces Nutrients + one-by-one combo)
  {
    trialId: 3,
    day: 2,
    timeOfDay: 'morning',
    growthStage: 1,
    stageLabel: 'Practice Day 2 — Written',
    learningObjective: 'Practice Written display mode',
    required: { water: 1, light: 0, nutrients: 0 },
    conditionOverride: 'written',
    promptId: 'prac_d2_morning_water',
    text: 'Welcome to Day 2 of practice! Now we are trying the written screen. Place one blue water cube on the box.',
    requireNightClearAfter: false
  },
  {
    trialId: 4,
    day: 2,
    timeOfDay: 'afternoon',
    growthStage: 1,
    stageLabel: 'Practice Day 2 — Written',
    learningObjective: 'Practice placing 2 cubes one by one (Light + Nutrients)',
    required: { water: 0, light: 1, nutrients: 1 },
    conditionOverride: 'written',
    promptId: 'prac_d2_afternoon_combo',
    text: 'Last practice step! Try placing two cubes one by one: one yellow light cube and one brown nutrients cube.',
    requireNightClearAfter: false
  }
];

export const SCENARIOS = {
  study_5day_main: {
    id: 'study_5day_main',
    name: '5-Day Study — Set A (Round 1 · 11 Prompts / 16 Cubes)',
    description:
      'Set A (Botanical Time-of-Day: 2-2-3-2-2 events; 7 Water, 7 Light, 2 Nutrients). Pair with Set B for Round 2.',
    totalDays: 5,
    days: FULL_5DAY_STEPS,
    finale: {
      day: 5,
      timeOfDay: 'evening',
      growthStage: 4,
      promptId: FINAL_PROMPT.promptId,
      text: FINAL_PROMPT.text
    }
  },

  study_5day_setB: {
    id: 'study_5day_setB',
    name: '5-Day Study — Set B (Round 2 Parallel Reordered · 11 Prompts / 16 Cubes)',
    description:
      'Mathematically isomorphic parallel form of Set A (exact same 2-2-3-2-2 events, 7W/7L/2N & combo load) with reordered Morning/Afternoon sequence to prevent Round 2 memorization.',
    totalDays: 5,
    days: FULL_5DAY_SET_B_STEPS,
    finale: {
      day: 5,
      timeOfDay: 'evening',
      growthStage: 4,
      promptId: FINAL_PROMPT.promptId,
      text: FINAL_PROMPT.text
    }
  },

  mvp_2day: {
    id: 'mvp_2day',
    name: '2-Day Combined Practice (Day 1 Spoken → Day 2 Written · Spoiler-Free)',
    description:
      'Combined warm-up (~1.5 min): Day 1 Spoken (Water → Light → Night Clear) → Day 2 Written (Water → Light + Nutrients one-by-one). No educational spoilers or summary.',
    isPractice: true,
    totalDays: 2,
    days: PRACTICE_2DAY_STEPS,
    nightClearPrompts: {
      1: {
        promptId: 'prac_night_clear',
        text: 'Nighttime in practice! Clear all the cubes off the box so we can move to Day 2.'
      }
    },
    finale: {
      day: 2,
      timeOfDay: 'evening',
      growthStage: 2,
      promptId: 'practice_done',
      text: "Practice complete! Great job—you're ready for the main 5-day game."
    }
  }
};
