import { useEffect, useMemo, useState } from 'react';

import type { UiPath } from '@uipath/uipath-typescript/core';

import { useI18n } from '../i18n/I18nProvider';

import type { DpdRecord } from '../utils/record';

import {

  fetchDriverNotifications,

  type DriverNotification,

} from '../utils/driverNotifications';



interface DriverNotificationsProps {

  sdk: UiPath;

  submissions: DpdRecord[];

  carRegistration: string;

  loading?: boolean;

  onOpenCorrection: (notification: DriverNotification) => void;

  onRefresh?: () => void;

}



export function DriverNotifications({

  sdk,

  submissions,

  carRegistration,

  loading = false,

  onOpenCorrection,

  onRefresh,

}: DriverNotificationsProps) {

  const { t } = useI18n();

  const [items, setItems] = useState<DriverNotification[]>([]);

  const [fetching, setFetching] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const [expanded, setExpanded] = useState(true);



  useEffect(() => {

    let cancelled = false;

    (async () => {

      setFetching(true);

      setError(null);

      try {

        const notifications = await fetchDriverNotifications(sdk, submissions, carRegistration, t);

        if (!cancelled) setItems(notifications);

      } catch (e) {

        if (!cancelled) {

          setError(e instanceof Error ? e.message : String(e));

          setItems([]);

        }

      } finally {

        if (!cancelled) setFetching(false);

      }

    })();

    return () => {

      cancelled = true;

    };

  }, [sdk, submissions, carRegistration, t]);



  const openCount = items.length;

  const busy = loading || fetching;



  const subtitle = useMemo(() => {

    if (carRegistration.trim()) {

      return t('notifications.subtitleFiltered', { registration: carRegistration.trim() });

    }

    return t('notifications.subtitleAll');

  }, [carRegistration, t]);



  const typeLabel = (type: DriverNotification['type']) =>

    type === 'correction_request' ? t('notifications.typeCorrection') : t('notifications.typeInfo');



  return (

    <section className="panel side-panel notifications-panel">

      <div className="panel-head">

        <div>

          <h2 className="notifications-title">

            {t('notifications.title')}

            {openCount > 0 && (

              <span className="notifications-badge" aria-label={`${openCount}`}>

                {openCount}

              </span>

            )}

          </h2>

          <p className="panel-sub">{subtitle}</p>

        </div>

        {onRefresh && (

          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>

            {t('common.refresh')}

          </button>

        )}

      </div>



      {error && <p className="error-text">{error}</p>}



      <button

        type="button"

        className="collapse-toggle"

        onClick={() => setExpanded((value) => !value)}

        aria-expanded={expanded}

      >

        {expanded ? t('notifications.collapse') : t('notifications.expand')} ({openCount})

      </button>



      {expanded && (

        <div className="notification-list">

          {busy ? (

            <p className="placeholder center">{t('notifications.loading')}</p>

          ) : openCount === 0 ? (

            <p className="placeholder">{t('notifications.empty')}</p>

          ) : (

            items.map((notification) => (

              <article

                key={notification.id}

                className={`notification-card notification-card--${notification.type}`}

                role="button"

                tabIndex={0}

                onClick={() => onOpenCorrection(notification)}

                onKeyDown={(event) => {

                  if (event.key === 'Enter' || event.key === ' ') {

                    event.preventDefault();

                    onOpenCorrection(notification);

                  }

                }}

              >

                <div className="notification-card-head">

                  <span className="notification-type">{typeLabel(notification.type)}</span>

                  <time className="notification-date" dateTime={notification.requestedAt}>

                    {notification.requestedAtDisplay}

                  </time>

                </div>

                <p className="notification-message">{notification.message}</p>

                <div className="notification-meta">

                  <span>{notification.serviceName}</span>

                  {notification.carRegistration && <span>{notification.carRegistration}</span>}

                </div>

                <p className="notification-action">

                  {notification.type === 'correction_request'

                    ? t('notifications.actionCorrection')

                    : t('notifications.actionInfo')}

                </p>

              </article>

            ))

          )}

        </div>

      )}

    </section>

  );

}


