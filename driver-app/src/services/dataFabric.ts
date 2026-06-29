import { Entities, ChoiceSets } from '@uipath/uipath-typescript/entities';
import type { EntityGetResponse } from '@uipath/uipath-typescript/entities';
import type { UiPath, PaginationCursor } from '@uipath/uipath-typescript/core';
import {
  DPD_NOTIFICATION_ENTITY_ID,
  DPD_POC_ENTITY_ID,
  DRIVER_CORRECTED_STATUS,
  DRIVER_NOTIFICATION_CLOSED,
  INVOICE_FILE_FIELD,
  SUBMISSIONS_FETCH_PAGE_SIZE,
  SUBMISSION_STATUS,
  type ExpenseFormData,
} from '../config';
import { isAttachmentMissingError, ATTACHMENT_MISSING_LABEL } from '../utils/attachment';
import { listInvoiceFileFieldCandidates, normalizeDpdRecord, recordId, type DpdRecord } from '../utils/record';
import { BYPASS_AUTH, getAllMockRecords, mockEntityContext } from './demoData';
import { startMaestroReanalysis } from './maestro';

export interface EntityContext {
  entity: EntityGetResponse;
  serviceTypeOptions: ServiceTypeOption[];
  invoiceFieldName: string;
}

export interface ServiceTypeOption {
  id: number;
  label: string;
}

export interface SubmitExpenseResult {
  recordId: string;
  invoiceUploaded: boolean;
}

function parseRecordId(response: unknown): string {
  const r = response as Record<string, unknown>;
  const id = r.Id ?? r.id ?? (r.value as Record<string, unknown> | undefined)?.Id;
  if (id == null || id === '') throw new Error('Brak ID utworzonego rekordu w odpowiedzi Data Fabric.');
  return String(id);
}

export async function loadEntityContext(sdk: UiPath): Promise<EntityContext> {
  if (BYPASS_AUTH) return mockEntityContext();

  const entities = new Entities(sdk);
  const choiceSets = new ChoiceSets(sdk);
  const entity = await entities.getById(DPD_POC_ENTITY_ID);

  const serviceTypeField = entity.fields?.find(
    (f) => f.name === 'ServiceType' || f.displayName === 'Service Type',
  );
  const serviceTypeOptions: ServiceTypeOption[] = [];

  const csId =
    serviceTypeField?.referenceChoiceSet?.id ??
    (serviceTypeField as { choiceSetId?: string } | undefined)?.choiceSetId;
  if (csId) {
    const page = await choiceSets.getById(csId, { pageSize: 200 });
    for (const v of page.items) {
      serviceTypeOptions.push({
        id: v.numberId,
        label: v.displayName || v.name,
      });
    }
  }

  let invoiceFieldName = INVOICE_FILE_FIELD;
  const fileField = entity.fields?.find(
    (f) =>
      f.fieldDisplayType === 'File' &&
      /invoice|recipt|receipt|faktur/i.test(`${f.name ?? ''} ${f.displayName ?? ''}`),
  );
  if (fileField?.name) invoiceFieldName = fileField.name;

  return { entity, serviceTypeOptions, invoiceFieldName };
}

function buildExpensePayload(
  form: ExpenseFormData,
  options?: { resetStatus?: boolean; closeNotification?: boolean },
): Record<string, unknown> {
  const netPrice = Number.parseFloat(form.netPrice.replace(',', '.'));
  if (Number.isNaN(netPrice)) throw new Error('Kwota netto musi być liczbą.');

  const payload: Record<string, unknown> = {
    CarRegistration: form.carRegistration.trim(),
    CompanyName: form.companyName.trim(),
    TaxID: form.taxId.trim(),
    ServiceName: form.serviceName.trim(),
    ServiceDescription: form.serviceDescription.trim(),
    NetPrice: netPrice,
  };

  if (options?.closeNotification) {
    payload.Status = DRIVER_CORRECTED_STATUS;
    payload.DriverNotificationStatus = DRIVER_NOTIFICATION_CLOSED;
    payload.CorrectionResolvedAt = new Date().toISOString();
  } else if (options?.resetStatus) {
    payload.Status = SUBMISSION_STATUS;
  }

  if (form.serviceTypeId != null) {
    payload.ServiceType = form.serviceTypeId;
  }

  return payload;
}

