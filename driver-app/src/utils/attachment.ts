import type { DpdRecord } from './record';
import {
  findInvoiceFileField,
  listInvoiceFileFieldCandidates,
  normalizeDpdRecord,
  readFileMetaFromRecord,
  recordId,
} from './record';

export interface AttachmentMeta {
  fieldName: string;
  fileName: string;
  contentType?: string;
}

export interface AttachmentDownloadPlan {
  recordId: string;
  candidates: string[];
  fileNameHint: string;
  contentTypeHint?: string;
}

export function guessMimeType(fileName: string): string | undefined {
  const ext = fileName.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'gif':
      return 'image/gif';
    case 'webp':
      return 'image/webp';
    case 'tif':
    case 'tiff':
      return 'image/tiff';
    default:
      return undefined;
  }
}

/** Plan attachment download even when list API omits file metadata on the record. */
export function getAttachmentDownloadPlan(
  record: DpdRecord,
  schemaFileFields: string[],
): AttachmentDownloadPlan | null {
  const id = recordId(record);
  if (!id) return null;

  const candidates = listInvoiceFileFieldCandidates(record, schemaFileFields);
  if (candidates.length === 0) return null;

  const normalized = normalizeDpdRecord(record);
  let meta: ReturnType<typeof readFileMetaFromRecord> = null;
  for (const field of candidates) {
    const candidateMeta = readFileMetaFromRecord(normalized[field]);
    if (candidateMeta?.fileName) {
      meta = candidateMeta;
      break;
    }
  }

  return {
    recordId: id,
    candidates,
    fileNameHint: meta?.fileName ?? 'faktura.pdf',
    contentTypeHint: meta?.contentType ?? guessMimeType(meta?.fileName ?? 'faktura.pdf'),
  };
}

export function resolveSubmissionAttachment(
  record: DpdRecord,
  schemaFileFields: string[],
): AttachmentMeta | null {
  const plan = getAttachmentDownloadPlan(record, schemaFileFields);
  if (!plan) return null;

  const fieldName = findInvoiceFileField(record, schemaFileFields) ?? plan.candidates[0];
  return {
    fieldName,
    fileName: plan.fileNameHint,
    contentType: plan.contentTypeHint,
  };
}

/** True when Data Fabric reports no file on the record (not auth/network errors). */
export function isAttachmentMissingError(message: string): boolean {
  const m = message.toLowerCase();
  if (/401|403|unauthorized|forbidden|token|authentication|permission/.test(m)) {
    return false;
  }
  return (
    /brak załącznika|does not exist|download attachment failed|attachment field|not found|nie znaleziono|no file|404/.test(
      m,
    )
  );
}

export const ATTACHMENT_MISSING_LABEL = 'Brak załącznika.';

export function isPreviewableMime(mime: string): 'image' | 'pdf' | null {
  if (mime.startsWith('image/')) return 'image';
  if (mime === 'application/pdf') return 'pdf';
  return null;
}

export async function sniffBlobMime(blob: Blob): Promise<string> {
  const head = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
  if (head[0] === 0x7b || head[0] === 0x5b) {
    throw new Error('Odpowiedź serwera to JSON, nie plik załącznika.');
  }
  if (blob.type && blob.type !== 'application/octet-stream') return blob.type;
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) {
    return 'application/pdf';
  }
  if (head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47) {
    return 'image/png';
  }
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) {
    return 'image/jpeg';
  }
  return blob.type || 'application/octet-stream';
}

/** Re-wrap blob with detected MIME so browsers inline PDF/images instead of downloading. */
export async function toTypedAttachmentBlob(blob: Blob, mimeType: string): Promise<Blob> {
  if (blob.type === mimeType) return blob;
  const buffer = await blob.arrayBuffer();
  return new Blob([buffer], { type: mimeType });
}

export function triggerBlobDownload(objectUrl: string, fileName: string): void {
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export function fileNameForMime(fileNameHint: string, mimeType: string): string {
  if (/\.[a-z0-9]+$/i.test(fileNameHint) && fileNameHint !== 'załącznik') {
    return fileNameHint;
  }
  if (mimeType === 'application/pdf') return 'faktura.pdf';
  if (mimeType === 'image/png') return 'faktura.png';
  if (mimeType === 'image/jpeg') return 'faktura.jpg';
  return fileNameHint;
}
