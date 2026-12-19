# Houseplant Lab (Mr. Basil) · Full Pilot Retrospective, Trade-offs & v4 Iteration Log

**Backup Checkpoint:** Git branch `backup/v3-aruco-pilot` & tag `v3-aruco-pilot-backup` (commit `e6f7bae`) preserve the full ArUco computer-vision setup and 4-form architecture prior to the v4 Wizard-of-Oz streamlining.

---

## 1. Empirical Issues Observed in Pilot Testing (P01 & P02)

### A. System & Hardware Robustness Issues
1. **Multi-`/admin` Control Conflict:** When multiple devices/tabs simultaneously opened `/admin` on the same shared channel, `/plant` received conflicting state updates and triggered an ACK ping-pong storm that throttled the relay.
   - *Fix:* Added **1-click Private Rooms** (`Keyu / Siyi / Shri / Alessio / Random`) + room-specific Device QRs inside `/admin`, atomic bundled cloud messages (-70% traffic), local-only ACK, and a live duplicate-`/admin` conflict alert banner.
2. **Environmental Lighting & Backlight Instability (CV Robustness):** ArUco recognition worked reliably under yesterday's lighting, but degraded today under different indoor lighting reflections that placed cube markers in backlight. This caused valid placements to fail, making the pilot participant anxious and prompting repeated cube adjustments.
3. **Multi-Cube (>3 Cubes) Duplicate Detection:** While 2–3 cubes detected cleanly in early bench tests, having >3 cubes simultaneously on the transparent box caused repeated marker re-triggers and false error messages.
4. **High Multi-Device Setup Overhead & Fragility:** Coordinating 4 networked devices (experimenter laptop + plant phone + written display + under-box camera phone) slowed room setup and created single points of failure during live sessions.
   - *Strategic Decision (v4):* **Pivot primary input to Wizard of Oz (WoZ)** via `/admin` 6-cube buttons (reducing setup to 3 devices), eliminating CV-induced `RT` and false-error contamination while keeping 100% automated telemetry logging.

### B. Physical, Linguistic & Onboarding Usability Issues
5. **Missing Operational Onboarding Details:** Initially failed to explicitly brief participants on using the **Replay** button, placing **cubes one by one**, and that **mistakes are welcomed** (testing the system, not the user).
   - *Fix:* Added a standardized **Welcoming Talk & How the Game Works** script on `/survey` + a large **"Quick Tips Before We Start"** standby card on the secondary display (`/prompt`) before practice begins.
6. **Cube Orientation Uncertainty (Physical Affordance):** Because the ArUco code was only on one face, participants repeatedly inspected and flipped cubes to verify the marker faced the camera.
   - *Physical Fix:* Placed clear resource labels (**Water / Light / Nutrients**) on the **opposite (top-facing) side** of each cube to improve recognition affordance and reduce visual checking effort.
7. **Lexical Ambiguity in English Prompts (`"light"` vs. `Light` Cube):** Using polysemous English phrases such as *"a single light drink of water"* and *"a light touch of nutrients"* confused participants between the adjective *"light"* (small/mild) and the physical **Light** cube.
   - *Fix:* Audited all 11 prompts, replaced 4 ambiguous lines (`lightly → gently`, `single light drink → small drink`, `light touch → mild touch`, `fresh nutrients → morning meal`), and regenerated all 4 matching Gemini TTS `.m4a` voice clips.

---

## 2. Protocol, Ethics & Survey Design Trade-Offs (Team Deliberations)

