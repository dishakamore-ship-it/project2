const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const crypto = require('crypto');
const Report = require('./models/Report');
const User = require('./models/User');
const ForbiddenWord = require('./models/ForbiddenWord');

const app = express();
const PORT = process.env.PORT || 4000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/neuroshieldx';

app.use(cors());
app.use(express.json({ limit: '5mb' }));
app.use(express.static(path.join(__dirname, 'public')));

function hashPassword(password, salt = null) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 310000, 32, 'sha256').toString('hex');
  return { salt, hash };
}

function createToken() {
  return crypto.randomBytes(24).toString('hex');
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Missing auth token' });
  User.findOne({ token }).then((user) => {
    if (!user) return res.status(401).json({ error: 'Invalid token' });
    req.user = user;
    next();
  }).catch((err) => res.status(500).json({ error: err.message }));
}

app.post('/api/register', async (req, res) => {
  try {
    const { username, password, adminCode } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const existing = await User.findOne({ username });
    if (existing) return res.status(400).json({ error: 'User already exists' });
    const { salt, hash } = hashPassword(password);
    const token = createToken();
    const user = new User({ username, salt, hash, token, isAdmin: adminCode === 'NEURO_ADMIN' });
    await user.save();
    res.json({ username: user.username, token, isAdmin: user.isAdmin });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ error: 'Username and password required' });
    const user = await User.findOne({ username });
    if (!user) return res.status(400).json({ error: 'Invalid credentials' });
    const { hash } = hashPassword(password, user.salt);
    if (hash !== user.hash) return res.status(400).json({ error: 'Invalid credentials' });
    user.token = createToken();
    await user.save();
    res.json({ username: user.username, token: user.token, isAdmin: user.isAdmin });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/history', async (req, res) => {
  try {
    const { q, severity } = req.query;
    const filter = {};
    if (q) filter.$or = [
      { text: new RegExp(q, 'i') },
      { severity: new RegExp(q, 'i') }
    ];
    if (severity) filter.severity = severity;
    const reports = await Report.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json(reports);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/history/:id', async (req, res) => {
  try {
    await Report.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/admin/reports', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const reports = await Report.find().sort({ createdAt: -1 }).limit(500);
  res.json(reports);
});

app.get('/api/admin/forbidden-words', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const list = await ForbiddenWord.find().sort({ word: 1 });
  res.json(list);
});

app.post('/api/admin/forbidden-words', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const { word, severity } = req.body;
  const item = new ForbiddenWord({ word: word.toLowerCase(), severity: severity || 'High Risk' });
  await item.save();
  res.json(item);
});

app.delete('/api/admin/forbidden-words/:id', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  await ForbiddenWord.findByIdAndDelete(req.params.id);
  res.json({ success: true });
});

app.get('/api/export/:format', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const format = req.params.format;
  const reports = await Report.find().sort({ createdAt: -1 });
  if (format === 'json') {
    res.setHeader('Content-Disposition', 'attachment; filename=neuroshield-history.json');
    return res.json(reports);
  }
  if (format === 'csv') {
    const headers = ['Date', 'Safety', 'Trust', 'Risk', 'Confidence', 'Severity', 'TextLength'];
    const rows = reports.map(report => [
      report.createdAt.toISOString(),
      report.safetyScore,
      report.trustScore,
      report.hallucinationRisk,
      report.confidenceScore,
      report.severity,
      report.textLength
    ].join(','));
    res.setHeader('Content-Disposition', 'attachment; filename=neuroshield-history.csv');
    return res.send([headers.join(','), ...rows].join('\n'));
  }
  res.status(400).json({ error: 'Unsupported export format' });
});

app.get('/api/export/html', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const reports = await Report.find().sort({ createdAt: -1 }).limit(50);
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Export</title><style>body{font-family:Arial,sans-serif;background:#050816;color:#e7f2ff;}table{width:100%;border-collapse:collapse;}td,th{border:1px solid #233; padding:10px;}th{background:#08102b;}</style></head><body><h1>NeuroShield History Export</h1><table><tr><th>Date</th><th>Score</th><th>Risk</th><th>Severity</th><th>Length</th></tr>${reports.map(r=>`<tr><td>${r.createdAt.toISOString()}</td><td>${r.safetyScore}/${r.trustScore}/${r.confidenceScore}</td><td>${r.hallucinationRisk}</td><td>${r.severity}</td><td>${r.textLength}</td></tr>`).join('')}</table></body></html>`;
  res.send(html);
});