export function recordToExpenseForm(record: DpdRecord): ExpenseFormData {
  const r = normalizeDpdRecord(record);
  const net = r.NetPrice ?? r.netPrice ?? r.Amount ?? r.amount;
  const serviceType = r.ServiceType ?? r.serviceType;
  let serviceTypeId: number | null = null;
  if (typeof serviceType === 'number') {
    serviceTypeId = serviceType;
  } else if (serviceType && typeof serviceType === 'object') {
    const o = serviceType as Record<string, unknown>;
    const id = o.numberId ?? o.id ?? o.value;
    if (typeof id === 'number') serviceTypeId = id;
  }

  return {
    carRegistration: String(r.CarRegistration ?? r.carRegistration ?? ''),
    companyName: String(r.CompanyName ?? r.companyName ?? ''),
    taxId: String(r.TaxID ?? r.taxId ?? ''),
    serviceName: String(r.ServiceName ?? r.serviceName ?? ''),
    serviceDescription: String(r.ServiceDescription ?? r.serviceDescription ?? ''),
    serviceTypeId,
    netPrice: net != null && net !== '' ? String(net) : '',
    invoiceFile: null,
  };
}

export async function fetchSubmissionById(sdk: UiPath, id: string): Promise<DpdRecord | null> {
  if (!id.trim()) return null;
  if (BYPASS_AUTH) {
    const hit = getAllMockRecords().find((r) => recordId(r) === id);
    return hit ? normalizeDpdRecord(hit) : null;
  }

  const entities = new Entities(sdk);
  const raw = await entities.getRecordById(DPD_POC_ENTITY_ID, id, { expansionLevel: 2 });
  return normalizeDpdRecord(raw as DpdRecord);
}

export async function submitExpense(
  sdk: UiPath,
  form: ExpenseFormData,
  ctx: EntityContext,
): Promise<SubmitExpenseResult> {
  if (BYPASS_AUTH) {
    await Promise.resolve();
    const mockId = `demo-${Date.now()}`;
    return { recordId: mockId, invoiceUploaded: !!form.invoiceFile };
  }

  const payload = buildExpensePayload(form, { resetStatus: true });
  const entities = new Entities(sdk);
  const inserted = await entities.insertRecordById(DPD_POC_ENTITY_ID, payload, {
    expansionLevel: 1,
  });
  const newId = parseRecordId(inserted);

  let invoiceUploaded = false;
  if (form.invoiceFile) {
    await entities.uploadAttachment(
      DPD_POC_ENTITY_ID,
      newId,
      ctx.invoiceFieldName,
      form.invoiceFile,
    );
    invoiceUploaded = true;
  }

  return { recordId: newId, invoiceUploaded };
}

export async function updateSubmission(
  sdk: UiPath,
  existingRecordId: string,
  form: ExpenseFormData,
  ctx: EntityContext,
  options?: { closeNotification?: boolean },
): Promise<SubmitExpenseResult> {
  if (BYPASS_AUTH) {
    await Promise.resolve();
    return { recordId: existingRecordId, invoiceUploaded: !!form.invoiceFile };
  }

  const payload = buildExpensePayload(form, {
    resetStatus: true,
    closeNotification: options?.closeNotification ?? true,
  });
  const entities = new Entities(sdk);
  await entities.updateRecordById(DPD_POC_ENTITY_ID, existingRecordId, payload, {
    expansionLevel: 1,
  });

  let invoiceUploaded = false;
  if (form.invoiceFile) {
    await entities.uploadAttachment(
      DPD_POC_ENTITY_ID,
      existingRecordId,
      ctx.invoiceFieldName,
      form.invoiceFile,
    );
    invoiceUploaded = true;
  }

  if (DPD_NOTIFICATION_ENTITY_ID) {
    await closeNotificationEntityRecords(sdk, existingRecordId);
  }

  if (options?.closeNotification) {
    void startMaestroReanalysis(sdk, existingRecordId).catch((error) => {
      console.error(
        '[Maestro] Re-analysis after correction failed:',
        error instanceof Error ? error.message : error,
      );
    });
  }

  return { recordId: existingRecordId, invoiceUploaded };
}

async function closeNotificationEntityRecords(sdk: UiPath, relatedRecordId: string): Promise<void> {
  try {
    const entities = new Entities(sdk);
    const result = await entities.getAllRecords(DPD_NOTIFICATION_ENTITY_ID, {
      pageSize: 200,
      expansionLevel: 1,
    });
    const raw = result as unknown as Record<string, unknown>;
    const items = (Array.isArray(raw.items)
      ? raw.items
      : Array.isArray(raw.value)
        ? raw.value
        : []) as DpdRecord[];

    for (const item of items) {
      const rec = normalizeDpdRecord(item);
      const related = String(
        rec.RelatedCostRecordId ??
          rec.relatedCostRecordId ??
          rec.RelatedCostRecordID ??
          rec['Related Cost Record ID'] ??
          '',
      ).trim();
      if (related !== relatedRecordId) continue;

      const id = recordId(rec);
      if (!id) continue;

      await entities.updateRecordById(
        DPD_NOTIFICATION_ENTITY_ID,
        id,
        { Status: DRIVER_NOTIFICATION_CLOSED },
        { expansionLevel: 0 },
      );
    }
  } catch {
    /* optional entity — ignore if unavailable */
  }
}

