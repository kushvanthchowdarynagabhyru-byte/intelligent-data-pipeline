const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());

// ─── In-Memory Store ────────────────────────────────────────────────────────
let pipelines = [
  {
    id: 'pl1', name: 'Customer 360 ETL', status: 'running', health: 98,
    source: 'PostgreSQL', destination: 'BigQuery', schedule: '*/15 * * * *',
    recordsProcessed: 4820000, recordsFailed: 132, avgLatencyMs: 87,
    lastRun: new Date(Date.now() - 4 * 60000), createdAt: new Date(Date.now() - 30 * 86400000),
    stages: ['Extract', 'Validate', 'Transform', 'Enrich', 'Load'],
    tags: ['customer', 'etl', 'production'],
  },
  {
    id: 'pl2', name: 'Clickstream Processor', status: 'running', health: 91,
    source: 'Kafka', destination: 'Snowflake', schedule: 'streaming',
    recordsProcessed: 18200000, recordsFailed: 1840, avgLatencyMs: 22,
    lastRun: new Date(), createdAt: new Date(Date.now() - 14 * 86400000),
    stages: ['Ingest', 'Parse', 'Deduplicate', 'Aggregate', 'Sink'],
    tags: ['streaming', 'analytics'],
  },
  {
    id: 'pl3', name: 'Inventory Sync', status: 'paused', health: 100,
    source: 'REST API', destination: 'MySQL', schedule: '0 * * * *',
    recordsProcessed: 241000, recordsFailed: 0, avgLatencyMs: 210,
    lastRun: new Date(Date.now() - 90 * 60000), createdAt: new Date(Date.now() - 7 * 86400000),
    stages: ['Fetch', 'Normalize', 'Merge', 'Write'],
    tags: ['inventory', 'sync'],
  },
  {
    id: 'pl4', name: 'ML Feature Pipeline', status: 'error', health: 44,
    source: 'S3', destination: 'Feature Store', schedule: '0 2 * * *',
    recordsProcessed: 920000, recordsFailed: 8200, avgLatencyMs: 430,
    lastRun: new Date(Date.now() - 3 * 3600000), createdAt: new Date(Date.now() - 60 * 86400000),
    stages: ['Read', 'Clean', 'Feature Extract', 'Validate', 'Publish'],
    tags: ['ml', 'features', 'batch'],
  },
  {
    id: 'pl5', name: 'Finance Reconciliation', status: 'running', health: 99,
    source: 'Stripe', destination: 'Redshift', schedule: '0 1 * * *',
    recordsProcessed: 660000, recordsFailed: 12, avgLatencyMs: 145,
    lastRun: new Date(Date.now() - 60 * 60000), createdAt: new Date(Date.now() - 45 * 86400000),
    stages: ['Pull', 'Reconcile', 'Flag', 'Store'],
    tags: ['finance', 'reconciliation'],
  },
];

let runs = [];
let runIdCounter = 100;

// Generate historical runs
pipelines.forEach(pl => {
  for (let i = 0; i < 20; i++) {
    const success = Math.random() > (pl.status === 'error' ? 0.5 : 0.05);
    runs.push({
      id: `run-${runIdCounter++}`,
      pipelineId: pl.id,
      pipelineName: pl.name,
      status: success ? 'success' : 'failed',
      startedAt: new Date(Date.now() - (i + 1) * 3600000 * (1 + Math.random())),
      durationMs: Math.floor(800 + Math.random() * 12000),
      recordsIn: Math.floor(10000 + Math.random() * 100000),
      recordsOut: success ? Math.floor(9800 + Math.random() * 99000) : Math.floor(1000 + Math.random() * 5000),
      error: success ? null : ['Schema mismatch on column "user_id"', 'Connection timeout after 30s', 'Null values in required field "amount"', 'Duplicate key violation'][Math.floor(Math.random() * 4)],
    });
  }
});

