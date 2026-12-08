/**
 * DT2140 Houseplant Lab — Educational Basil Scenarios, 6-Cube Inventory & Matched Prompt Bank
 *
 * Physical Tabletop Setup (6 Resource Cubes Total — 2 of each):
 *   ID 0 -> Water #1      (Blue Cube)
 *   ID 1 -> Water #2      (Blue Cube)
 *   ID 2 -> Sunlight #1   (Yellow Cube)
 *   ID 3 -> Sunlight #2   (Yellow Cube)
 *   ID 4 -> Fertilizer #1 (Brown Cube)
 *   ID 5 -> Fertilizer #2 (Brown Cube)
 *
 * Daily Cube-Retrieval Loop:
 *   - Within a day (Morning -> Afternoon -> Evening), players can perform multiple care actions
 *     and leave placed cubes on top of the transparent box (up to 2 cubes per resource per day).
 *   - At Night (after the day's final care action), Mr. Basil prompts the player to REMOVE all
 *     cubes from the transparent box so the plant can rest & grow overnight.
 *   - Once the box is cleared, Mr. Basil advances to the next Day & Growth Stage and the player
 *     has all 6 cubes (2 Water, 2 Sunlight, 2 Fertilizer) ready again!
 */

export const MAX_CUBES_PER_RESOURCE = 2;

export const MARKER_ID_MAP = {
  0: { resource: 'water', copy: 1, label: 'Water #1 (Blue)' },
  1: { resource: 'water', copy: 2, label: 'Water #2 (Blue)' },
  2: { resource: 'sunlight', copy: 1, label: 'Sunlight #1 (Yellow)' },
  3: { resource: 'sunlight', copy: 2, label: 'Sunlight #2 (Yellow)' },
  4: { resource: 'fertilizer', copy: 1, label: 'Fertilizer #1 (Brown)' },
  5: { resource: 'fertilizer', copy: 2, label: 'Fertilizer #2 (Brown)' }
};

export const GROWTH_STAGES = [
  {
    stage: 0,
    day: 1,
    name: 'Seedling',
    subtitle: 'Tender baby cotyledons'
  },
  {
    stage: 1,
    day: 2,
    name: 'Sprouting',
    subtitle: 'First true cupped basil leaves'
  },
  {
    stage: 2,
    day: 3,
    name: 'Young Leafy',
    subtitle: 'Branching aromatic stems'
  },
  {
    stage: 3,
    day: 4,
    name: 'Bushy Basil',
    subtitle: 'Full Mediterranean canopy'
  },
  {
    stage: 4,
    day: 5,
    name: 'Mature Basil',
    subtitle: 'Harvest-ready with clay blossoms'
  }
];

export const NIGHT_CLEAR_PROMPT =
  'Night has fallen! Please remove all cubes from the box so I can rest and grow overnight.';

