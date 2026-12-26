export const TALLY_FORMS = [
  {
    step: 'Form 1',
    name: 'Informed Consent',
    note: 'Full Name + Split Internal / YouTube Recording',
    id: '6Dk5Ye',
    fillUrl: 'https://tally.so/r/6Dk5Ye',
    editUrl: 'https://tally.so/forms/6Dk5Ye/edit',
    dataUrl: 'https://tally.so/forms/6Dk5Ye/submissions'
  },
  {
    step: 'Form 2',
    name: 'Pre-Study Background',
    note: 'Participant ID + Age + Plants + English + Voice + Sensory',
    id: 'ArJ5YB',
    fillUrl: 'https://tally.so/r/ArJ5YB',
    editUrl: 'https://tally.so/forms/ArJ5YB/edit',
    dataUrl: 'https://tally.so/forms/ArJ5YB/submissions'
  },
  {
    step: 'Form 3 (×2)',
    name: 'Post-Condition Survey',
    note: '4 Pages: Info → NASA-TLX (0–10) → UEQ-S → Mr. Basil',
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
      round1: 'Pilot (Test Only)',
      round2: 'Excluded from analysis',
      shortOrder: 'Pilot (Excluded)'
    };
  }
  const isEven = num % 2 === 0;
  return {
    pid,
    num,
    isPilot: false,
    round1: isEven ? '🎙️ Spoken (Set A)' : '📝 Written (Set A)',
    round2: isEven ? '📝 Written (Set B)' : '🎙️ Spoken (Set B)',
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
      <div style="font-size:13px;color:#5b4a16;background:#fff8e6;border:1px solid #f0d799;border-radius:10px;padding:10px 12px;line-height:1.5">
        <strong>ℹ️ Live Tally Sync not enabled on Vercel yet.</strong>
        To see live Consent video permissions &amp; teammate participant completion here automatically, add <code>TALLY_API_KEY</code> in
        <strong>Vercel → Settings → Environment Variables</strong> and redeploy — or click
        <a href="https://tally.so/forms/6Dk5Ye/submissions" target="_blank" rel="noopener"><strong>Open Consent Submissions ↗</strong></a> directly.
      </div>
    `;
  }
  if (!data.ok || !data.latestConsent) {
    return `<div style="font-size:13px;color:var(--ink-muted)">No consent submissions found yet.</div>`;
  }

  const c = data.latestConsent;
  const recBadge = c.internalRecording
    ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:999px;background:#dcfce7;color:#14532d;border:1px solid #86efac;font-weight:800;font-size:12.5px">🎥 Internal Recording: YES — OK to Record</span>`
    : `<span style="display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:999px;background:#fee2e2;color:#991b1b;border:1px solid #fca5a5;font-weight:800;font-size:12.5px">⛔ Internal Recording: NO — DO NOT RECORD</span>`;

  const ytBadge = c.youtubeConsent
    ? `<span style="display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:999px;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;font-weight:800;font-size:12.5px">📺 YouTube / Presentation: YES</span>`
    : `<span style="display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:999px;background:#f3f4f6;color:#4b5563;border:1px solid #d1d5db;font-weight:700;font-size:12.5px">📺 YouTube / Presentation: NO</span>`;

  const recentRows = (data.recentConsents || [])
    .slice(1, 4)
    .map(
      (r) =>
        `<div style="font-size:12px;color:#4a5d52;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding-top:4px;border-top:1px dashed #dce7df">
          <span><strong>${r.maskedName}</strong> (${formatLocalTime(r.submittedAt)})</span>
          <span>Internal: <strong>${r.internalRecording ? '✅ YES' : '⛔ NO'}</strong></span>
          <span>YouTube: <strong>${r.youtubeConsent ? '✅ YES' : '⛔ NO'}</strong></span>
        </div>`
    )
    .join('');

  return `
    <div style="background:#f6fbf8;border:1.5px solid #bfe0cb;border-radius:12px;padding:12px 14px">
      <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
        <div style="font-size:13.5px;color:#163322">
          <strong>Latest Consent:</strong> <code>${c.maskedName}</code> · <span style="color:#4c6657">${formatLocalTime(c.submittedAt)}</span>
        </div>
        <span style="font-size:12px;font-weight:700;color:#166534">✅ Study Agreed (${data.totals?.consent || 0} total)</span>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:${recentRows ? '10px' : '0'}">
        ${recBadge}
        ${ytBadge}
      </div>
      ${recentRows ? `<div style="display:flex;flex-direction:column;gap:4px;margin-top:6px"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#627b6d">Previous Consents</div>${recentRows}</div>` : ''}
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
    let statusBadge = `<span class="badge" style="background:#f3f4f6;color:#4b5563">⬜ Available</span>`;
    let detail = '—';
    let rowBg = '';

    if (plan.isPilot) {
      statusBadge = `<span class="badge" style="background:#fef3c7;color:#92400e">🧪 Pilot (Excluded)</span>`;
      detail = rec ? `Test run · ${formatLocalTime(rec.lastActivityAt)}` : 'Pilot run (do not include)';
      rowBg = 'background:#fffdf5;opacity:0.8';
    } else if (n === 2) {
      const modes = rec?.completedModes?.length ? rec.completedModes.join(' + ') : 'spoken + written';
      statusBadge = `<span class="badge badge-green">✅ Done (2/2)</span>`;
      detail = `${modes}${rec?.lastActivityAt ? ' · ' + formatLocalTime(rec.lastActivityAt) : ' · Spoken → Written'}`;
      rowBg = 'background:#f0fdf4';
    } else if (rec) {
      const count = rec.completedModes?.length || 0;
      if (count >= 2) {
        statusBadge = `<span class="badge badge-green">✅ Done (2/2)</span>`;
        rowBg = 'background:#f0fdf4';
      } else {
        statusBadge = `<span class="badge badge-amber">🟡 In Progress (${count}/2)</span>`;
        rowBg = 'background:#fffbeb';
      }
      const modeStr = count ? rec.completedModes.join(' + ') : 'BG submitted';
      const noteHtml = rec.note
        ? `<div style="margin-top:2px;color:#92400e;font-size:11.5px">📝 ${rec.note}</div>`
        : '';
      detail = `${modeStr} · ${formatLocalTime(rec.lastActivityAt)}${noteHtml}`;
    } else if (plan.pid === nextPlan.pid) {
      statusBadge = `<span class="badge badge-blue">👉 Next Up</span>`;
      rowBg = 'background:#eff6ff';
    }

    rows.push(`
      <tr style="${rowBg}">
        <td><strong>${plan.pid}</strong></td>
        <td>${plan.round1}</td>
        <td>${plan.round2}</td>
        <td>${statusBadge}</td>
        <td style="font-size:12px;color:#4f6357">${detail}</td>
      </tr>
    `);
  }

  return {
    nextPlan,
    html: `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border-radius:12px;background:#e8f5ee;border:1.5px solid #9fd4b5;margin-bottom:12px">
        <div style="font-size:14px;color:#143d25">
          <strong>👉 Next Available Participant ID:</strong>
          <code style="background:#164e2e;color:#fff;padding:3px 9px;border-radius:7px;font-size:14px;margin:0 4px">${nextPlan.pid}</code>
          <span>Order: <strong>${nextPlan.shortOrder}</strong></span>
        </div>
        <span style="font-size:12px;color:#2c5e41;font-weight:600">
          ${data?.configured ? '🟢 Auto-synced from Tally' : '📋 Anchored to P02 (Even=Spoken→Written · Odd=Written→Spoken)'}
        </span>
      </div>
      <div style="overflow-x:auto">
        <table class="data-table" style="width:100%;border-collapse:collapse;font-size:13px">
          <thead>
            <tr>
              <th>PID</th>
              <th>Round 1</th>
              <th>Round 2</th>
              <th>Status</th>
              <th>Recorded Rounds / Time</th>
            </tr>
          </thead>
          <tbody>${rows.join('')}</tbody>
        </table>
      </div>
    `
  };
}
