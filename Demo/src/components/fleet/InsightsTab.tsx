import { useMemo, useState } from 'react';
import { useDemoStore } from '../../store/demoStore';
import { buildInsightItems, fleetMedianCost } from '../../utils/fleetDemoStats';
import { decisionChipClass } from '../../utils/status';

type InsightFilter = 'all' | 'high' | 'medium' | 'flagged' | 'high_cost';

interface InsightsTabProps {
  onOpenClaim: (recordId: string) => void;
  initialClaimId?: string | null;
}

export function InsightsTab({ onOpenClaim, initialClaimId }: InsightsTabProps) {
  const { records } = useDemoStore();
  const [filter, setFilter] = useState<InsightFilter>('all');
  const [vehicleQuery, setVehicleQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(initialClaimId ?? null);

  const items = useMemo(() => buildInsightItems(records), [records]);
  const fleetMedian = useMemo(() => fleetMedianCost(records), [records]);

  const filtered = useMemo(() => {
    let list = items;
    if (filter === 'high') list = list.filter((i) => i.riskScore >= 55);
    else if (filter === 'medium') list = list.filter((i) => i.riskScore >= 30 && i.riskScore < 55);
    else if (filter === 'flagged')
      list = list.filter((i) => i.signals.some((s) => s.includes('Flagged') || s.includes('Fraud')));
    else if (filter === 'high_cost') list = list.filter((i) => i.signals.includes('High cost'));

    const q = vehicleQuery.trim().toLowerCase();
    if (q) list = list.filter((i) => i.record.carRegistration.toLowerCase().includes(q));
    return list;
  }, [items, filter, vehicleQuery]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) ?? items.find((i) => i.id === selectedId) ?? null,
    [filtered, items, selectedId],
  );

  const summary = useMemo(
    () => ({
      total: items.length,
      high: items.filter((i) => i.riskScore >= 55).length,
      medium: items.filter((i) => i.riskScore >= 30 && i.riskScore < 55).length,
      flagged: items.filter((i) => i.signals.some((s) => s.includes('Flagged') || s.includes('Fraud')))
        .length,
    }),
    [items],
  );

  const filters: { key: InsightFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'high', label: 'High risk' },
    { key: 'medium', label: 'Medium' },
    { key: 'flagged', label: 'Flagged' },
    { key: 'high_cost', label: 'High cost' },
  ];

  return (
    <div className="layout master-detail-layout insights-layout">
      <section className="panel table-panel master-pane">
        <div className="panel-head">
          <div>
            <h2>Insights</h2>
            <p className="panel-sub">
              Risk signals from settlement register (simulated). Fleet median:{' '}
              {fleetMedian.toLocaleString('en-GB', { maximumFractionDigits: 0 })} PLN
            </p>
          </div>
          <span className="badge badge-muted">MOCKUP</span>
        </div>

        <div className="insights-summary-row">
          <div className="insights-summary-card">
            <span className="insights-summary-label">Total signals</span>
            <span className="insights-summary-value">{summary.total}</span>
          </div>
          <div className="insights-summary-card insights-summary-card--high">
            <span className="insights-summary-label">High</span>
            <span className="insights-summary-value">{summary.high}</span>
          </div>
          <div className="insights-summary-card insights-summary-card--medium">
            <span className="insights-summary-label">Medium</span>
            <span className="insights-summary-value">{summary.medium}</span>
          </div>
          <div className="insights-summary-card insights-summary-card--warn">
            <span className="insights-summary-label">Flagged</span>
            <span className="insights-summary-value">{summary.flagged}</span>
          </div>
        </div>

        <div className="insights-filter-row">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              className={
                filter === f.key ? 'insights-filter-btn insights-filter-btn--active' : 'insights-filter-btn'
              }
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="filter-row">
          <input
            className="filter-input"
            placeholder="Filter by registration…"
            value={vehicleQuery}
            onChange={(e) => setVehicleQuery(e.target.value)}
          />
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Registration</th>
                <th>Service</th>
                <th className="col-numeric">Risk</th>
                <th>Signals</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="center">
                    No insights match current filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr
                    key={item.id}
                    className={item.id === selectedId ? 'row-active' : ''}
                    onClick={() => setSelectedId(item.id)}
                  >
                    <td>{item.record.carRegistration}</td>
                    <td>{item.record.serviceName}</td>
                    <td className="col-numeric">
                      <span
                        className={
                          item.riskScore >= 55
                            ? 'insights-score insights-score--high'
                            : item.riskScore >= 30
                              ? 'insights-score insights-score--medium'
                              : 'insights-score insights-score--low'
                        }
                      >
                        {item.riskScore}
                      </span>
                    </td>
                    <td>
                      <span className="insights-signals">
                        {item.signals.slice(0, 2).join(', ')}
                        {item.signals.length > 2 ? '…' : ''}
                      </span>
                    </td>
                    <td>
                      <span className={decisionChipClass(item.record.status)}>
                        {item.record.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel detail-panel detail-pane">
        {!selected ? (
          <p className="placeholder">Select an insight row to view claim details.</p>
        ) : (
          <>
            <div className="meta-row">
              <span className="meta-label">Risk score:</span>
              <span className="meta-value">{selected.riskScore}</span>
              <span className="badge badge-muted">{selected.record.id}</span>
            </div>

            <h3 className="section-title">Claim snapshot</h3>
            <dl className="detail-grid">
              <div className="detail-item">
                <dt>Registration</dt>
                <dd>{selected.record.carRegistration}</dd>
              </div>
              <div className="detail-item">
                <dt>Service</dt>
                <dd>{selected.record.serviceName}</dd>
              </div>
              <div className="detail-item">
                <dt>Vendor</dt>
                <dd>{selected.record.companyName}</dd>
              </div>
              <div className="detail-item">
                <dt>Net amount</dt>
                <dd>
                  {selected.record.netPrice.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN
                </dd>
              </div>
            </dl>

            <h3 className="section-title">Risk signals</h3>
            <ul className="insights-signal-list">
              {selected.signals.map((s) => (
                <li key={s} className="insights-signal insights-signal--medium">
                  {s}
                </li>
              ))}
            </ul>

            {selected.record.analysis && (
              <div className="analysis-panel">
                <h3 className="section-title">AI analysis (simulated)</h3>
                <div className="cards-row">
                  <div className="card">
                    <div className="card-label">Score</div>
                    <div className="card-value score">{selected.record.analysis.combinedScore}</div>
                  </div>
                  <div className="card">
                    <div className="card-label">Risk</div>
                    <div className="card-value">{selected.record.analysis.riskLevel}</div>
                  </div>
                </div>
                <p className="fraud-note">{selected.record.analysis.fleetManagerNote}</p>
              </div>
            )}

            <div className="action-buttons">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onOpenClaim(selected.id)}
              >
                Open in settlement register
              </button>
            </div>
            <p className="hint-small preview-watermark">MOCKUP — simulated risk engine</p>
          </>
        )}
      </section>
    </div>
  );
}