let logs = [
  { id: 'lg1', level: 'error',   pipelineId: 'pl4', message: 'Schema mismatch: expected INT got STRING on col "feature_score"', ts: new Date(Date.now() - 3 * 3600000) },
  { id: 'lg2', level: 'warning', pipelineId: 'pl2', message: 'Lag increasing on partition 3: 2,400 messages behind', ts: new Date(Date.now() - 12 * 60000) },
  { id: 'lg3', level: 'info',    pipelineId: 'pl1', message: 'Checkpoint saved — 4,820,000 records committed', ts: new Date(Date.now() - 5 * 60000) },
  { id: 'lg4', level: 'info',    pipelineId: 'pl5', message: 'Reconciliation complete — 660,000 records matched', ts: new Date(Date.now() - 62 * 60000) },
  { id: 'lg5', level: 'warning', pipelineId: 'pl4', message: 'High memory usage: 87% heap utilised in feature extraction stage', ts: new Date(Date.now() - 3.5 * 3600000) },
  { id: 'lg6', level: 'info',    pipelineId: 'pl2', message: 'Auto-scaled to 4 workers — throughput 18.2k events/sec', ts: new Date(Date.now() - 8 * 60000) },
];

// ─── Helpers ────────────────────────────────────────────────────────────────
const timeAgo = d => {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
};

const addLog = (level, pipelineId, message) => {
  const entry = { id: 'lg' + Date.now(), level, pipelineId, message, ts: new Date() };
  logs.unshift(entry);
  if (logs.length > 200) logs.pop();
  io.emit('log:new', { ...entry, ts: 'just now' });
};

// ─── REST Routes ─────────────────────────────────────────────────────────────

// Dashboard summary
app.get('/api/summary', (req, res) => {
  const running = pipelines.filter(p => p.status === 'running').length;
  const totalRecords = pipelines.reduce((s, p) => s + p.recordsProcessed, 0);
  const totalFailed = pipelines.reduce((s, p) => s + p.recordsFailed, 0);
  const avgHealth = Math.round(pipelines.reduce((s, p) => s + p.health, 0) / pipelines.length);
  res.json({ running, paused: pipelines.filter(p => p.status === 'paused').length, error: pipelines.filter(p => p.status === 'error').length, totalRecords, totalFailed, avgHealth, total: pipelines.length });
});

// Throughput time-series
app.get('/api/metrics/throughput', (req, res) => {
  const now = Date.now();
  res.json(Array.from({ length: 30 }, (_, i) => ({
    t: new Date(now - (29 - i) * 120000).toISOString(),
    records: Math.floor(12000 + Math.sin(i * 0.4) * 4000 + Math.random() * 2000),
    errors: Math.floor(Math.random() * 80),
  })));
});

// Stage latency
app.get('/api/metrics/latency', (req, res) => {
  res.json([
    { stage: 'Extract',   p50: 12, p95: 34, p99: 67 },
    { stage: 'Validate',  p50: 8,  p95: 19, p99: 44 },
    { stage: 'Transform', p50: 45, p95: 112, p99: 230 },
    { stage: 'Enrich',    p50: 28, p95: 76,  p99: 140 },
    { stage: 'Load',      p50: 18, p95: 52,  p99: 98 },
  ]);
});

// Pipelines CRUD
app.get('/api/pipelines', (req, res) => {
  res.json(pipelines.map(p => ({ ...p, lastRunAgo: timeAgo(p.lastRun) })));
});

app.get('/api/pipelines/:id', (req, res) => {
  const p = pipelines.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json({ ...p, lastRunAgo: timeAgo(p.lastRun) });
});

app.post('/api/pipelines', (req, res) => {
  const { name, source, destination, schedule, stages, tags } = req.body;
  if (!name || !source || !destination) return res.status(400).json({ error: 'name, source, destination required' });
  const p = {
    id: 'pl' + Date.now(), name, source, destination,
    schedule: schedule || 'manual',
    stages: stages || ['Extract', 'Transform', 'Load'],
    tags: tags || [],
    status: 'paused', health: 100,
    recordsProcessed: 0, recordsFailed: 0, avgLatencyMs: 0,
    lastRun: null, createdAt: new Date(),
  };
  pipelines.push(p);
  addLog('info', p.id, `Pipeline "${name}" created`);
  io.emit('pipeline:created', p);
  res.status(201).json(p);
});

app.patch('/api/pipelines/:id', (req, res) => {
  const idx = pipelines.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  pipelines[idx] = { ...pipelines[idx], ...req.body };
  io.emit('pipeline:updated', pipelines[idx]);
  res.json(pipelines[idx]);
});

app.delete('/api/pipelines/:id', (req, res) => {
  const idx = pipelines.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Not found' });
  const [removed] = pipelines.splice(idx, 1);
  addLog('info', removed.id, `Pipeline "${removed.name}" deleted`);
  io.emit('pipeline:deleted', { id: req.params.id });
  res.json({ ok: true });
});

