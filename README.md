# 🌿 Houseplant Lab — DT2140 Multimodal Interaction Prototype (Group 12)

Interactive tabletop museum game teaching visitors how to care for a virtual basil plant (**Mr. Basil**) using **6 physical resource cubes** (2× Water, 2× Sunlight, 2× Fertilizer) placed on a **transparent ArUco sensor box**, comparing **Spoken prompts (phone)** vs. **Written prompts (secondary display)**.

---

## ✨ Key Features
- **Clay-Style 3D Mr. Basil (`/plant`)**: Handcrafted matte polymer-clay aesthetic in Three.js with **5 botanical growth stages** (Day 1 Seedling → Day 5 Mature Flowering Basil), unmistakable deficiency cues (thirsty drooping + dry soil, low-light dim leaning, low-nutrient yellow leaves), dynamic **Morning / Afternoon / Evening / Overnight** windowsill lighting, and shared non-speech **Sonification** *(deliberately uses a dedicated 3D windowsill stage instead of camera AR to maximize UX clarity and experimental control — see `docs/01_Architecture_and_Tradeoffs_ADR.md`)*.
- **Strict Dual-Condition Isolation (`/plant` & `/prompt`)**:
  - **Spoken Condition**: Mr. Basil speaks first-person prompts from the phone; secondary display stays in standby.
  - **Written Condition**: High-contrast museum card appears on the secondary display; phone speech stays muted while 3D visuals and sonification remain 100% identical.
- **6-Cube Daily Inventory & Nighttime Cube-Retrieval Loop**:
  - 2 physical cubes per resource (`ID 0–1` Blue Water, `ID 2–3` Yellow Sunlight, `ID 4–5` Brown Fertilizer) allow multiple care actions per day while placed cubes remain on top of the transparent box.
  - At **Night**, Mr. Basil asks the player to **remove all cubes from the transparent box** → triggers **Overnight Growth** and resets all 6 cubes for the next morning!
- **Built-in Scenarios**:
  - **2-Day MVP (`mvp_2day`, ~2 min)**: 6 trials across 2 days + 1 Night Clear transition.
  - **5-Day Full Study — Set A & Set B (`study_5day_setA` / `study_5day_setB`, ~15 min full within-subjects study)**: 12 balanced trials each (5×Water, 4×Sunlight, 3×Fertilizer, 2–3 actions/day + 4 Night Clears), matched word count (14–16 words).
  - **Independent Transfer Check (`transfer_check`)**: 3 silent visual-only diagnosis trials for learning evaluation.
- **Authoritative Timing & CSV Export (`/admin`)**: Unified server clock records `promptOnsetTs`, `promptEndTs`, `cubePlacedTs`, `rtTotalMs`, `rtPostAudioMs`, `firstAttemptCorrect`, and supports one-click `sensorError` flagging + Wizard-of-Oz fallback.

---

## 📚 Product & Engineering Documentation (`docs/`)
- [01_Architecture_and_Tradeoffs_ADR.md](./docs/01_Architecture_and_Tradeoffs_ADR.md) — System architecture, state machine, and key UX/engineering trade-offs (including **ADR-1: Why we dropped AR in favor of a dedicated 3D clay windowsill stage**)
- [02_Data_Model_and_API_Contract.md](./docs/02_Data_Model_and_API_Contract.md) — Supabase/Lovable Realtime schemas (`session_state`, `trial_logs`), 6-cube ArUco mapping (`ID 0–5`), and REST/SSE event contracts
- [03_Tracking_Plan_QA_and_FMEA.md](./docs/03_Tracking_Plan_QA_and_FMEA.md) — Accuracy/RT/NASA-TLX metric definitions, pre-test QA checklist, and live-study failure fallback runbook

---

## 🚀 Quick Start (Local Run)

Requires **Node.js 18+**.

```bash
npm install
npm run build
npm start
```

Open **`http://localhost:3000/`** on your laptop to view **scannable QR codes** and direct links:
- **Split-Screen Preview (one laptop)**: `http://localhost:3000/demo`
- **Phone — 3D Mr. Basil**: `http://<LAN-IP>:3000/plant`
- **Secondary Display — Written Prompts**: `http://<LAN-IP>:3000/prompt`
- **Experimenter & Wizard-of-Oz Console**: `http://localhost:3000/admin`

---

## 📷 Hardware Setup: Transparent Box + Smartphone Camera + 6 ArUco Cubes

All 6 cubes sit on top of a clear acrylic/plastic box (`12–18 cm` tall) with a spare smartphone (or USB webcam) lying screen-down inside looking straight upward at bottom-face ArUco markers (`DICT_4X4_50`):

| ArUco ID | Resource | Cube Color | Copy |
| :---: | :--- | :--- | :---: |
| `0` | `water` | Blue | #1 |
| `1` | `water` | Blue | #2 |
| `2` | `sunlight` | Yellow | #1 |
| `3` | `sunlight` | Yellow | #2 |
| `4` | `fertilizer` | Brown | #1 |
| `5` | `fertilizer` | Brown | #2 |

### Run the Under-Box Detector (`aruco-detector/`)
```bash
cd aruco-detector
pip install opencv-contrib-python requests

# 1. Generate printable 6-marker sheet (keep white borders intact!)
python generate_markers.py

# 2. Run detector (use --cam 1 for iPhone Continuity Camera / DroidCam / Iriun)
python detect_cubes.py --hub http://localhost:3000 --cam 1
```
- When any **new** cube ID (`0–5`) stays visible for 5 frames, the script sends `POST /api/cube`.
- At **Night**, when **all cubes are removed** from the transparent box for `0.8s`, the script automatically sends `POST /api/box/cleared` to trigger Overnight Growth!

---

## 📡 Troubleshooting Phone LAN Connections (`http://192.168.x.x:3000/...`)
If your phone/tablet cannot load the LAN IP page:
1. **Campus Wi-Fi (e.g., `eduroam`) blocks device-to-device LAN connections (AP Isolation)!**
   - **Recommended 100% reliable lab setup**: Turn on one phone's **Personal Hotspot**, connect the Mac + display phone + tablet to that hotspot, and run `npm start` so the hotspot LAN IP is printed.
2. Disable any active **VPN** on the laptop and phone, and verify the phone is on the **same Wi-Fi** (not 4G/5G).
3. On **iOS (iPhone/iPad)**: enable *Settings → Safari / Chrome → Local Network*.
4. Both `/plant` and `/prompt` include a live connection badge (`🟢 Live` / `🟠 Reconnecting`) and automatic REST polling fallback if Wi-Fi drops SSE.

---

## 🎙️ Optional Studio Pre-Recorded Voice Clips
By default, Mr. Basil uses tuned Web Speech API (`speechSynthesis`). For studio-identical voice duration across all participants, place `.mp3` files matching each `promptId` in `public/audio/<promptId>.mp3` (e.g., `public/audio/setA_d1_t1_water.mp3`) — the Audio Engine automatically prefers local MP3s over TTS.
