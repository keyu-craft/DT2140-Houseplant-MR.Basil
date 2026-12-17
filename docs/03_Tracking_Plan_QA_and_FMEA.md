# 03 · Tracking Plan, QA Acceptance & Live-Study FMEA Runbook

**Purpose:** Ensure clean, publishable usability data (DT2140 Evaluation) and zero-downtime live participant sessions during Internal Testing, Pilot Testing, and Final User Study ($N = 10\text{–}20$).

---

## 1. Analytics & Metrics Definitions (For Alessio & Report Analysis)

| Metric Category | Metric Name | Formula / Data Source | Data Cleaning & Interpretation Rule |
| :--- | :--- | :--- | :--- |
| **Effectiveness** | First-Placement Accuracy (%) | `mean(first_attempt_correct == true)` per participant × condition | **Filter out** rows where `sensor_error == true`. Target ≥ 90% in guided conditions. |
| **Effectiveness** | Incorrect Actions Count | `count(is_correct == false)` per round | Exclude `sensor_error == true` rows so camera misses are never blamed on the user. |
| **Efficiency** | Total Response Time (`RT_total`) | `rt_total_ms = cube_placed_ts - prompt_onset_ts` | Captures complete perceive-decide-act cycle; flag outliers `> 15,000 ms` for qualitative video/note review. |
| **Efficiency** | Post-Audio Response Time (`RT_post`) | `rt_post_audio_ms = cube_placed_ts - prompt_end_ts` (Spoken only) | Controls for inherent linear playback duration of speech (~3–4s) vs instant visual scanning in Written mode. Can be negative if participant acts mid-sentence! |
| **Workload** | Perceived Workload | **Raw NASA-TLX** (6 scales, unweighted mean, ~30s per round) | Analyze both composite score and sub-scales (*Mental Demand*, *Effort*, *Frustration*) via paired t-test or Wilcoxon signed-rank test. |
| **Learning** | Independent Transfer Score | `transfer_check` accuracy (3 visual-only trials after Round 1 only) + written reasoning rubric | Administered strictly after Round 1 to eliminate cross-modality carryover effects. |

---

## 2. Pre-Test QA Acceptance Checklist (Run Before Every Pilot / Participant Day)

- [ ] **No-AR Visual Cleanliness:** Phone `/plant` displays only the 3D clay windowsill scene, minimal top Day/Time pill, remaining daily cubes (`💧2 ☀️2 🌱2`), and growth dots — zero text prompt leakage.
- [ ] **Spoken Modality Isolation:** Start a `Spoken` round → phone plays Mr. Basil voice + base pulse ring; secondary display `/prompt` remains in calm standby (dimmed if desired) with zero prompt text.
- [ ] **Written Modality Isolation:** Start a `Written` round → secondary display `/prompt` renders large high-contrast card (legible at 70 cm); phone stays silent on voice while playing identical 3D visuals & non-speech sonification.
- [ ] **6-Cube Multi-Marker Detection:** Place Water #1 (`ID 0`), leave it on the transparent box, then place Sunlight #1 (`ID 2`) and Water #2 (`ID 1`) → verify all 3 trigger cleanly without false repeats.
- [ ] **Nighttime Cube-Clear Loop:** After a day's final trial, verify `awaiting_clear` banner/prompt appears → lift all cubes off transparent box → within ~1s verify `overnight` starry animation triggers, next stage sprouts, and daily tray resets to `💧2 ☀️2 🌱2`.
- [ ] **Timing Clock Integrity:** Complete 2 trials and inspect `/admin` table → confirm `Onset Clock: ✅ ACKed`, non-zero realistic `RT Total`, and `RT Post-Audio` populated in Spoken mode.
- [ ] **CSV Export Integrity:** Download `/api/logs.csv` and open in Excel/Python → confirm all 24 columns align cleanly with no broken quotes.
- [ ] **Audio & Wake Lock:** Tap `🔊 Tap to Enable Voice & Sound` on the display phone before the participant sits down; verify volume is clearly audible over ambient room chatter (~50 dB) and screen auto-lock is disabled.
- [ ] **Camera Box Lighting Check:** Verify spare phone inside transparent box is screen-down on a soft pad, rear camera up, **flash OFF**, USB charging cable connected, and diffused side LED cleanly illuminates cube undersides with zero glare hotspots.
- [ ] **Total Session Duration Check:** Timed mock run confirms 2-Day MVP ≈ 2 min; full 2-condition 5-Day Study + Transfer + Raw NASA-TLX ≤ 15 min.

---

## 3. Live-Study Failure Mode & Fallback Matrix (FMEA Runbook)

| Failure Scenario | Likely Cause | Immediate 10-Second Recovery SOP | Post-Trial Data Hygiene |
| :--- | :--- | :--- | :--- |
| **1. Phone cannot load `192.168.x.x` LAN URL** | Campus Wi-Fi (`eduroam`) AP isolation, active VPN, or iOS Local Network permission off | Switch Mac + Phone + Tablet to **one Phone Personal Hotspot** and restart `npm start` (or use cloud Render / Lovable Supabase URL). | None needed; verify `🟢 Live` badge before starting. |
| **2. Camera misses a placed cube (> 2s no response)** | Cube tilted, glare hotspot, or marker border covered | Experimenter immediately clicks the matching **Wizard-of-Oz Cube Button** in `/admin` so participant experience never stalls. | Click **`Flag Sensor`** on that trial row so it is excluded from user-error / RT calculations. |
| **3. Night clear does not auto-trigger** | One cube still partially inside FOV or lighting flicker | Experimenter clicks the pulsing blue **`🌙 NIGHTTIME: Click Once Cubes Are Removed`** button in `/admin`. | Does not affect trial RT logs (logged separately from active trials). |
| **4. Phone stops speaking mid-session** | iOS Safari suspended audio or browser tab refreshed | Tap **`🔊 Tap to Enable Voice & Sound`** on phone, then click **`🔊 Replay Prompt`** in `/admin`. | Note affected trial in researcher sheet if RT was inflated. |
| **5. Temporary Wi-Fi blip drops SSE stream** | Brief router/hotspot hiccup | Built-in `1.5s` REST polling fallback keeps state synced automatically while `EventSource` reconnects (`🟢 Live`). | Verify latest row exists in `/admin` table before moving on. |
