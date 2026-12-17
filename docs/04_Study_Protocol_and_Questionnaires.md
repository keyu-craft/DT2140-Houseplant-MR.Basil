# 04 · Study Protocol, Questionnaires & Interview Guide (DT2140)

**Target Sample:** $N = 10\text{–}20$ participants (Within-Subjects, Counterbalanced)  
**Target Total Session Duration:** ~15–18 minutes per participant

---

## 1. Counterbalancing Design (1-Script AB/BA vs. 2×2 Isomorphic Parallel Forms)

| Design Option | How It Works | Pros | Risks & How to Address |
| :--- | :--- | :--- | :--- |
| **Option A: Single Identical Script (AB / BA)** | Odd PIDs (`P01, P03...`): **Spoken → Written**; Even PIDs (`P02, P04...`): **Written → Spoken** using the exact same 5-day Tab 2 script (`study_5day_main`). | Zero stimulus variance; simplest to defend variable control. | Memory carryover in Round 2 (participants remember Day 1 = 2N+2W). Must check Round 1 vs Round 2 order effect in analysis & note in Limitations. |
| **Option B: 2×2 Isomorphic Parallel Forms (Recommended in Pre-study)** | Balance both **Modality Order** AND **Set A / Set B** (`study_5day_main` & `study_5day_setB`, exact same `{4,1,2,3,3}` = 13 cube difficulty loads):<br>• `G1`: Spoken(A) → Written(B)<br>• `G2`: Written(A) → Spoken(B)<br>• `G3`: Spoken(B) → Written(A)<br>• `G4`: Written(B) → Spoken(A) | Eliminates rote memorization while keeping Set A & B mathematically balanced (50/50) across both modalities. | Slightly more briefing care; verify Set A vs Set B difficulty parity in Pilot. |

*(Both options are already built into `/admin` — choose `study_5day_main` for both rounds in Option A, or pair with `study_5day_setB` in Option B.)*

---

## 2. End-to-End Session Flow

| Phase | Duration | Activity / Instrument |
| :--- | :---: | :--- |
| **0. Consent & Pre-Game** | ~2 min | Informed Consent + Basic Info + 2 Pre-Game Plant-Care Questions |
| **1. Onboarding & Round 1** | ~4.5 min | 30s briefing (6 cubes + box + night clear) → Complete 5-Day Condition 1 (Auto-logged) |
| **2. Post-Condition Survey #1** | ~1.5 min | Raw NASA-TLX (6) + UEQ-S (8) + 2 Modality Micro-Items = **16 items** |
| **3. Round 2 (Other Modality)** | ~4.5 min | Complete 5-Day Condition 2 (Auto-logged) |
| **4. Post-Condition Survey #2** | ~1.5 min | **100% identical** 16-item questionnaire |
| **5. Post-Game & Interview** | ~3 min | Modality Preference + 2 Post-Game Learning Questions + 3–4 Short Open Interview Questions |

---

## 3. Ready-to-Use Questionnaire Content (Copy to Google Forms / Paper)

### Section A · Informed Consent (Before Study)
- Study purpose: Evaluating auditory (spoken) vs. visual (written) instructions in a tabletop plant-care game (*Houseplant Lab*, KTH DT2140).
- Data collected: Anonymized participant ID (`P01`), interaction timing & cube-placement logs, questionnaire ratings, and brief interview notes (no personally identifiable information stored).
- Voluntary participation: You may pause or withdraw at any time without penalty.
- Consent checkbox: `[ ] I agree to participate in this study and allow my anonymized data to be used for the DT2140 course report.`

### Section B · Basic Info & Pre-Game Baseline
1. **Participant ID:** `P__`
2. **Age group (optional):** `18–24` / `25–34` / `35+` / `Prefer not to say`
3. **Comfort with English spoken & written instructions (1–5):** `1 (Low)` – `5 (Fluent)`
4. **Pre-Game Learning Q1:** *Do you have any experience taking care of indoor plants? If so, please briefly describe your usual plant-care routine.*
5. **Pre-Game Learning Q2:** *How do you usually decide when to water a plant, provide additional light, or add nutrients?*

---

### Section C · Post-Condition Questionnaire (Administered TWICE — Identical After Round 1 & Round 2)

#### Part 1: Perceived Workload — Raw NASA-TLX (6 items, 0–100 or 1–7 scale)
1. **Mental Demand:** How mentally demanding was following the instructions and choosing cubes? *(Very Low — Very High)*
2. **Physical Demand:** How physically demanding was handling the cubes and looking at the displays? *(Very Low — Very High)*
3. **Temporal Demand:** How hurried or rushed did the pace of the task feel? *(Very Low — Very High)*
4. **Performance:** How successful were you in accomplishing the plant-care tasks? *(Perfect — Failure; note polarity when scoring!)*
5. **Effort:** How hard did you have to work to achieve your level of performance? *(Very Low — Very High)*
6. **Frustration:** How insecure, discouraged, irritated, or stressed did you feel? *(Very Low — Very High)*

#### Part 2: User Experience & Usability — UEQ-S (Short Version, 8 Bipolar Items, -3 to +3)
*Rate your experience with this condition between each pair of opposite words:*
- **Pragmatic Quality (Usability / Efficiency / Clarity):**
  1. `Obstructive` ○ ○ ○ ○ ○ ○ ○ `Supportive`
  2. `Complicated` ○ ○ ○ ○ ○ ○ ○ `Easy`
  3. `Inefficient` ○ ○ ○ ○ ○ ○ ○ `Efficient`
  4. `Confusing` ○ ○ ○ ○ ○ ○ ○ `Clear`
- **Hedonic Quality (Engagement / Enjoyment / Novelty):**
  5. `Boring` ○ ○ ○ ○ ○ ○ ○ `Exciting`
  6. `Not interesting` ○ ○ ○ ○ ○ ○ ○ `Interesting`
  7. `Conventional` ○ ○ ○ ○ ○ ○ ○ `Inventive`
  8. `Usual` ○ ○ ○ ○ ○ ○ ○ `Leading edge`

#### Part 3: Modality-Specific Micro-Items (2 items, 1 = Strongly Disagree to 7 = Strongly Agree)
1. *"It was easy to remember the exact types and number of cubes Mr. Basil asked for."* (Working memory load)
2. *"Following the instructions did not distract my attention from Mr. Basil and the physical cubes."* (Split-attention / Moreno & Mayer)

---

### Section D · Final Comparative, Post-Game Learning & Brief Open Interview (After Round 2)
1. **Overall Preference:** *Which guidance modality did you prefer overall?* (`Spoken` / `Written` / `No strong preference`)
2. **Post-Game Learning Q1:** *Imagine you have a basil plant at home. What would your daily plant-care routine look like, and why?*
3. **Post-Game Learning Q2:** *How would you determine how often to water your basil plant?*
4. **Short Semi-Structured Interview Prompts (~2 min):**
   - *Why did you prefer the Spoken or Written condition? What felt easier or harder in each?*
   - *Did you ever forget how many cubes were needed or have to re-check/replay? How did that feel?*
   - *How did shifting your attention between the phone, cubes, and the separate text screen feel?*
   - *How did you feel about Mr. Basil’s 3D visuals, sound feedback, and clearing the cubes at night?*
