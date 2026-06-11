const loginPanel = document.getElementById('admin-login-panel');
const dashboardPanel = document.getElementById('admin-dashboard');
const usernameInput = document.getElementById('admin-username');
const passwordInput = document.getElementById('admin-password');
const loginButton = document.getElementById('admin-login');
const logoutButton = document.getElementById('admin-logout');
const forbiddenListEl = document.getElementById('forbidden-list');
const adminReportList = document.getElementById('admin-report-list');
const addWordButton = document.getElementById('add-word');
const newWordInput = document.getElementById('new-word');
const newSeveritySelect = document.getElementById('new-severity');
const exportJson = document.getElementById('export-json');
const exportCsv = document.getElementById('export-csv');

let authToken = window.localStorage.getItem('neuroshield-token');

function setAuth(token) {
  authToken = token;
  window.localStorage.setItem('neuroshield-token', token);
}

function clearAuth() {
  authToken = null;
  window.localStorage.removeItem('neuroshield-token');
}

async function request(path, options = {}) {
  const headers = options.headers || {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;
  const res = await fetch(path, { ...options, headers });
  return res.json();
}

async function loadForbiddenWords() {
  const data = await request('/api/admin/forbidden-words');
  if (data.error) return logout();
  forbiddenListEl.innerHTML = data.map((item) => `
    <div class="admin-item">
      <span>${item.word} • ${item.severity}</span>
      <button data-id="${item._id}">Delete</button>
    </div>
  `).join('');
}

async function loadReports() {
  const data = await request('/api/admin/reports');
  if (data.error) return logout();
  adminReportList.innerHTML = data.slice(0, 12).map((report) => `
    <div class="report-item">
      <span>${new Date(report.createdAt).toLocaleString()} • ${report.severity} • ${report.hallucinationRisk}%</span>
      <button data-id="${report._id}">Delete</button>
    </div>
  `).join('');
}

async function login() {
  const username = usernameInput.value.trim();
  const password = passwordInput.value.trim();
  if (!username || !password) return;
  const data = await request('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  if (data.error) {
    alert(data.error);
    return;
  }
  setAuth(data.token);
  showDashboard();
}

function showDashboard() {
  loginPanel.classList.add('hidden');
  dashboardPanel.classList.remove('hidden');
  loadForbiddenWords();
  loadReports();
}

function logout() {
  clearAuth();
  loginPanel.classList.remove('hidden');
  dashboardPanel.classList.add('hidden');
}

loginButton.addEventListener('click', login);
logoutButton.addEventListener('click', logout);

addWordButton.addEventListener('click', async () => {
  const word = newWordInput.value.trim();
  const severity = newSeveritySelect.value;
  if (!word) return;
  const data = await request('/api/admin/forbidden-words', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ word, severity })
  });
  if (data.error) return alert(data.error);
  newWordInput.value = '';
  loadForbiddenWords();
});

forbiddenListEl.addEventListener('click', async (event) => {
  if (event.target.tagName !== 'BUTTON') return;
  const id = event.target.dataset.id;
  await request(`/api/admin/forbidden-words/${id}`, { method: 'DELETE' });
  loadForbiddenWords();
});

adminReportList.addEventListener('click', async (event) => {
  if (event.target.tagName !== 'BUTTON') return;
  const id = event.target.dataset.id;
  await request(`/api/history/${id}`, { method: 'DELETE' });
  loadReports();
  loadForbiddenWords();
});

async function downloadExport(format) {
  const res = await fetch(`/api/export/${format}`, {
    headers: { Authorization: `Bearer ${authToken}` }
  });
  if (!res.ok) {
    const error = await res.json();
    return alert(error.error || 'Export failed');
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `neuroshield-export.${format}`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

exportJson.addEventListener('click', () => downloadExport('json'));
exportCsv.addEventListener('click', () => downloadExport('csv'));

window.addEventListener('load', () => {
  if (authToken) {
    showDashboard();
  }
});
