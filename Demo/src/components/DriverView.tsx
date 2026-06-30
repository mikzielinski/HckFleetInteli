import { useMemo, useState } from 'react';
import { useDemoStore } from '../store/demoStore';
import type { ClaimRecord } from '../types';
import { EMPTY_FORM, type ExpenseFormData } from '../types';
import { CorrectionModal } from './CorrectionModal';
import { ExpenseForm } from './ExpenseForm';
import { SubmissionArchive } from './SubmissionArchive';

export function DriverView() {
  const { records, submitExpense, saveDriverCorrection, statusMsg } = useDemoStore();
  const [form, setForm] = useState<ExpenseFormData>({ ...EMPTY_FORM });
  const [submitting, setSubmitting] = useState(false);
  const [successId, setSuccessId] = useState<string | null>(null);
  const [correctionRecord, setCorrectionRecord] = useState<ClaimRecord | null>(null);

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

  return (
    <>
      {notifications.length > 0 && (
        <div className="banner banner-correction">
          Masz {notifications.length} otwartych powiadomień o wymaganej poprawce. Otwórz kartę w
          archiwum poniżej.
        </div>
      )}

      {successId && (
        <div className="banner banner-success">
          Zgłoszenie przyjęte — ID: <code>{successId}</code>. Sprawdź status w archiwum lub przełącz
          się na widok Menedżera floty, aby uruchomić analizę AI.
        </div>
      )}

      {statusMsg && !successId && (
        <div className="banner banner-notification">{statusMsg}</div>
      )}

      <main className="layout">
        <section className="panel form-panel">
          <div className="panel-head">
            <div>
              <h2>Nowe zgłoszenie kosztu</h2>
              <p className="panel-sub">
                Zgłoś wydatek flotowy — faktura opcjonalna (bez niej analiza AI zawsze kieruje do
                MANUAL-REVIEW).
              </p>
            </div>
          </div>

          {successId && (
            <div className="success-card">
              <div className="success-icon">✓</div>
              <div>
                <strong>Zgłoszenie zapisane</strong>
                <p>
                  Rekord <code>{successId}</code> oczekuje na analizę w panelu menedżera.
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
            <h3>Wskazówki (demo)</h3>
            <ul>
              <li>Brak konta UiPath — dane w localStorage przeglądarki.</li>
              <li>Przełącz na Menedżera floty i kliknij „Uruchom analizę”.</li>
              <li>Status „Action Required” — otwórz kartę w archiwum i popraw zgłoszenie.</li>
              <li>Po poprawce status zmienia się na „Driver Corrected” i uruchamia się re-analiza.</li>
            </ul>
          </div>

          <SubmissionArchive
            items={records}
            filterRegistration={form.carRegistration}
            correctionRecordId={correctionRecord?.id}
            onOpenCorrection={setCorrectionRecord}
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
    </>
  );
}
