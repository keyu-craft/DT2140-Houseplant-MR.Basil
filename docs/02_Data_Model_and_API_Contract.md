# 02 · Data Model & API Event Contract

**Purpose:** Single source of truth aligning Frontend (`/plant`, `/prompt`, `/admin`), Backend Hub (`server.mjs` or Lovable/Supabase), Hardware Sensing (`aruco-detector/detect_cubes.py`), and Evaluation Analysis (CSV export for Alessio).

---

## 1. Database Schema (Supabase / Lovable Cloud Ready)

Following enterprise event-driven design, **mutable real-time UI state** and **immutable experimental telemetry logs** are strictly separated into two tables:

### Table A: `session_state` (Single Active Row `id = 'main'`, Realtime Enabled)
Drives live synchronization across Phone (`/plant`), Secondary Display (`/prompt`), and Experimenter Console (`/admin`).

| Column | Type | Example / Enum | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `text` (PK) | `'main'` | Single active installation row |
| `session_id` | `text` | `'P04_spoken_study_5day_setA_8192'` | Unique per round |
| `participant_id` | `text` | `'P04'` | Anonymized participant code |
| `scenario_id` | `text` | `'mvp_2day'` \| `'study_5day_setA'` \| `'study_5day_setB'` \| `'transfer_check'` | Active scenario preset |
| `condition` | `text` | `'spoken'` \| `'written'` \| `'transfer_no_prompt'` | Strict modality control |
| `status` | `text` | `'idle'` \| `'active'` \| `'awaiting_clear'` \| `'overnight'` \| `'completed'` | State machine phase |
| `trial_index` | `int` | `0..11` (`-1` when idle) | Zero-based trial pointer |
| `day` | `int` | `1..5` | Current simulated day |
| `time_of_day` | `text` | `'morning'` \| `'afternoon'` \| `'evening'` | Controls 3D windowsill lighting |
| `growth_stage` | `int` | `0..4` | Seedling (0) → Mature (4) |
| `visual_need` | `text` | `'healthy'` \| `'thirsty'` \| `'low_light'` \| `'low_nutrient'` | Drives 3D plant animation cues |
| `active_prompt` | `jsonb` | `{ trialId, promptId, text, condition, isNightClear, nonce }` | Current prompt payload |
| `box_inventory` | `jsonb` | `{ cubesOnBox: [...], remaining: { water: 2, sunlight: 2, fertilizer: 2 } }` | Daily 6-cube tracking |
| `last_feedback` | `jsonb` | `{ resource, isCorrect, sonification, leveledUp, nonce }` | Triggers particle + audio feedback |
| `updated_at` | `timestamptz` | `now()` | Server timestamp |

### Table B: `trial_logs` (Append-Only Fact Table)
Never overwrites historical trials; exports 1:1 to RFC-4180 CSV for statistical analysis.

| Column | Type | Unit / Format | Analytical Purpose |
| :--- | :--- | :--- | :--- |
| `log_index` | `int` | `0, 1, 2...` | Monotonic sequence |
| `timestamp_iso` | `timestamptz` | ISO-8601 UTC | Audit trail |
| `participant_id` | `text` | `'P01'` | Within-subjects grouping key |
| `session_id` | `text` | string | Round identifier |
| `scenario_id` | `text` | `'study_5day_setA'` / `'study_5day_setB'` | Counterbalancing check |
| `condition` | `text` | `'spoken'` \| `'written'` \| `'transfer_no_prompt'` | Independent variable (IV) |
| `trial_id` | `int` | `1..12` | Trial order |
| `day` / `time_of_day` / `growth_stage` | `int` / `text` / `int` | `1..5`, `'morning'`, `0..4` | Contextual covariates |
| `prompt_id` | `text` | `'setA_d1_t1_water'` | Exact stimulus reference |
| `expected_resource` | `text` | `'water'` \| `'sunlight'` \| `'fertilizer'` | Ground truth target |
| `placed_resource` | `text` | `'water'` \| `'sunlight'` \| `'fertilizer'` | Actual participant action |
| `marker_id` | `int` (nullable) | `0..5` | Physical cube ID (`null` in WoZ) |
| `attempt_number` | `int` | `1, 2...` | Tracks retries within one trial |
| `is_correct` | `bool` | `true` / `false` | Exact attempt correctness |
| `first_attempt_correct` | `bool` | `true` / `false` | **Primary Effectiveness DV** |
| `prompt_onset_ts` | `bigint` | epoch `ms` | Server clock when audio started / text painted |
| `prompt_end_ts` | `bigint` (nullable) | epoch `ms` | Server clock when spoken audio finished |
| `cube_placed_ts` | `bigint` | epoch `ms` | Server clock when cube placement arrived |
| `rt_total_ms` | `int` | `ms` | **`cube_placed_ts - prompt_onset_ts`** (Primary Efficiency DV) |
| `rt_post_audio_ms` | `int` (nullable) | `ms` | **`cube_placed_ts - prompt_end_ts`** (Spoken modality lag control) |
| `input_source` | `text` | `'sensor'` \| `'wizard_of_oz'` | Separates camera vs manual override |
| `sensor_error` | `bool` | `false` / `true` | Exclusion flag for hardware misses |

