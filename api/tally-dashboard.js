const FORM_IDS = {
  consent: '6Dk5Ye',
  background: 'ArJ5YB',
  post: 'BE15Y7'
};

// Audit-safe PID remapping for Dec 21 submissions where teammate accidentally typed P03/P04
// (Raw Tally records are preserved untouched; actual orders matched P06 Speech->Text & P07 Text->Speech)
const SUBMISSION_PID_OVERRIDES = {
  Qo667V1: { pid: 'P06', note: 'Re-mapped from raw Tally "P03" (Dec 21)' }, // Background
  PRaa6WB: { pid: 'P06', note: 'Re-mapped from raw Tally "P03" (Dec 21)' }, // Post Speech
  PRaaEpb: { pid: 'P06', note: 'Re-mapped from raw Tally "P03" (Dec 21)' }, // Post Text
  '8N00JKO': { pid: 'P07', note: 'Re-mapped from raw Tally "P04" (Dec 21)' }, // Background
  q522oad: { pid: 'P07', note: 'Re-mapped from raw Tally "P04" (Dec 21)' }, // Post Text
  J1NNeOd: { pid: 'P07', note: 'Re-mapped from raw Tally "P04" (Dec 21)' } // Post Speech
};

function maskName(raw) {
  const s = String(raw || '').trim();
  if (!s) return 'Anonymous';
  const parts = s.split(/\s+/);
  return parts
    .map((p) => (p.length <= 1 ? p : `${p[0]}${'*'.repeat(Math.min(3, p.length - 1))}`))
    .join(' ');
}

function normalizePid(raw) {
  const s = String(raw || '').trim().toUpperCase();
  const m = s.match(/^P?0*(\d+)$/);
  if (!m) return s || null;
  const num = Number(m[1]);
  return `P${String(num).padStart(2, '0')}`;
}

async function fetchSubmissions(formId, apiKey) {
  const res = await fetch(`https://api.tally.so/forms/${formId}/submissions?limit=100`, {
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'tally-version': '2025-02-01'
    }
  });
  if (!res.ok) {
    throw new Error(`Tally ${formId} HTTP ${res.status}`);
  }
  return res.json();
}

function findAnswer(responses, questionId) {
  const item = (responses || []).find((r) => r.questionId === questionId);
  return item ? item.answer : null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const apiKey = process.env.TALLY_API_KEY;
  if (!apiKey) {
    res.status(200).json({
      ok: false,
      configured: false,
      message: 'Add TALLY_API_KEY in Vercel Project Settings -> Environment Variables to enable live Tally sync.'
    });
    return;
  }

  try {
    const [consentData, bgData, postData] = await Promise.all([
      fetchSubmissions(FORM_IDS.consent, apiKey),
      fetchSubmissions(FORM_IDS.background, apiKey),
      fetchSubmissions(FORM_IDS.post, apiKey)
    ]);

    // 1. Parse latest 5 Consent submissions (mask full names for GDPR safety on public URL)
    const consents = (consentData.submissions || [])
      .filter((s) => s.isCompleted)
      .slice(0, 6)
      .map((s) => {
        const nameRaw = findAnswer(s.responses, 'aAG45Z');
        const studyAns = findAnswer(s.responses, '6WxKjA');
        const mediaAns = findAnswer(s.responses, '7aZKLa');
        const mediaList = Array.isArray(mediaAns) ? mediaAns : mediaAns ? [String(mediaAns)] : [];
        const mediaJoined = mediaList.join(' | ').toLowerCase();

        return {
          id: s.id,
          submittedAt: s.submittedAt,
          maskedName: maskName(nameRaw),
          studyConsent: Array.isArray(studyAns) ? studyAns.length > 0 : Boolean(studyAns),
          internalRecording: mediaJoined.includes('internal project analysis'),
          youtubeConsent: mediaJoined.includes('youtube') || mediaJoined.includes('presentation')
        };
      });

    // 2. Aggregate Participant Roster status from Background + Post-Condition forms
    const participants = {};
    const ensure = (pid) => {
      if (!participants[pid]) {
        participants[pid] = {
          pid,
          hasBackground: false,
          completedModes: [],
          lastActivityAt: null,
          note: null
        };
      }
      return participants[pid];
    };

    for (const s of bgData.submissions || []) {
      if (!s.isCompleted) continue;
      const ov = SUBMISSION_PID_OVERRIDES[s.id];
      const pid = ov ? ov.pid : normalizePid(findAnswer(s.responses, 'A482Y0'));
      if (!pid) continue;
      const entry = ensure(pid);
      entry.hasBackground = true;
      if (ov?.note) entry.note = ov.note;
      if (!entry.lastActivityAt || s.submittedAt > entry.lastActivityAt) {
        entry.lastActivityAt = s.submittedAt;
      }
    }

    for (const s of postData.submissions || []) {
      if (!s.isCompleted) continue;
      const ov = SUBMISSION_PID_OVERRIDES[s.id];
      const pid = ov ? ov.pid : normalizePid(findAnswer(s.responses, '1NEdYQ'));
      if (!pid) continue;
      const modeRaw = findAnswer(s.responses, 'M65N2p');
      const modeStr = (Array.isArray(modeRaw) ? modeRaw.join(' ') : String(modeRaw || '')).toLowerCase();
      const mode = modeStr.includes('speech') ? 'spoken' : modeStr.includes('text') ? 'written' : null;
      const entry = ensure(pid);
      if (ov?.note) entry.note = ov.note;
      if (mode && !entry.completedModes.includes(mode)) {
        entry.completedModes.push(mode);
      }
      if (!entry.lastActivityAt || s.submittedAt > entry.lastActivityAt) {
        entry.lastActivityAt = s.submittedAt;
      }
    }

    res.status(200).json({
      ok: true,
      configured: true,
      fetchedAt: new Date().toISOString(),
      totals: {
        consent: consentData.totalNumberOfSubmissionsPerFilter?.all ?? consents.length,
        background: bgData.totalNumberOfSubmissionsPerFilter?.all ?? 0,
        post: postData.totalNumberOfSubmissionsPerFilter?.all ?? 0
      },
      latestConsent: consents[0] || null,
      recentConsents: consents,
      participants
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      configured: true,
      error: err?.message || 'Failed to fetch Tally submissions'
    });
  }
}
