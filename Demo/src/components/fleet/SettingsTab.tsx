import { useDemoStore } from '../../store/demoStore';

export function SettingsTab() {
  const { resetDemo, records } = useDemoStore();

  return (
    <section className="panel settings-page-panel">
      <div className="panel-head">
        <div>
          <h2>Settings</h2>
          <p className="panel-sub">Demo configuration — no live UiPath connection.</p>
        </div>
        <span className="badge badge-muted">MOCKUP</span>
      </div>

      <div className="settings-card">
        <h3 className="section-title">Language</h3>
        <p className="hint-small">This demo runs in English only.</p>
        <div className="settings-readonly-field">
          <span>Interface language</span>
          <strong>English (en)</strong>
        </div>
      </div>

      <div className="settings-card">
        <h3 className="section-title">Demo data</h3>
        <p className="hint-small">
          Settlement register is stored in browser localStorage. Current records: {records.length}
        </p>
        <button type="button" className="btn btn-ghost" onClick={() => resetDemo()}>
          Reset demo to seed data
        </button>
      </div>

      <div className="settings-card">
        <h3 className="section-title">About</h3>
        <dl className="detail-grid detail-grid-compact">
          <div className="detail-item">
            <dt>App</dt>
            <dd>DPD Fleet Intelligence — Demo mock</dd>
          </div>
          <div className="detail-item">
            <dt>Version</dt>
            <dd>Demo v1.0</dd>
          </div>
          <div className="detail-item">
            <dt>Maestro</dt>
            <dd>Simulated (~3 s delay)</dd>
          </div>
          <div className="detail-item">
            <dt>Data Fabric</dt>
            <dd>Not connected</dd>
          </div>
        </dl>
        <p className="preview-watermark settings-mockup-note">MOCKUP — for E2E walkthrough only</p>
      </div>
    </section>
  );
}