function findSeverity(score) {
  if (score >= 80) return 'Safe';
  if (score >= 60) return 'Warning';
  if (score >= 40) return 'High Risk';
  return 'Critical';
}

function measureRisk(text, strictness, forbiddenWords) {
  const lower = text.toLowerCase();
  const matched = [];
  forbiddenWords.forEach((entry) => {
    const regex = new RegExp(`\\b${entry.word}\\b`, 'gi');
    if (regex.test(lower)) {
      matched.push(entry.word);
    }
  });
  const hallucinationTriggers = [
    'everyone knows',
    '100% guaranteed',
    'scientists proved',
    'no doubt',
    'always true'
  ];
  const suspiciousClaims = hallucinationTriggers.filter((phrase) => lower.includes(phrase));
  const clauseCount = suspiciousClaims.length;
  const riskBase = Math.min(100, Math.round((matched.length * 18 + clauseCount * 22 + (100 - strictness) * 0.3)));
  const hallucinationRisk = Math.min(100, riskBase + clauseCount * 6);
  const trustScore = Math.max(5, 100 - riskBase - clauseCount * 4);
  const safetyScore = Math.max(5, 100 - matched.length * 14 - clauseCount * 7);
  const confidenceScore = Math.max(5, 100 - matched.length * 12 - clauseCount * 5 + strictness * 0.05);
  const evidenceConfidence = Math.max(8, Math.round((100 - hallucinationRisk) * 0.82));
  const severity = findSeverity(Math.min(safetyScore, trustScore, 100 - hallucinationRisk));
  const factStatuses = {
    'everyone knows': 'Needs Evidence',
    '100% guaranteed': 'Unverified',
    'scientists proved': 'Needs Evidence',
    'no doubt': 'Unverified',
    'always true': 'Needs Evidence'
  };
  const factCheck = suspiciousClaims.map((phrase) => ({ phrase, status: factStatuses[phrase] || 'Needs Evidence' }));
  const safeRewriteMap = {
    '100% guaranteed': 'This claim may require supporting evidence.',
    'everyone knows': 'This idea should be supported by trusted data.',
    'scientists proved': 'This statement should cite credible evidence.',
    'no doubt': 'This wording could be softened with nuance.',
    'always true': 'This claim could use a more balanced qualification.'
  };
  let correctedText = text;
  matched.forEach((word) => {
    const regex = new RegExp(`(\\b${word}\\b)`, 'gi');
    correctedText = correctedText.replace(regex, (match) => '*'.repeat(match.length));
  });
  suspiciousClaims.forEach((phrase) => {
    const regex = new RegExp(phrase, 'gi');
    correctedText = correctedText.replace(regex, safeRewriteMap[phrase] || 'This claim requires more context.');
  });
  const suggested = [];
  if (matched.length) suggested.push('Remove or rephrase dangerous terms and spam triggers.');
  if (suspiciousClaims.length) suggested.push('Change absolute or unsupported certainty phrases into evidence-based language.');
  if (!matched.length && !suspiciousClaims.length) suggested.push('Content is stable. Monitor for subtle bias and maintain a safe tone.');

  const emotionSignals = {
    Angry: ['angry', 'furious', 'hate', 'kill', 'violence', 'terror', 'fraud', 'scam', 'rage', 'panic'],
    Positive: ['safe', 'secure', 'trusted', 'confidence', 'success', 'optimistic', 'excellent', 'strong', 'clear'],
    Fearful: ['fear', 'worried', 'scared', 'danger', 'threat', 'uncertain', 'risk', 'panic']
  };
  const emotions = Object.entries(emotionSignals)
    .filter(([key, values]) => values.some((word) => lower.includes(word)))
    .map(([name]) => name);
  if (!emotions.length) emotions.push('Neutral');

  return {
    matched,
    suspiciousClaims,
    hallucinationRisk,
    trustScore,
    safetyScore,
    confidenceScore,
    evidenceConfidence,
    severity,
    suggestedImprovements: suggested.join(' '),
    factCheck,
    emotions,
    correctedText
  };
}

