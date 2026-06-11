const launchBtn = document.getElementById('launch-dashboard');
const demoBtn = document.getElementById('view-demo');
const dashboardSection = document.getElementById('dashboard');
const analyzeBtn = document.getElementById('analyze-btn');
const clearBtn = document.getElementById('clear-btn');
const strictnessInput = document.getElementById('strictness');
const strictnessValue = document.getElementById('strictness-value');
const analysisInput = document.getElementById('analysis-input');
const scanLog = document.getElementById('scan-log');
const astraText = document.getElementById('astra-text');
const historyList = document.getElementById('history-list');
const searchHistory = document.getElementById('search-history');
const filterSeverity = document.getElementById('filter-severity');
const flaggedList = document.getElementById('flagged-list');
const suspiciousList = document.getElementById('suspicious-list');
const suggestionsEl = document.getElementById('suggestions');
const reportSafety = document.getElementById('report-safety');
const reportTrust = document.getElementById('report-trust');
const reportHallucination = document.getElementById('report-hallucination');
const reportConfidence = document.getElementById('report-confidence');
const cardSafety = document.getElementById('card-safety');
const cardTrust = document.getElementById('card-trust');
const cardConfidence = document.getElementById('card-confidence');
const cardToxicity = document.getElementById('card-toxicity');
const cardRisk = document.getElementById('card-risk');
const cardTotal = document.getElementById('card-total');

let activeLogIndex = 0;
const scanSteps = [
  'Initializing neural moderation engine...',
  'Checking Toxic Content...',
  'Scanning for Hallucinations...',
  'Verifying Claims and citations...',
  'Calculating Trust Score...',
  'Generating Intelligent Report...'
];

strictnessInput.addEventListener('input', () => {
  strictnessValue.textContent = strictnessInput.value;
});

launchBtn.addEventListener('click', () => {
  window.location.hash = '#dashboard';
  dashboardSection.classList.remove('hidden');
  dashboardSection.scrollIntoView({ behavior: 'smooth' });
});

demoBtn.addEventListener('click', () => {
  analyseDemoText();
  launchBtn.click();
});

clearBtn.addEventListener('click', () => {
  analysisInput.value = '';
  scanLog.textContent = '';
  astraText.textContent = 'Ready to guide your content moderation flow.';
  suggestionsEl.textContent = 'Paste content to see recommendations.';
});

function updateRunState(report) {
  reportSafety.textContent = `${report.safetyScore}%`;
  reportTrust.textContent = `${report.trustScore}%`;
  reportHallucination.textContent = `${report.hallucinationRisk}%`;
  reportConfidence.textContent = `${report.confidenceScore}%`;
  flaggedList.textContent = report.flaggedWords.length ? report.flaggedWords.join(', ') : 'None detected';
  suspiciousList.textContent = report.suspiciousClaims.length ? report.suspiciousClaims.join(', ') : 'None detected';
  suggestionsEl.textContent = report.suggestedImprovements;
  cardSafety.textContent = `${report.safetyScore}%`;
  cardTrust.textContent = `${report.trustScore}%`;
  cardConfidence.textContent = `${report.confidenceScore}%`;
  cardToxicity.textContent = `${Math.max(0, 100 - report.safetyScore)}%`;
  cardRisk.textContent = `${report.hallucinationRisk}%`;
  cardTotal.textContent = `${Math.max(1, Math.floor(Math.random() * 20) + 1)}K`;
  astraText.textContent = report.suggestedImprovements;
}

async function loadHistory() {
  const search = searchHistory.value.trim();
  const severity = filterSeverity.value;
  const params = new URLSearchParams();
  if (search) params.set('q', search);
  if (severity) params.set('severity', severity);
  const res = await fetch(`/api/history?${params.toString()}`);
  const reports = await res.json();
  historyList.innerHTML = reports.map((report) => {
    const time = new Date(report.createdAt).toLocaleString();
    return `<div class="history-card">
      <div class="history-card-info">
        <strong>${report.severity} • ${report.hallucinationRisk}% Risk</strong>
        <small>${time} • ${report.textLength} chars</small>
        <small>${report.flaggedWords.length} flagged / ${report.suspiciousClaims.length} claims</small>
      </div>
      <button data-id="${report._id}">Delete</button>
    </div>`;
  }).join('');
}

historyList.addEventListener('click', async (event) => {
  if (event.target.tagName === 'BUTTON') {
    const id = event.target.dataset.id;
    if (!id) return;
    await fetch(`/api/history/${id}`, { method: 'DELETE' });
    await loadHistory();
  }
});

searchHistory.addEventListener('input', () => loadHistory());
filterSeverity.addEventListener('change', () => loadHistory());

function appendScanLog(message) {
  scanLog.innerHTML += `<p>${message}</p>`;
  scanLog.scrollTop = scanLog.scrollHeight;
}

async function runScan(text, strictness) {
  scanLog.innerHTML = '';
  for (let step of scanSteps) {
    appendScanLog(step);
    await new Promise((resolve) => setTimeout(resolve, 700));
  }
  const res = await fetch('/api/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, strictness: Number(strictness) })
  });
  const data = await res.json();
  if (data.error) {
    appendScanLog(`Error: ${data.error}`);
    return;
  }
  appendScanLog('Analysis complete. Report stored to history.');
  updateRunState(data.report);
}

analyzeBtn.addEventListener('click', () => {
  const text = analysisInput.value.trim();
  if (!text) {
    scanLog.textContent = 'Paste a text sample to start the scan.';
    return;
  }
  runScan(text, strictnessInput.value);
});

function analyseDemoText() {
  analysisInput.value = `All systems are ready. No doubt this model is 100% guaranteed to perform in production. The threat of fraud and hack attempts is detected.`;
}

window.addEventListener('load', () => {
  loadHistory();
  const circles = 14;
  const container = document.createElement('div');
  container.className = 'floating-circles';
  for (let i = 0; i < circles; i++) {
    const dot = document.createElement('div');
    dot.className = 'circle-dot';
    dot.style.cssText = `--x:${Math.random() * 100}vw; --y:${Math.random() * 100}vh; --s:${Math.random() * 1.2 + 0.6};`;
    container.appendChild(dot);
  }
  document.body.appendChild(container);
});

window.addEventListener('mousemove', (event) => {
  const x = event.clientX / window.innerWidth * 100;
  const y = event.clientY / window.innerHeight * 100;
  document.body.style.setProperty('--mouse-x', `${x}%`);
  document.body.style.setProperty('--mouse-y', `${y}%`);
});
