# Houseplant Lab · Admin Setup Flowchart & Full Questionnaire Pack (DT2140)

> [!TIP]
> This guide is designed for **any team member** (Keyu, Shri, Siyi, Alessio) to run standardized, zero-install sessions using `https://mrbasil.vercel.app` on any laptop + phones over campus Wi-Fi (`eduroam`) or 5G.

---

## Part 1 · Admin Team Setup & Execution Flowcharts

### 1.1 Physical & 4-Device Setup Architecture

```mermaid
flowchart LR
    subgraph EXP["Experimenter Side (Hidden from Participant)"]
        LAPTOP["Laptop: /admin\n(ONLY 1 tab open)\nStart Round + Auto CSV"]
    end

    subgraph TABLE["Participant Table Setup"]
        PLANT["Phone 1: /plant\n3D Mr. Basil + Voice\n(Volume 75%, Mute OFF)"]
        PROMPT["Tablet or Screen: /prompt\nWritten Prompt Display\n(Auto Standby in Spoken)"]
        BOX["Transparent Acrylic Box\n(Place Cubes on Lid)"]
        CAM["Phone 2 inside Box: /camera\nDark Box Mode ON\nScans ArUco ID 0-5"]
        CUBES["6 Physical Cubes\nBlue 0-1: Water\nYellow 2-3: Light\nBrown 4-5: Nutrients"]
    end

    CLOUD["Vercel Cloud Sync\n(mrbasil.vercel.app)\nZero-Install HTTPS"]

    CUBES -->|"Placed on lid"| BOX
    BOX -.->|"Under-box view"| CAM
    CAM -->|"Cube / Box Clear"| CLOUD
    LAPTOP <-->|"Start / State / Logs"| CLOUD
    CLOUD -->|"3D State + Voice"| PLANT
    CLOUD -->|"Written Text"| PROMPT
```

#### 60-Second Pre-Flight Checklist (Before Participant Arrives)

| Step | Device | Exact Action | Verify |
| :--- | :--- | :--- | :--- |
| **1** | **Laptop** | Open **ONLY ONE** tab of `https://mrbasil.vercel.app/admin` (close `/demo`) | Green badge `CLOUD SYNC (dt2140g12)` + `Auto-download CSV` checked |
| **2** | **Phone 1 (Plant)** | Scan `/plant` QR, turn **OFF** physical Mute switch, set volume to **75%**, tap screen once | Green `Cloud Live` dot + unlock pill disappears |
| **3** | **Phone 2 (Box Camera)** | Scan `/camera` QR → tap **Start Box Camera** → verify green boxes on all 6 cubes → tap **Dark Box Mode** → place inside box (plug in power bank if needed) | Screen goes black (no acrylic glare), green pulse visible |
| **4** | **Tablet / Screen (Written)** | Scan `/prompt` QR and place beside the box | Displays `Waiting for Round` (or Standby during Spoken) |
| **5** | **Warm-Up Pre-Load (2-Day MVP)** | In `/admin`, set `Participant ID = PRACTICE` and `Scenario = 2-Day Quick MVP`, then click **Clear Logs** (ready for Step 5 Warm-Up Task) | System pre-loaded for Step 5 `2-Day Quick MVP` warm-up with `0` logged rows |

---

### 1.2 End-to-End 10-Step Experimenter Protocol Flowchart

```mermaid
flowchart TD
    S0["0. Pre-Flight Check\n4 devices connected + Reset in /admin"] --> S1
    S1["1. Say Hello & Welcome\nMake participant comfortable (~1 min)"] --> S2
    S2["2. Informed Consent\nExplain purpose, anonymity & right to stop\nParticipant signs consent"] --> S3
    S3["3. Pre-Experience Survey\nDemographics, plant routine & baseline (~1.5 min)"] --> S4
    S4["4. Explain Setup\nShow Mr. Basil, 6 cubes (2 each), transparent box\nExplain Nighttime cube removal (~1 min)"] --> S5
    S5["5. Game Test / Warm-up (~1.5 min)\n/admin: PID=PRACTICE + Scenario=2-Day Quick MVP\nComplete 2-day practice (cubes + Night clear + Day 2 growth)\nThen switch to 5-Day Full Study + Clear Logs"] --> CB

    CB{"Counterbalance Check\nParticipant ID Odd or Even?"}
    CB -->|"Odd PID (P01, P03...)"| C1A["6. Condition 1: SPOKEN\n/admin: PID=P01 + Spoken + 5-Day Full Study\nClick Start Round (~4-5 min)"]
    CB -->|"Even PID (P02, P04...)"| C1B["6. Condition 1: WRITTEN\n/admin: PID=P02 + Written + 5-Day Full Study\nClick Start Round (~4-5 min)"]

    C1A --> AUTO1["Auto-CSV Downloaded!\nP01_spoken_DATE.csv"]
    C1B --> AUTO1B["Auto-CSV Downloaded!\nP02_written_DATE.csv"]

    AUTO1 --> SV1["7. Survey 1\nNASA-TLX + UEQ-S + 4 Modality Items (~2 min)"]
    AUTO1B --> SV1

    SV1 --> C2{"8. Condition 2 (Switch Modality)\nOdd -> Written | Even -> Spoken\nSame PID + Start Round (~4-5 min)"}
    C2 --> AUTO2["Auto-CSV Downloaded!\nPXX_cond2_DATE.csv"]
    AUTO2 --> SV2["9. Survey 2\nExact same 18-item survey (~2 min)"]
    SV2 --> COMP["10. Survey Comparison & Open Questions\nDirect preference + 2 learning Qs + Interview (~3 min)"]
    COMP --> END["Wrap-Up & Data Archive\nThank participant\nUpload both CSV files to Team Google Drive"]
```

