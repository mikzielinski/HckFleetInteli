import { useState } from 'react';
import type { ExpenseFormData } from '../types';
import { SERVICE_TYPES } from '../types';

interface ExpenseFormProps {
  form: ExpenseFormData;
  submitting: boolean;
  onChange: (patch: Partial<ExpenseFormData>) => void;
  onSubmit: () => void;
  onReset: () => void;
}

export function ExpenseForm({
  form,
  submitting,
  onChange,
  onSubmit,
  onReset,
}: ExpenseFormProps) {
  const [fileLabel, setFileLabel] = useState<string | null>(null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="form-section">
        <h3 className="section-title">Vehicle</h3>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">
              Registration number <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.carRegistration}
              onChange={(e) => onChange({ carRegistration: e.target.value })}
              placeholder="e.g. WA 12345"
              required
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">Vendor</h3>
        <div className="form-grid two-col">
          <label className="field">
            <span className="field-label">
              Company name <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.companyName}
              onChange={(e) => onChange({ companyName: e.target.value })}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">Tax ID</span>
            <input
              className="input"
              value={form.taxId}
              onChange={(e) => onChange({ taxId: e.target.value })}
              placeholder="10 digits"
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">Service</h3>
        <div className="form-grid two-col">
          <label className="field">
            <span className="field-label">
              Service type <span className="required">*</span>
            </span>
            <select
              className="input"
              value={form.serviceType}
              onChange={(e) => onChange({ serviceType: e.target.value })}
            >
              {SERVICE_TYPES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">
              Net amount (PLN) <span className="required">*</span>
            </span>
            <input
              className="input"
              type="text"
              inputMode="decimal"
              value={form.netPrice}
              onChange={(e) => onChange({ netPrice: e.target.value })}
              placeholder="0.00"
              required
            />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span className="field-label">
              Service name <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.serviceName}
              onChange={(e) => onChange({ serviceName: e.target.value })}
              required
            />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span className="field-label">Description</span>
            <textarea
              className="input textarea"
              rows={3}
              value={form.serviceDescription}
              onChange={(e) => onChange({ serviceDescription: e.target.value })}
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">Invoice / receipt (optional)</h3>
        <div className="file-drop">
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              onChange({ invoiceFile: file });
              setFileLabel(file?.name ?? null);
            }}
          />
          {fileLabel || form.invoiceFile ? (
            <span className="file-name">{fileLabel ?? form.invoiceFile?.name}</span>
          ) : (
            <span className="file-placeholder">
              Drag a PDF file or click to select (simulation)
            </span>
          )}
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onReset} disabled={submitting}>
          Clear
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : 'Submit claim'}
        </button>
      </div>
    </form>
  );
}
