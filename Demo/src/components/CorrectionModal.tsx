import { useState } from 'react';
import type { ClaimRecord } from '../types';
import { StatusPill } from './StatusPill';

interface CorrectionModalProps {
  record: ClaimRecord;
  onClose: () => void;
  onSave: (patch: Partial<ClaimRecord>) => void;
}

export function CorrectionModal({ record, onClose, onSave }: CorrectionModalProps) {
  const [companyName, setCompanyName] = useState(record.companyName);
  const [netPrice, setNetPrice] = useState(String(record.netPrice));
  const [serviceDescription, setServiceDescription] = useState(record.serviceDescription);
  const [invoiceName, setInvoiceName] = useState(record.invoiceFileName ?? '');
  const [saving, setSaving] = useState(false);

  const handleSave = () => {
    setSaving(true);
    onSave({
      companyName: companyName.trim(),
      netPrice: parseFloat(netPrice.replace(',', '.')) || record.netPrice,
      serviceDescription: serviceDescription.trim(),
      hasInvoice: Boolean(invoiceName.trim()),
      invoiceFileName: invoiceName.trim() || undefined,
      fleetManagerNote: record.fleetManagerNote,
    });
    setSaving(false);
    onClose();
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={onClose}>
      <div
        className="modal-dialog submission-detail-modal"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="modal-header">
          <div className="modal-header-text">
            <h2>Submit correction</h2>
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
              <strong>Message from fleet manager</strong>
              <p>{record.fleetManagerNote}</p>
            </div>
          )}
          <label className="field">
            <span className="field-label">Company name</span>
            <input className="input" value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Net amount (PLN)</span>
            <input className="input" value={netPrice} onChange={(e) => setNetPrice(e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">Service description</span>
            <textarea
              className="input textarea"
              rows={3}
              value={serviceDescription}
              onChange={(e) => setServiceDescription(e.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">Invoice file name (simulation)</span>
            <input
              className="input"
              value={invoiceName}
              onChange={(e) => setInvoiceName(e.target.value)}
              placeholder="e.g. receipt-corrected.pdf"
            />
          </label>
        </div>
        <footer className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
            Save correction
          </button>
        </footer>
      </div>
    </div>
  );
}
