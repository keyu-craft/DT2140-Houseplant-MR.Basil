# 01 · System Architecture & Design Trade-offs (ADR)

**Project:** Houseplant Lab (DT2140 Multimodal Interactions — Group 12)  
**Scope:** Plant Display, Multimodal Prompts, 6-Cube Tabletop Sensing Integration & Real-Time State Hub  
**Status:** Locked for Internal Integration Test & Pilot Study

---

## 1. System Overview

Houseplant Lab is a short museum tabletop educational game (~2 min 2-Day MVP; ~15 min full within-subjects 5-Day Study) teaching visitors daily care routines for basil (*Ocimum basilicum*). A stationary smartphone displays a clay-style 3D virtual basil (**Mr. Basil**), while participants provide resources (**Water**, **Sunlight**, **Fertilizer**) by placing **6 physical cubes** (2 per resource) onto a transparent detection box.

The system evaluates two guidance modalities under strict experimental control:
- **Condition A (Spoken):** First-person voice prompts played from the plant's phone; secondary display stays in standby.
- **Condition B (Written):** Identical wording displayed on a separate secondary screen; phone speech stays muted.
- **Controlled Constants:** Identical 3D clay plant visual states, accelerated day–night lighting, particle effects, and non-speech sonification across both conditions.

---

## 2. Architecture Decision Records (Key UX & Engineering Trade-offs)

### ADR-1: Dropping Camera-Based AR in Favor of a Dedicated 3D Clay Windowsill Stage
- **Context:** Our early pre-study explored Pokémon GO–style camera AR to anchor the virtual plant on the physical tabletop.
- **Trade-off Analysis:**
  - *Interaction & UX:* Participants need both hands free to select and place physical cubes onto the sensor box; the phone acts as a stationary digital pot. Moving a phone to maintain AR surface tracking adds extraneous cognitive and motor load with no pedagogical gain.
  - *Educational Storytelling:* Teaching **when** to care for basil relies on unmistakable **Morning / Afternoon / Evening** lighting shifts and **Low-Light** dimming. A live indoor lab camera backdrop has static ceiling lighting and background clutter, weakening time-of-day and deficiency readability.
  - *Experimental Validity:* Removing AR eliminates camera tracking jitter, background visual confounds, device overheating, and browser camera-permission friction—guaranteeing identical visual stimuli across Spoken and Written conditions.
- **Decision:** **Remove AR completely.** Use a stylized handcrafted **polymer-clay (Claymorphism) 3D windowsill scene** in Three.js so tactile clay visuals pair naturally with physical cubes while giving full programmatic control over lighting and deficiency cues.

### ADR-2: Transparent Box + Internal Spare Smartphone Camera + 6 Bottom-Face ArUco Markers
- **Context:** Evaluated RFID (RC522/USB reader), Phone NFC, and Camera + ArUco markers.
- **Trade-off Analysis:**
  - *Phone NFC* suffers from tiny antenna sweet spots and lacks iOS Web NFC support.
  - *Basic RC522 RFID* has short read range (1–3 cm) and cannot easily track multiple cubes simultaneously resting on the box throughout a day.
  - *Transparent Box (12–18 cm height) + Screen-Down Spare Smartphone Rear Camera (Flash OFF, diffused side LED) + Bottom-Face `DICT_4X4_50` ArUco Markers (`ID 0–5`)* delivers `< 80 ms` latency, zero hand occlusion, clean unbranded cube tops, simultaneous multi-cube tracking, and automatic empty-box detection at night.
- **Decision:** Adopt the transparent box + internal smartphone camera (bridged via Continuity Camera / DroidCam / Iriun over USB into `aruco-detector/detect_cubes.py`).

### ADR-3: 6-Cube Daily Inventory (2 per Resource) + Nighttime Box-Clear Ritual
- **Context:** Physical budget is 2 cubes per resource (2 Blue Water, 2 Yellow Sunlight, 2 Brown Fertilizer = 6 cubes total), yet a 5-day study requires multiple actions per day (2–3 ops/day).
- **Decision:** Placed cubes remain on top of the transparent box throughout a single day (tracked individually via unique ArUco IDs `0–5`). At **Night**, the system enters `awaiting_clear` and prompts the participant to remove all cubes from the box. Once the camera detects an empty box (`POST /api/box/cleared`), overnight growth runs, the plant advances to the next stage, and all 6 cubes reset for the new morning.

### ADR-4: Dual-Mode Sync Topology (Local Hub / Cloud Realtime + Static Fallback)
- **Context:** Campus Wi-Fi (`eduroam`) blocks peer-to-peer LAN IP traffic, while static hosts (Vercel) do not run persistent SSE servers.
- **Decision:**
  - **Production / Multi-Device Study:** Run either the local Node Hub (`npm start` over Phone Personal Hotspot) OR cloud-hosted realtime state (Render Web Service via `render.yaml`, or **Lovable + Supabase Realtime** on `session_state` & `trial_logs`).
  - **Zero-Backend Static Preview:** `src/syncClient.js` automatically falls back to `BroadcastChannel + localStorage` on Vercel so `/demo`, `/plant`, `/prompt`, and `/admin` work seamlessly for remote review.

---

## 3. Core Session State Machine

| State | Entry Trigger | Allowed Inputs | Next State |
| :--- | :--- | :--- | :--- |
| `idle` | App launch / Reset | `Start Round`, Visual Sandbox Preview | `active` |
| `active` | Trial activated | `POST /api/cube` (`water` / `sunlight` / `fertilizer`), `Replay`, `Next` | `active` (wrong retry or next same-day trial), `awaiting_clear` (day's final action done), or `completed` |
| `awaiting_clear` | Final care action of Day `N` succeeded | `POST /api/box/cleared` (auto when box empty for `0.8s`, or Admin manual confirm). Extra cube placements ignored. | `overnight` |
| `overnight` | Box cleared at night | Automatic `2.6–2.8s` starry growth transition + resets daily 6-cube inventory to `{2,2,2}` | `active` (Day `N+1`, Stage `+1`) |
| `completed` | Final trial of Day 2 / Day 5 succeeded | `Reset`, `Export CSV` | `idle` |
