/** Persistent label that this app is a public mock — no real UiPath backend. */
export function MockupBanner() {
  return (
    <div className="mockup-banner" role="status" aria-live="polite">
      <span className="mockup-banner-badge">DEMO / MOCKUP</span>
      <span className="mockup-banner-text">
        <strong>Brak konta UiPath</strong> — No UiPath account required.
      </span>
      <span className="mockup-banner-sub">
        Wyłącznie symulowane dane · Simulated data only — not connected to Data Fabric or Maestro.
      </span>
    </div>
  );
}
