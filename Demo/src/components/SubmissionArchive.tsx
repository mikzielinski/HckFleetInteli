import { useMemo, useState } from 'react';
import type { ClaimRecord } from '../types';
import { decisionTone } from '../utils/status';
import { StatusPill } from './StatusPill';

interface SubmissionArchiveProps {
  items: ClaimRecord[];
  filterRegistration: string;
  correctionRecordId?: string;
  onOpenCorrection: (record: ClaimRecord) => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('pl-PL');
  } catch {
    return iso;
  }
}

function cardClass(status: string, isCorrection: boolean): string {
  const tone = decisionTone(status);
  const classes = ['submission-card', 'submission-card--clickable'];
  if (isCorrection) classes.push('submission-card--correction');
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
  correctionRecordId,
  onOpenCorrection,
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
        <h3>Archiwum zgłoszeń</h3>
        <span className="hint-small">{filtered.length} rekordów</span>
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
        <p className="placeholder center">Brak zgłoszeń dla tego pojazdu.</p>
      ) : (
        <div className="submission-list">
          {shown.map((record) => {
            const isCorrection = record.id === correctionRecordId;
            const needsAction = decisionTone(record.status) === 'action';
            return (
              <article
                key={record.id}
                className={cardClass(record.status, isCorrection)}
                onClick={() => needsAction && onOpenCorrection(record)}
                onKeyDown={(e) => {
                  if (needsAction && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onOpenCorrection(record);
                  }
                }}
                role={needsAction ? 'button' : undefined}
                tabIndex={needsAction ? 0 : undefined}
              >
                {isCorrection && (
                  <p className="submission-correction-hint">Wymagana poprawka — kliknij</p>
                )}
                <div className="submission-card-head">
                  <span className="submission-service">{record.serviceName}</span>
                  <StatusPill status={record.status} />
                </div>
                <div className="submission-meta">
                  <span className="submission-amount">
                    {record.netPrice.toLocaleString('pl-PL', {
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
          Pokaż więcej ({filtered.length - visible})
        </button>
      )}
    </div>
  );
}
