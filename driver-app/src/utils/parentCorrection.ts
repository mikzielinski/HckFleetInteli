import { DRIVER_CORRECTED_STATUS } from '../config';

export interface ParentCorrectionRequest {
  recordId: string;
  reason?: string;
}

export interface ParentNotificationMessage {
  recordId: string;
  message: string;
  type?: 'correction_request' | 'info';
}

const CORRECTION_MESSAGE_TYPES = new Set([
  'xelto-express:correction',
  'xelto-express:request-correction',
  'dpd-driver:correction',
  'xelto-express:notification',
  'dpd-fleet:notification',
  'dpd-fleet:request-correction',
]);

const PARENT_ORIGIN_HINTS = [
  'uipath.host',
  'uipath.com',
  'localhost',
  '127.0.0.1',
];

function isTrustedParentOrigin(origin: string): boolean {
  if (!origin || origin === 'null') return true;
  return PARENT_ORIGIN_HINTS.some((hint) => origin.includes(hint));
}

/** Read correction mode from URL (?correction=1&recordId=… or ?mode=correction&edit=…). */
export function parseCorrectionFromUrl(search = window.location.search): ParentCorrectionRequest | null {
  const params = new URLSearchParams(search);
  const recordId =
    params.get('recordId')?.trim() ||
    params.get('editRecord')?.trim() ||
    params.get('edit')?.trim() ||
    '';

  if (!recordId) return null;

  const correction = (params.get('correction') ?? params.get('mode') ?? '').trim().toLowerCase();
  if (
    correction === '1' ||
    correction === 'true' ||
    correction === 'correction' ||
    correction === 'edit' ||
    params.has('correction')
  ) {
    return {
      recordId,
      reason: params.get('reason')?.trim() || params.get('message')?.trim() || undefined,
    };
  }

  return null;
}

export function parseCorrectionMessage(data: unknown): ParentCorrectionRequest | null {
  if (!data || typeof data !== 'object') return null;
  const payload = data as Record<string, unknown>;
  const type = String(payload.type ?? '');
  if (!CORRECTION_MESSAGE_TYPES.has(type)) return null;

  const recordId = String(payload.recordId ?? payload.id ?? '').trim();
  if (!recordId) return null;

  return {
    recordId,
    reason: String(payload.reason ?? payload.message ?? '').trim() || undefined,
  };
}

export function parseParentNotificationMessage(data: unknown): ParentNotificationMessage | null {
  if (!data || typeof data !== 'object') return null;
  const payload = data as Record<string, unknown>;
  const type = String(payload.type ?? '');
  if (!CORRECTION_MESSAGE_TYPES.has(type)) return null;

  const recordId = String(payload.recordId ?? payload.id ?? '').trim();
  const message = String(payload.message ?? payload.reason ?? '').trim();
  if (!recordId || !message) return null;

  const typeHint = String(payload.notificationType ?? payload.notification_type ?? type).toLowerCase();
  const notificationType: ParentNotificationMessage['type'] =
    typeHint.includes('correction') || typeHint.includes('popraw') ? 'correction_request' : 'info';

  return { recordId, message, type: notificationType };
}

/** Notify Fleet Manager (parent iframe) that the driver resolved a correction. */
export function notifyParentCorrectionResolved(recordId: string): void {
  if (typeof window === 'undefined' || window.parent === window) return;

  const payload = {
    type: 'xelto-express:correction-resolved',
    recordId,
    status: DRIVER_CORRECTED_STATUS,
    closedAt: new Date().toISOString(),
  };

  for (const origin of ['*', window.location.origin]) {
    try {
      window.parent.postMessage(payload, origin);
    } catch {
      /* ignore */
    }
  }
}

export function shouldAcceptParentMessage(event: MessageEvent): boolean {
  return isTrustedParentOrigin(event.origin);
}