> [!IMPORTANT]
> **Step 5 (2-Day MVP Warm-up) → Step 6 Switch & Live Troubleshooting:**
> - **During Step 5 (Game Test)**: Set `Participant ID = PRACTICE` and `Scenario = 2-Day Quick MVP` in `/admin` (~1.5 min, lets participants experience cubes + Nighttime Box-Clear + Day 2 Sprout growth). After finishing, switch to `Scenario = 5-Day Full Study`, enter the real `Participant ID` (`P01`), and click **Clear Logs** before starting Condition 1 (you can ignore/delete the `PRACTICE_*.csv` file).
> - **If a cube misreads during Condition 1 or 2**: If a participant clearly places the right cube on the box but the camera misses it for > 2 seconds, **quietly click the matching cube button in `/admin` (WoZ backup)** and click **Flag Sensor Error** on that row afterward so RT data stays clean.
> - **Spoken Replay reminder**: Tell the participant during Step 4: *"In Spoken mode, you can tap the Replay button on the phone anytime if you want Mr. Basil to repeat."*

---

## Part 2 · Complete Questionnaire Pack (Ready for Google Forms)

Total participant time across all surveys: **~7–8 minutes** (concise enough to prevent fatigue while giving strong quantitative + qualitative evidence for the DT2140 report).

---

### Survey 0 · Pre-Experience Questionnaire (Step 3 — Before Setup)

*Purpose: Capture participant background, English comfort, and **pre-study basil knowledge baseline** to evaluate educational impact.*

1. **Participant ID** *(Short text, filled by experimenter)*: `P01`, `P02`, …
2. **Age group** *(Multiple choice, optional)*: `18–24` / `25–34` / `35–44` / `45+` / `Prefer not to say`
3. **How comfortable are you understanding spoken and written English instructions?** *(1–5 scale)*
   - `1 = Not comfortable` … `5 = Very comfortable / Fluent`
4. **How experienced are you with taking care of indoor plants / herbs?** *(1–5 scale)*
   - `1 = No experience (I've never kept plants)` … `5 = Very experienced`
5. **How frequently do you use voice assistants or spoken interfaces (e.g., Siri, Alexa, voice navigation)?** *(1–5 scale)*
   - `1 = Never` … `5 = Daily`
6. **Pre-Study Plant Knowledge Check A** *(Multiple choice — baseline for learning gain)*:
   - *"If you just planted a basil seed in soil on Day 1, should you add fertilizer/nutrients right away?"*
   - Options: `Yes, immediately` / `No, wait until it grows true leaves` / `Not sure`
7. **Pre-Study Plant Knowledge Check B** *(Short text, 1 sentence)*:
   - *"Briefly, how do you usually decide when to water a plant or give it more light?"*

---

### Survey 1 & Survey 2 · Post-Condition Questionnaire (Steps 7 & 9 — 100% Identical Both Times)

*Administer immediately after Condition 1 (label which mode they just finished: `Spoken` or `Written`), and administer the **exact same 18 items** immediately after Condition 2.*

*Header fields:*
- **Participant ID**: `P__`
- **Which condition did you JUST complete?** `Spoken (Voice from Phone)` / `Written (Text on Secondary Screen)`

#### Block 1: Perceived Workload — Raw NASA-TLX (6 items, 1–7 scale)
*(Tip: Using a 1–7 Likert scale in Google Forms is much faster on mobile than 0–100 and converts cleanly to 0–100 in analysis. Note: Item 4 is reverse-coded when computing total workload!)*

