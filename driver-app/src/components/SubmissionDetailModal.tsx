import { useEffect, useState } from 'react';
import type { UiPath } from '@uipath/uipath-typescript/core';
import type { ExpenseFormData } from '../config';
import type { EntityContext } from '../services/dataFabric';
import {
  recordToExpenseForm,
  updateSubmission,
} from '../services/dataFabric';
import type { DpdRecord } from '../utils/record';
import {
  formatValue,
  isAttachmentLikeFieldKey,
  isDisplayableField,
  isFileMeta,
  normalizeDpdRecord,
  pickField,
  recordId,
} from '../utils/record';
import { resolveSubmissionStatus } from '../utils/submissionStatus';
import { notifyParentCorrectionResolved } from '../utils/parentCorrection';
import { StatusPill } from './StatusPill';
import { formatAmount, formatSubmissionDate } from '../services/dataFabric';
import { AttachmentPreview } from './AttachmentPreview';
import { ExpenseForm } from './ExpenseForm';

interface SubmissionDetailModalProps {
  record: DpdRecord;
  sdk: UiPath;
  schemaFileFields: string[];
  entityContext: EntityContext | null;
  editable?: boolean;
  correctionReason?: string;
  onClose: () => void;
  onSaved?: () => void;
}

const PRIMARY_FIELDS: { label: string; keys: string[] }[] = [
  { label: 'Numer rejestracyjny', keys: ['carRegistration', 'CarRegistration'] },
  { label: 'Nazwa usługi', keys: ['serviceName', 'ServiceName'] },
  { label: 'Typ usługi', keys: ['serviceType', 'ServiceType'] },
  { label: 'Opis usługi', keys: ['serviceDescription', 'ServiceDescription'] },
  { label: 'Nazwa firmy', keys: ['companyName', 'CompanyName'] },
  { label: 'NIP', keys: ['taxId', 'TaxID', 'TaxId'] },
  { label: 'Kwota netto', keys: ['netPrice', 'NetPrice', 'amount', 'Amount'] },
  { label: 'Kwota brutto', keys: ['totalPrice', 'TotalPrice', 'GrossPrice'] },
  { label: 'Poziom ryzyka', keys: ['riskLevel', 'RiskLevel'] },
  { label: 'Wynik łączony', keys: ['combinedScore', 'CombinedScore'] },
  { label: 'Typ flagi', keys: ['flagType', 'FlagType'] },
  { label: 'Oznaczenie fraud', keys: ['fraudFlag', 'FraudFlag'] },
  { label: 'Notatka managera', keys: ['fleetManagerNote', 'FleetManagerNote'] },
  { label: 'Komentarze', keys: ['comments', 'Comments', 'ManagerComment'] },
  { label: 'Powód anomalii', keys: ['anomalyReason', 'AnomalyReason'] },
];

const SHOWN_KEYS = new Set(
  PRIMARY_FIELDS.flatMap((f) => f.keys).map((k) => k.toLowerCase()),
);

function readPrimaryValue(record: DpdRecord, keys: string[]): string {
  for (const key of keys) {
    const value = pickField(record, key);
    if (value !== '—') return value;
  }
  return '—';
}

function extraFields(record: DpdRecord): { label: string; value: string }[] {
  const normalized = normalizeDpdRecord(record);
  const rows: { label: string; value: string }[] = [];

  for (const [key, value] of Object.entries(normalized)) {
    if (!isDisplayableField(key)) continue;
    if (key.startsWith('_')) continue;
    if (SHOWN_KEYS.has(key.toLowerCase())) continue;
    if (value === null || value === undefined || value === '') continue;
    if (isFileMeta(value) || isAttachmentLikeFieldKey(key)) continue;
    if (typeof value === 'object' && !Array.isArray(value)) {
      const formatted = formatValue(value);
      if (formatted === '—' || formatted === '{}') continue;
      rows.push({ label: key, value: formatted });
      continue;
    }
    rows.push({ label: key, value: formatValue(value) });
  }

  return rows.sort((a, b) => a.label.localeCompare(b.label, 'pl'));
}

