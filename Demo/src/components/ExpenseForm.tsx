import { useState } from 'react';
import type { ExpenseFormData } from '../types';
import { EMPTY_FORM, SERVICE_TYPES } from '../types';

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
        <h3 className="section-title">Pojazd</h3>
        <div className="form-grid">
          <label className="field">
            <span className="field-label">
              Numer rejestracyjny <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.carRegistration}
              onChange={(e) => onChange({ carRegistration: e.target.value })}
              placeholder="np. WA 12345"
              required
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">Kontrahent</h3>
        <div className="form-grid two-col">
          <label className="field">
            <span className="field-label">
              Nazwa firmy <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.companyName}
              onChange={(e) => onChange({ companyName: e.target.value })}
              required
            />
          </label>
          <label className="field">
            <span className="field-label">NIP</span>
            <input
              className="input"
              value={form.taxId}
              onChange={(e) => onChange({ taxId: e.target.value })}
              placeholder="10 cyfr"
            />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">Usługa</h3>
        <div className="form-grid two-col">
          <label className="field">
            <span className="field-label">
              Rodzaj usługi <span className="required">*</span>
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
              Kwota netto (PLN) <span className="required">*</span>
            </span>
            <input
              className="input"
              type="text"
              inputMode="decimal"
              value={form.netPrice}
              onChange={(e) => onChange({ netPrice: e.target.value })}
              placeholder="0,00"
              required
            />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span className="field-label">
              Nazwa usługi <span className="required">*</span>
            </span>
            <input
              className="input"
              value={form.serviceName}
              onChange={(e) => onChange({ serviceName: e.target.value })}
              required
            />
          </label>
          <label className="field" style={{ gridColumn: '1 / -1' }}>
            <span className="field-label">Opis</span>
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
        <h3 className="section-title">Faktura / paragon (opcjonalnie)</h3>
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
              Przeciągnij plik PDF lub kliknij, aby wybrać (symulacja)
            </span>
          )}
        </div>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-ghost" onClick={onReset} disabled={submitting}>
          Wyczyść
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Zapisywanie…' : 'Wyślij zgłoszenie'}
        </button>
      </div>
    </form>
  );
}

export { EMPTY_FORM };
