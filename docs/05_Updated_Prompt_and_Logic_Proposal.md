# Houseplant Lab — Updated Prompt & Game Logic (v3 · Anti-Skim & Realistic Basil)

## Summary of Changes (Compared to Previous Tab 2 Draft)

### What We Kept
- Kept the **5-day growth progression** (`Seed → Sprout → Leafy → Bushy → Mature`) with **healthy plant visuals only** (no dry/yellowing spoilers on screen, keeping Spoken vs. Written comparison clean).
- Kept the **6 physical cubes** (2 Water, 2 Light, 2 Nutrients), unified resource naming (**Water**, **Light**, **Nutrients**), **Replay button** for Spoken prompts, **Nighttime cube removal**, and the **Pre/Post open-ended learning questions**.

### What We Updated & Why
1. **Removed the Mechanical `"Please give me X cube(s)"` Ending (Anti-Skim Design):**
   - *Why:* Ending every prompt with `"Please give me one water cube"` allowed Written-condition participants to skip the educational explanation and skim only the last 5 words. Resource needs and dose cues (single/light vs. double boost) are now woven naturally into different parts of each sentence (without saying `"cube"`), so participants must listen to or read the full care explanation.
2. **Split Each Day into Realistic Time-of-Day Moments (Morning, Afternoon, Evening · 2–3 events/day, 11 prompts total):**
   - *Why:* Matches our Pre-study aim of teaching not only **what** basil needs, but **when** during the day to provide it (morning watering, bright afternoon sun, evening root check), while keeping both 1-resource and 2-resource prompts.