| Design Dimension | Trade-Off Considered | Final Team Decision & Rationale |
| :--- | :--- | :--- |
| **Warm-Up Length** | Running two separate 2-day practices (4 days total) caused noticeable participant fatigue and included an educational finale summary that risked priming participants before formal trials. | **Merged into ONE 2-Day Combined Practice (`mvp_2day`):** Day 1 automatically runs **Spoken** (`Water → Light → Night Clear`), Day 2 automatically switches to **Written** (`Water → Light + Nutrients` one-by-one), with **neutral spoiler-free wording** and no educational summary at the end (~1.5 min). |
| **GDPR & Informed Consent** | Team debated combining vs. separating consent & demographics, and how to handle video recording consent fairly. | **Split Informed Consent (Form 1) from Personal Data (Form 2)** in line with **EU GDPR**: Form 1 collects `Full Name` (never linked to `PXX`) and **separates two optional checkboxes** — *internal project analysis recording* vs. *presentation / YouTube publication*. Added a live Consent Recording Checker on `/` and `/survey`. |
| **Per-Stage Submission vs. Single Combined Form** | Putting all surveys into a single multi-section form reduces links, but pausing mid-form across 15 minutes risks losing responses if a tab refreshes or closes. | **Chose 3 independent Tally forms** submitted immediately at each stage (`Form 1 Consent`, `Form 2 Background`, `Form 3 Post-Condition ×2` with internal sections for Info / NASA-TLX 0–10 / UEQ-S / Mr. Basil items) — prioritizing **zero data loss** while keeping UX clean via `/survey` QR hub. |
| **Post-Study Comparison: Form 4 vs. Verbal Interview** | Adding a 4th comparison questionnaire increased fatigue, overlapped with paired `Post-Condition` NASA-TLX + UEQ-S data, and discouraged detailed typed answers to open questions. | **Dropped Form 4** and replaced wrap-up with a focused **7-question verbal Exit Interview (~2–3 min)** covering preference, reasons, bright spot of less-preferred mode, connection to Mr. Basil, improvement ideas, learning/reminder check, and open comments. |
| **Round 2 Learning / Memorization Carryover** | Even with AB/BA counterbalancing, using the exact same script twice let participants anticipate Round 2 prompts from memory. | Created **Isomorphic Parallel Form `Set B`** (`study_5day_setB`): mathematically identical load (**11 prompts, 16 cubes: 7W/7L/2N; 6 single, 1 double, 4 mixed; 2-2-3-2-2 daily cadence**) and identical botanical rules, with reordered Morning/Afternoon sequence (`Round 1 = Set A`, `Round 2 = Set B`). |

---

## 3. Methodological Recommendation: Should We Include `P02` in Final Quantitative Analysis?

### Short Answer
- **Recommended (Gold Standard):** Treat **`P01` and `P02` together as a Two-Stage Pilot (`Pilot 1` & `Pilot 2`)**, and run the **primary quantitative analysis exclusively on `P03+`** (where apparatus, 2-day combined practice, and Set A/B stimuli are 100% consistent).
- **Why:** Between `P02` and `P03+`, **three experimental parameters changed simultaneously**:
  1. **Input apparatus:** ArUco Camera (`P02`) → Wizard of Oz (`P03+`) — different input latency & error profile.
  2. **Round 2 stimuli:** Identical Set A repeated (`P02`) → Isomorphic Parallel Set B (`P03+`).
  3. **Warm-up:** Longer earlier practice (`P02`) → Spoiler-free 2-day combined practice (`P03+`).
- **Academic Value (Turning `P02` into a Strength):** In KTH HCI reports, documenting **2 iterative pilot rounds (`P01` → system/wording fixes → `P02` → WoZ + Set A/B + shortened warm-up)** demonstrates strong experimental rigor and protects internal validity. `P02`'s qualitative interview feedback can still be cited under Pilot Insights!
- **Counterbalancing Still Balanced:** Starting formal data at `P03` keeps exact 50/50 balance (`P03` Odd = Written → Spoken; `P04` Even = Spoken → Written; `P05` Odd = Written → Spoken; etc.).
- **Fallback (Only if Final Sample Size Is Very Small, e.g., N < 8):** Do **not** silently mix `P02` into the main WoZ table; instead report primary results on `P03–PN` and mention `P02` transparently in a brief **Sensitivity Analysis** sentence (only if `P02`'s CSV had zero CV dropouts).
