import { useMemo, useState } from 'react';
import { useDemoStore } from '../store/demoStore';
import type { ClaimRecord } from '../types';
import { EMPTY_FORM, type ExpenseFormData } from '../types';
import { decisionTone } from '../utils/status';
import { CorrectionModal } from './CorrectionModal';
import { ExpenseForm } from './ExpenseForm';
import { SubmissionArchive } from './SubmissionArchive';
import { SubmissionDetailModal } from './SubmissionDetailModal';

export function DriverView() {
  const { records, submitExpense, saveDriverCorrection, statusMsg } = useDemoStore();
  const [form, setForm] = useState<ExpenseFormData>({ ...EMPTY_FORM });
  const [submitting, setSubmitting] = useState(false);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [correctionRecord, setCorrectionRecord] = useState<ClaimRecord | null>(null);
  const [detailRecord, setDetailRecord] = useState<ClaimRecord | null>(null);

  const notifications = useMemo(
    () =>
      records.filter(
        (r) =>
          r.driverNotificationStatus === 'Open' &&
          r.status === 'Action Required' &&
          (!form.carRegistration.trim() ||
            r.carRegistration
              .toLowerCase()
              .includes(form.carRegistration.trim().toLowerCase())),
      ),
    [records, form.carRegistration],
  );

  const handleSubmit = () => {
    setSubmitting(true);
    const id = submitExpense(form);
    setSuccessId(id);
    setForm({ ...EMPTY_FORM, carRegistration: form.carRegistration });
    setSubmitting(false);
  };

  const openCorrection = (record: ClaimRecord) => {
    setDetailRecord(null);
    setCorrectionRecord(record);
  };

  const handleArchiveClick = (record: ClaimRecord) => {
    if (decisionTone(record.status) === 'action') {
      openCorrection(record);
    } else {
      setCorrectionRecord(null);
      setDetailRecord(record);
    }
  };

  return (
    <>
      {notifications.length > 0 && (
        <button
          type="button"
          className="banner banner-correction banner-clickable"
          onClick={() => openCorrection(notifications[0])}
        >
          You have {notifications.length} open correction request
          {notifications.length > 1 ? 's' : ''}. Click here or open a card in the archive below.
        </button>
      )}

      {successId && (
        <div className="banner banner-success">
          Submission accepted — ID: <code>{successId}</code>. Check status in the archive or switch
          to Fleet manager to run AI analysis.
          <button
            type="button"
            className="banner-dismiss"
            onClick={() => setSuccessId(null)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {statusMsg && !successId && (
        <div className="banner banner-notification">{statusMsg}</div>
      )}

      <main className="layout">
        <section className="panel form-panel">
          <div className="panel-head">
            <div>
              <h2>New expense submission</h2>
              <p className="panel-sub">
                Report a fleet expense — invoice optional (without it, AI analysis always routes to
                MANUAL-REVIEW).
              </p>
            </div>
          </div>

          {successId && (
            <div className="success-card">
              <div className="success-icon">✓</div>
              <div>
                <strong>Submission saved</strong>
                <p>
                  Record <code>{successId}</code> is waiting for analysis in the manager panel.
                </p>
              </div>
            </div>
          )}

          <ExpenseForm
            form={form}
            submitting={submitting}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSubmit={handleSubmit}
            onReset={() => setForm({ ...EMPTY_FORM, carRegistration: form.carRegistration })}
          />
        </section>

        <aside className="side-column">
          <div className="info-card">
            <h3>Demo tips</h3>
            <ul>
              <li>No UiPath account — data stored in browser localStorage.</li>
              <li>Switch to Fleet manager and click &quot;Start analysis&quot;.</li>
              <li>Status &quot;Action Required&quot; — open a card in the archive and submit a correction.</li>
              <li>After correction, status becomes &quot;Driver Corrected&quot; and re-analysis runs.</li>
            </ul>
          </div>

          <SubmissionArchive
            items={records}
            filterRegistration={form.carRegistration}
            selectedId={correctionRecord?.id ?? detailRecord?.id}
            onSelect={handleArchiveClick}
          />
        </aside>
      </main>

      {correctionRecord && (
        <CorrectionModal
          record={correctionRecord}
          onClose={() => setCorrectionRecord(null)}
          onSave={(patch) => saveDriverCorrection(correctionRecord.id, patch)}
        />
      )}

      {detailRecord && (
        <SubmissionDetailModal
          record={detailRecord}
          onClose={() => setDetailRecord(null)}
          onCorrect={
            decisionTone(detailRecord.status) === 'action'
              ? () => openCorrection(detailRecord)
              : undefined
          }
        />
      )}
    </>
  );
}
