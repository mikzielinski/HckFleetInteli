import { useEffect, useMemo, useState } from 'react';
import type { UiPath } from '@uipath/uipath-typescript/core';
import { downloadSubmissionAttachment } from '../services/dataFabric';
import type { DpdRecord } from '../utils/record';
import {
  ATTACHMENT_MISSING_LABEL,
  fileNameForMime,
  getAttachmentDownloadPlan,
  isAttachmentMissingError,
  isPreviewableMime,
  sniffBlobMime,
  toTypedAttachmentBlob,
  triggerBlobDownload,
} from '../utils/attachment';

interface AttachmentPreviewProps {
  sdk: UiPath;
  record: DpdRecord;
  schemaFileFields: string[];
}

type PreviewState =
  | { kind: 'none' }
  | { kind: 'loading' }
  | {
      kind: 'ready';
      objectUrl: string;
      fileName: string;
      mimeType: string;
      preview: 'image' | 'pdf' | 'download';
      fieldName: string;
    };

function EmptyAttachment() {
  return (
    <section className="attachment-preview attachment-preview--empty">
      <h3 className="attachment-preview-title">Załącznik</h3>
      <p className="attachment-preview-hint">{ATTACHMENT_MISSING_LABEL}</p>
    </section>
  );
}

export function AttachmentPreview({ sdk, record, schemaFileFields }: AttachmentPreviewProps) {
  const plan = useMemo(
    () => getAttachmentDownloadPlan(record, schemaFileFields),
    [record, schemaFileFields],
  );
  const [state, setState] = useState<PreviewState>({ kind: 'none' });

  useEffect(() => {
    if (!plan) {
      setState({ kind: 'none' });
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;

    setState({ kind: 'loading' });

    void downloadSubmissionAttachment(sdk, record, schemaFileFields)
      .then(async ({ blob, fieldName }) => {
        if (cancelled) return;

        const mimeType = await sniffBlobMime(blob);
        const typedBlob = await toTypedAttachmentBlob(blob, mimeType);
        const fileName = fileNameForMime(plan.fileNameHint, mimeType);
        const url = URL.createObjectURL(typedBlob);
        if (cancelled) {
          URL.revokeObjectURL(url);
          return;
        }

        objectUrl = url;
        setState({
          kind: 'ready',
          objectUrl: url,
          fileName,
          mimeType,
          fieldName,
          preview: isPreviewableMime(mimeType) ?? 'download',
        });
      })
      .catch((error) => {
        if (cancelled) return;
        const message = error instanceof Error ? error.message : String(error);
        if (isAttachmentMissingError(message) || message === ATTACHMENT_MISSING_LABEL) {
          setState({ kind: 'none' });
          return;
        }
        setState({ kind: 'none' });
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sdk, record, plan, schemaFileFields]);

  if (state.kind === 'none') {
    return <EmptyAttachment />;
  }

  if (state.kind === 'loading') {
    return (
      <section className="attachment-preview">
        <h3 className="attachment-preview-title">Załącznik</h3>
        <p className="attachment-preview-hint">Ładowanie podglądu…</p>
      </section>
    );
  }

  return (
    <section className="attachment-preview">
      <div className="attachment-preview-head">
        <h3 className="attachment-preview-title">Załącznik</h3>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => triggerBlobDownload(state.objectUrl, state.fileName)}
        >
          Pobierz
        </button>
      </div>
      <p className="attachment-preview-filename" title={state.fileName}>
        {state.fileName}
      </p>

      {state.preview === 'image' && (
        <div className="attachment-preview-frame">
          <img src={state.objectUrl} alt={state.fileName} className="attachment-preview-image" />
        </div>
      )}

      {state.preview === 'pdf' && (
        <div className="attachment-preview-frame attachment-preview-frame--pdf">
          <embed
            src={`${state.objectUrl}#view=FitH`}
            type="application/pdf"
            title={`Podgląd PDF: ${state.fileName}`}
            className="attachment-preview-pdf"
          />
        </div>
      )}

      {state.preview === 'download' && (
        <p className="attachment-preview-hint">
          Podgląd niedostępny dla typu <code>{state.mimeType}</code> — użyj przycisku Pobierz.
        </p>
      )}
    </section>
  );
}
