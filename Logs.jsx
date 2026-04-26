import { useState, useEffect, useRef } from 'react';
import { api } from '../utils/api';
import { useSocket } from '../hooks/useSocket';
import './Logs.css';

const LEVELS = ['all', 'info', 'warning', 'error'];
const LEVEL_ICON = { info: 'ℹ', warning: '⚠', error: '✕' };

function LogLine({ log, isNew }) {
  return (
    <div className={`log-line ${isNew ? 'log-new' : ''}`}>
      <span className="ll-ts mono">{log.tsAgo || 'just now'}</span>
      <span className={`ll-lvl mono log-${log.level}`}>{LEVEL_ICON[log.level]} {log.level.toUpperCase().padEnd(7)}</span>
      <span className="ll-pid mono">{log.pipelineId}</span>
      <span className="ll-msg">{log.message}</span>
    </div>
  );
}

export default function Logs() {
  const [logs, setLogs] = useState([]);
  const [level, setLevel] = useState('all');
  const [search, setSearch] = useState('');
  const [paused, setPaused] = useState(false);
  const [newIds, setNewIds] = useState(new Set());
  const bottomRef = useRef(null);
  const pausedRef = useRef(false);

  pausedRef.current = paused;

  useEffect(() => {
    api.getLogs(null, level).then(setLogs);
  }, [level]);

  useSocket({
    'log:new': entry => {
      if (!pausedRef.current) {
        setLogs(prev => [{ ...entry, tsAgo: 'just now' }, ...prev].slice(0, 200));
        setNewIds(ids => {
          const next = new Set(ids);
          next.add(entry.id);
          setTimeout(() => setNewIds(n => { const m = new Set(n); m.delete(entry.id); return m; }), 1200);
          return next;
        });
      }
    },
  });

  const filtered = logs.filter(l => {
    const matchL = level === 'all' || l.level === level;
    const matchS = !search || l.message.toLowerCase().includes(search.toLowerCase()) || l.pipelineId?.includes(search);
    return matchL && matchS;
  });

  return (
    <div className="logs-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Live Logs</h1>
          <p className="page-sub mono">{logs.length} entries · {paused ? 'paused' : 'streaming'}</p>
        </div>
        <div className="page-actions">
          <button className={`btn ${paused ? 'primary' : ''}`} onClick={() => setPaused(v => !v)}>
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button className="btn" onClick={() => setLogs([])}>Clear</button>
        </div>
      </div>

      <div className="logs-controls">
        <div className="filter-pills">
          {LEVELS.map(l => (
            <button key={l} className={`fp-btn ${level === l ? 'active' : ''}`} onClick={() => setLevel(l)}>
              <span className={l !== 'all' ? `log-${l}` : ''}>{l !== 'all' && LEVEL_ICON[l]} {l}</span>
            </button>
          ))}
        </div>
        <input
          className="log-search"
          placeholder="Search messages or pipeline ID…"
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      <div className="log-terminal card">
        <div className="lt-header">
          <div className="lt-dots">
            <span className="lt-dot" style={{ background: 'var(--red)' }} />
            <span className="lt-dot" style={{ background: 'var(--amber)' }} />
            <span className="lt-dot" style={{ background: 'var(--teal)' }} />
          </div>
          <span className="lt-title mono">pipeline.log</span>
          {!paused && <span className="lt-live"><span className="pulse" style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: 'var(--teal)', marginRight: 5 }} />LIVE</span>}
        </div>
        <div className="lt-body">
          <div className="lt-col-hdr">
            <span>Time</span>
            <span>Level</span>
            <span>Pipeline</span>
            <span>Message</span>
          </div>
          {filtered.length === 0 && <div className="empty">No log entries</div>}
          {filtered.map(l => <LogLine key={l.id} log={l} isNew={newIds.has(l.id)} />)}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  );
}
