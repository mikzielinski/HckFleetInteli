import { useState } from 'react';
import { DemoStoreProvider } from './store/demoStore';
import { DriverView } from './components/DriverView';
import { FleetManagerView } from './components/FleetManagerView';
import { MockupBanner } from './components/MockupBanner';

type View = 'driver' | 'fleet';

function AppShell() {
  const [view, setView] = useState<View>('driver');

  return (
    <div className="app-shell">
      <MockupBanner />

      <header className="header">
        <div className="header-left">
          <div className="brand-logo">
            Xelto <span className="brand-logo-express">EXPRESS</span>
          </div>
          <span className="header-sep">|</span>
          <div className="header-titles">
            <span className="header-title">DPD Fleet Intelligence</span>
            <span className="header-sub">
              {view === 'driver' ? 'Aplikacja kierowcy' : 'Menedżer floty'} · Mock E2E
            </span>
          </div>
        </div>
        <div className="header-actions">
          <nav className="view-switcher" aria-label="Przełącz widok">
            <button
              type="button"
              className={view === 'driver' ? 'view-btn view-btn-active' : 'view-btn'}
              onClick={() => setView('driver')}
            >
              Kierowca
            </button>
            <button
              type="button"
              className={view === 'fleet' ? 'view-btn view-btn-active' : 'view-btn'}
              onClick={() => setView('fleet')}
            >
              Menedżer floty
            </button>
          </nav>
          <span className="header-badge mock-badge">MOCKUP</span>
        </div>
      </header>

      {view === 'driver' ? <DriverView /> : <FleetManagerView />}

      <footer className="footer footer-mockup">
        <span>
          DEMO / MOCKUP — Symulacja E2E · No UiPath OAuth · Not production · Dane w przeglądarce
        </span>
        <span>HckFleetInteli · Demo v1.0</span>
      </footer>

      <div className="watermark" aria-hidden="true">
        MOCKUP
      </div>
    </div>
  );
}

export default function App() {
  return (
    <DemoStoreProvider>
      <AppShell />
    </DemoStoreProvider>
  );
}
