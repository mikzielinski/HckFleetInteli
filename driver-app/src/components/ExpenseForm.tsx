import type { ReactNode } from 'react';
import type { ExpenseFormData } from '../config';
import { useI18n } from '../i18n/I18nProvider';
import type { ServiceTypeOption } from '../services/dataFabric';

interface ExpenseFormProps {
  form: ExpenseFormData;
  serviceTypes: ServiceTypeOption[];
  submitting: boolean;
  onChange: (patch: Partial<ExpenseFormData>) => void;
  onSubmit: () => void;
  onReset: () => void;
  mode?: 'create' | 'edit';
  submitLabel?: string;
  showReset?: boolean;
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {required && <span className="required">*</span>}
      </span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function ExpenseForm({
  form,
  serviceTypes,
  submitting,
  onChange,
  onSubmit,
  onReset,
  mode = 'create',
  submitLabel,
  showReset = true,
}: ExpenseFormProps) {
  const { t } = useI18n();
  const canSubmit =
    form.carRegistration.trim() &&
    form.companyName.trim() &&
    form.serviceName.trim() &&
    form.netPrice.trim() &&
    !submitting;

  return (
    <form
      className="expense-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
    >
      <div className="form-section">
        <h3 className="section-title">{t('form.sectionVehicle')}</h3>
        <div className="form-grid">
          <Field label={t('form.carRegistration')} required hint={t('form.carRegistrationHint')}>
            <input
              type="text"
              className="input"
              value={form.carRegistration}
              onChange={(e) => onChange({ carRegistration: e.target.value.toUpperCase() })}
              placeholder={t('form.carRegistrationPlaceholder')}
              autoComplete="off"
            />
          </Field>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">{t('form.sectionInvoice')}</h3>
        <div className="form-grid two-col">
          <Field label={t('form.companyName')} required>
            <input
              type="text"
              className="input"
              value={form.companyName}
              onChange={(e) => onChange({ companyName: e.target.value })}
              placeholder={t('form.companyPlaceholder')}
            />
          </Field>
          <Field label={t('form.taxId')} hint={t('form.taxIdHint')}>
            <input
              type="text"
              className="input"
              value={form.taxId}
              onChange={(e) => onChange({ taxId: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              placeholder="5251234567"
              inputMode="numeric"
            />
          </Field>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">{t('form.sectionService')}</h3>
        <div className="form-grid two-col">
          <Field label={t('form.serviceName')} required>
            <input
              type="text"
              className="input"
              value={form.serviceName}
              onChange={(e) => onChange({ serviceName: e.target.value })}
              placeholder={t('form.serviceNamePlaceholder')}
            />
          </Field>
          <Field label={t('form.serviceType')}>
            <select
              className="input"
              value={form.serviceTypeId ?? ''}
              onChange={(e) =>
                onChange({
                  serviceTypeId: e.target.value ? Number.parseInt(e.target.value, 10) : null,
                })
              }
            >
              <option value="">{t('common.select')}</option>
              {serviceTypes.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('form.serviceDescription')} hint={t('form.serviceDescriptionHint')}>
            <textarea
              className="input textarea"
              rows={3}
              value={form.serviceDescription}
              onChange={(e) => onChange({ serviceDescription: e.target.value })}
              placeholder={t('form.serviceDescriptionPlaceholder')}
            />
          </Field>
          <Field label={t('form.netPrice')} required>
            <input
              type="text"
              className="input"
              value={form.netPrice}
              onChange={(e) => onChange({ netPrice: e.target.value })}
              placeholder={t('form.netPricePlaceholder')}
              inputMode="decimal"
            />
          </Field>
        </div>
      </div>

      <div className="form-section">
        <h3 className="section-title">{t('form.sectionAttachment')}</h3>
        <Field label={t('form.invoiceFile')} hint={t('form.invoiceFileHint')}>
          <div className="file-drop">
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,image/*,application/pdf"
              onChange={(e) => onChange({ invoiceFile: e.target.files?.[0] ?? null })}
            />
            {form.invoiceFile ? (
              <span className="file-name">{form.invoiceFile.name}</span>
            ) : (
              <span className="file-placeholder">{t('form.filePlaceholder')}</span>
            )}
          </div>
        </Field>
      </div>

      <div className="form-actions">
        {showReset && (
          <button type="button" className="btn btn-ghost" disabled={submitting} onClick={onReset}>
            {mode === 'edit' ? t('form.resetEdit') : t('form.resetCreate')}
          </button>
        )}
        <button type="submit" className="btn btn-primary" disabled={!canSubmit}>
          {submitting
            ? t('form.submitting')
            : submitLabel ?? (mode === 'edit' ? t('form.submitEdit') : t('form.submitCreate'))}
        </button>
      </div>
    </form>
  );
}