// Toggle run/pause
app.post('/api/pipelines/:id/toggle', (req, res) => {
  const p = pipelines.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  if (p.status === 'running') {
    p.status = 'paused';
    addLog('info', p.id, `Pipeline "${p.name}" paused`);
  } else {
    p.status = 'running';
    p.lastRun = new Date();
    addLog('info', p.id, `Pipeline "${p.name}" started`);
  }
  io.emit('pipeline:updated', p);
  res.json(p);
});

// Trigger a manual run
app.post('/api/pipelines/:id/run', (req, res) => {
  const p = pipelines.find(p => p.id === req.params.id);
  if (!p) return res.status(404).json({ error: 'Not found' });
  p.status = 'running';
  p.lastRun = new Date();
  const run = {
    id: 'run-' + Date.now(),
    pipelineId: p.id, pipelineName: p.name,
    status: 'running', startedAt: new Date(),
    durationMs: 0, recordsIn: 0, recordsOut: 0, error: null,
  };
  runs.unshift(run);
  addLog('info', p.id, `Manual run triggered for "${p.name}"`);
  io.emit('run:started', run);
  io.emit('pipeline:updated', p);
  // Simulate completion
  const dur = 3000 + Math.floor(Math.random() * 5000);
  setTimeout(() => {
    const success = p.status !== 'error' && Math.random() > 0.1;
    run.status = success ? 'success' : 'failed';
    run.durationMs = dur;
    run.recordsIn = Math.floor(5000 + Math.random() * 50000);
    run.recordsOut = success ? Math.floor(run.recordsIn * 0.99) : Math.floor(run.recordsIn * 0.2);
    if (!success) run.error = 'Connection reset during load phase';
    p.recordsProcessed += run.recordsOut;
    if (!success) p.recordsFailed += run.recordsIn - run.recordsOut;
    addLog(success ? 'info' : 'error', p.id, success ? `Run complete — ${run.recordsOut.toLocaleString()} records loaded` : `Run failed: ${run.error}`);
    io.emit('run:completed', run);
    io.emit('pipeline:updated', p);
  }, dur);
  res.json(run);
});

// Runs
app.get('/api/runs', (req, res) => {
  const { pipelineId, limit = 50 } = req.query;
  let result = runs;
  if (pipelineId) result = result.filter(r => r.pipelineId === pipelineId);
  res.json(result.slice(0, Number(limit)).map(r => ({ ...r, startedAgo: timeAgo(r.startedAt) })));
});

// Logs
app.get('/api/logs', (req, res) => {
  const { pipelineId, level } = req.query;
  let result = logs;
  if (pipelineId) result = result.filter(l => l.pipelineId === pipelineId);
  if (level && level !== 'all') result = result.filter(l => l.level === level);
  res.json(result.slice(0, 100).map(l => ({ ...l, tsAgo: timeAgo(l.ts) })));
});

// ─── WebSocket ───────────────────────────────────────────────────────────────
io.on('connection', socket => {
  console.log('connected:', socket.id);
  socket.on('disconnect', () => console.log('disconnected:', socket.id));
});

// Live simulation tick
setInterval(() => {
  const running = pipelines.filter(p => p.status === 'running');
  running.forEach(p => {
    const delta = Math.floor(500 + Math.random() * 3000);
    p.recordsProcessed += delta;
    p.avgLatencyMs = Math.max(10, p.avgLatencyMs + Math.floor((Math.random() - 0.48) * 10));
    if (Math.random() < 0.02) p.recordsFailed += Math.floor(Math.random() * 5);
    p.health = Math.min(100, Math.max(30, p.health + (Math.random() > 0.5 ? 1 : -1)));
  });
  if (running.length > 0) {
    io.emit('metrics:tick', {
      records: Math.floor(10000 + Math.random() * 8000),
      errors: Math.floor(Math.random() * 60),
      ts: new Date().toISOString(),
      pipelines: running.map(p => ({ id: p.id, recordsProcessed: p.recordsProcessed, health: p.health, avgLatencyMs: p.avgLatencyMs })),
    });
  }
}, 2000);

const PORT = process.env.PORT || 4001;
server.listen(PORT, () => console.log(`Intelligent Data Pipeline API → http://localhost:${PORT}`));
