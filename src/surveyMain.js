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
    surveyConsentBox.innerHTML = '<div class="note">Checking Tally…</div>';
  }
  const data = await fetchTallyDashboard();
  if (surveyConsentBox) {
    surveyConsentBox.innerHTML = renderConsentSummaryHtml(data);
  }
  if (surveyNextPid) {
    const nextPlan = computeNextAvailable(data?.participants || {});
    surveyNextPid.innerHTML = `
      <div class="next-pid">
        <div><strong>Next participant:</strong>
        <code>${nextPlan.pid}</code>
        <span><strong>${nextPlan.shortOrder}</strong></span></div>
        <span class="note"><a href="/" target="_blank">All participants ↗</a></span>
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
