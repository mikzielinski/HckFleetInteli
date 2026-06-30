import { useMemo, useState } from 'react';
import type { ClaimRecord } from '../types';
import { decisionTone } from '../utils/status';
import { StatusPill } from './StatusPill';

interface SubmissionArchiveProps {
  items: ClaimRecord[];
  filterRegistration: string;
  selectedId?: string;
  onSelect: (record: ClaimRecord) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB');
  } catch {
    return iso;
  }
}

function cardClass(status: string, isSelected: boolean, needsAction: boolean): string {
  const tone = decisionTone(status);
  const classes = ['submission-card', 'submission-card--clickable'];
  if (isSelected) classes.push('submission-card--selected');
  if (needsAction) classes.push('submission-card--correction');
  if (tone === 'approved') classes.push('submission-card--approved');
  if (tone === 'rejected') classes.push('submission-card--rejected');
  if (tone === 'flagged') classes.push('submission-card--flagged');
  if (tone === 'pending') classes.push('submission-card--pending');
  if (tone === 'review') classes.push('submission-card--review');
  if (tone === 'action') classes.push('submission-card--flagged');
  return classes.join(' ');
}

export function SubmissionArchive({
  items,
  filterRegistration,
  selectedId,
  onSelect,
}: SubmissionArchiveProps) {
  const [visible, setVisible] = useState(8);
  const reg = filterRegistration.trim().toLowerCase();

  const filtered = useMemo(() => {
    const list = reg
      ? items.filter((r) => r.carRegistration.toLowerCase().includes(reg))
      : items;
    return [...list].sort(
      (a, b) => new Date(b.createTime).getTime() - new Date(a.createTime).getTime(),
    );
  }, [items, reg]);

  const shown = filtered.slice(0, visible);

  return (
    <div className="side-panel info-card">
      <div className="panel-head">
        <h3>Submission archive</h3>
        <span className="hint-small">{filtered.length} records</span>
      </div>

      <div className="status-legend">
        <span className="status-legend-item">
          <StatusPill status="Pending" />
        </span>
        <span className="status-legend-item">
          <StatusPill status="Action Required" />
        </span>
        <span className="status-legend-item">
          <StatusPill status="Approved" />
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="placeholder center">No submissions for this vehicle.</p>
      ) : (
        <div className="submission-list">
          {shown.map((record) => {
            const isSelected = record.id === selectedId;
            const needsAction = decisionTone(record.status) === 'action';
            return (
              <article
                key={record.id}
                className={cardClass(record.status, isSelected, needsAction)}
                onClick={() => onSelect(record)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(record);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                {needsAction && (
                  <p className="submission-correction-hint">Correction required — click to fix</p>
                )}
                <div className="submission-card-head">
                  <span className="submission-service">{record.serviceName}</span>
                  <StatusPill status={record.status} />
                </div>
                <div className="submission-meta">
                  <span className="submission-amount">
                    {record.netPrice.toLocaleString('en-GB', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    PLN
                  </span>
                  <span>{record.companyName}</span>
                </div>
                <div className="submission-details">
                  <span className="submission-company">{record.carRegistration}</span>
                  <span className="submission-date">{formatDate(record.createTime)}</span>
                </div>
                <div className="submission-id">{record.id}</div>
              </article>
            );
          })}
        </div>
      )}

      {visible < filtered.length && (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-load-more"
          onClick={() => setVisible((v) => v + 8)}
        >
          Show more ({filtered.length - visible})
        </button>
      )}
    </div>
  );
}
