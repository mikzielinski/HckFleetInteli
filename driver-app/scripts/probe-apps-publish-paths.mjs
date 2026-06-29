#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const appCfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/app.config.json'), 'utf8'));
const auth = Object.fromEntries(
  fs.readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);
const token = auth.UIPATH_ACCESS_TOKEN;
const org = cfg.organization;
const studioSystem = appCfg.systemName;
const appsBase = `https://staging.uipath.com/${cfg.organizationId}/apps_/default/api/v1/default/models`;

const paths = [
  `/${studioSystem}/publish`,
  `/${studioSystem}/publish/versions/create`,
  `/${studioSystem}/publish/version`,
  `/apps/studio/publish`,
  `/apps/web/publish`,
  `/codedapp/studio/publish`,
  `/Project/${cfg.studioProjectId}/publish`,
];

const headerSets = [
  { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId, 'x-uipath-folderkey': cfg.folderKey, 'Content-Type': 'application/json' },
  { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId, 'Content-Type': 'application/json' },
  { Authorization: `Bearer ${token}`, 'x-uipath-tenantid': cfg.tenantId, 'x-uipath-folderkey': cfg.folderKey, 'Content-Type': 'application/json' },
];

for (const p of paths) {
  for (const h of headerSets) {
    const r = await fetch(`${appsBase}${p}?origin=uip&command=codedapp`, {
      method: 'POST',
      headers: h,
      body: JSON.stringify({ projectId: cfg.studioProjectId, title: appCfg.appName }),
    });
    if (r.status !== 404) {
      console.log(`POST ${p} headers=${Object.keys(h).join(',')} => ${r.status}`, (await r.text()).slice(0, 200));
    }
  }
}
