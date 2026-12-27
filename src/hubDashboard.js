export const TALLY_FORMS = [
  {
    step: 'Form 1',
    name: 'Informed Consent',
    note: 'Full name, recording permission',
    id: '6Dk5Ye',
    fillUrl: 'https://tally.so/r/6Dk5Ye',
    editUrl: 'https://tally.so/forms/6Dk5Ye/edit',
    dataUrl: 'https://tally.so/forms/6Dk5Ye/submissions'
  },
  {
    step: 'Form 2',
    name: 'Pre-Study Background',
    note: 'Participant ID, age, plants, English, voice assistants, senses',
    id: 'ArJ5YB',
    fillUrl: 'https://tally.so/r/ArJ5YB',
    editUrl: 'https://tally.so/forms/ArJ5YB/edit',
    dataUrl: 'https://tally.so/forms/ArJ5YB/submissions'
  },
  {
    step: 'Form 3 (×2)',
    name: 'Post-Condition Survey',
    note: 'NASA-TLX, UEQ-S, Mr. Basil. Filled in after each round',
    id: 'BE15Y7',
    fillUrl: 'https://tally.so/r/BE15Y7',
    editUrl: 'https://tally.so/forms/BE15Y7/edit',
    dataUrl: 'https://tally.so/forms/BE15Y7/submissions'
  }
];

// Anchored to real study log: P01 = Pilot (excluded), P02 = Spoken (Set A) -> Written (Set B)
// Therefore: Even PIDs (P02, P04, P06...) = Spoken (Set A) -> Written (Set B)
//            Odd  PIDs (P03, P05, P07...) = Written (Set A) -> Spoken (Set B)
export function getParticipantPlan(num) {
  const pid = `P${String(num).padStart(2, '0')}`;
  if (num === 1) {
    return {
      pid,
      num,
      isPilot: true,
      round1: 'Pilot (test only)',
      round2: 'Excluded from analysis',
      shortOrder: 'Pilot (Excluded)'
    };
  }
  const isEven = num % 2 === 0;
  return {
    pid,
    num,
    isPilot: false,
    round1: isEven ? 'Spoken (Set A)' : 'Written (Set A)',
    round2: isEven ? 'Written (Set B)' : 'Spoken (Set B)',
    shortOrder: isEven ? 'Spoken (Set A) → Written (Set B)' : 'Written (Set A) → Spoken (Set B)'
  };
}

export function formatLocalTime(isoStr) {
  if (!isoStr) return '—';
  try {
    const d = new Date(isoStr);
    return d.toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  } catch {
    return isoStr;
  }
}

export async function fetchTallyDashboard() {
  try {
    const res = await fetch('/api/tally-dashboard', { cache: 'no-store' });
    if (!res.ok) return { ok: false, configured: false };
    return await res.json();
  } catch {
    return { ok: false, configured: false };
  }
}

export function computeNextAvailable(participantsMap = {}) {
  // P01 = Pilot, P02 = Known completed (Spoken -> Written)
  for (let n = 2; n <= 20; n++) {
    const pid = `P${String(n).padStart(2, '0')}`;
    if (n === 2) continue; // P02 already completed
    const rec = participantsMap[pid];
    if (!rec || (!rec.hasBackground && (!rec.completedModes || rec.completedModes.length === 0))) {
      return getParticipantPlan(n);
    }
  }
  return getParticipantPlan(20);
}

