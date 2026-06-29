import type { UiPath } from '@uipath/uipath-typescript/core';
import { Entities } from '@uipath/uipath-typescript/entities';
import {
  CORRECTION_REQUEST_STATUS,
  DPD_NOTIFICATION_ENTITY_ID,
} from '../config';
import { BYPASS_AUTH, getAllMockRecords } from '../services/demoData';
import { formatSubmissionDate } from '../services/dataFabric';
import {
  normalizeDpdRecord,
  pickField,
  recordId,
  registrationsMatch,
  type DpdRecord,
} from './record';

export type DriverNotificationType = 'correction_request' | 'info';

export interface DriverNotification {
  id: string;
  recordId: string;
  type: DriverNotificationType;
  message: string;
  statusLabel: string;
  carRegistration: string;
  serviceName: string;
  companyName: string;
  requestedAt: string;
  requestedAtDisplay: string;
  source: 'dpd_poc' | 'notification_entity';
}

const NOTIFICATION_STATUS_ALIASES = {
  open: ['Open', 'open', 'Otwarte', 'otwarte'],
  closed: ['Closed', 'closed', 'Zamknięte', 'zamkniete', 'Zamkniete'],
};

function readField(record: DpdRecord, ...keys: string[]): string {
  for (const key of keys) {
    const value = pickField(record, key);
    if (value !== '—') return value;
  }
  return '';
}

function readNotificationStatus(record: DpdRecord): 'open' | 'closed' | null {
  const raw = readField(
    record,
    'DriverNotificationStatus',
    'driverNotificationStatus',
    'NotificationStatus',
    'notificationStatus',
  );
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (NOTIFICATION_STATUS_ALIASES.closed.some((v) => v.toLowerCase() === lower)) return 'closed';
  if (NOTIFICATION_STATUS_ALIASES.open.some((v) => v.toLowerCase() === lower)) return 'open';
  return null;
}

function readNotificationMessage(record: DpdRecord): string {
  return (
    readField(
      record,
      'DriverNotificationMessage',
      'driverNotificationMessage',
      'FleetManagerNote',
      'fleetManagerNote',
      'Comments',
      'comments',
      'ManagerComment',
      'managerComment',
    ) || ''
  );
}

function readStatusLabel(record: DpdRecord): string {
  return readField(record, 'Status', 'status', 'decision', 'Decision') || 'Pending';
}

function isActionRequiredStatus(status: string): boolean {
  const lower = status.toLowerCase();
  return lower.includes('action') || lower === CORRECTION_REQUEST_STATUS.toLowerCase();
}

/** Open driver notification derived from a DPD_POC cost record. */
export function isOpenDriverNotification(record: DpdRecord): boolean {
  const normalized = normalizeDpdRecord(record);
  const explicit = readNotificationStatus(normalized);
  if (explicit === 'closed') return false;
  if (explicit === 'open') return true;

  const status = readStatusLabel(normalized);
  if (isActionRequiredStatus(status)) return true;

  const statusLower = status.toLowerCase();
  if (statusLower.includes('driver corrected') || statusLower.includes('poprawione')) return false;

  const message = readNotificationMessage(normalized);
  if (!message) return false;

  return (
    statusLower.includes('flag') ||
    statusLower.includes('reject') ||
    statusLower.includes('odrzuc')
  );
}

export function buildNotificationFromPocRecord(
  record: DpdRecord,
  t?: (key: string) => string,
): DriverNotification | null {
  if (!isOpenDriverNotification(record)) return null;

  const normalized = normalizeDpdRecord(record);
  const id = recordId(normalized);
  if (!id) return null;

  const status = readStatusLabel(normalized);
  const message =
    readNotificationMessage(normalized) ||
    (isActionRequiredStatus(status)
      ? (t?.('notifications.defaultCorrection') ??
        'Fleet Manager poprosił o poprawę tego zgłoszenia.')
      : (t?.('notifications.defaultInfo') ?? 'Masz wiadomość od managera floty.'));

  const requestedRaw =
    normalized.CorrectionRequestedAt ??
    normalized.correctionRequestedAt ??
    normalized.UpdateTime ??
    normalized.updateTime ??
    normalized.CreateTime ??
    normalized.createTime;

  const requestedAt = requestedRaw ? String(requestedRaw) : '';

  return {
    id: `poc-${id}`,
    recordId: id,
    type: isActionRequiredStatus(status) ? 'correction_request' : 'info',
    message,
    statusLabel: status,
    carRegistration: String(normalized.CarRegistration ?? normalized.carRegistration ?? ''),
    serviceName: String(normalized.ServiceName ?? normalized.serviceName ?? '—'),
    companyName: String(normalized.CompanyName ?? normalized.companyName ?? ''),
    requestedAt,
    requestedAtDisplay: formatSubmissionDate(normalized, 'display'),
    source: 'dpd_poc',
  };
}

