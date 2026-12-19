# Houseplant Lab (Mr. Basil) · Pilot Study Retrospective & v4 Iteration Log

**Backup Checkpoint:** Git branch `backup/v3-aruco-pilot` & tag `v3-aruco-pilot-backup` (commit `e6f7bae` on `origin`) preserve the full ArUco computer-vision version and 4-form setup before today's v4 streamlining.

---

## 1. Summary of Pilot Issues Found & v4 Design Iterations (Report-Ready)

| # | Issue Observed in Pilot | Impact on Study Validity / UX | v4 Decision & Implementation |
| :--- | :--- | :--- | :--- |
| **1** | **ArUco Camera Detection Failures** (glare on transparent lid, cube angle, placement near frame edge) | Valid cube placements failed to register → artificially inflated Reaction Time (`RT`), introduced frustration, and risked false error counts unrelated to Spoken vs. Written guidance. | **Switched primary input to Wizard of Oz (WoZ)** via `/admin` 6-cube buttons. Experimenter observes the table and clicks the matching resource the instant a cube touches the box. Eliminates CV sensor noise while keeping 100% automated authoritative logging (`RT_first`, `RT_complete`, `wrongPlacements`, `replayCount`). *(`/camera` & `aruco-detector/` remain archived in the repo.)* |
| **2** | **Practice Session Too Long (4 Days Total)** (running separate 2-day practices for Spoken and Written) | Caused participant fatigue before formal conditions began and stretched total session duration beyond target. | **Merged into ONE 2-Day Combined Practice (`mvp_2day`):** **Day 1 = Spoken** (Morning Water → Afternoon Light → Night Clear) and **Day 2 = Written** (Morning Water → Afternoon Double Light), switching modality automatically overnight (~1.5 min total). Practice rounds no longer auto-download junk CSV files. |
| **3** | **Post-Study Survey Fatigue (4th Form + Interview Overlap)** | Asking participants to fill out a separate Final Comparison form right before the verbal interview felt repetitive and slowed wrap-up. | **Dropped Form 4 (Final Comparison)** and merged its highest-signal preference & learning/reminder items into a lean **5-Question Verbal Exit Interview (~2–3 min)**. Total participant forms reduced from 4 → **3** (`Consent`, `Background`, `Post-Condition ×2`). |
| **4** | **Linguistic Ambiguity (`"light"` vs. `Light` Cube)** | Prompts like *"A single light drink of water"* and *"a light touch of nutrients"* caused participants to confuse the adjective `"light"` with the Yellow **Light** cube. | Audited all 11 prompts, fixed 4 ambiguous lines (`lightly → gently`, `single light drink → small drink`, `light touch → mild touch`, `fresh nutrients → morning meal`), and regenerated all 4 matching Gemini TTS `.m4a` clips. |
| **5** | **Multi-Device Cloud Sync Stalls & Multi-`/admin` Collisions** | Two open `/admin` tabs on the shared room triggered an ACK feedback loop and hit free relay rate limits, causing `/plant` to miss updates; iOS Safari also blocked Prompt #2+ via `new Audio()`. | Added **1-click Private Rooms** (`Keyu / Siyi / Shri / Alessio / Random`) + auto-wired Device QRs inside `/admin`, atomic bundled cloud messages (-70% traffic), local-only ACK, duplicate-`/admin` conflict banner, WebSocket stall watchdog, and unlocked `Web AudioContext` playback for all 19 clips. |
| **6** | **Informed Consent Granularity & Mobile Scale Ergonomics** | Participants needed separate recording consent (internal analysis vs. public YouTube), Full Name identification decoupled from `Participant ID`, and mobile-friendly NASA-TLX scales. | Migrated to **Tally.so** (3 active forms), added `Full Name` on Consent (not linked to `PXX`), split internal vs. YouTube recording checkboxes, set NASA-TLX to clean `0–10` scale, and hid A/B/C/D option badges. |

---

## 2. Updated v4 Standardized Setup & Flow (3 Devices · 3 Forms · ~15 min)

```mermaid
flowchart LR
    ADMIN["Laptop: /admin\n1 Tab · Private Room\nWizard of Oz + Auto CSV"] <-->|"Cloud Sync"| PLANT["Phone: /plant\n3D Mr. Basil + Voice\n(Vol 75%, Mute OFF)"]
    ADMIN <-->|"Cloud Sync"| PROMPT["Tablet/Screen: /prompt\nWritten Text Display\n(Auto Standby in Spoken)"]
    PART["Participant + 6 Cubes\n+ Transparent Box"] -.->|"Experimenter observes\n& clicks matching cube"| ADMIN
```

### Updated Briefing & Wording Checks (Wizard of Oz Edition)
- **Removed `"with the code facing down"`** from the *How the Game Works* talk on `/survey` — participants can place colored cubes naturally onto the box without worrying about marker orientation.
- **Kept `"place cubes one by one"`** — pausing ~1 second between cubes lets the WoZ experimenter click cleanly and keeps per-cube telemetry accurate.
- **Added 2-Day Combined Practice intro** — explicitly prepares participants that Day 1 is Spoken and Day 2 automatically switches to Written.

---

## 3. Two Small Things to Double-Check Before Formal Sessions (WoZ Methodological Rigor)

1. **Consistent Wizard-of-Oz Clicking Cadence (Latency Control):**
   - Because the experimenter clicks the cube button in `/admin`, there is a tiny human reaction lag (~200–400 ms). As long as the **same experimenter clicks consistently** across both Condition 1 and Condition 2 for a given participant, that constant offset cancels out completely in within-subject comparisons (`Spoken − Written`). Mention this transparently in the **Method / Apparatus** section of the DT2140 report!
2. **Keep the Experimenter's Clicks Silent & Out of Sight:**
   - Position the laptop slightly angled away from the participant (and mute laptop click sounds / use light trackpad taps) so the participant stays immersed in caring for Mr. Basil rather than watching the experimenter's fingers!