1. **Mental Demand:** How mentally demanding was it to understand the instructions and decide which cubes to place? *(1 = Very Low … 7 = Very High)*
2. **Physical Demand:** How physically demanding was handling the cubes and looking between the displays? *(1 = Very Low … 7 = Very High)*
3. **Temporal Demand:** How hurried or rushed did the pace of the task feel? *(1 = Very Low … 7 = Very High)*
4. **Performance:** How successful were you in taking care of Mr. Basil during this round? *(1 = Very Successful … 7 = Not Successful — reverse polarity)*
5. **Effort:** How hard did you have to work to complete the 5-day care routine accurately? *(1 = Very Low … 7 = Very High)*
6. **Frustration:** How confused, stressed, or irritated did you feel during this round? *(1 = Very Low … 7 = Very High)*

#### Block 2: User Experience & Usability — UEQ-S (Short Version, 8 Bipolar Items, -3 to +3)
*"Please rate your experience in this round by choosing the circle closest to the word that best describes it:"*

*Pragmatic Quality (Usability & Clarity):*
1. `Obstructive` ○ ○ ○ ○ ○ ○ ○ `Supportive`
2. `Complicated` ○ ○ ○ ○ ○ ○ ○ `Easy`
3. `Inefficient` ○ ○ ○ ○ ○ ○ ○ `Efficient`
4. `Confusing` ○ ○ ○ ○ ○ ○ ○ `Clear`

*Hedonic Quality (Engagement & Enjoyment):*
5. `Boring` ○ ○ ○ ○ ○ ○ ○ `Exciting`
6. `Not interesting` ○ ○ ○ ○ ○ ○ ○ `Interesting`
7. `Conventional` ○ ○ ○ ○ ○ ○ ○ `Inventive`
8. `Usual` ○ ○ ○ ○ ○ ○ ○ `Leading edge`

#### Block 3: Modality & Houseplant-Specific Items (4 items, 1 = Strongly Disagree to 7 = Strongly Agree)
*Directly targets your DT2140 research questions (working memory, split-attention, social presence, and learning):*

1. **Memory & Dose Clarity:** *"It was easy to remember which resources and how many cubes Mr. Basil needed without second-guessing."*
2. **Attention Focus (Split-Attention):** *"Following the prompts did NOT pull my attention away from Mr. Basil and the physical cubes."*
3. **Emotional Connection / Social Presence:** *"In this mode, Mr. Basil felt alive and engaging to take care of."*
4. **Perceived Learning:** *"In this mode, I understood WHY Mr. Basil needed each resource at that time of day or growth stage."*

---

### Survey 3 · Direct Comparison & Open Questions (Step 10 — After Both Conditions)

#### Part A: Direct Head-to-Head Comparison (4 forced-choice items)
*Options for all 4 items: `Spoken (Voice)` / `Written (Text Display)` / `No preference`*

1. **Overall, which condition did you prefer?**
2. **Which condition felt easier and faster to follow accurately?**
3. **Which condition made Mr. Basil feel more expressive / enjoyable to care for?**
4. **Which condition helped you learn plant-care knowledge better?**

#### Part B: Post-Study Learning Transfer Check (2 quick items — pairs with Pre-Experience Q6 & Q7!)
5. **Basil Seed Check (Multiple choice):** *"Now that you finished the game: if you plant a basil seed on Day 1, when should you first give it nutrients?"*
   - Options: `Right away on Day 1 (Seed)` / `Day 2 (Sprout)` / `Around Day 3 once true leaves appear (Leafy)` / `Not sure`
6. **Daily Routine Transfer (1–2 sentences):** *"Imagine you have a real basil plant at home. Briefly describe what you would do in the morning, afternoon, and evening to keep it healthy."*

#### Part C: Open Questions / Short Exit Interview (5 questions, ~2–3 min, verbal notes or typed)
> [!NOTE]
> Ask these conversationally while taking quick bullet notes — participants give much richer insights when speaking than typing long paragraphs!

1. **Why Preference?**
   *"Why did you prefer the Spoken or Written condition overall? What stood out as easiest or hardest in each?"*
2. **Attention & Screen Switching (Multimodal Core Question):**
   *"How did it feel to manage your attention between Mr. Basil on the phone, the physical cubes on the box, and listening to the voice vs. reading the separate text screen?"*
3. **Working Memory & Ambiguity (Single vs. Double Needs):**
   *"Were there any moments where you forgot what Mr. Basil asked for—especially when two cubes were needed—or felt the urge to replay/re-read? How did that feel?"*
4. **Physical & Emotional Experience:**
   *"How did Mr. Basil's voice tone, 3D growth stages, sound effects, and clearing the cubes at night affect your experience?"*
5. **One Thing to Improve:**
   *"If this became a real museum exhibit or learning kit, what is one thing you would change or add?"*
