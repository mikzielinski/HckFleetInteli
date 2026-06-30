import { useMemo } from 'react';
import { DEMO_COMPANIES, DEMO_VEHICLES } from '../../mock/fleetSeedData';
import { useDemoStore } from '../../store/demoStore';
import type { FleetTab } from '../../types';
import { buildInsightItems, computeFleetStats } from '../../utils/fleetDemoStats';

interface DashboardTabProps {
  onNavigate: (tab: FleetTab) => void;
}

export function DashboardTab({ onNavigate }: DashboardTabProps) {
  const { records } = useDemoStore();

  const fleetStats = useMemo(() => computeFleetStats(records), [records]);
  const insights = useMemo(() => buildInsightItems(records), [records]);

  return (
    <section className="panel dashboard-panel">
      <div className="panel-head">
        <div>
          <h2>Fleet dashboard</h2>
          <p className="panel-sub">Overview of vehicles, companies, and settlement register (mock data).</p>
        </div>
        <span className="badge badge-muted">MOCKUP</span>
      </div>

      <div className="dashboard-kpi-row">
        <div className="dashboard-kpi">
          <span className="dashboard-kpi-label">Vehicles</span>
          <span className="dashboard-kpi-value">{DEMO_VEHICLES.length}</span>
        </div>
        <div className="dashboard-kpi">
          <span className="dashboard-kpi-label">Companies</span>
          <span className="dashboard-kpi-value">{DEMO_COMPANIES.length}</span>
        </div>
        <div className="dashboard-kpi">
          <span className="dashboard-kpi-label">Claims</span>
          <span className="dashboard-kpi-value">{fleetStats.claimCount}</span>
        </div>
        <div className="dashboard-kpi dashboard-kpi-warn">
          <span className="dashboard-kpi-label">Flagged</span>
          <span className="dashboard-kpi-value">{fleetStats.flaggedCount}</span>
        </div>
      </div>

      <div className="fleet-stats-panel">
        <h3 className="section-title">Fleet cost summary</h3>
        <div className="stats-kpi-row">
          <div className="stats-kpi">
            <span className="stats-kpi-label">Total cost</span>
            <span className="stats-kpi-value">
              {fleetStats.totalCost.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
            </span>
          </div>
          <div className="stats-kpi">
            <span className="stats-kpi-label">Claims</span>
            <span className="stats-kpi-value">{fleetStats.claimCount}</span>
          </div>
          <div className="stats-kpi">
            <span className="stats-kpi-label">Avg cost</span>
            <span className="stats-kpi-value">
              {fleetStats.avgCost.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
            </span>
          </div>
          <div className="stats-kpi stats-kpi-warn">
            <span className="stats-kpi-label">Fraud flags</span>
            <span className="stats-kpi-value">{fleetStats.flaggedCount}</span>
          </div>
        </div>

        {fleetStats.byCategory.length > 0 && (
          <div className="stats-category-block">
            <h4 className="stats-subtitle">Costs by category</h4>
            <ul className="category-bars">
              {fleetStats.byCategory.map((c) => {
                const max = Math.max(...fleetStats.byCategory.map((x) => x.total), 1);
                const pct = Math.round((c.total / max) * 100);
                return (
                  <li key={c.category} className="category-bar-row">
                    <span className="category-bar-label">{c.category}</span>
                    <div className="category-bar-track">
                      <div className="category-bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <span className="category-bar-value">
                      {c.total.toLocaleString('en-GB', { maximumFractionDigits: 0 })}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>

      <div className="dashboard-bottom-grid">
        {fleetStats.byDecision.length > 0 && (
          <div className="dashboard-card">
            <h3 className="dashboard-card-title">Decisions breakdown</h3>
            <ul className="dashboard-decision-list">
              {fleetStats.byDecision.map((d) => (
                <li key={d.label} className="dashboard-decision-item">
                  <span className="dashboard-decision-label">{d.label}</span>
                  <span className="dashboard-decision-count">{d.count}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <section className="dashboard-card">
          <div className="dashboard-risk-head">
            <div>
              <h3 className="dashboard-card-title">Risk highlights</h3>
              <p className="panel-sub">Top claims requiring attention (simulated).</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => onNavigate('insights')}>
              Open insights
            </button>
          </div>
          {insights.length === 0 ? (
            <p className="placeholder">No risk items in current dataset.</p>
          ) : (
            <ul className="dashboard-risk-list">
              {insights.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    className="dashboard-risk-card"
                    onClick={() => onNavigate('insights')}
                  >
                    <span className="dashboard-risk-reg">{item.record.carRegistration}</span>
                    <span className="dashboard-risk-service">{item.record.serviceName}</span>
                    <span className="dashboard-risk-meta">
                      <span className="dashboard-risk-score">{item.riskScore}</span>
                      {item.record.analysis?.riskLevel && (
                        <span className="dashboard-risk-badge">{item.record.analysis.riskLevel}</span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}
