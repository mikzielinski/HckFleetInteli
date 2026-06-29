import { useEffect, useMemo, useState } from 'react';
import type { UiPath } from '@uipath/uipath-typescript/core';
import type { EntityContext } from '../services/dataFabric';
import type { DpdRecord } from '../utils/record';
import { recordId } from '../utils/record';
import type { ParentCorrectionRequest } from '../utils/parentCorrection';
import {
  getStatusFilterOptions,
  matchesStatusFilter,
  resolveSubmissionStatus,
  type StatusFilterKey,
} from '../utils/submissionStatus';
import { useI18n } from '../i18n/I18nProvider';
import { StatusPill } from './StatusPill';
import {
  fetchSubmissionById,
  formatAmount,
  formatSubmissionDate,
  matchesSubmissionSearch,
  submissionKey,
} from '../services/dataFabric';
import { SubmissionDetailModal } from './SubmissionDetailModal';

interface SubmissionArchiveProps {
  items: DpdRecord[];
  loading: boolean;
  error: string | null;
  filterRegistration: string;
  initialVisible?: number;
  sdk: UiPath;
  schemaFileFields: string[];
  entityContext: EntityContext | null;
  correctionRequest?: ParentCorrectionRequest | null;
  onRefresh: () => void;
  onCorrectionHandled?: () => void;
  onCorrectionSaved?: () => void;
}