export function renderConsentSummaryHtml(data) {
  if (!data || !data.configured) {
    return `
      <div class="notice">
        <strong>Live consent status is not connected.</strong>
        Check the answers in the
        <a href="https://tally.so/forms/6Dk5Ye/submissions" target="_blank" rel="noopener"><strong>consent table ↗</strong></a>.
        To show them here, add <code>TALLY_API_KEY</code> in Vercel → Settings → Environment Variables and redeploy.
      </div>
    `;
  }
  if (!data.ok || !data.latestConsent) {
    return `<div class="note">No consent submissions found yet.</div>`;
  }

  const c = data.latestConsent;
  const recBadge = c.internalRecording
    ? `<span class="answer answer-yes">Internal recording: YES, OK to record</span>`
    : `<span class="answer answer-no">Internal recording: NO, DO NOT RECORD</span>`;

  const ytBadge = c.youtubeConsent
    ? `<span class="answer answer-ok">YouTube / presentation: YES</span>`
    : `<span class="answer">YouTube / presentation: NO</span>`;

  const recentRows = (data.recentConsents || [])
    .slice(1, 4)
    .map(
      (r) =>
        `<div>
          <span><strong>${r.maskedName}</strong> · ${formatLocalTime(r.submittedAt)}</span>
          <span>Internal: <strong>${r.internalRecording ? 'YES' : '<span class="is-no">NO</span>'}</strong></span>
          <span>YouTube: <strong>${r.youtubeConsent ? 'YES' : '<span class="is-no">NO</span>'}</strong></span>
        </div>`
    )
    .join('');

  return `
    <div class="consent">
      <div class="consent-head">
        <div>
          <strong>Latest consent:</strong> <code>${c.maskedName}</code> · <span class="note">${formatLocalTime(c.submittedAt)}</span>
        </div>
        <span class="note">Study agreed (${data.totals?.consent || 0} total)</span>
      </div>
      <div class="consent-answers" style="margin-bottom:${recentRows ? '10px' : '0'}">
        ${recBadge}
        ${ytBadge}
      </div>
      ${recentRows ? `<div class="consent-past">${recentRows}</div>` : ''}
    </div>
  `;
}

export function renderRosterTableHtml(data) {
  const participants = data?.participants || {};
  const nextPlan = computeNextAvailable(participants);

  const rows = [];
  for (let n = 1; n <= 20; n++) {
    const plan = getParticipantPlan(n);
    const rec = participants[plan.pid];
    let statusBadge = `<span class="status status-open">Available</span>`;
    let detail = '—';
    let rowBg = '';

    if (plan.isPilot) {
      statusBadge = `<span class="status status-open">Pilot (excluded)</span>`;
      detail = rec ? `Test run · ${formatLocalTime(rec.lastActivityAt)}` : 'Pilot run (do not include)';
      rowBg = 'row-pilot';
    } else if (n === 2) {
      const modes = rec?.completedModes?.length ? rec.completedModes.join(' + ') : 'spoken + written';
      statusBadge = `<span class="status status-done">Done (2/2)</span>`;
      detail = `${modes}${rec?.lastActivityAt ? ' · ' + formatLocalTime(rec.lastActivityAt) : ' · Spoken → Written'}`;
      rowBg = 'row-done';
    } else if (rec) {
      const count = rec.completedModes?.length || 0;
      if (count >= 2) {
        statusBadge = `<span class="status status-done">Done (2/2)</span>`;
        rowBg = 'row-done';
      } else {
        statusBadge = `<span class="status status-progress">In progress (${count}/2)</span>`;
        rowBg = 'row-progress';
      }
      const modeStr = count ? rec.completedModes.join(' + ') : 'Background submitted';
      const noteHtml = rec.note
        ? `<div>${rec.note}</div>`
        : '';
      detail = `${modeStr} · ${formatLocalTime(rec.lastActivityAt)}${noteHtml}`;
    } else if (plan.pid === nextPlan.pid) {
      statusBadge = `<span class="status status-next">Next up</span>`;
      rowBg = 'row-next';
    }

    rows.push(`
      <tr class="${rowBg}">
        <td><strong>${plan.pid}</strong></td>
        <td>${plan.round1}</td>
        <td>${plan.round2}</td>
        <td>${statusBadge}</td>
        <td class="detail">${detail}</td>
      </tr>
    `);
  }

  return {
    nextPlan,
    html: `
      <div class="next-pid">
        <div>
          <strong>Next participant:</strong>
          <code>${nextPlan.pid}</code>
          <span><strong>${nextPlan.shortOrder}</strong></span>
        </div>
        <span class="note">
          ${data?.configured ? 'Synced from Tally' : 'Planned order, not synced with Tally'}
        </span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Round 1</th>
              <th>Round 2</th>
              <th>Status</th>
              <th>Recorded</th>
            </tr>
          </thead>
          <tbody>${rows.join('')}</tbody>
        </table>
      </div>
    `
  };
}
