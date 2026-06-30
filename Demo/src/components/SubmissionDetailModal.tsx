import type { ClaimRecord } from '../types';
import { StatusPill } from './StatusPill';

interface SubmissionDetailModalProps {
  record: ClaimRecord;
  onClose: () => void;
  onCorrect?: () => void;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB');
  } catch {
    return iso;
  }
}

export function SubmissionDetailModal({ record, onClose, onCorrect }: SubmissionDetailModalProps) {
  const needsAction = record.status === 'Action Required';

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal-dialog submission-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-detail-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <div className="modal-header-text">
            <h2 id="submission-detail-title">Submission details</h2>
            <p className="modal-subtitle">
              {record.serviceName} · <StatusPill status={record.status} />
            </p>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>
        <div className="modal-body">
          {record.fleetManagerNote && (
            <div className="correction-banner">
              <strong>Fleet manager note</strong>
              <p>{record.fleetManagerNote}</p>
            </div>
          )}
          <dl className="detail-grid detail-grid--modal">
            <DetailItem label="Record ID" value={record.id} />
            <DetailItem label="Registration" value={record.carRegistration} />
            <DetailItem label="Service" value={record.serviceName} />
            <DetailItem label="Vendor" value={record.companyName} />
            <DetailItem label="Tax ID" value={record.taxId || '—'} />
            <DetailItem
              label="Net amount"
              value={`${record.netPrice.toLocaleString('en-GB', { minimumFractionDigits: 2 })} PLN`}
            />
            <DetailItem
              label="Invoice"
              value={record.hasInvoice ? (record.invoiceFileName ?? 'Yes') : 'None'}
            />
            <DetailItem label="Description" value={record.serviceDescription || '—'} />
            <DetailItem label="Submitted" value={formatDate(record.createTime)} />
          </dl>
          {record.analysis && (
            <div className="analysis-summary">
              <p className="section-sub">AI analysis (simulated)</p>
              <p className="meta-line">
                <strong>Decision:</strong> {record.analysis.decision} ·{' '}
                <strong>Score:</strong> {record.analysis.combinedScore} ·{' '}
                <strong>Risk:</strong> {record.analysis.riskLevel}
              </p>
              <p className="hint-small">{record.analysis.fleetManagerNote}</p>
            </div>
          )}
        </div>
        <footer className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          {needsAction && onCorrect && (
            <button type="button" className="btn btn-primary" onClick={onCorrect}>
              Submit correction
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="detail-item">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
