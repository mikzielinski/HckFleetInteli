import { useState } from 'react';
import type { DpdRecord } from '../utils/record';
import { formatAmount, formatStatus, submissionKey } from '../services/dataFabric';

interface RecentSubmissionsProps {
  items: DpdRecord[];
  loading: boolean;
  error: string | null;
  filterRegistration: string;
  onRefresh: () => void;
}

function statusClass(status: string): string {
  const s = status.toLowerCase();
  if (s.includes('approv') || s.includes('zatwier')) return 'status-ok';
  if (s.includes('reject') || s.includes('odrzuc')) return 'status-bad';
  if (s.includes('fraud')) return 'status-fraud';
  if (s.includes('flag')) return 'status-warn';
  if (s.includes('review') || s.includes('clarif') || s.includes('wyjaś') || s.includes('weryf')) return 'status-review';
  return 'status-pending';
}

const STATUS_LEGEND: { label: string; cls: string }[] = [
  { label: 'Pending', cls: 'status-pending' },
  { label: 'In Review', cls: 'status-review' },
  { label: 'Flagged', cls: 'status-warn' },
  { label: 'Approved', cls: 'status-ok' },
  { label: 'Rejected', cls: 'status-bad' },
  { label: 'Fraud', cls: 'status-fraud' },
];

export function RecentSubmissions({
  items,
  loading,
  error,
  filterRegistration,
  onRefresh,
}: RecentSubmissionsProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section className="panel side-panel">
      <div className="panel-head">
        <div>
          <h2>Ostatnie zgłoszenia</h2>
          {filterRegistration.trim() && (
            <p className="panel-sub">Pojazd: {filterRegistration.trim()}</p>
          )}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
          Odśwież
        </button>
      </div>

      <div className="status-legend">
        {STATUS_LEGEND.map(({ label, cls }) => (
          <span key={label} className={`status-pill ${cls}`}>{label}</span>
        ))}
      </div>

      {error && <p className="error-text">{error}</p>}

      <button
        type="button"
        className="collapse-toggle"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
      >
        {expanded ? 'Zwiń listę' : 'Rozwiń listę'} ({items.length})
      </button>

      {expanded && (
        <div className="submission-list">
          {loading ? (
            <p className="placeholder center">Ładowanie…</p>
          ) : items.length === 0 ? (
            <p className="placeholder">Brak zgłoszeń dla tego pojazdu.</p>
          ) : (
            items.map((rec) => {
              const id = submissionKey(rec);
              const service = String(rec.ServiceName ?? rec.serviceName ?? '—');
              const reg = String(rec.CarRegistration ?? rec.carRegistration ?? '—');
              const status = formatStatus(rec);
              return (
                <article key={id} className="submission-card">
                  <div className="submission-card-head">
                    <span className="submission-service">{service}</span>
                    <span className={`status-pill ${statusClass(status)}`}>{status}</span>
                  </div>
                  <div className="submission-meta">
                    <span>{reg}</span>
                    <span className="submission-amount">{formatAmount(rec)}</span>
                  </div>
                  <div className="submission-id">ID: {id.slice(0, 8)}…</div>
                </article>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}