---

## 2. Physical 6-Cube ArUco ID Mapping (`DICT_4X4_50`)

| Marker ID | `resource` | Physical Cube | Copy | Notes |
| :---: | :--- | :--- | :---: | :--- |
| `0` | `"water"` | Blue Cube | #1 | Keep ≥ 5 mm white quiet-zone border |
| `1` | `"water"` | Blue Cube | #2 | Allows 2nd water cube on box same day |
| `2` | `"sunlight"` | Yellow Cube | #1 | Bottom-face only (top stays clean) |
| `3` | `"sunlight"` | Yellow Cube | #2 | Allows 2nd sunlight cube on box same day |
| `4` | `"fertilizer"` | Brown Cube | #1 | Bottom-face only |
| `5` | `"fertilizer"` | Brown Cube | #2 | Backup / second nutrient cube |

---

## 3. REST & Event API Contract

### 3.1 Cube Placed (`Shri OpenCV Script` or `Admin WoZ` → Hub)
`POST /api/cube`
```json
{
  "resource": "water",
  "markerId": 0,
  "source": "sensor"
}
```
- **Debounce rule (client-side in `detect_cubes.py`):** Must observe the same new `markerId` for **5 consecutive frames (~150 ms)** before sending, and latch that `markerId` until removed so a resting cube never spams duplicate events.

### 3.2 Transparent Box Cleared at Night (`Shri OpenCV Script` or `Admin WoZ` → Hub)
`POST /api/box/cleared`
```json
{
  "source": "sensor"
}
```
- **Trigger rule:** Sent automatically once `visible_ids` transitions from `≥ 1` cube to `0` cubes for **0.8 consecutive seconds**. Advances `awaiting_clear` → `overnight` → next day's growth stage.

### 3.3 Display Onset / End Acknowledgment (`Phone` or `Secondary Display` → Hub)
`POST /api/ack`
```json
{
  "type": "onset",
  "trialId": 3,
  "clientRole": "written_display"
}
```
- `plant_phone` fires `type: "onset"` inside `audio.onplay` / `utter.onstart`, and `type: "end"` inside `audio.onended` / `utter.onend`.
- `written_display` fires `type: "onset"` inside double `requestAnimationFrame` right as the text card paints on screen.
- **Why server clock?** Because `POST /api/ack` and `POST /api/cube` are timestamped on the **same Hub clock**, cross-device clock skew between Phone, Tablet, and Laptop is eliminated.

### 3.4 Session Control & Log Export
- `POST /api/session/start` — `{ participantId, condition, scenarioId }`
- `POST /api/control/next` | `/api/control/replay` | `/api/control/reset`
- `POST /api/log/flag-sensor-error` — `{ logIndex }` (toggles `sensorError` flag)
- `GET /api/logs.csv` — Downloads clean CSV for R / Python / SPSS analysis
- `GET /events` — Server-Sent Events stream (`state`, `prompt`, `feedback`, `overnight`, 15s keepalive ping)