3. **Aligned Schedule & 3D Model with Authentic Culinary Sweet Basil (*Ocimum basilicum*):**
   - *Why:* Real basil seeds should **not** receive heavy nutrients on Day 1 (risk of root burn); light nutrients now begin on **Day 3 (Leafy)** once true leaves open, skip **Day 4** (*don't fertilize daily*), and return gently on **Day 5 (Mature)**.
   - Updated the 3D clay basil to feature authentic cupped, spoon-domed Genovese sweet-basil leaves and a lush multi-stem mature culinary mound on Day 5 (**no flowers**, since culinary basil is pinched before flowering).
4. **Replaced Fixed 5-Second Night Countdown with Empty-Box Clear Detection & Added Error/Partial Feedback:**
   - Prevents leftover cubes from mis-triggering the next day; adds immediate partial-cube sound/particle feedback and gentle wrong/excess cube handling (`wrong_placements++`).
5. **Refined Spoken Voice Tone & Expanded Automatic Telemetry:**
   - Adjusted Mr. Basil's voice growth arc to be **calm, warm, natural, and conversational** (removing exaggerated cartoon intonation for clearer comprehension), and automatically logs `RT_first`, `RT_complete`, `RT_post_audio`, `first_placement_correct`, `wrong_placements`, `replay_count`, and `sensor_error`.

---

## Updated 5-Day Game Logic & Prompts Table

*Physical rule: max 2 cubes per resource on the box per day (1 normal/light need = 1 cube; "double boost" = 2 cubes). All cubes are cleared at Night and reused the next morning.*

| Day & Stage (Visual) | Time | Prompt (Spoken & Written Identical — No "Cube" Shortcut) | Water | Light | Nutrients | Box Total | Learning Objective |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Day 1 — Seed** *(A seed in fresh soil)* | Morning | Good morning! I'm Mr. Basil, just planted in my new pot. Could you lightly moisten my soil with a bit of water? Since I'm still a seed, I don't need any nutrients yet. | 1 | 0 | 0 | 1W | Damp (not soggy) soil for germination; don't fertilize seeds |
| Day 1 — Seed | Afternoon | The afternoon is here, and a little gentle light right now will help my seed warm up and wake up inside the soil. | 0 | 1 | 0 | 1W, 1L | Gentle warmth & light support sprouting |
| Day 1 — Seed | Night | Nighttime has arrived. Please clear everything off the box so I can rest and sprout overnight. | — | — | — | (0) | Overnight germination & cube reset |
| **Day 2 — Sprout** *(Baby cotyledons)* | Morning | Look, I sprouted! A single light drink of water this morning will keep my baby roots fresh without leaving the soil soggy overnight. | 1 | 0 | 0 | 1W | Morning watering prevents overnight root rot |
| Day 2 — Sprout | Afternoon | Now that my sprout is out, I need a double boost of bright light this afternoon so my stem grows sturdy instead of stretching tall and weak. | 0 | 2 | 0 | 1W, 2L | Newly sprouted basil needs 6–8h bright direct light |
| Day 2 — Sprout | Night | Time to rest for the night. Please clear the box so I can grow new leaves by morning. | — | — | — | (0) | Overnight growth & cube reset |
| **Day 3 — Leafy** *(Cupped young true leaves)* | Morning | My first true leaves are opening! Along with a gentle morning drink of water, I'm finally ready for a light touch of nutrients to support my new growth. | 1 | 0 | 1 | 1W, 1N | Start light nutrients only after true leaves appear |
| Day 3 — Leafy | Afternoon | Some bright afternoon light right now will help me turn those fresh nutrients into rich, healthy green leaves. | 0 | 1 | 0 | 1W, 1L, 1N | Light powers photosynthesis & leaf expansion |
| Day 3 — Leafy | Evening | Growing new leaves makes me drink faster—my top soil feels dry again, so a little more water at my roots will keep me comfortable before night. | 1 | 0 | 0 | 2W, 1L, 1N | More leaves = faster drying; water soil base, not leaves |
| Day 3 — Leafy | Night | It is getting dark now. Please clear everything off the box so my stems can branch out overnight. | — | — | — | (0) | Overnight branching & cube reset |
| **Day 4 — Bushy** *(Branching sweet basil)* | Morning | I'm getting bushy now! To kick off the morning, I need some fresh water for my roots and a bit of bright light on my leaves. | 1 | 1 | 0 | 1W, 1L | Daily morning routine (hydration + sun) |
| Day 4 — Bushy | Afternoon | It's a warm afternoon—my wide canopy is working hard and needs another helping of light and water, though my soil still has plenty of nutrients for today. | 1 | 1 | 0 | 2W, 2L | High transpiration in bushy basil; don't fertilize daily |
| Day 4 — Bushy | Night | Night has fallen. Please clear the box for my final night of growth. | — | — | — | (0) | Overnight maturation & cube reset |
| **Day 5 — Mature** *(Lush leafy culinary basil, no flowers)* | Morning | Look how full I have grown! Potted basil thrives on occasional feeding, so fresh morning water together with a gentle dose of nutrients will keep my leaves lush. | 1 | 0 | 1 | 1W, 1N | Periodic mild nutrients sustain mature potted basil |
| Day 5 — Mature | Afternoon | One more dose of bright afternoon light will fill my mature leaves with rich sweet aroma, ready for harvest. | 0 | 1 | 0 | 1W, 1L, 1N | Daily sun boosts basil's essential oils & flavor |

### Final Prompt (Game Finish)
**Mr. Basil:** *"We've reached the end of our growing journey! Thank you for taking care of me. Remember: morning watering, plenty of daily light, and gentle nutrients only when growing—more isn't always better."*

---

## System Behavior & Measurement Rules

- **Phone Screen (`/plant`):** 3D clay Genovese sweet basil across 5 healthy stages (`Seed → Sprout → Leafy → Bushy → Mature`, no flowers), Replay button (**Spoken mode only**), Day/Stage & Time-of-Day backdrop (`Morning / Afternoon / Evening / Starry Night`). Never displays written prompt text.
- **Secondary Display (`/prompt`):** High-contrast written text (**Written mode only**); stays in calm standby during Spoken mode.
- **Onboarding Rule for Participants:** Briefly explain during the 30s intro: *1 normal/light mention = 1 cube; a "double boost" = 2 cubes; clear the box at night.*
- **Daytime Placement Feedback:** Valid cube → immediate lightweight particle + sound; wrong/excess cube → gentle head-shake + soft error tone (`wrong_placements++`); all required cubes placed → chime (~1.5s) → automatically proceeds to next time of day (or Nighttime clear).
- **Nighttime Clear Transition:** Starry sky + calm clear-the-box reminder; advances automatically once the camera detects **0 cubes** (or via `/admin` override).
- **Automatic CSV Telemetry:** `RT_first`, `RT_complete`, `RT_post_audio`, `first_placement_correct`, `wrong_placements`, `replay_count`, and `sensor_error`.
- **Learning & UX Assessment:** Before game (Consent + Pre-Game 2 questions) → Post-Condition #1 & #2 (Raw NASA-TLX 6 + UEQ-S 8 + 2 modality items) → After game (Preference + Post-Game 2 questions + short open interview).
