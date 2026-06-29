#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const pkg = cfg.packageName;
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
const orgId = cfg.organizationId;
const tenantId = cfg.tenantId;
const base = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata`;

const queries = [
  `${base}/Processes?$filter=Id eq '${pkg}'&$top=50`,
  `${base}/Processes?$filter=contains(Key,'${pkg}')&$top=50`,
  `${base}/Processes?$filter=Key eq '${pkg}:1.0.8'`,
  `${base}/Processes?$filter=Version eq '1.0.8' and Id eq '${pkg}'`,
];

for (const url of queries) {
  const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  const j = await r.json();
  const rows = (j.value || []).map((p) => `${p.Id}:${p.Version} latest=${p.IsLatestVersion}`);
  console.log('\n', url.split('?')[1]);
  console.log('  count', j['@odata.count'] ?? rows.length, rows.join(' | ') || '(empty)');
}
