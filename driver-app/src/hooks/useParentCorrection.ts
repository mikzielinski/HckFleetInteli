import { useCallback, useEffect, useState } from 'react';
import {
  parseCorrectionFromUrl,
  parseCorrectionMessage,
  parseParentNotificationMessage,
  shouldAcceptParentMessage,
  type ParentCorrectionRequest,
} from '../utils/parentCorrection';

export function useParentCorrection() {
  const [request, setRequest] = useState<ParentCorrectionRequest | null>(() => {
    if (typeof window === 'undefined') return null;
    return parseCorrectionFromUrl();
  });

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!shouldAcceptParentMessage(event)) return;

      const correction = parseCorrectionMessage(event.data);
      if (correction) {
        setRequest(correction);
        return;
      }

      const notification = parseParentNotificationMessage(event.data);
      if (notification) {
        setRequest({
          recordId: notification.recordId,
          reason: notification.message,
        });
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  const clear = useCallback(() => setRequest(null), []);

  return {
    request,
    isActive: Boolean(request?.recordId),
    clear,
  };
}
