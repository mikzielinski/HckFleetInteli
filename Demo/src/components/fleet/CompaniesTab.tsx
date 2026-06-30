import { useMemo, useState } from 'react';
import { DEMO_COMPANIES, DEMO_VEHICLES } from '../../mock/fleetSeedData';
import { useDemoStore } from '../../store/demoStore';
import {
  computeCompanyStats,
  recordsForCompany,
  vehicleCountForCompany,
} from '../../utils/fleetDemoStats';

interface CompaniesTabProps {
  onOpenVehicle: (registration: string) => void;
}

export function CompaniesTab({ onOpenVehicle }: CompaniesTabProps) {
  const { records } = useDemoStore();
  const [query, setQuery] = useState('');
  const [activeCompanyId, setActiveCompanyId] = useState<string | null>(null);

  const enriched = useMemo(() => {
    return DEMO_COMPANIES.map((c) => {
      const stats = computeCompanyStats(records, DEMO_VEHICLES, c);
      const vehicleCount = vehicleCountForCompany(DEMO_VEHICLES, c.name);
      const healthScore = Math.max(
        40,
        Math.min(95, 88 - stats.flaggedCount * 4 - (stats.avgCost > 500 ? 8 : 0)),
      );
      const healthGrade =
        healthScore >= 85 ? 'A' : healthScore >= 75 ? 'B' : healthScore >= 65 ? 'C' : 'D';
      return { ...c, stats, vehicleCount, healthScore, healthGrade };
    });
  }, [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return enriched;
    return enriched.filter(
      (c) => c.name.toLowerCase().includes(q) || c.area.toLowerCase().includes(q),
    );
  }, [enriched, query]);

  const active = useMemo(
    () => enriched.find((c) => c.id === activeCompanyId) ?? null,
    [enriched, activeCompanyId],
  );

  const assignedVehicles = useMemo(() => {
    if (!active) return [];
    return DEMO_VEHICLES.filter((v) => v.courierCompany === active.name);
  }, [active]);

  const companyClaims = useMemo(() => {
    if (!active) return [];
    return recordsForCompany(records, DEMO_VEHICLES, active.name);
  }, [active, records]);

  return (
    <div className="layout master-detail-layout">
      <section className="panel table-panel master-pane">
        <div className="panel-head">
          <h2>Companies</h2>
          <span className="panel-head-meta">{DEMO_COMPANIES.length} courier companies</span>
        </div>

        <div className="filter-row">
          <input
            className="filter-input"
            placeholder="Search company or region…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Region</th>
                <th className="col-numeric">Health</th>
                <th className="col-numeric">Costs</th>
                <th className="col-numeric">Vehicles</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="center">
                    No companies match filter.
                  </td>
                </tr>
              ) : (
                filtered.map((c) => (
                  <tr
                    key={c.id}
                    className={c.id === activeCompanyId ? 'row-active' : ''}
                    onClick={() => setActiveCompanyId(c.id)}
                  >
                    <td>{c.name}</td>
                    <td>{c.area}</td>
                    <td className="col-numeric">
                      <span className={`health-grade health-grade-${c.healthGrade.toLowerCase()}`}>
                        {c.healthScore}
                      </span>
                    </td>
                    <td className="col-numeric">
                      {c.stats.totalCost > 0
                        ? c.stats.totalCost.toLocaleString('en-GB', { maximumFractionDigits: 0 })
                        : '—'}
                    </td>
                    <td className="col-numeric">{c.vehicleCount}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel detail-panel detail-pane">
        {!active ? (
          <p className="placeholder">Select a company to view fleet assignment and costs.</p>
        ) : (
          <>
            <div className="detail-preview-card">
              <h3 className="section-title">Company overview</h3>
              <dl className="detail-grid detail-grid-compact">
                <div className="detail-item">
                  <dt>Company</dt>
                  <dd>{active.name}</dd>
                </div>
                <div className="detail-item">
                  <dt>Region</dt>
                  <dd>{active.area}</dd>
                </div>
                <div className="detail-item">
                  <dt>Vehicles assigned</dt>
                  <dd>{active.vehicleCount}</dd>
                </div>
                <div className="detail-item">
                  <dt>Total claims</dt>
                  <dd>{active.stats.claimCount}</dd>
                </div>
              </dl>
            </div>

            <div className="fleet-stats-panel">
              <h3 className="section-title">Company stats</h3>
              <div className="stats-kpi-row">
                <div className="stats-kpi">
                  <span className="stats-kpi-label">Total cost</span>
                  <span className="stats-kpi-value">
                    {active.stats.totalCost.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
                  </span>
                </div>
                <div className="stats-kpi">
                  <span className="stats-kpi-label">Avg cost</span>
                  <span className="stats-kpi-value">
                    {active.stats.avgCost.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
                  </span>
                </div>
                <div className="stats-kpi stats-kpi-warn">
                  <span className="stats-kpi-label">Flagged</span>
                  <span className="stats-kpi-value">{active.stats.flaggedCount}</span>
                </div>
              </div>
            </div>

            <h3 className="section-title">Assigned vehicles</h3>
            <div className="table-wrap table-wrap-nested">
              <table>
                <thead>
                  <tr>
                    <th>Registration</th>
                    <th>Region</th>
                    <th className="col-numeric">Health</th>
                  </tr>
                </thead>
                <tbody>
                  {assignedVehicles.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="center">
                        No vehicles assigned.
                      </td>
                    </tr>
                  ) : (
                    assignedVehicles.map((v) => (
                      <tr key={v.id} onClick={() => onOpenVehicle(v.registration)}>
                        <td>{v.registration}</td>
                        <td>{v.area}</td>
                        <td className="col-numeric">
                          <span
                            className={`health-grade health-grade-${v.healthGrade.toLowerCase()}`}
                          >
                            {v.healthScore}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <h3 className="section-title">Recent claims ({companyClaims.length})</h3>
            <p className="hint-small">
              {companyClaims.length} settlement records linked to this company&apos;s vehicles.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