export const SCENARIOS = {
  /**
   * 2-Day MVP (~2 minutes):
   * Day 1 (Seedling): 3 actions (Water, Sunlight, Water #2) -> Night Clear Box -> Grow Overnight!
   * Day 2 (Sprouting): 3 actions (Sunlight, Fertilizer, Water) -> Mature Finale!
   */
  mvp_2day: {
    id: 'mvp_2day',
    name: '2-Day MVP (~2 min · 6 Trials + 1 Night Clear)',
    description:
      'Fast 2-day loop demonstrating multiple daily actions, 2-cube resource reuse, nighttime box clearing, and overnight growth.',
    totalDays: 2,
    trials: [
      // --- DAY 1 (Stage 0: Seedling · 3 actions: Water #1, Sunlight #1, Water #2) ---
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'mvp_d1_t1_water',
        text: 'Good morning! My top soil feels dry today, so please give my tiny roots some water.',
        educationalTakeaway: 'Morning is the best time to water basil when the top inch of soil feels dry.',
        successNote: 'Refreshing! Morning water hydrates my shallow seedling roots.'
      },
      {
        trialId: 2,
        day: 1,
        timeOfDay: 'afternoon',
        growthStage: 0,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'mvp_d1_t2_sun',
        text: 'This afternoon feels quite shady here. Please add bright sunlight so my young stem stays strong.',
        educationalTakeaway: 'Basil needs 6–8 hours of direct sunlight daily to grow sturdy, upright stems.',
        successNote: 'Lovely sunshine! That powers my photosynthesis all afternoon.'
      },
      {
        trialId: 3,
        day: 1,
        timeOfDay: 'evening',
        growthStage: 0,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'mvp_d1_t3_water2',
        text: 'The sunny day dried my tiny pot again. Please add a second water cube before night.',
        educationalTakeaway: 'Warm sunny days dry small pots quickly—water the soil base until lightly damp.',
        successNote: 'Great! Day 1 care is complete—time to clear the box for night rest!',
        requireNightClearAfter: true
      },

      // --- DAY 2 (Stage 1: Sprouting · 3 actions: Sunlight #1, Fertilizer #1, Water #1) ---
      {
        trialId: 4,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'mvp_d2_t4_sun',
        text: 'Look, I sprouted new basil leaves overnight! Please give me bright morning sunlight to open them.',
        educationalTakeaway: 'Bright morning light helps freshly sprouted basil leaves expand evenly.',
        successNote: 'Warm morning rays! My new cupped leaves love the light.'
      },
      {
        trialId: 5,
        day: 2,
        timeOfDay: 'afternoon',
        growthStage: 1,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'mvp_d2_t5_fert',
        text: 'My fresh leaves look slightly pale yellow today. Please add gentle fertilizer to nourish my soil.',
        educationalTakeaway: 'Pale or yellowing leaves signal low nutrients; light feeding boosts deep green foliage.',
        successNote: 'Yum! Gentle nutrients turn my sprouting leaves rich emerald green.'
      },
      {
        trialId: 6,
        day: 2,
        timeOfDay: 'evening',
        growthStage: 1,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'mvp_d2_t6_water',
        text: 'One last gentle watering will help absorb those nutrients. Please place a water cube for me.',
        educationalTakeaway: 'Lightly moist soil helps basil roots absorb gentle fertilizer safely without root burn.',
        successNote: 'Wonderful! You raised a healthy young basil plant across two full days!'
      }
    ],
    finale: {
      day: 2,
      timeOfDay: 'evening',
      growthStage: 2,
      text: 'Bravo! In two accelerated days, you learned how morning sun, soil moisture, and gentle nutrients help basil thrive!'
    }
  },

  /**
   * 5-Day Full Study — Task Set A (12 Trials + 4 Night Clears)
   * Designed for ~6 min/round -> Full within-subjects study (2 conditions + transfer + NASA-TLX) ≈ 14–15 min.
   * Distribution: 5×Water, 4×Sunlight, 3×Fertilizer (strictly ≤2 per resource per day, max 1 Fertilizer/day).
   * Word count matched to Set B (14–16 words per prompt).
   */
  study_5day_setA: {
    id: 'study_5day_setA',
    name: '5-Day Full Study — Set A (12 Trials · ~6 min/round · 15 min study)',
    description:
      'Balanced 5W / 4S / 3F across 5 full days (2–3 ops/day + 4 nighttime cube-clear rituals). Matched with Set B.',
    totalDays: 5,
    trials: [
      // Day 1 · Seedling (2 ops: Water, Sunlight)
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setA_d1_t1_water',
        text: 'Good morning! My top soil feels dry today, so please give my seedling roots some water.',
        educationalTakeaway: 'Morning watering keeps shallow basil roots hydrated and lets excess moisture dry by night.',
        successNote: 'Refreshing! Morning water gives my baby roots a healthy start.'
      },
      {
        trialId: 2,
        day: 1,
        timeOfDay: 'afternoon',
        growthStage: 0,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setA_d1_t2_sun',
        text: 'This afternoon corner feels too dim. Please bring bright sunlight so my tiny stem strengthens.',
        educationalTakeaway: 'Basil requires 6–8 hours of bright direct sun daily to avoid weak, leggy stems.',
        successNote: 'Bright rays! Now clear the box for night so I can sprout overnight.',
        requireNightClearAfter: true
      },

      // Day 2 · Sprouting (2 ops: Fertilizer, Water)
      {
        trialId: 3,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setA_d2_t3_fert',
        text: 'My freshly sprouted leaves look pale today. Please add gentle fertilizer to enrich my soil.',
        educationalTakeaway: 'Light nitrogen nutrients during sprouting prevent pale yellowing leaves.',
        successNote: 'Nutritious! My fresh leaves are turning vibrant green.'
      },
      {
        trialId: 4,
        day: 2,
        timeOfDay: 'afternoon',
        growthStage: 1,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setA_d2_t4_water',
        text: 'Warm afternoon air dried out my pot. Please pour some fresh water onto my soil.',
        educationalTakeaway: 'Always water the soil base—not the leaves—to help roots absorb nutrients cleanly.',
        successNote: 'Lovely moisture! Clear the box tonight so I can branch out by Day 3.',
        requireNightClearAfter: true
      },

      // Day 3 · Young Leafy (3 ops: Water #1, Sunlight #1, Water #2 — uses BOTH Blue cubes!)
      {
        trialId: 5,
        day: 3,
        timeOfDay: 'morning',
        growthStage: 2,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setA_d3_t5_water1',
        text: 'More leaves mean I drink faster now! Please give my dry morning soil some water.',
        educationalTakeaway: 'As basil grows more foliage, transpiration increases and soil dries faster.',
        successNote: 'Crisp and hydrated for a busy sunny day!'
      },
      {
        trialId: 6,
        day: 3,
        timeOfDay: 'afternoon',
        growthStage: 2,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setA_d3_t6_sun',
        text: 'My new branches are leaning toward the window. Please give me direct afternoon sunlight now.',
        educationalTakeaway: 'Stems leaning toward a window signal phototropism—give basil stronger direct light.',
        successNote: 'Golden sun! My stems are standing tall and aromatic.'
      },
      {
        trialId: 7,
        day: 3,
        timeOfDay: 'evening',
        growthStage: 2,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setA_d3_t7_water2',
        text: 'After a bright day, my leaves are drooping slightly. Please add a second water cube.',
        educationalTakeaway: 'Drooping leaves after hot sun signal thirst—aim for damp sponge soil, never soggy puddles.',
        successNote: 'Perked right back up! Clear all cubes tonight so I grow bushy tomorrow.',
        requireNightClearAfter: true
      },

      // Day 4 · Bushy Basil (3 ops: Sunlight #1, Fertilizer #1, Sunlight #2 — uses BOTH Yellow cubes!)
      {
        trialId: 8,
        day: 4,
        timeOfDay: 'morning',
        growthStage: 3,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setA_d4_t8_sun1',
        text: 'My bushy canopy needs strong morning energy. Please place a sunlight cube on the box.',
        educationalTakeaway: 'Full morning sunshine fuels essential oil production for rich basil flavor.',
        successNote: 'Warm morning light across all my leaves!'
      },
      {
        trialId: 9,
        day: 4,
        timeOfDay: 'afternoon',
        growthStage: 3,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setA_d4_t9_fert',
        text: 'My lower leaves are starting to turn yellow. Please give my soil one mild fertilizer.',
        educationalTakeaway: 'Occasional mild feeding during heavy canopy growth keeps older leaves lush.',
        successNote: 'Balanced nourishment—not too much, just right for sweet flavor!'
      },
      {
        trialId: 10,
        day: 4,
        timeOfDay: 'evening',
        growthStage: 3,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setA_d4_t10_sun2',
        text: 'The clouds blocked my late sun today. Please add a second sunlight cube before dusk.',
        educationalTakeaway: 'On cloudy indoor days, supplemental light helps basil reach its 6–8 hour daily goal.',
        successNote: 'Cozy golden glow! Clear the box for our final overnight bloom!',
        requireNightClearAfter: true
      },

      // Day 5 · Mature Basil (2 ops: Water, Fertilizer)
      {
        trialId: 11,
        day: 5,
        timeOfDay: 'morning',
        growthStage: 4,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setA_d5_t11_water',
        text: 'Good morning, I reached maturity! Please give my mature roots one crisp morning water cube.',
        educationalTakeaway: 'Consistent morning hydration keeps mature basil leaves tender and fragrant.',
        successNote: 'So refreshing on my harvest day!'
      },
      {
        trialId: 12,
        day: 5,
        timeOfDay: 'afternoon',
        growthStage: 4,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setA_d5_t12_fert',
        text: 'One light final feeding will sustain my harvest canopy. Please add a gentle fertilizer cube.',
        educationalTakeaway: 'Gentle periodic feeding supports mature harvests—in real life, pinch flower buds to stay bushy!',
        successNote: 'Amazing! Mr. Basil is lush, thriving, and ready for your kitchen!'
      }
    ],
    finale: {
      day: 5,
      timeOfDay: 'evening',
      growthStage: 4,
      text: 'Five full days complete! Remember: bright sun daily, water dry soil at the base, and feed lightly!'
    }
  },

  /**
   * 5-Day Full Study — Task Set B (12 Trials + 4 Night Clears)
   * Counterbalanced twin of Set A: exact same 5W / 4S / 3F counts & 2-2-3-3-2 rhythm,
   * matched 14–16 word count, distinct resource sequence & phrasing.
   */
  study_5day_setB: {
    id: 'study_5day_setB',
    name: '5-Day Full Study — Set B (12 Trials · ~6 min/round · 15 min study)',
    description:
      'Counterbalanced twin of Set A: identical 5W / 4S / 3F totals & daily pacing with different sequence and wording.',
    totalDays: 5,
    trials: [
      // Day 1 · Seedling (2 ops: Sunlight, Water)
      {
        trialId: 1,
        day: 1,
        timeOfDay: 'morning',
        growthStage: 0,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setB_d1_t1_sun',
        text: 'Good morning! My windowsill feels shady today, so please share bright sunlight to wake me.',
        educationalTakeaway: 'A sunny south-facing window gives young basil seedlings the energy to grow sturdy stems.',
        successNote: 'Warm morning rays! My tiny cotyledons feel energized.'
      },
      {
        trialId: 2,
        day: 1,
        timeOfDay: 'afternoon',
        growthStage: 0,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setB_d1_t2_water',
        text: 'Afternoon warmth dried my seedling mix quickly. Please give my shallow roots a water cube.',
        educationalTakeaway: 'Check the top inch of soil—water gently when dry without leaving soggy puddles.',
        successNote: 'So crisp! Please clear the box tonight so I can sprout new leaves.',
        requireNightClearAfter: true
      },

      // Day 2 · Sprouting (2 ops: Water, Fertilizer)
      {
        trialId: 3,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 1,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setB_d2_t3_water',
        text: 'I grew new leaves overnight and feel thirsty! Please water my dry morning soil base.',
        educationalTakeaway: 'Watering the soil base in the morning reduces fungal disease risk overnight.',
        successNote: 'Fresh hydration for my brand-new cupped basil leaves!'
      },
      {
        trialId: 4,
        day: 2,
        timeOfDay: 'afternoon',
        growthStage: 1,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setB_d2_t4_fert',
        text: 'My young leaves are looking slightly yellow today. Please feed my soil with mild fertilizer.',
        educationalTakeaway: 'Mild nitrogen feeding supports rich green leaf color during early sprouting.',
        successNote: 'Yum! Clear the box for night rest so I can grow side branches!',
        requireNightClearAfter: true
      },

      // Day 3 · Young Leafy (3 ops: Sunlight #1, Water #1, Sunlight #2 — uses BOTH Yellow cubes!)
      {
        trialId: 5,
        day: 3,
        timeOfDay: 'morning',
        growthStage: 2,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setB_d3_t5_sun1',
        text: 'My fresh branches are stretching for warmth. Please place a morning sunlight cube for me.',
        educationalTakeaway: 'Adequate morning sun keeps branching basil compact rather than tall and spindly.',
        successNote: 'Bright and cozy! My branches are filling out nicely.'
      },
      {
        trialId: 6,
        day: 3,
        timeOfDay: 'afternoon',
        growthStage: 2,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setB_d3_t6_water',
        text: 'My soil feels dry under these bright rays. Please pour a fresh afternoon water cube.',
        educationalTakeaway: 'Growing foliage drinks steadily—keep potting mix evenly damp like a wrung sponge.',
        successNote: 'Ah, cool moisture right at the roots!'
      },
      {
        trialId: 7,
        day: 3,
        timeOfDay: 'evening',
        growthStage: 2,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setB_d3_t7_sun2',
        text: 'Indoor shadows arrived early today. Please add a second sunlight cube to finish my photosynthesis.',
        educationalTakeaway: 'Indoor basil often benefits from extra supplemental light to hit 6–8 bright hours.',
        successNote: 'Wonderful warmth! Clear all cubes tonight so I grow bushy by Day 4.',
        requireNightClearAfter: true
      },

      // Day 4 · Bushy Basil (3 ops: Water #1, Fertilizer #1, Water #2 — uses BOTH Blue cubes!)
      {
        trialId: 8,
        day: 4,
        timeOfDay: 'morning',
        growthStage: 3,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setB_d4_t8_water1',
        text: 'My big bushy leaves are thirsty this morning! Please add a water cube for hydration.',
        educationalTakeaway: 'Bushy basil loses moisture rapidly through wide leaves—check soil every morning.',
        successNote: 'Perky and vibrant green again!'
      },
      {
        trialId: 9,
        day: 4,
        timeOfDay: 'afternoon',
        growthStage: 3,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setB_d4_t9_fert',
        text: 'My pot soil is running low on nutrients. Please add one gentle afternoon fertilizer cube.',
        educationalTakeaway: 'Light periodic feeding restores nutrients in small pots without dulling basil aroma.',
        successNote: 'Great balance—my canopy looks rich and healthy!'
      },
      {
        trialId: 10,
        day: 4,
        timeOfDay: 'evening',
        growthStage: 3,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'setB_d4_t10_water2',
        text: 'My foliage feels limp after a warm afternoon. Please add a second water cube now.',
        educationalTakeaway: 'Wilting or limp leaves are basil’s clearest thirst signal—hydrate the soil promptly.',
        successNote: 'Feeling crisp! Clear the box for our final overnight growth into maturity!',
        requireNightClearAfter: true
      },

      // Day 5 · Mature Basil (2 ops: Sunlight, Fertilizer)
      {
        trialId: 11,
        day: 5,
        timeOfDay: 'morning',
        growthStage: 4,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'setB_d5_t11_sun',
        text: 'Good morning, my mature crown has bloomed! Please share bright sunlight for sweet aromatic oils.',
        educationalTakeaway: 'Abundant sunlight right before harvesting maximizes basil’s signature aroma and flavor.',
        successNote: 'Fragrant golden morning sunshine!'
      },
      {
        trialId: 12,
        day: 5,
        timeOfDay: 'afternoon',
        growthStage: 4,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'setB_d5_t12_fert',
        text: 'To keep my mature leaves rich and full, please give my soil one final fertilizer.',
        educationalTakeaway: 'Feed lightly and harvest upper leaves regularly to keep real basil producing for months.',
        successNote: 'Bravo! Mr. Basil is fully grown and ready for harvest!'
      }
    ],
    finale: {
      day: 5,
      timeOfDay: 'evening',
      growthStage: 4,
      text: 'Five full days complete! You mastered daily sunlight, soil-base watering, and gentle basil nutrition!'
    }
  },

  transfer_check: {
    id: 'transfer_check',
    name: 'Independent Transfer Check (No Prompts · 3 Trials)',
    description:
      'Post-Round-1 learning evaluation: zero spoken or written prompts. Participant diagnoses Mr. Basil purely from 3D visual cues.',
    totalDays: 3,
    trials: [
      {
        trialId: 1,
        day: 2,
        timeOfDay: 'morning',
        growthStage: 2,
        visualNeed: 'thirsty',
        expectedResource: 'water',
        promptId: 'transfer_t1_water',
        text: '',
        educationalTakeaway: 'Drooping leaves + pale dry soil -> Water',
        successNote: 'Recorded!'
      },
      {
        trialId: 2,
        day: 2,
        timeOfDay: 'afternoon',
        growthStage: 2,
        visualNeed: 'low_light',
        expectedResource: 'sunlight',
        promptId: 'transfer_t2_sun',
        text: '',
        educationalTakeaway: 'Dim lighting + leaning stem -> Sunlight',
        successNote: 'Recorded!'
      },
      {
        trialId: 3,
        day: 3,
        timeOfDay: 'morning',
        growthStage: 3,
        visualNeed: 'low_nutrient',
        expectedResource: 'fertilizer',
        promptId: 'transfer_t3_fert',
        text: '',
        educationalTakeaway: 'Yellowing pale leaves -> Fertilizer',
        successNote: 'Recorded!'
      }
    ],
    finale: {
      day: 3,
      timeOfDay: 'evening',
      growthStage: 3,
      text: 'Independent check complete! Please briefly explain your choices to the researcher.'
    }
  }
};

export const WRONG_FEEDBACK_PROMPTS = {
  water:
    'Hmm, my soil does not need extra water right now—too much water can harm roots. Try another cube!',
  sunlight:
    'I have enough light right now! Check what else I might need and try another cube.',
  fertilizer:
    'Easy on the fertilizer—basil only needs light feeding occasionally! Try another resource cube.'
};
