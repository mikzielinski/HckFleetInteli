import { Processes } from '@uipath/uipath-typescript/processes';
import type { UiPath } from '@uipath/uipath-typescript/core';
import {
  MAESTRO_FOLDER_KEY,
  MAESTRO_FOLDER_PATH_CANDIDATES,
  MAESTRO_INPUT_RECORD_ARG,
  MAESTRO_PROCESS_CANDIDATES,
  MAESTRO_RELEASE_KEY,
  ORCHESTRATOR_RELEASE_NAME,
} from '../config';
import { BYPASS_AUTH } from './demoData';

export interface MaestroTarget {
  processKey: string;
  folderKey: string;
  folderId: number;
  name: string;
}

let cachedTarget: MaestroTarget | null = null;

function logMaestro(level: 'info' | 'warn' | 'error', message: string, detail?: unknown): void {
  const prefix = '[Maestro]';
  if (level === 'info') console.info(prefix, message, detail ?? '');
  else if (level === 'warn') console.warn(prefix, message, detail ?? '');
  else console.error(prefix, message, detail ?? '');
}

async function resolveFromOrchestratorRelease(sdk: UiPath): Promise<MaestroTarget | null> {
  const processes = new Processes(sdk);
  const errors: string[] = [];

  for (const folderPath of MAESTRO_FOLDER_PATH_CANDIDATES) {
    for (const name of MAESTRO_PROCESS_CANDIDATES) {
      try {
        const release = await processes.getByName(name, { folderPath });
        const processKey = release.key;
        if (!processKey || !release.folderKey || release.folderId == null) continue;
        if (MAESTRO_FOLDER_KEY && release.folderKey.toLowerCase() !== MAESTRO_FOLDER_KEY.toLowerCase()) {
          logMaestro(
            'warn',
            `Release "${name}" found in ${folderPath} but folderKey mismatch`,
            { expected: MAESTRO_FOLDER_KEY, actual: release.folderKey },
          );
          continue;
        }
        return {
          processKey,
          folderKey: release.folderKey,
          folderId: release.folderId,
          name: release.name ?? name,
        };
      } catch (error) {
        errors.push(`${folderPath}/${name}: ${error instanceof Error ? error.message : String(error)}`);
      }
    }
  }

  if (errors.length > 0) {
    logMaestro('warn', 'Release lookup failed for all candidates', errors.slice(0, 6));
  }
  return null;
}

async function resolveFolderIdByKey(sdk: UiPath, folderKey: string): Promise<number> {
  const token = sdk.getToken();
  if (!token) throw new Error('Brak tokenu OAuth — zaloguj się ponownie.');

  const { baseUrl, orgName, tenantName } = sdk.config;
  const url = `${baseUrl}/${orgName}/${tenantName}/orchestrator_/odata/Folders?$filter=Key eq guid'${folderKey}'&$select=Id,Key,FullyQualifiedName`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Folders lookup HTTP ${response.status}: ${text || response.statusText}`);
  }

  const body = (await response.json()) as { value?: Array<{ Id?: number }> };
  const folderId = body.value?.[0]?.Id;
  if (folderId == null) {
    throw new Error(`Nie znaleziono folderu Orchestrator o kluczu ${folderKey}.`);
  }
  return folderId;
}

async function resolveMaestroTarget(sdk: UiPath): Promise<MaestroTarget> {
  if (cachedTarget) return cachedTarget;

  if (BYPASS_AUTH) {
    cachedTarget = {
      processKey: 'demo-dpd-investigator',
      folderKey: MAESTRO_FOLDER_KEY,
      folderId: 1,
      name: 'DPDDataInvestigator',
    };
    return cachedTarget;
  }

  const fromOrch = await resolveFromOrchestratorRelease(sdk);
  if (fromOrch) {
    cachedTarget = fromOrch;
    logMaestro('info', 'Resolved Maestro release', {
      name: fromOrch.name,
      processKey: fromOrch.processKey,
      folderKey: fromOrch.folderKey,
      folderId: fromOrch.folderId,
    });
    return fromOrch;
  }

  if (MAESTRO_RELEASE_KEY && MAESTRO_FOLDER_KEY) {
    logMaestro('warn', 'Falling back to canonical release/folder keys from config');
    const folderId = await resolveFolderIdByKey(sdk, MAESTRO_FOLDER_KEY);
    cachedTarget = {
      processKey: MAESTRO_RELEASE_KEY,
      folderKey: MAESTRO_FOLDER_KEY,
      folderId,
      name: ORCHESTRATOR_RELEASE_NAME,
    };
    logMaestro('info', 'Resolved Maestro release via release key fallback', cachedTarget);
    return cachedTarget;
  }

  throw new Error(
    `Nie znaleziono release "${ORCHESTRATOR_RELEASE_NAME}" w folderze ${MAESTRO_FOLDER_PATH_CANDIDATES.join(' / ')}.`,
  );
}

/**
 * Start DPDDataInvestigator Agentic Process after driver correction save.
 * Errors are logged to console; caller may still show save success to the driver.
 */
export async function startMaestroReanalysis(sdk: UiPath, recordId: string): Promise<void> {
  if (!recordId.trim()) return;
  if (BYPASS_AUTH) {
    logMaestro('info', 'Demo mode — skipped process start', { recordId });
    return;
  }

  const target = await resolveMaestroTarget(sdk);
  const processes = new Processes(sdk);
  const inputArguments = JSON.stringify({ [MAESTRO_INPUT_RECORD_ARG]: recordId });

  logMaestro('info', 'Starting Agentic Process', {
    recordId,
    processKey: target.processKey,
    folderId: target.folderId,
    inputArguments,
  });

  const jobs = await processes.start(
    { processKey: target.processKey, inputArguments },
    target.folderId,
  );

  logMaestro('info', 'Agentic Process started', {
    recordId,
    jobKey: jobs[0]?.key,
  });
}

/** @deprecated Use startMaestroReanalysis */
export const triggerReanalysisAfterCorrection = startMaestroReanalysis;