export function SubmissionDetailModal({
  record,
  sdk,
  schemaFileFields,
  entityContext,
  editable = false,
  correctionReason,
  onClose,
  onSaved,
}: SubmissionDetailModalProps) {
  const normalized = normalizeDpdRecord(record);
  const status = resolveSubmissionStatus(normalized);
  const service = readPrimaryValue(normalized, ['serviceName', 'ServiceName']);
  const id = recordId(normalized) || '—';
  const extras = extraFields(normalized);

  const isActionRequired = status.label.toLowerCase().includes('action');
  const [localEditable] = useState(editable || isActionRequired);
  const effectiveEditable = localEditable;

  const [form, setForm] = useState<ExpenseFormData>(() => recordToExpenseForm(normalized));
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setForm(recordToExpenseForm(normalizeDpdRecord(record)));
    setSaveError(null);
  }, [record]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose, saving]);

  const handleSave = async () => {
    if (!entityContext || !id || id === '—') {
      setSaveError('Brak kontekstu encji — nie można zapisać poprawki.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await updateSubmission(sdk, id, form, entityContext, { closeNotification: true });
      notifyParentCorrectionResolved(id);
      onSaved?.();
      onClose();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-overlay" role="presentation" onClick={saving ? undefined : onClose}>
      <div
        className={`modal-dialog submission-detail-modal${effectiveEditable ? ' submission-detail-modal--edit' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submission-detail-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="modal-header">
          <div className="modal-header-text">
            <h2 id="submission-detail-title">{service}</h2>
            <p className="modal-subtitle">
              {effectiveEditable ? 'Poprawa zgłoszenia' : 'Szczegóły zgłoszenia'}
            </p>
          </div>
          <StatusPill status={status} />
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            disabled={saving}
            aria-label="Zamknij"
          >
            ×
          </button>
        </header>

        <div className="modal-body">
          {effectiveEditable && (
            <div className="correction-banner">
              <strong>Tryb poprawki</strong>
              <p>
                {correctionReason ||
                  'Aplikacja nadrzędna poprosiła o korektę danych. Po zapisie status zmieni się na Driver Corrected.'}
              </p>
            </div>
          )}

          {!effectiveEditable && (
            <AttachmentPreview
              sdk={sdk}
              record={normalized}
              schemaFileFields={schemaFileFields}
            />
          )}

          {effectiveEditable ? (
            <ExpenseForm
              form={form}
              serviceTypes={entityContext?.serviceTypeOptions ?? []}
              submitting={saving}
              mode="edit"
              showReset
              onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
              onSubmit={() => void handleSave()}
              onReset={() => setForm(recordToExpenseForm(normalized))}
            />
          ) : (
            <dl className="detail-grid">
              <div className="detail-row">
                <dt>ID rekordu</dt>
                <dd className="detail-mono">{id}</dd>
              </div>
              <div className="detail-row">
                <dt>Data zgłoszenia</dt>
                <dd>{formatSubmissionDate(normalized, 'display')}</dd>
              </div>
              <div className="detail-row">
                <dt>Kwota (formatowana)</dt>
                <dd className="detail-amount">{formatAmount(normalized)}</dd>
              </div>

              {PRIMARY_FIELDS.map((field) => {
                const value = readPrimaryValue(normalized, field.keys);
                if (value === '—') return null;
                return (
                  <div className="detail-row" key={field.label}>
                    <dt>{field.label}</dt>
                    <dd>{value}</dd>
                  </div>
                );
              })}

              {extras.map((row) => (
                <div className="detail-row detail-row--extra" key={row.label}>
                  <dt>{row.label}</dt>
                  <dd>{row.value}</dd>
                </div>
              ))}
            </dl>
          )}

          {saveError && <p className="error-text">{saveError}</p>}
        </div>

        <footer className="modal-footer">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>
            {effectiveEditable ? 'Anuluj' : 'Zamknij'}
          </button>
        </footer>
      </div>
    </div>
  );
}
