/**
 * Regenerates Mr. Basil's CALM, WARM, NATURAL Growth-Arc Voice Clips (v3)
 * Uses calm prebuilt Gemini voices (no exaggerated cartoon pitch swings!) with
 * subtle youthful -> warm -> cozy mature progression across Days 1 to 5.
 *
 * Usage:
 *   node scripts/generate_voices_gemini.mjs --force   (overwrites old clips with v3 wording & calm tone)
 */

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  SCENARIOS,
  NIGHT_CLEAR_PROMPTS,
  FINAL_PROMPT,
  WRONG_FEEDBACK_PROMPTS
} from '../shared/scenarios.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ENV_PATH = path.join(ROOT, '.env');
const AUDIO_DIR = path.join(ROOT, 'public', 'audio');
const FORCE = process.argv.includes('--force');

function loadApiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();
  if (!fs.existsSync(ENV_PATH)) {
    throw new Error('Missing .env file in project root with GEMINI_API_KEY=...');
  }
  const lines = fs.readFileSync(ENV_PATH, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (k === 'GEMINI_API_KEY' && v) return v;
  }
  throw new Error('GEMINI_API_KEY not found inside .env');
}

const API_KEY = loadApiKey();
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

fs.mkdirSync(AUDIO_DIR, { recursive: true });

// Calm, natural, non-cartoonish voices with gentle maturation arc:
// Day 1-2: Leda (soft, softly youthful, clear)
// Day 3-4: Zephyr (warm, friendly, natural)
// Day 5 & Finale: Kore / Sulafat (calm, warm, gently mature)
const VOICES = {
  baby: 'Leda',
  young: 'Zephyr',
  mature: 'Sulafat'
};

function convertWavToM4a(wavPath, m4aPath) {
  execFileSync('/usr/bin/afconvert', ['-f', 'm4af', '-d', 'aac', wavPath, m4aPath]);
  fs.unlinkSync(wavPath);
}

async function synthesizeClip({ promptId, text, voice, style }) {
  const outM4a = path.join(AUDIO_DIR, `${promptId}.m4a`);
  if (!FORCE && fs.existsSync(outM4a)) {
    console.log(`⏭️ Skipping existing ${promptId}.m4a`);
    return { calledApi: false };
  }

  const tmpWav = path.join(AUDIO_DIR, `${promptId}.tmp.wav`);
  const modelsToTry = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'];

  for (const modelName of modelsToTry) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      const res = await fetch(`${BASE_URL}/interactions`, {
        method: 'POST',
        headers: {
          'x-goog-api-key': API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: modelName,
          input: [
            {
              type: 'user_input',
              content: [
                {
                  type: 'text',
                  text,
                  annotations: [{ type: 'speech_metadata', style }]
                }
              ]
            }
          ],
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice }] }
        })
      });

      if (res.status === 429) {
        const errBody = await res.text();
        console.log(`⏳ 429 on ${modelName} for ${promptId}: ${errBody.slice(0, 140)}`);
        if (errBody.toLowerCase().includes('day') || errBody.toLowerCase().includes('daily')) {
          break;
        }
        await sleep(22000);
        continue;
      }

      if (!res.ok) {
        const errText = await res.text();
        console.log(`⚠️ ${modelName} HTTP ${res.status} for ${promptId}: ${errText.slice(0, 180)}`);
        break;
      }

      const json = await res.json();
      let audioB64 = null;
      for (const step of json.steps || []) {
        if (step.type !== 'model_output') continue;
        for (const item of step.content || []) {
          if (item.type === 'audio' && item.data) audioB64 = item.data;
        }
      }
      if (!audioB64) throw new Error(`No audio returned for ${promptId}`);

      fs.writeFileSync(tmpWav, Buffer.from(audioB64, 'base64'));
      convertWavToM4a(tmpWav, outM4a);
      const kb = (fs.statSync(outM4a).size / 1024).toFixed(1);
      console.log(`✅ ${promptId}.m4a (${kb} KB via ${modelName} / ${voice})`);
      return { calledApi: true };
    }
  }
  return { calledApi: false, quotaExhausted: true };
}

async function main() {
  const clips = [];

  const addScenarioDays = (days) => {
    for (const step of days) {
      let persona = 'baby';
      let style =
        'calm, warm, natural conversational tone, clear steady pacing, subtle friendliness, not theatrical or exaggerated';
      if (step.day <= 2) {
        persona = 'baby';
        style =
          'softly youthful, warm, calm and friendly conversational tone, clear steady everyday speech, gentle curiosity, not cartoonish or exaggerated';
      } else if (step.day <= 4) {
        persona = 'young';
        style =
          'warm, natural, friendly conversational tone, clear and steady museum-guide pacing, gentle pleasant warmth, no theatrical pitch swings';
      } else {
        persona = 'mature';
        style =
          'calm, warm, gently mature and natural conversational tone, steady clear pacing, reassuring and appreciative, not dramatic';
      }
      clips.push({ promptId: step.promptId, text: step.text, voice: VOICES[persona], style });
    }
  };

  addScenarioDays(SCENARIOS.study_5day_main.days);
  // Practice Day 1 Spoken clips + Practice Night Clear (Day 2 Practice is Written-only)
  addScenarioDays(SCENARIOS.mvp_2day.days.filter((d) => d.conditionOverride === 'spoken'));
  if (SCENARIOS.mvp_2day.nightClearPrompts?.[1]) {
    const nc = SCENARIOS.mvp_2day.nightClearPrompts[1];
    clips.push({
      promptId: nc.promptId,
      text: nc.text,
      voice: VOICES.baby,
      style: 'calm, soft, natural evening tone, clear and relaxed pacing, not exaggerated'
    });
  }
  // Parallel Set B 5-Day Study clips
  addScenarioDays(SCENARIOS.study_5day_setB.days);

  for (const [dayStr, obj] of Object.entries(NIGHT_CLEAR_PROMPTS)) {
    const d = Number(dayStr);
    clips.push({
      promptId: obj.promptId,
      text: obj.text,
      voice: VOICES[d <= 2 ? 'baby' : 'young'],
      style: 'calm, soft, natural evening tone, clear and relaxed pacing, not exaggerated'
    });
  }

  clips.push({
    promptId: FINAL_PROMPT.promptId,
    text: FINAL_PROMPT.text,
    voice: VOICES.mature,
    style: 'warm, calm, sincere and natural conversational tone, gentle gratitude, steady clear pace'
  });

  for (const obj of Object.values(WRONG_FEEDBACK_PROMPTS)) {
    clips.push({
      promptId: obj.promptId,
      text: obj.text,
      voice: VOICES.young,
      style: 'calm, gentle, polite and friendly conversational reminder, natural steady tone'
    });
  }

  console.log(`\n🎙️ Regenerating ${clips.length} calm natural Mr. Basil v3 clips...\n`);
  let done = 0;
  let quotaHit = 0;
  for (let i = 0; i < clips.length; i++) {
    const res = await synthesizeClip(clips[i]);
    if (res.quotaExhausted) {
      quotaHit++;
      console.log(`⚠️ Daily Gemini TTS Free Tier quota reached at clip ${clips[i].promptId}.`);
      break;
    }
    done++;
    if (res.calledApi && i < clips.length - 1) {
      await sleep(21500);
    }
  }
  console.log(`\nDone: ${done}/${clips.length} updated (quota stops: ${quotaHit}).`);
}

main().catch((err) => {
  console.error('❌ Failed:', err.message);
  process.exit(1);
});
