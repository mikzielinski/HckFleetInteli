import { useCallback, useEffect, useMemo, useState } from 'react';

import { AuthLoginScreen, BYPASS_AUTH, useAuth } from './hooks/useAuth';

import { useParentCorrection } from './hooks/useParentCorrection';

import { ExpenseForm } from './components/ExpenseForm';

import { DriverNotifications } from './components/DriverNotifications';

import { SubmissionArchive } from './components/SubmissionArchive';

import { LanguageSettings } from './components/LanguageSettings';
import { LanguageSettingsCard } from './components/LanguageSettingsCard';

import { ARCHIVE_INITIAL_VISIBLE, EMPTY_FORM, type ExpenseFormData } from './config';

import { useI18n } from './i18n/I18nProvider';

import {

  fetchSubmissionArchive,

  getSchemaFileFieldNames,

  loadEntityContext,

  submitExpense,

  type EntityContext,

} from './services/dataFabric';

import type { DriverNotification } from './utils/driverNotifications';

import type { ParentCorrectionRequest } from './utils/parentCorrection';

import type { DpdRecord } from './utils/record';

import { recordId } from './utils/record';



export default function App() {

  const { t } = useI18n();

  const {

    sdk,

    isAuthenticated,

    isInitializing,

    authError,

    oauthUrlError,

    redirectUri,

    login,

    dismissOAuthError,

  } = useAuth();

  const { request: correctionRequest, isActive: correctionActive, clear: clearCorrection } =

    useParentCorrection();

  const [notificationFocus, setNotificationFocus] = useState<ParentCorrectionRequest | null>(null);



  const activeCorrection = useMemo(

    () => correctionRequest ?? notificationFocus,

    [correctionRequest, notificationFocus],

  );



  const handleCorrectionHandled = useCallback(() => {

    clearCorrection();

    setNotificationFocus(null);

  }, [clearCorrection]);



  const handleCorrectionSaved = useCallback(() => {

    setSuccessRecordId(null);

    setStatusMsg(t('banner.correctionSaved'));

    window.setTimeout(() => setStatusMsg(null), 5000);

  }, [t]);



  const handleOpenNotification = useCallback((notification: DriverNotification) => {

    if (notification.carRegistration.trim()) {

      setForm((prev) => ({ ...prev, carRegistration: notification.carRegistration.trim() }));

    }

    setNotificationFocus({

      recordId: notification.recordId,

      reason: notification.message,

    });

  }, []);



  const [ctx, setCtx] = useState<EntityContext | null>(null);

  const [ctxError, setCtxError] = useState<string | null>(null);

  const [form, setForm] = useState<ExpenseFormData>({ ...EMPTY_FORM });

  const [submitting, setSubmitting] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [successRecordId, setSuccessRecordId] = useState<string | null>(null);



  const [recent, setRecent] = useState<DpdRecord[]>([]);

  const [allSubmissions, setAllSubmissions] = useState<DpdRecord[]>([]);

  const [recentLoading, setRecentLoading] = useState(false);

  const [recentError, setRecentError] = useState<string | null>(null);



  useEffect(() => {

    if (!isAuthenticated) return;

    let cancelled = false;

    (async () => {

      try {

        const entityCtx = await loadEntityContext(sdk);

        if (!cancelled) {

          setCtx(entityCtx);

          setCtxError(null);

        }

      } catch (e) {

        if (!cancelled) {

          setCtxError(e instanceof Error ? e.message : String(e));

        }

      }

    })();

    return () => {

      cancelled = true;

    };

  }, [isAuthenticated, sdk]);



  const loadRecent = useCallback(async () => {

    if (!isAuthenticated) return;

    setRecentLoading(true);

    setRecentError(null);

    try {

      const all = await fetchSubmissionArchive(sdk);

      setAllSubmissions(all);

      const reg = form.carRegistration.trim().toLowerCase();

      const filtered = reg

        ? all.filter((r) =>

            String(r.CarRegistration ?? r.carRegistration ?? '')

              .trim()

              .toLowerCase()

              .includes(reg),

          )

        : all;

      setRecent(filtered);

    } catch (e) {

      setRecentError(e instanceof Error ? e.message : String(e));

    } finally {

      setRecentLoading(false);

    }

  }, [sdk, isAuthenticated, form.carRegistration]);



  const archiveItems = useMemo(() => {

    const focusId = activeCorrection?.recordId;

    if (!focusId) return recent;

    if (recent.some((rec) => recordId(rec) === focusId)) return recent;

    const match = allSubmissions.find((rec) => recordId(rec) === focusId);

    return match ? [match, ...recent] : recent;

  }, [recent, allSubmissions, activeCorrection?.recordId]);



  useEffect(() => {

    if (!isAuthenticated) return;

    const timer = setTimeout(() => void loadRecent(), 400);

    return () => clearTimeout(timer);

  }, [isAuthenticated, loadRecent]);



  const handleSubmit = async () => {

    if (!ctx || submitting) return;

    setSubmitting(true);

    setStatusMsg(null);

    setSuccessRecordId(null);

    try {

      const result = await submitExpense(sdk, form, ctx);

      setSuccessRecordId(result.recordId);

      setStatusMsg(

        result.invoiceUploaded

          ? t('banner.submitSuccessWithInvoice', { id: result.recordId })

          : t('banner.submitSuccess', { id: result.recordId }),

      );

      setForm({ ...EMPTY_FORM, carRegistration: form.carRegistration });

      await loadRecent();

    } catch (e) {

      setStatusMsg(e instanceof Error ? e.message : String(e));

    } finally {

      setSubmitting(false);

    }

  };



  if (!BYPASS_AUTH && !isAuthenticated) {

    return (

      <AuthLoginScreen

        authError={authError}

        oauthUrlError={oauthUrlError}

        redirectUri={redirectUri}

        isInitializing={isInitializing}

        onLogin={() => void login()}

        onDismissOAuthError={() => dismissOAuthError()}

      />

    );

  }



  return (

    <div className="app-shell">

      <header className="header">

        <div className="header-left">

          <div className="brand-logo">

            Xelto <span className="brand-logo-express">{t('brand.express')}</span>

          </div>

          <span className="header-sep">|</span>

          <div className="header-titles">

            <span className="header-title">{t('app.title')}</span>

            <span className="header-sub">{t('app.subtitle')}</span>

          </div>

        </div>

        <div className="header-actions">

          <LanguageSettings />

          <div className="header-badge">{t('app.badge')}</div>

        </div>

      </header>



      {ctxError && (

        <div className="banner banner-error">

          {t('banner.ctxError', { error: ctxError })}

        </div>

      )}



      {correctionActive && (

        <div className="banner banner-correction">

          {t('banner.correctionMode', { id: correctionRequest?.recordId ?? '' })}

        </div>

      )}



      {notificationFocus && !correctionActive && (

        <div className="banner banner-notification">

          {t('banner.notification', { id: notificationFocus.recordId })}

        </div>

      )}



      {statusMsg && (

        <div className={`banner ${successRecordId || statusMsg === t('banner.correctionSaved') ? 'banner-success' : 'banner-error'}`}>

          {statusMsg}

        </div>

      )}



      <main className="layout">

        <section className="panel form-panel">

          <div className="panel-head">

            <div>

              <h2>{t('form.panelTitle')}</h2>

              <p className="panel-sub">{t('form.panelSub')}</p>

            </div>

          </div>



          {successRecordId && (

            <div className="success-card">

              <div className="success-icon">✓</div>

              <div>

                <strong>{t('form.successTitle')}</strong>

                <p>{t('form.successRecord', { id: successRecordId })}</p>

              </div>

            </div>

          )}



          <ExpenseForm

            form={form}

            serviceTypes={ctx?.serviceTypeOptions ?? []}

            submitting={submitting}

            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}

            onSubmit={() => void handleSubmit()}

            onReset={() => setForm({ ...EMPTY_FORM, carRegistration: form.carRegistration })}

          />

        </section>



        <aside className="side-column">

          <div className="info-card language-info-card-wrap">
            <LanguageSettingsCard />
          </div>

          <div className="info-card">

            <h3>{t('tips.title')}</h3>

            <ul>

              <li>{t('tips.item1')}</li>

              <li>{t('tips.item2')}</li>

              <li>{t('tips.item3')}</li>

              <li>{t('tips.item4')}</li>

              <li>{t('tips.item5')}</li>
              <li>{t('tips.item6')}</li>

            </ul>

          </div>



          <DriverNotifications

            sdk={sdk}

            submissions={allSubmissions}

            carRegistration={form.carRegistration}

            loading={recentLoading}

            onOpenCorrection={handleOpenNotification}

            onRefresh={() => void loadRecent()}

          />



          <SubmissionArchive

            items={archiveItems}

            loading={recentLoading}

            error={recentError}

            filterRegistration={form.carRegistration}

            initialVisible={ARCHIVE_INITIAL_VISIBLE}

            sdk={sdk}

            schemaFileFields={getSchemaFileFieldNames(ctx)}

            entityContext={ctx}

            correctionRequest={activeCorrection}

            onRefresh={() => void loadRecent()}

            onCorrectionHandled={handleCorrectionHandled}

            onCorrectionSaved={handleCorrectionSaved}

          />

        </aside>

      </main>



      <footer className="footer">

        <span>{t('app.footer')}</span>

        <span>

          {t('app.entity')} · <strong>v2026.06.15-i18n</strong>

        </span>

      </footer>

    </div>

  );

}