export function SubmissionArchive({
  items,
  loading,
  error,
  filterRegistration,
  initialVisible = 15,
  sdk,
  schemaFileFields,
  entityContext,
  correctionRequest,
  onRefresh,
  onCorrectionHandled,
  onCorrectionSaved,
}: SubmissionArchiveProps) {
  const { t } = useI18n();
  const statusFilterOptions = useMemo(() => getStatusFilterOptions(t), [t]);
  const [expanded, setExpanded] = useState(true);
  const [visibleCount, setVisibleCount] = useState(initialVisible);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilters, setStatusFilters] = useState<Set<StatusFilterKey>>(new Set());
  const [selectedRecord, setSelectedRecord] = useState<DpdRecord | null>(null);
  const [editMode, setEditMode] = useState(false);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim();
    return items.filter((rec) => {
      if (!matchesStatusFilter(rec, statusFilters)) return false;
      if (q && !matchesSubmissionSearch(rec, q)) return false;
      return true;
    });
  }, [items, searchQuery, statusFilters]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount],
  );
  const hasMore = visibleCount < filteredItems.length;

  useEffect(() => {
    setVisibleCount(initialVisible);
  }, [searchQuery, statusFilters, initialVisible]);

  useEffect(() => {
    if (!correctionRequest?.recordId) return;

    let cancelled = false;

    const openCorrection = async () => {
      const fromList = items.find((rec) => recordId(rec) === correctionRequest.recordId);
      if (fromList) {
        setSelectedRecord(fromList);
        setEditMode(true);
        return;
      }

      try {
        const fetched = await fetchSubmissionById(sdk, correctionRequest.recordId);
        if (!cancelled && fetched) {
          setSelectedRecord(fetched);
          setEditMode(true);
        }
      } catch {
        /* ignore — user can pick record manually */
      }
    };

    void openCorrection();
    return () => {
      cancelled = true;
    };
  }, [correctionRequest, items, sdk]);

  const toggleStatusFilter = (key: StatusFilterKey) => {
    setStatusFilters((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const openRecord = (rec: DpdRecord, asEdit = false) => {
    setSelectedRecord(rec);
    setEditMode(asEdit);
  };

  const closeModal = () => {
    setSelectedRecord(null);
    setEditMode(false);
  };

  const activeFilterCount = statusFilters.size;

  return (
    <>
      <section className="panel side-panel archive-panel">
        <div className="panel-head">
          <div>
            <h2>{t('archive.title')}</h2>
            <p className="panel-sub">
              {filterRegistration.trim()
                ? t('archive.subtitleFilteredLong', { registration: filterRegistration.trim() })
                : t('archive.subtitleAllLong')}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onRefresh}>
            {t('common.refresh')}
          </button>
        </div>

        <div className="status-legend status-filters" aria-label={t('archive.filters')}>
          {statusFilterOptions.map((entry) => {
            const active = statusFilters.has(entry.key);
            return (
              <button
                key={entry.key}
                type="button"
                className={`status-filter-btn${active ? ' status-filter-btn--active' : ''}`}
                aria-pressed={active}
                onClick={() => toggleStatusFilter(entry.key)}
              >
                <span className={`status-pill ${entry.tone}`}>{entry.label}</span>
              </button>
            );
          })}
          {activeFilterCount > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm status-filter-clear"
              onClick={() => setStatusFilters(new Set())}
            >
              {t('archive.clearFilters', { count: activeFilterCount })}
            </button>
          )}
        </div>

        {error && <p className="error-text">{error}</p>}

        <button
          type="button"
          className="collapse-toggle"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          {expanded ? t('archive.collapse') : t('archive.expand')} ({filteredItems.length}
          {(searchQuery.trim() || activeFilterCount > 0) && filteredItems.length !== items.length
            ? ` / ${items.length}`
            : ''}
          )
        </button>

        {expanded && (
          <>
            <div className="archive-search">
              <label className="sr-only" htmlFor="archive-search-input">
                {t('archive.searchLabel')}
              </label>
              <input
                id="archive-search-input"
                type="search"
                className="input archive-search-input"
                placeholder={t('archive.searchPlaceholder')}
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                autoComplete="off"
              />
              {searchQuery.trim() && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm archive-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  {t('archive.clearSearch')}
                </button>
              )}
            </div>

            <div className="submission-list">
              {loading ? (
                <p className="placeholder center">{t('archive.loading')}</p>
              ) : filteredItems.length === 0 ? (
                <p className="placeholder">
                  {searchQuery.trim() || activeFilterCount > 0
                    ? t('archive.noResults')
                    : filterRegistration.trim()
                      ? t('archive.emptyFiltered')
                      : t('archive.empty')}
                </p>
              ) : (
                <>
                  {visibleItems.map((rec) => {
                    const id = submissionKey(rec);
                    const service = String(rec.ServiceName ?? rec.serviceName ?? '—');
                    const reg = String(rec.CarRegistration ?? rec.carRegistration ?? '—');
                    const company = String(rec.CompanyName ?? rec.companyName ?? '');
                    const status = resolveSubmissionStatus(rec);
                    const isCorrectionTarget =
                      (correctionRequest?.recordId && recordId(rec) === correctionRequest.recordId) ||
                      status.label.toLowerCase().includes('action');

                    return (
                      <article
                        key={id}
                        className={`submission-card submission-card--clickable submission-card--${status.tone}${isCorrectionTarget ? ' submission-card--correction' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => openRecord(rec, Boolean(isCorrectionTarget))}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            openRecord(rec, Boolean(isCorrectionTarget));
                          }
                        }}
                        aria-label={`Szczegóły: ${service}, ${reg}`}
                      >
                        <div className="submission-card-head">
                          <span className="submission-service">{service}</span>
                          <StatusPill status={status} />
                        </div>
                        {isCorrectionTarget && (
                          <p className="submission-correction-hint">{t('archive.correctionHint')}</p>
                        )}
                        <div className="submission-meta">
                          <span>{reg}</span>
                          <span className="submission-amount">{formatAmount(rec)}</span>
                        </div>
                        <div className="submission-details">
                          {company && <span className="submission-company">{company}</span>}
                          <time className="submission-date" dateTime={formatSubmissionDate(rec, 'iso')}>
                            {formatSubmissionDate(rec, 'display')}
                          </time>
                        </div>
                        <div className="submission-id">{t('archive.recordId', { id })}</div>
                      </article>
                    );
                  })}

                  {hasMore && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-load-more"
                      onClick={() => setVisibleCount((n) => n + initialVisible)}
                    >
                      {t('archive.showMoreRemaining', {
                        count: filteredItems.length - visibleCount,
                      })}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )}
      </section>

      {selectedRecord && (
        <SubmissionDetailModal
          record={selectedRecord}
          sdk={sdk}
          schemaFileFields={schemaFileFields}
          entityContext={entityContext}
          editable={editMode}
          correctionReason={correctionRequest?.reason}
          onClose={closeModal}
          onSaved={() => {
            onCorrectionSaved?.();
            onCorrectionHandled?.();
            onRefresh();
          }}
        />
      )}
    </>
  );
}