export async function fetchSubmissionArchive(
  sdk: UiPath,
  carRegistration?: string,
): Promise<DpdRecord[]> {
  if (BYPASS_AUTH) {
    await Promise.resolve();
    const all = getAllMockRecords();
    const reg = carRegistration?.trim().toLowerCase();
    const filtered = reg
      ? all.filter((r) =>
          String(r.CarRegistration ?? r.carRegistration ?? '')
            .trim()
            .toLowerCase()
            .includes(reg),
        )
      : all;
    return sortSubmissionsByDate(filtered);
  }

  const entities = new Entities(sdk);
  const result = await entities.getAllRecords(DPD_POC_ENTITY_ID, {
    pageSize: SUBMISSIONS_FETCH_PAGE_SIZE,
    expansionLevel: 1,
  });

  const raw = result as unknown as Record<string, unknown>;
  const items = (Array.isArray(raw.items)
    ? raw.items
    : Array.isArray(raw.value)
      ? raw.value
      : []) as DpdRecord[];

  const reg = carRegistration?.trim().toLowerCase();
  const normalized = items.map((r) => normalizeDpdRecord(r));

  const filtered = reg
    ? normalized.filter((r) =>
        String(r.CarRegistration ?? r.carRegistration ?? '')
          .trim()
          .toLowerCase()
          .includes(reg),
      )
    : normalized;

  return sortSubmissionsByDate(filtered);
}

function sortSubmissionsByDate(records: DpdRecord[]): DpdRecord[] {
  return [...records].sort((a, b) => submissionTimestamp(b) - submissionTimestamp(a));
}

function submissionTimestamp(record: DpdRecord): number {
  return (
    Date.parse(String(record.UpdateTime ?? record.updateTime ?? '')) ||
    Date.parse(String(record.CreateTime ?? record.createTime ?? '')) ||
    0
  );
}

