/** Persistent label that this app is a public mock — no real UiPath backend. */
export function MockupBanner() {
  return (
    <div className="mockup-banner" role="status" aria-live="polite">
      <span className="mockup-banner-badge">DEMO / MOCKUP</span>
      <span className="mockup-banner-text">
        <strong>No UiPath account required</strong> — public simulation only.
      </span>
      <span className="mockup-banner-sub">
        Simulated data only — not connected to Data Fabric or Maestro.
      </span>
    </div>
  );
}
