import QRCode from 'qrcode';
import {
  fetchTallyDashboard,
  renderConsentSummaryHtml,
  computeNextAvailable
} from './hubDashboard.js';

const modal = document.getElementById('zoom-modal');
const zoomTitle = document.getElementById('zoom-title');
const zoomImg = document.getElementById('zoom-img');
const zoomUrl = document.getElementById('zoom-url');
const zoomClose = document.getElementById('zoom-close');
const btnCheckConsent = document.getElementById('btn-survey-check-consent');
const surveyConsentBox = document.getElementById('survey-consent-box');
const surveyNextPid = document.getElementById('survey-next-pid');

async function refreshLiveTallyWidgets() {
  if (surveyConsentBox) {
    surveyConsentBox.innerHTML = '<div style="font-size:12.5px;color:var(--ink-muted)">Checking Tally…</div>';
  }
  const data = await fetchTallyDashboard();
  if (surveyConsentBox) {
    surveyConsentBox.innerHTML = renderConsentSummaryHtml(data);
  }
  if (surveyNextPid) {
    const nextPlan = computeNextAvailable(data?.participants || {});
    surveyNextPid.innerHTML = `
      <div style="padding:8px 12px;border-radius:10px;background:#e8f5ee;border:1px solid #9fd4b5;font-size:13px;color:#143d25">
        <strong>👉 Next Available ID:</strong>
        <code style="background:#164e2e;color:#fff;padding:2px 7px;border-radius:6px;margin:0 4px">${nextPlan.pid}</code>
        <span>Order: <strong>${nextPlan.shortOrder}</strong></span>
        <span style="margin-left:6px;font-size:11.5px;color:#2c5e41">(<a href="/" target="_blank">Full P01–P20 Roster ↗</a>)</span>
      </div>`;
  }
}

btnCheckConsent?.addEventListener('click', refreshLiveTallyWidgets);
refreshLiveTallyWidgets();

function openZoom(title, url, dataUrl) {
  zoomTitle.textContent = title;
  zoomUrl.textContent = url;
  zoomImg.src = dataUrl;
  modal.classList.add('open');
}

function closeZoom() {
  modal.classList.remove('open');
}

zoomClose.addEventListener('click', closeZoom);
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeZoom();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeZoom();
});

async function renderAllQrs() {
  const boxes = document.querySelectorAll('.qr-box[data-qr-url]');
  for (const box of boxes) {
    const url = box.dataset.qrUrl;
    const title = box.dataset.qrTitle || 'Scan QR Code';
    const img = box.querySelector('img');
    const zoomBtn = box.querySelector('.btn-zoom');

    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 320,
        margin: 1,
        color: { dark: '#15291d', light: '#ffffff' }
      });
      img.src = dataUrl;
      img.addEventListener('click', () => openZoom(title, url, dataUrl));
      zoomBtn?.addEventListener('click', () => openZoom(title, url, dataUrl));
    } catch (err) {
      console.error('QR generation failed for', url, err);
    }
  }
}

renderAllQrs();
