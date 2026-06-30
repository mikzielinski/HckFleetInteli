import { useEffect, useMemo, useState } from 'react';
import { DEMO_VEHICLES } from '../../mock/fleetSeedData';
import { useDemoStore } from '../../store/demoStore';
import type { DemoVehicle } from '../../types';
import {
  computeVehicleStats,
  recordsForVehicle,
} from '../../utils/fleetDemoStats';
import { decisionChipClass } from '../../utils/status';

interface VehiclesTabProps {
  initialPlateFilter?: string | null;
  onOpenClaim: (recordId: string) => void;
  onOpenClaimsForPlate: (plate: string) => void;
  onConsumedNavigation?: () => void;
}

export function VehiclesTab({
  initialPlateFilter = null,
  onOpenClaim,
  onOpenClaimsForPlate,
  onConsumedNavigation,
}: VehiclesTabProps) {
  const { records } = useDemoStore();
  const [query, setQuery] = useState(initialPlateFilter ?? '');
  const [activeVehicleId, setActiveVehicleId] = useState<string | null>(null);

  useEffect(() => {
    if (!initialPlateFilter) return;
    setQuery(initialPlateFilter);
    const match = DEMO_VEHICLES.find(
      (v) => v.registration.toLowerCase() === initialPlateFilter.toLowerCase(),
    );
    if (match) setActiveVehicleId(match.id);
    onConsumedNavigation?.();
  }, [initialPlateFilter, onConsumedNavigation]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DEMO_VEHICLES;
    return DEMO_VEHICLES.filter(
      (v) =>
        v.registration.toLowerCase().includes(q) ||
        v.area.toLowerCase().includes(q) ||
        v.courierCompany.toLowerCase().includes(q),
    );
  }, [query]);

  const activeVehicle = useMemo(
    () => DEMO_VEHICLES.find((v) => v.id === activeVehicleId) ?? null,
    [activeVehicleId],
  );

  const activeCosts = useMemo(
    () => (activeVehicle ? recordsForVehicle(records, activeVehicle.registration) : []),
    [activeVehicle, records],
  );

  const activeStats = useMemo(
    () => (activeVehicle ? computeVehicleStats(records, activeVehicle) : null),
    [activeVehicle, records],
  );

  return (
    <div className="layout master-detail-layout">
      <section className="panel table-panel master-pane">
        <div className="panel-head">
          <h2>Vehicles</h2>
          <span className="panel-head-meta">{DEMO_VEHICLES.length} in fleet</span>
        </div>

        <div className="filter-row">
          <input
            className="filter-input"
            placeholder="Search registration, region, company…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Vehicle</th>
                <th>Region</th>
                <th>Courier company</th>
                <th className="col-numeric">Health</th>
                <th className="col-numeric">Costs</th>
                <th className="col-numeric">Claims</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="center">
                    No vehicles match filter.
                  </td>
                </tr>
              ) : (
                filtered.map((v) => {
                  const stats = computeVehicleStats(records, v);
                  return (
                    <tr
                      key={v.id}
                      className={v.id === activeVehicleId ? 'row-active' : ''}
                      onClick={() => setActiveVehicleId(v.id)}
                    >
                      <td>{v.registration}</td>
                      <td>{v.area}</td>
                      <td>{v.courierCompany}</td>
                      <td className="col-numeric">
                        <HealthBadge vehicle={v} />
                      </td>
                      <td className="col-numeric">
                        {stats.totalCost > 0
                          ? stats.totalCost.toLocaleString('en-GB', { maximumFractionDigits: 0 })
                          : '—'}
                      </td>
                      <td className="col-numeric">{stats.claimCount}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel detail-panel detail-pane">
        {!activeVehicle ? (
          <p className="placeholder">Select a vehicle to view details and linked claims.</p>
        ) : (
          <>
            <div className="detail-preview-card">
              <h3 className="section-title">Vehicle preview</h3>
              <div className="meta-row">
                <span className="meta-label">Registration:</span>
                <span className="meta-value">{activeVehicle.registration}</span>
              </div>
              <dl className="detail-grid detail-grid-compact">
                <div className="detail-item">
                  <dt>Region</dt>
                  <dd>{activeVehicle.area}</dd>
                </div>
                <div className="detail-item">
                  <dt>Courier company</dt>
                  <dd>{activeVehicle.courierCompany}</dd>
                </div>
              </dl>
              {activeStats && (
                <p className="hint-small">
                  {activeStats.claimCount} claims ·{' '}
                  {activeStats.totalCost.toLocaleString('en-GB', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  PLN total
                </p>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onOpenClaimsForPlate(activeVehicle.registration)}
              >
                Open claims for this vehicle
              </button>
            </div>

            {activeVehicle.complianceIssues.length > 0 && (
              <div className="compliance-panel">
                <h3 className="section-title">Compliance</h3>
                <ul className="compliance-list">
                  {activeVehicle.complianceIssues.map((issue) => (
                    <li key={issue} className="compliance-item compliance-item--warn">
                      {issue}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {activeStats && (
              <div className="fleet-stats-panel">
                <h3 className="section-title">Vehicle stats</h3>
                <div className="health-score-card">
                  <div className="health-score-main">
                    <span className={`health-grade health-grade-${activeVehicle.healthGrade.toLowerCase()}`}>
                      {activeVehicle.healthGrade}
                    </span>
                    <div>
                      <span className="health-score-value">{activeVehicle.healthScore}</span>
                      <span className="health-score-max">/100</span>
                      <p className="health-score-summary">Simulated fleet health score (mock).</p>
                    </div>
                  </div>
                </div>
                <div className="stats-kpi-row">
                  <div className="stats-kpi">
                    <span className="stats-kpi-label">Total cost</span>
                    <span className="stats-kpi-value">
                      {activeStats.totalCost.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
                    </span>
                  </div>
                  <div className="stats-kpi">
                    <span className="stats-kpi-label">Claims</span>
                    <span className="stats-kpi-value">{activeStats.claimCount}</span>
                  </div>
                </div>
              </div>
            )}

            <h3 className="section-title">Costs in register</h3>
            <div className="table-wrap table-wrap-nested">
              <table>
                <thead>
                  <tr>
                    <th>Service</th>
                    <th className="col-numeric">Net amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {activeCosts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="center">
                        No claims linked to this vehicle.
                      </td>
                    </tr>
                  ) : (
                    activeCosts.map((r) => (
                      <tr key={r.id} onClick={() => onOpenClaim(r.id)}>
                        <td>{r.serviceName}</td>
                        <td className="col-numeric">
                          {r.netPrice.toLocaleString('en-GB', { minimumFractionDigits: 2 })}
                        </td>
                        <td>
                          <span className={decisionChipClass(r.status)}>{r.status}</span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <p className="hint-small">Click a row to open the claim in Settlement register.</p>
          </>
        )}
      </section>
    </div>
  );
}

function HealthBadge({ vehicle }: { vehicle: DemoVehicle }) {
  return (
    <span className={`health-grade health-grade-${vehicle.healthGrade.toLowerCase()}`}>
      {vehicle.healthScore}
    </span>
  );
}