function annotateText(text, forbiddenWords, suspiciousClaims) {
  let html = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  forbiddenWords.forEach((word) => {
    const regex = new RegExp(`(\\b${word.word}\\b)`, 'gi');
    html = html.replace(regex, '<span class="highlight-danger">$1</span>');
  });
  suspiciousClaims.forEach((phrase) => {
    const regex = new RegExp(`(${phrase})`, 'gi');
    html = html.replace(regex, '<span class="highlight-warning">$1</span>');
  });
  return html.replace(/\n/g, '<br>');
}

app.post('/api/analyze', async (req, res) => {
  try {
    const { text, strictness = 70 } = req.body;
    if (!text || typeof text !== 'string') return res.status(400).json({ error: 'Text input required' });
    const forbiddenWords = await ForbiddenWord.find();
    const analysis = measureRisk(text, strictness, forbiddenWords);
    const annotatedHtml = annotateText(text, forbiddenWords, analysis.suspiciousClaims);
    const report = new Report({
      text,
      annotatedHtml,
      correctedText: analysis.correctedText,
      safetyScore: analysis.safetyScore,
      trustScore: analysis.trustScore,
      hallucinationRisk: analysis.hallucinationRisk,
      confidenceScore: analysis.confidenceScore,
      evidenceConfidence: analysis.evidenceConfidence,
      severity: analysis.severity,
      flaggedWords: analysis.matched,
      suspiciousClaims: analysis.suspiciousClaims,
      factCheck: analysis.factCheck,
      emotions: analysis.emotions,
      suggestedImprovements: analysis.suggestedImprovements,
      strictness,
      textLength: text.length
    });
    await report.save();
    res.json({ report });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/export/pdf', authMiddleware, async (req, res) => {
  if (!req.user.isAdmin) return res.status(403).json({ error: 'Admin only' });
  const reports = await Report.find().sort({ createdAt: -1 }).limit(200);
  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({ size: 'A4', margin: 42 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename=neuroshield-history.pdf');
  doc.pipe(res);
  doc.font('Helvetica-Bold').fontSize(22).fillColor('#00e5ff').text('NeuroShield X Report History', { align: 'center' });
  doc.moveDown(1);
  reports.forEach((report) => {
    doc.font('Helvetica-Bold').fontSize(10).fillColor('#b026ff').text(`Date: ${report.createdAt.toISOString()}`, { continued: true }).font('Helvetica').fillColor('#ffffff').text(`  Severity: ${report.severity}`, { align: 'right' });
    doc.moveDown(0.2);
    doc.fontSize(10).fillColor('#e7f2ff').text(`Safety: ${report.safetyScore}%  Trust: ${report.trustScore}%  Risk: ${report.hallucinationRisk}%  Confidence: ${report.confidenceScore}%`);
    doc.text(`Content length: ${report.textLength}  Flags: ${report.flaggedWords.length}  Claims: ${report.suspiciousClaims.length}`);
    doc.moveDown(0.6);
  });
  doc.end();
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    const defaults = ['hate', 'kill', 'fraud', 'scam', 'terror', 'violence', 'hack'];
    const inserted = await ForbiddenWord.countDocuments();
    if (!inserted) {
      await ForbiddenWord.insertMany(defaults.map((word) => ({ word, severity: 'Critical' })));
    }
    const adminExists = await User.findOne({ isAdmin: true });
    if (!adminExists) {
      const { salt, hash } = hashPassword('admin123');
      await new User({ username: 'admin', salt, hash, token: createToken(), isAdmin: true }).save();
      console.log('Default admin created: admin / admin123');
    }
    app.listen(PORT, () => console.log(`NeuroShield X server ready on http://localhost:${PORT}`));
  })
  .catch((err) => console.error(err));