function buildNotificationFromEntityRecord(record: DpdRecord): DriverNotification | null {
  const normalized = normalizeDpdRecord(record);
  const status = readField(record, 'Status', 'status', 'NotificationStatus', 'notificationStatus');
  if (status && NOTIFICATION_STATUS_ALIASES.closed.some((v) => v.toLowerCase() === status.toLowerCase())) {
    return null;
  }

  const relatedId = readField(
    normalized,
    'RelatedCostRecordId',
    'relatedCostRecordId',
    'Related Cost Record ID',
    'RelatedCostRecordID',
    'CostRecordId',
    'costRecordId',
  );
  if (!relatedId) return null;

  const message = readField(normalized, 'Message', 'message', 'Body', 'body', 'Text', 'text');
  if (!message) return null;

  const typeRaw = readField(normalized, 'NotificationType', 'notificationType', 'Type', 'type');
  const type: DriverNotificationType =
    typeRaw.toLowerCase().includes('correction') || typeRaw.toLowerCase().includes('popraw')
      ? 'correction_request'
      : 'info';

  const id = recordId(normalized) || `entity-${relatedId}`;
  const requestedRaw =
    normalized.CreateTime ?? normalized.createTime ?? normalized.UpdateTime ?? normalized.updateTime;

  return {
    id: `msg-${id}`,
    recordId: relatedId,
    type,
    message,
    statusLabel: type === 'correction_request' ? CORRECTION_REQUEST_STATUS : 'Info',
    carRegistration: readField(normalized, 'CarRegistration', 'carRegistration'),
    serviceName: readField(normalized, 'ServiceName', 'serviceName') || '—',
    companyName: readField(normalized, 'CompanyName', 'companyName'),
    requestedAt: requestedRaw ? String(requestedRaw) : '',
    requestedAtDisplay: requestedRaw ? formatSubmissionDate(normalized, 'display') : '—',
    source: 'notification_entity',
  };
}

function sortNotifications(items: DriverNotification[]): DriverNotification[] {
  return [...items].sort((a, b) => {
    const ta = Date.parse(a.requestedAt) || 0;
    const tb = Date.parse(b.requestedAt) || 0;
    return tb - ta;
  });
}

function dedupeNotifications(items: DriverNotification[]): DriverNotification[] {
  const byRecord = new Map<string, DriverNotification>();
  for (const item of items) {
    const existing = byRecord.get(item.recordId);
    if (!existing) {
      byRecord.set(item.recordId, item);
      continue;
    }
    if (item.type === 'correction_request' && existing.type !== 'correction_request') {
      byRecord.set(item.recordId, item);
    }
  }
  return [...byRecord.values()];
}

function shouldIncludeForRegistration(
  notification: DriverNotification,
  carRegistration?: string,
): boolean {
  if (notification.type === 'correction_request') return true;
  const filter = carRegistration?.trim();
  if (!filter) return true;
  return registrationsMatch(notification.carRegistration, filter);
}

export async function fetchDriverNotifications(
  sdk: UiPath,
  submissions: DpdRecord[],
  carRegistration?: string,
  t?: (key: string) => string,
): Promise<DriverNotification[]> {
  const fromPoc = submissions
    .map((rec) => buildNotificationFromPocRecord(rec, t))
    .filter((n): n is DriverNotification => n !== null)
    .filter((n) => shouldIncludeForRegistration(n, carRegistration));

  if (BYPASS_AUTH) {
    const mockOpen = getAllMockRecords()
      .map((rec) => buildNotificationFromPocRecord(rec))
      .filter((n): n is DriverNotification => n !== null);
    return sortNotifications(dedupeNotifications([...fromPoc, ...mockOpen]));
  }

  let fromEntity: DriverNotification[] = [];
  if (DPD_NOTIFICATION_ENTITY_ID) {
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

      fromEntity = items
        .map((rec) => normalizeDpdRecord(rec))
        .map((rec) => buildNotificationFromEntityRecord(rec))
        .filter((n): n is DriverNotification => n !== null)
        .filter((n) => shouldIncludeForRegistration(n, carRegistration));
    } catch {
      fromEntity = [];
    }
  }

  return sortNotifications(dedupeNotifications([...fromPoc, ...fromEntity]));
}

export function notificationTypeLabel(
  type: DriverNotificationType,
  t?: (key: string) => string,
): string {
  if (t) {
    return type === 'correction_request' ? t('notifications.typeCorrection') : t('notifications.typeInfo');
  }
  return type === 'correction_request' ? 'Poprawka zgłoszenia' : 'Wiadomość';
}
