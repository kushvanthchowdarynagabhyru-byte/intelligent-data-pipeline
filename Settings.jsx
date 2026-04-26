import { useState } from 'react';
import { Save, Database, Bell, Shield, Sliders, RefreshCw, Check } from 'lucide-react';
import './Settings.css';

const INIT = {
  general: {
    platformName: 'Intelligent Data Pipeline',
    timezone: 'Asia/Kolkata',
    retentionDays: 30,
    maxConcurrentRuns: 5,
  },
  connections: {
    defaultBatchSize: 10000,
    connectionTimeoutSec: 30,
    maxRetries: 3,
    retryBackoffSec: 5,
  },
  notifications: {
    onPipelineError: true,
    onRunComplete: false,
    onSchemaChange: true,
    onHighLatency: true,
    latencyThresholdMs: 500,
    emailRecipients: 'admin@company.com',
  },
  security: {
    encryptAtRest: true,
    auditLogging: true,
    apiKeyRotationDays: 90,
    allowedOrigins: 'http://localhost:3001',
  },
};

function Toggle({ checked, onChange }) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={e => onChange(e.target.checked)} />
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
    </label>
  );
}

function SettingsSection({ icon: Icon, title, children }) {
  return (
    <div className="card settings-section">
      <div className="ss-header">
        <div className="ss-icon"><Icon size={15} /></div>
        <h2 className="ss-title">{title}</h2>
      </div>
      <div className="ss-body">{children}</div>
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <div className="settings-field">
      <div className="sf-meta">
        <div className="sf-label">{label}</div>
        {hint && <div className="sf-hint">{hint}</div>}
      </div>
      <div className="sf-control">{children}</div>
    </div>
  );
}

