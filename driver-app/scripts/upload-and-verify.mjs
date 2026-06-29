#!/usr/bin/env node
/** Upload nupkg and verify it appears in tenant or folder feed. */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const ver = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const pkg = cfg.packageName;
const folderKey = process.argv[3] || '';

const auth = Object.fromEntries(
  fs
    .readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);
const token = auth.UIPATH_ACCESS_TOKEN;
const orgId = cfg.organizationId;
const tenantId = cfg.tenantId;
const nupkg = path.join(root, '.uipath', `${pkg}.${ver}.nupkg`);
if (!fs.existsSync(nupkg)) throw new Error(`Missing ${nupkg}`);

const uploadUrl = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata/Processes/UiPath.Server.Configuration.OData.UploadPackage()?origin=uip&command=codedapp`;
const form = new FormData();
form.append('uploads[]', new Blob([fs.readFileSync(nupkg)], { type: 'application/octet-stream' }), `${pkg}.${ver}.nupkg`);
const headers = { Authorization: `Bearer ${token}` };
if (folderKey) headers['x-uipath-folderkey'] = folderKey;

const up = await fetch(uploadUrl, { method: 'POST', headers, body: form });
const upText = await up.text();
console.log('Upload HTTP', up.status, upText);

async function listFeed(label, extraHeaders = {}) {
  const filter = `$filter=Id eq '${pkg}'&$select=Id,Version,Published&$orderby=Published desc&$top=10`;
  const url = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata/Processes?${filter}`;
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}`, ...extraHeaders } });
  const j = await r.json();
  console.log(`${label}: HTTP ${r.status}, versions:`, (j.value || []).map((p) => p.Version).join(', ') || '(none)');
}

await listFeed('tenant feed');
if (folderKey) await listFeed(`folder ${folderKey}`, { 'x-uipath-folderkey': folderKey });
