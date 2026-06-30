import { useMemo, useState } from 'react';
import { useDemoStore } from '../store/demoStore';
import type { ClaimRecord } from '../types';
import {
  decisionChipClass,
  decisionRowClass,
  isAwaitingDriverCorrection,
  isDriverCorrected,
} from '../utils/status';
import { StatusPill } from './StatusPill';

export function FleetManagerView() {
  const {
    records,
    analysisRuns,
    startAnalysis,
    approveRecord,
    rejectRecord,
    requestInvoice,
    statusMsg,
    setStatusMsg,
    resetDemo,
  } = useDemoStore();

  const [activeId, setActiveId] = useState<string | null>(records[0]?.id ?? null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [managerComment, setManagerComment] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.carRegistration.toLowerCase().includes(q) ||
        r.serviceName.toLowerCase().includes(q) ||
        r.companyName.toLowerCase().includes(q) ||
        r.status.toLowerCase().includes(q),
    );
  }, [records, query]);

  const activeRecord = useMemo(
    () => records.find((r) => r.id === activeId) ?? null,
    [records, activeId],
  );

  const activeRun = useMemo(
    () => analysisRuns.find((r) => r.recordId === activeId && r.status !== 'completed'),
    [analysisRuns, activeId],
  );

  const runningRuns = analysisRuns.filter((r) => r.status === 'running' || r.status === 'starting');

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runAnalysis = async (ids: string[]) => {
    if (ids.length === 0) return;
    setBusy(true);
    startAnalysis(ids);
    setBusy(false);
  };

  const withBusy = async (fn: () => void) => {
    setBusy(true);
    fn();
    setBusy(false);
  };

  return (
    <>
      {runningRuns.length > 0 && (
        <div className="progress-banner">
          <div className="loading-spinner small" />
          <span>
            {runningRuns.length === 1
              ? `Analiza w toku — instancja ${runningRuns[0].instanceId} (${runningRuns[0].latestRunStatus ?? 'Running'})`
              : `Analiza w toku — ${runningRuns.length} przypadków`}
          </span>
        </div>
      )}

      {statusMsg && runningRuns.length === 0 && (
        <div className="info-banner">
          {statusMsg}
          <button type="button" className="banner-dismiss" onClick={() => setStatusMsg(null)}>
            ×
          </button>
        </div>
      )}

      <div className="layout master-detail-layout">
        <section className="panel table-panel master-pane">
          <div className="panel-head">
            <h2>Rejestr zgłoszeń POC</h2>
            <div className="panel-head-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetDemo()}>
                Reset demo
              </button>
              <span className="panel-head-meta">{records.length} rekordów</span>
            </div>
          </div>

          <div className="filter-row">
            <input
              className="filter-input"
              placeholder="Szukaj: rejestracja, usługa, status…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>
                    <input
                      type="checkbox"
                      checked={
                        filtered.length > 0 && filtered.every((r) => selectedIds.has(r.id))
                      }
                      onChange={() => {
                        if (filtered.every((r) => selectedIds.has(r.id))) {
                          setSelectedIds(new Set());
                        } else {
                          setSelectedIds(new Set(filtered.map((r) => r.id)));
                        }
                      }}
                    />
                  </th>
                  <th>Rejestracja</th>
                  <th>Usługa</th>
                  <th>Kontrahent</th>
                  <th className="col-numeric">Netto</th>
                  <th>Decyzja</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="center">
                      Brak pasujących rekordów.
                    </td>
                  </tr>
                ) : (
                  filtered.map((r) => (
                    <tr
                      key={r.id}
                      className={[
                        r.id === activeId ? 'row-active' : '',
                        decisionRowClass(r.status),
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setActiveId(r.id)}
                    >
                      <td onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedIds.has(r.id)}
                          onChange={() => toggleSelect(r.id)}
                        />
                      </td>
                      <td>{r.carRegistration}</td>
                      <td>{r.serviceName}</td>
                      <td>{r.companyName}</td>
                      <td className="col-numeric">
                        {r.netPrice.toLocaleString('pl-PL', { minimumFractionDigits: 2 })}
                      </td>
                      <td>
                        <span className={decisionChipClass(r.status)}>{r.status}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="table-actions">
            <button
              type="button"
              className="btn btn-analyze-dark"
              disabled={busy || selectedIds.size === 0}
              onClick={() => void runAnalysis([...selectedIds])}
            >
              Uruchom analizę ({selectedIds.size})
            </button>
            <button
              type="button"
              className="btn btn-analyze-dark"
              disabled={busy || !activeId}
              onClick={() => activeId && void runAnalysis([activeId])}
            >
              Analizuj bieżący
            </button>
          </div>
        </section>

        <section className="panel detail-panel detail-pane">
          {!activeRecord ? (
            <p className="placeholder">Wybierz wiersz z rejestru, aby zobaczyć szczegóły.</p>
          ) : (
            <ClaimDetail
              record={activeRecord}
              run={activeRun}
              managerComment={managerComment}
              onCommentChange={setManagerComment}
              busy={busy}
              onApprove={() =>
                void withBusy(() => approveRecord(activeRecord.id, managerComment))
              }
              onReject={() =>
                void withBusy(() => rejectRecord(activeRecord.id, managerComment))
              }
              onRequestInvoice={() =>
                void withBusy(() =>
                  requestInvoice(
                    activeRecord.id,
                    managerComment.trim() ||
                      'Dołącz czytelny paragon z datą i numerem rejestracyjnym pojazdu.',
                  ),
                )
              }
              onAnalyze={() => void runAnalysis([activeRecord.id])}
            />
          )}
        </section>
      </div>
    </>
  );
}

interface ClaimDetailProps {
  record: ClaimRecord;
  run?: { instanceId: string; latestRunStatus?: string; status: string };
  managerComment: string;
  onCommentChange: (v: string) => void;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
  onRequestInvoice: () => void;
  onAnalyze: () => void;
}

function ClaimDetail({
  record,
  run,
  managerComment,
  onCommentChange,
  busy,
  onApprove,
  onReject,
  onRequestInvoice,
  onAnalyze,
}: ClaimDetailProps) {
  const analysis = record.analysis;

  return (
    <>
      <div className="meta-row">
        <span className="meta-label">ID rekordu:</span>
        <span className="meta-value">{record.id}</span>
        <StatusPill status={record.status} />
      </div>

      <h3 className="section-title">Szczegóły zgłoszenia</h3>
      <dl className="detail-grid">
        <DetailItem label="Rejestracja" value={record.carRegistration} />
        <DetailItem label="Usługa" value={record.serviceName} />
        <DetailItem label="Kontrahent" value={record.companyName} />
        <DetailItem label="NIP" value={record.taxId || '—'} />
        <DetailItem
          label="Kwota netto"
          value={`${record.netPrice.toLocaleString('pl-PL', { minimumFractionDigits: 2 })} PLN`}
        />
        <DetailItem
          label="Faktura"
          value={record.hasInvoice ? (record.invoiceFileName ?? 'Tak') : 'Brak'}
        />
        <DetailItem label="Opis" value={record.serviceDescription || '—'} />
        {record.fleetManagerNote && (
          <DetailItem label="Notatka menedżera" value={record.fleetManagerNote} />
        )}
      </dl>

      <div className="preview-box">
        {record.hasInvoice ? (
          <div className="preview-mock">
            <span className="preview-mock-icon">📄</span>
            <p>
              <strong>Podgląd faktury (mock)</strong>
            </p>
            <p className="hint-small">{record.invoiceFileName ?? 'faktura.pdf'}</p>
            <p className="preview-watermark">MOCKUP — no real PDF</p>
          </div>
        ) : (
          <p className="preview-empty">Brak załącznika faktury</p>
        )}
      </div>

      <div className="analysis-panel">
        <div className="analysis-panel-head">
          <h3 className="section-title">Wyniki analizy AI (symulacja)</h3>
          {run && (
            <span className="badge badge-muted analysis-run-badge">
              Instancja: {run.instanceId} · {run.latestRunStatus ?? run.status}
            </span>
          )}
        </div>

        {!analysis && !run ? (
          <p className="placeholder analysis-panel--empty">
            Brak wyników — kliknij „Uruchom analizę”, aby zasymulować proces Maestro (~3 s).
          </p>
        ) : run && !analysis ? (
          <p className="placeholder">Analiza w toku…</p>
        ) : analysis ? (
          <>
            <div className="cards-row">
              <div className="card">
                <div className="card-label">Decyzja</div>
                <div className="card-value">{analysis.decision}</div>
              </div>
              <div className="card">
                <div className="card-label">Score</div>
                <div className="card-value score">{analysis.combinedScore}</div>
              </div>
              <div className="card">
                <div className="card-label">Ryzyko</div>
                <div className="card-value">{analysis.riskLevel}</div>
              </div>
              <div className="card">
                <div className="card-label">Fraud</div>
                <div className="card-value">{analysis.fraudFlag ? 'TAK' : 'NIE'}</div>
              </div>
            </div>
            <p className="fraud-note">{analysis.fleetManagerNote}</p>
            {analysis.priceBenchmark && (
              <p className="meta-line">
                <strong>Benchmark:</strong> {analysis.priceBenchmark}
              </p>
            )}
          </>
        ) : null}
      </div>

      <div className="decision-hint">
        <p className="section-sub">Decyzja menedżera floty</p>

        {isAwaitingDriverCorrection(record.status) && (
          <div className="driver-review-banner">
            <strong>Oczekiwanie na kierowcę</strong>
            <p>
              Status Action Required — przełącz na widok Kierowcy i popraw zgłoszenie w archiwum.
            </p>
          </div>
        )}

        {isDriverCorrected(record.status) && (
          <div className="driver-corrected-banner">
            <strong>Driver Corrected</strong>
            <p>Kierowca zapisał poprawkę — re-analiza uruchamia się automatycznie (symulacja).</p>
          </div>
        )}

        <textarea
          className="manager-comment"
          rows={3}
          placeholder="Komentarz do decyzji lub wiadomość do kierowcy…"
          value={managerComment}
          onChange={(e) => onCommentChange(e.target.value)}
        />

        <div className="action-buttons">
          <button type="button" className="btn btn-approve" disabled={busy} onClick={onApprove}>
            Zatwierdź
          </button>
          <button type="button" className="btn btn-reject" disabled={busy} onClick={onReject}>
            Odrzuć
          </button>
          <button
            type="button"
            className="btn btn-clarify"
            disabled={busy}
            onClick={onRequestInvoice}
            title="Poproś o fakturę / poprawkę"
          >
            📎 Poproś o fakturę
          </button>
          <button type="button" className="btn btn-escalate" disabled={busy} onClick={onAnalyze}>
            ↑ Analiza Maestro
          </button>
        </div>
        <p className="hint-small">
          Akcje aktualizują lokalny stan demo (localStorage). Brak połączenia z UiPath.
        </p>
      </div>
    </>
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