export default function Settings() {
  const [cfg, setCfg] = useState(INIT);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const upd = (section, key, val) =>
    setCfg(prev => ({ ...prev, [section]: { ...prev[section], [key]: val } }));

  const handleSave = async () => {
    setSaving(true);
    await new Promise(r => setTimeout(r, 800));
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="settings-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-sub">Platform configuration and defaults</p>
        </div>
        <button className="btn primary" onClick={handleSave} disabled={saving}>
          {saving
            ? <><RefreshCw size={13} className="spin" /> Saving…</>
            : saved
            ? <><Check size={13} /> Saved</>
            : <><Save size={13} /> Save changes</>}
        </button>
      </div>

      <div className="settings-grid">
        {/* General */}
        <SettingsSection icon={Sliders} title="General">
          <Field label="Platform name" hint="Displayed in the header and notifications">
            <input value={cfg.general.platformName} onChange={e => upd('general', 'platformName', e.target.value)} />
          </Field>
          <Field label="Timezone" hint="Used for schedule display and log timestamps">
            <select value={cfg.general.timezone} onChange={e => upd('general', 'timezone', e.target.value)}>
              {['UTC', 'Asia/Kolkata', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Tokyo'].map(tz => <option key={tz}>{tz}</option>)}
            </select>
          </Field>
          <Field label="Log retention (days)" hint="Logs older than this are auto-purged">
            <input type="number" value={cfg.general.retentionDays} min={1} max={365} onChange={e => upd('general', 'retentionDays', +e.target.value)} style={{ width: 90 }} />
          </Field>
          <Field label="Max concurrent runs" hint="Across all pipelines simultaneously">
            <input type="number" value={cfg.general.maxConcurrentRuns} min={1} max={50} onChange={e => upd('general', 'maxConcurrentRuns', +e.target.value)} style={{ width: 90 }} />
          </Field>
        </SettingsSection>

        {/* Connections */}
        <SettingsSection icon={Database} title="Connection defaults">
          <Field label="Batch size" hint="Records per read/write batch">
            <input type="number" value={cfg.connections.defaultBatchSize} min={100} step={1000} onChange={e => upd('connections', 'defaultBatchSize', +e.target.value)} style={{ width: 110 }} />
          </Field>
          <Field label="Connection timeout (sec)">
            <input type="number" value={cfg.connections.connectionTimeoutSec} min={5} max={120} onChange={e => upd('connections', 'connectionTimeoutSec', +e.target.value)} style={{ width: 90 }} />
          </Field>
          <Field label="Max retries" hint="Per-stage retry attempts on failure">
            <input type="number" value={cfg.connections.maxRetries} min={0} max={10} onChange={e => upd('connections', 'maxRetries', +e.target.value)} style={{ width: 90 }} />
          </Field>
          <Field label="Retry backoff (sec)" hint="Wait between retry attempts">
            <input type="number" value={cfg.connections.retryBackoffSec} min={1} max={60} onChange={e => upd('connections', 'retryBackoffSec', +e.target.value)} style={{ width: 90 }} />
          </Field>
        </SettingsSection>

        {/* Notifications */}
        <SettingsSection icon={Bell} title="Notifications">
          <Field label="On pipeline error" hint="Alert when any pipeline enters error state">
            <Toggle checked={cfg.notifications.onPipelineError} onChange={v => upd('notifications', 'onPipelineError', v)} />
          </Field>
          <Field label="On run complete" hint="Notify when each run finishes">
            <Toggle checked={cfg.notifications.onRunComplete} onChange={v => upd('notifications', 'onRunComplete', v)} />
          </Field>
          <Field label="On schema change">
            <Toggle checked={cfg.notifications.onSchemaChange} onChange={v => upd('notifications', 'onSchemaChange', v)} />
          </Field>
          <Field label="On high latency">
            <Toggle checked={cfg.notifications.onHighLatency} onChange={v => upd('notifications', 'onHighLatency', v)} />
          </Field>
          <Field label="Latency threshold (ms)" hint="Trigger alert above this p95 latency">
            <input type="number" value={cfg.notifications.latencyThresholdMs} min={50} step={50} onChange={e => upd('notifications', 'latencyThresholdMs', +e.target.value)} style={{ width: 90 }} disabled={!cfg.notifications.onHighLatency} />
          </Field>
          <Field label="Email recipients" hint="Comma-separated email addresses">
            <input value={cfg.notifications.emailRecipients} onChange={e => upd('notifications', 'emailRecipients', e.target.value)} style={{ width: '100%' }} />
          </Field>
        </SettingsSection>

        {/* Security */}
        <SettingsSection icon={Shield} title="Security">
          <Field label="Encrypt at rest" hint="AES-256 encryption for stored credentials">
            <Toggle checked={cfg.security.encryptAtRest} onChange={v => upd('security', 'encryptAtRest', v)} />
          </Field>
          <Field label="Audit logging" hint="Log all config changes and run triggers">
            <Toggle checked={cfg.security.auditLogging} onChange={v => upd('security', 'auditLogging', v)} />
          </Field>
          <Field label="API key rotation (days)" hint="Auto-rotate API keys on this interval">
            <input type="number" value={cfg.security.apiKeyRotationDays} min={7} max={365} onChange={e => upd('security', 'apiKeyRotationDays', +e.target.value)} style={{ width: 90 }} />
          </Field>
          <Field label="Allowed origins" hint="CORS whitelist (comma-separated)">
            <input value={cfg.security.allowedOrigins} onChange={e => upd('security', 'allowedOrigins', e.target.value)} style={{ width: '100%' }} />
          </Field>
        </SettingsSection>
      </div>

      {/* API token section */}
      <div className="card settings-section" style={{ marginTop: 0 }}>
        <div className="ss-header">
          <div className="ss-icon"><Shield size={15} /></div>
          <h2 className="ss-title">API access</h2>
        </div>
        <div className="ss-body">
          <Field label="API endpoint" hint="Base URL for all REST calls">
            <code className="api-url mono">http://localhost:4001/api</code>
          </Field>
          <Field label="WebSocket endpoint" hint="Socket.io endpoint for live data">
            <code className="api-url mono">ws://localhost:4001</code>
          </Field>
          <Field label="API token" hint="Use this bearer token in Authorization header">
            <div className="token-row">
              <code className="api-url mono token-val">idp_sk_••••••••••••••••••••••••••••••••</code>
              <button className="btn sm" onClick={() => navigator.clipboard?.writeText('idp_sk_demo_token_replace_in_production')}>Copy</button>
              <button className="btn sm danger">Rotate</button>
            </div>
          </Field>
        </div>
      </div>
    </div>
  );
}
