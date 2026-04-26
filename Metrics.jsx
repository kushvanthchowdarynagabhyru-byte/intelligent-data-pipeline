import { useState, useEffect, useRef } from 'react';
import { api } from '../utils/api';
import { useSocket } from '../hooks/useSocket';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Cell, RadialBarChart, RadialBar
} from 'recharts';
import './Metrics.css';

const TIP = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="chart-tip">
      {payload.map(p => (
        <div key={p.dataKey} style={{ color: p.color }} className="mono">
          {p.name}: {typeof p.value === 'number' ? p.value.toLocaleString() : p.value}
        </div>
      ))}
    </div>
  );
};

export default function Metrics() {
  const [throughput, setThroughput] = useState([]);
  const [latency, setLatency] = useState([]);
  const [pipelines, setPipelines] = useState([]);
  const liveRef = useRef([]);

  useEffect(() => {
    Promise.all([api.getThroughput(), api.getLatency(), api.getPipelines()])
      .then(([t, l, p]) => {
        setThroughput(t);
        liveRef.current = t;
        setLatency(l);
        setPipelines(p);
      });
  }, []);

  useSocket({
    'metrics:tick': ({ records, errors, ts }) => {
      const point = { t: ts, records, errors };
      liveRef.current = [...liveRef.current.slice(-49), point];
      setThroughput([...liveRef.current]);
    },
    'pipeline:updated': p => setPipelines(prev => prev.map(x => x.id === p.id ? { ...x, ...p } : x)),
  });

  // Derived stats
  const avgRecords = throughput.length
    ? Math.round(throughput.reduce((s, d) => s + d.records, 0) / throughput.length)
    : 0;
  const totalErrors = throughput.reduce((s, d) => s + (d.errors || 0), 0);
  const peakRecords = throughput.length ? Math.max(...throughput.map(d => d.records)) : 0;
  const errorRate = avgRecords > 0 ? ((totalErrors / (throughput.length * avgRecords)) * 100).toFixed(2) : '0.00';

  // Error rate time-series derived from throughput
  const errorRateSeries = throughput.map(d => ({
    t: d.t,
    rate: d.records > 0 ? +((d.errors / d.records) * 100).toFixed(3) : 0,
  }));

  // Pipeline comparison data
  const pipelineComparison = pipelines.map(p => ({
    name: p.name.length > 18 ? p.name.slice(0, 18) + '…' : p.name,
    records: Math.round(p.recordsProcessed / 1000),
    health: p.health,
    latency: p.avgLatencyMs,
    color: p.status === 'running' ? '#00d4aa' : p.status === 'error' ? '#f04040' : '#f59e0b',
  }));

  return (
    <div className="metrics-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Metrics</h1>
          <p className="page-sub mono">Live pipeline performance analytics</p>
        </div>
      </div>

      {/* Summary stat strip */}
      <div className="metrics-strip">
        {[
          { label: 'Avg records/interval', value: avgRecords.toLocaleString(), color: 'var(--teal)' },
          { label: 'Peak throughput',       value: peakRecords.toLocaleString(), color: 'var(--blue)' },
          { label: 'Total errors',          value: totalErrors.toLocaleString(), color: 'var(--red)' },
          { label: 'Error rate',            value: `${errorRate}%`, color: +errorRate > 1 ? 'var(--red)' : 'var(--teal)' },
          { label: 'Data points',           value: throughput.length, color: 'var(--txt2)' },
        ].map(s => (
          <div key={s.label} className="card mstrip-card">
            <div className="msc-label">{s.label}</div>
            <div className="msc-value mono" style={{ color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Throughput full chart */}
      <div className="card mc-card">
        <div className="mc-header">
          <span className="mc-title">Throughput over time</span>
          <div className="mc-legend">
            <span style={{ color: 'var(--teal)' }}>● Records processed</span>
            <span style={{ color: 'var(--red)' }}>● Errors</span>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={throughput} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#00d4aa" stopOpacity={0.3} />
                <stop offset="100%" stopColor="#00d4aa" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ge" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f04040" stopOpacity={0.25} />
                <stop offset="100%" stopColor="#f04040" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
            <XAxis dataKey="t" hide />
            <YAxis tick={{ fill: 'var(--txt3)', fontSize: 10 }} axisLine={false} tickLine={false} width={50} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v} />
            <Tooltip content={<TIP />} />
            <Area type="monotone" dataKey="records" name="Records" stroke="#00d4aa" fill="url(#gr)" strokeWidth={1.5} dot={false} />
            <Area type="monotone" dataKey="errors"  name="Errors"  stroke="#f04040" fill="url(#ge)" strokeWidth={1}   dot={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="metrics-mid">
        {/* Stage latency */}
        <div className="card mc-card">
          <div className="mc-header">
            <span className="mc-title">Stage latency (ms)</span>
            <div className="mc-legend">
              <span style={{ color: 'var(--teal)' }}>● p50</span>
              <span style={{ color: 'var(--blue)' }}>● p95</span>
              <span style={{ color: 'var(--amber)' }}>● p99</span>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={latency} margin={{ top: 8, right: 4, left: 0, bottom: 0 }} barCategoryGap="35%">
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={true} vertical={false} />
              <XAxis dataKey="stage" tick={{ fill: 'var(--txt3)', fontSize: 10, fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--txt3)', fontSize: 10 }} axisLine={false} tickLine={false} width={35} />
              <Tooltip content={<TIP />} />
              <Bar dataKey="p50" name="p50" fill="#00d4aa" radius={[3,3,0,0]} />
              <Bar dataKey="p95" name="p95" fill="#4d9eff" radius={[3,3,0,0]} />
              <Bar dataKey="p99" name="p99" fill="#f59e0b" radius={[3,3,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Error rate */}
        <div className="card mc-card">
          <div className="mc-header">
            <span className="mc-title">Error rate (%)</span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={errorRateSeries} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
              <XAxis dataKey="t" hide />
              <YAxis tick={{ fill: 'var(--txt3)', fontSize: 10 }} axisLine={false} tickLine={false} width={40} tickFormatter={v => `${v}%`} />
              <Tooltip formatter={v => [`${v}%`, 'Error rate']} contentStyle={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 6, fontSize: 11 }} />
              <Line type="monotone" dataKey="rate" stroke="#f04040" strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Pipeline comparison */}
      <div className="card mc-card">
        <div className="mc-header">
          <span className="mc-title">Pipeline comparison — records processed (thousands)</span>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={pipelineComparison} layout="vertical" margin={{ top: 4, right: 20, left: 0, bottom: 0 }}>
            <XAxis type="number" tick={{ fill: 'var(--txt3)', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `${v}k`} />
            <YAxis type="category" dataKey="name" tick={{ fill: 'var(--txt2)', fontSize: 11, fontFamily: 'var(--font-mono)' }} axisLine={false} tickLine={false} width={160} />
            <Tooltip formatter={v => [`${v}k records`]} contentStyle={{ background: 'var(--bg3)', border: '1px solid var(--border2)', borderRadius: 6, fontSize: 11 }} />
            <Bar dataKey="records" radius={[0,3,3,0]}>
              {pipelineComparison.map((entry, i) => (
                <Cell key={i} fill={entry.color} fillOpacity={0.8} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Pipeline health table */}
      <div className="card mc-card">
        <div className="mc-header">
          <span className="mc-title">Pipeline health snapshot</span>
        </div>
        <div className="ph-table">
          <div className="ph-thead">
            <span>Pipeline</span>
            <span>Status</span>
            <span>Health</span>
            <span>Latency</span>
            <span>Processed</span>
            <span>Failed</span>
          </div>
          {pipelines.map(p => {
            const hc = p.health > 90 ? 'var(--teal)' : p.health > 60 ? 'var(--amber)' : 'var(--red)';
            return (
              <div key={p.id} className="ph-trow">
                <span className="ph-name">{p.name}</span>
                <span><span className={`pill ${p.status}`}>{p.status}</span></span>
                <span>
                  <div className="ph-health-wrap">
                    <span className="mono" style={{ color: hc, fontSize: 11, minWidth: 32 }}>{p.health}%</span>
                    <div className="health-bar" style={{ flex: 1 }}>
                      <div className="health-fill" style={{ width: `${p.health}%`, background: hc }} />
                    </div>
                  </div>
                </span>
                <span className="mono">{p.avgLatencyMs}ms</span>
                <span className="mono">{(p.recordsProcessed / 1e6).toFixed(2)}M</span>
                <span className="mono" style={{ color: p.recordsFailed > 0 ? 'var(--red)' : 'var(--txt3)' }}>{p.recordsFailed.toLocaleString()}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
