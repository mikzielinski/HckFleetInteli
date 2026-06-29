/** Data Fabric entity DPD_POC (staging) */
export const DPD_POC_ENTITY_ID = '4e2e38d9-bf4a-f111-8ef3-000d3a261acd';

/**
 * Optional separate notification entity (DPD_DriverNotification).
 * Set VITE_DPD_NOTIFICATION_ENTITY_ID in .env after creating the entity in Data Fabric.
 */
export const DPD_NOTIFICATION_ENTITY_ID =
  import.meta.env.VITE_DPD_NOTIFICATION_ENTITY_ID?.trim() || '';

/** Status Fleet Manager sets when requesting a driver correction */
export const CORRECTION_REQUEST_STATUS = 'Action Required';

/** Status after driver submits a correction — visible in Fleet Manager */
export const DRIVER_CORRECTED_STATUS = 'Driver Corrected';

/** Explicit notification lifecycle on DPD_POC (add fields in Data Fabric) */
export const DRIVER_NOTIFICATION_OPEN = 'Open';
export const DRIVER_NOTIFICATION_CLOSED = 'Closed';

/** File field on DPD_POC (matches legacy Apps typo) */
export const INVOICE_FILE_FIELD = 'InvoiceRecipt';

/** Initial status for new driver submissions */
export const SUBMISSION_STATUS = 'Pending';

/** Orchestrator release (Shared/DPDDataInvestigator) — started after driver correction save */
export const ORCHESTRATOR_RELEASE_NAME = 'DPDDataInvestigator.agentic.Agentic.Process';

export const MAESTRO_PROCESS_CANDIDATES = [
  ORCHESTRATOR_RELEASE_NAME,
  'DPDDataInvestigator',
  'Agentic Process',
  'Agentic.Process',
];

export const MAESTRO_FOLDER_PATH =
  import.meta.env.VITE_MAESTRO_FOLDER_PATH?.trim() || 'Shared/DPDDataInvestigator 29';

/** Canonical Orchestrator folder (DPDDataInvestigator 29) — see deploy-canonical / test-status-1.0.76.json */
export const MAESTRO_FOLDER_KEY =
  import.meta.env.VITE_MAESTRO_FOLDER_KEY?.trim() || '5266330f-6d76-4cfa-a318-4cf18e02c8d3';

/** Agentic Process release key at 1.0.76 */
export const MAESTRO_RELEASE_KEY =
  import.meta.env.VITE_MAESTRO_RELEASE_KEY?.trim() || '6a044bd0-c1ea-4953-a292-653380fff89c';

export const MAESTRO_FEED_ID =
  import.meta.env.VITE_MAESTRO_FEED_ID?.trim() || 'c85c826b-4e29-4b0a-bafc-236c5374d65b';

export const MAESTRO_FOLDER_PATH_CANDIDATES = [
  ...new Set([
    MAESTRO_FOLDER_PATH,
    'Shared/DPDDataInvestigator 29',
    'Shared/DPDDataInvestigator',
  ]),
];

/** Agentic Process BPMN input */
export const MAESTRO_INPUT_RECORD_ARG = 'InRecord_Id';

/** OAuth scopes for Orchestrator process start (External Application user scopes) */
export const UIPATH_MAESTRO_SCOPE = 'OR.Execution OR.Jobs OR.Folders.Read';

/** Records fetched from Data Fabric per request */
export const SUBMISSIONS_FETCH_PAGE_SIZE = 200;

/** Initially visible rows in archive (client-side “load more”) */
export const ARCHIVE_INITIAL_VISIBLE = 15;

export interface ExpenseFormData {
  carRegistration: string;
  companyName: string;
  taxId: string;
  serviceName: string;
  serviceDescription: string;
  serviceTypeId: number | null;
  netPrice: string;
  invoiceFile: File | null;
}

export const EMPTY_FORM: ExpenseFormData = {
  carRegistration: '',
  companyName: '',
  taxId: '',
  serviceName: '',
  serviceDescription: '',
  serviceTypeId: null,
  netPrice: '',
  invoiceFile: null,
};