export function formatSubmissionDate(
  record: DpdRecord,
  mode: 'display' | 'iso' = 'display',
): string {
  const raw = record.UpdateTime ?? record.updateTime ?? record.CreateTime ?? record.createTime;
  if (!raw) return mode === 'iso' ? '' : '—';
  const date = new Date(String(raw));
  if (Number.isNaN(date.getTime())) return mode === 'iso' ? '' : String(raw);
  if (mode === 'iso') return date.toISOString();
  return date.toLocaleString('pl-PL', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** @deprecated Use fetchSubmissionArchive */
export async function fetchRecentSubmissions(
  sdk: UiPath,
  carRegistration?: string,
): Promise<DpdRecord[]> {
  return fetchSubmissionArchive(sdk, carRegistration);
}

const EMPTY_STATUS_RE = /^[\s-\u2013\u2014]+$/;

function isEmptyStatus(v: unknown): boolean {
  if (v == null) return true;
  const s = String(v).trim();
  return !s || EMPTY_STATUS_RE.test(s) || ['null', 'undefined', 'n/a'].includes(s.toLowerCase());
}

export function formatStatus(record: DpdRecord): string {
  for (const key of ['Status', 'status', 'decision', 'Decision']) {
    const raw = (record as Record<string, unknown>)[key];
    if (!isEmptyStatus(raw)) return String(raw).trim();
  }
  return 'Pending';
}

export function formatAmount(record: DpdRecord): string {
  const v = record.NetPrice ?? record.netPrice ?? record.Amount ?? record.amount;
  if (v == null || v === '') return '—';
  const num = typeof v === 'number' ? v : Number.parseFloat(String(v).replace(',', '.'));
  if (Number.isNaN(num)) return String(v);
  return `${num.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} PLN`;
}

export function submissionKey(record: DpdRecord): string {
  return recordId(record) || String(record.Id ?? record.id ?? Math.random());
}

/** Client-side archive search (registration, company, service, status, ID, amount, …). */
export function getSchemaFileFieldNames(ctx: EntityContext | null): string[] {
  const fromSchema =
    ctx?.entity.fields
      ?.filter((f) => {
        const type = String(f.fieldDisplayType ?? '').toLowerCase();
        return type === 'file' || type === 'attachment';
      })
      .map((f) => f.name)
      .filter((name): name is string => Boolean(name)) ?? [];

  const known = [
    ...fromSchema,
    ctx?.invoiceFieldName,
    INVOICE_FILE_FIELD,
    'Invoice File',
    'InvoiceFile',
    'InvoiceReceipt',
  ].filter((name): name is string => Boolean(name));

  return [...new Set(known)];
}

export interface DownloadedAttachment {
  blob: Blob;
  fieldName: string;
}

async function hydrateRecordForAttachment(
  sdk: UiPath,
  record: DpdRecord,
): Promise<DpdRecord> {
  const id = recordId(record);
  if (!id || BYPASS_AUTH) return record;

  try {
    const entities = new Entities(sdk);
    const full = await entities.getRecordById(DPD_POC_ENTITY_ID, id, { expansionLevel: 2 });
    return normalizeDpdRecord({ ...record, ...(full as DpdRecord) });
  } catch {
    return record;
  }
}

async function isAttachmentBinaryBlob(blob: Blob): Promise<boolean> {
  if (!blob.size) return false;
  if (blob.type === 'application/json' || blob.type === 'text/json') return false;

  const head = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  if (head[0] === 0x7b || head[0] === 0x5b) return false;
  if (head[0] === 0x25 && head[1] === 0x50) return true;
  if (head[0] === 0x89 && head[1] === 0x50) return true;
  if (head[0] === 0xff && head[1] === 0xd8) return true;
  if (head[0] === 0x47 && head[1] === 0x49) return true;

  return blob.type.startsWith('image/') || blob.type === 'application/pdf';
}

const DATA_FABRIC_FOLDER_ID = '00000000-0000-0000-0000-000000000000';

async function fetchAttachmentBinary(
  sdk: UiPath,
  recordId: string,
  fieldName: string,
): Promise<Blob> {
  const token = sdk.getToken();
  if (!token) throw new Error('Brak tokenu OAuth — zaloguj się ponownie.');

  const { baseUrl, orgName, tenantName } = sdk.config;
  const url = `${baseUrl}/${orgName}/${tenantName}/datafabric_/api/Attachment/entity/${DPD_POC_ENTITY_ID}/${recordId}/${fieldName}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      'X-UIPATH-OrganizationUnitId': DATA_FABRIC_FOLDER_ID,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `HTTP ${response.status}`);
  }

  const buffer = await response.arrayBuffer();
  const contentType =
    response.headers.get('content-type')?.split(';')[0]?.trim() || 'application/octet-stream';
  return new Blob([buffer], { type: contentType });
}

export async function downloadSubmissionAttachment(
  sdk: UiPath,
  record: DpdRecord,
  schemaFileFields: string[],
): Promise<DownloadedAttachment> {
  const hydrated = await hydrateRecordForAttachment(sdk, record);
  const id = recordId(hydrated);
  if (!id) throw new Error('Brak ID rekordu — nie można pobrać załącznika.');

  const candidates = listInvoiceFileFieldCandidates(hydrated, schemaFileFields);
  if (candidates.length === 0) {
    throw new Error('Brak pola pliku na rekordzie.');
  }

  if (BYPASS_AUTH) {
    const name = candidates[0];
    return {
      fieldName: name,
      blob: new Blob(['%PDF-1.4\n%Demo invoice'], { type: 'application/pdf' }),
    };
  }

  const entities = new Entities(sdk);
  let lastError: unknown;

  for (const fieldName of candidates) {
    const sources: Array<() => Promise<Blob>> = [
      () => fetchAttachmentBinary(sdk, id, fieldName),
      () => entities.downloadAttachment(DPD_POC_ENTITY_ID, id, fieldName),
    ];

    for (const load of sources) {
      try {
        const blob = await load();
        if (await isAttachmentBinaryBlob(blob)) {
          return { blob, fieldName };
        }
        lastError = new Error(`Pole ${fieldName} zwróciło metadane zamiast pliku.`);
      } catch (error) {
        lastError = error;
      }
    }
  }

  const message = lastError instanceof Error ? lastError.message : String(lastError ?? '');
  if (!message || isAttachmentMissingError(message)) {
    throw new Error(ATTACHMENT_MISSING_LABEL);
  }
  throw lastError instanceof Error
    ? lastError
    : new Error(ATTACHMENT_MISSING_LABEL);
}

export function matchesSubmissionSearch(record: DpdRecord, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;

  const r = normalizeDpdRecord(record);
  const haystack = [
    submissionKey(r),
    r.CarRegistration,
    r.carRegistration,
    r.ServiceName,
    r.serviceName,
    r.CompanyName,
    r.companyName,
    r.TaxID,
    r.taxId,
    r.ServiceDescription,
    r.serviceDescription,
    r.Status,
    r.status,
    r.ServiceType,
    r.serviceType,
    r.FleetManagerNote,
    r.fleetManagerNote,
    r.RiskLevel,
    r.riskLevel,
    formatStatus(r),
    formatAmount(r),
  ]
    .filter((v) => v != null && v !== '')
    .join(' ')
    .toLowerCase();

  return haystack.includes(q);
}

export type { PaginationCursor };
