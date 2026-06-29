#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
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
const pkg = cfg.packageName;

const base = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata/Processes`;
const filter = `$filter=Id eq '${pkg}'&$select=Id,Version,Published&$orderby=Published desc&$top=20`;
const r = await fetch(`${base}?${filter}`, { headers: { Authorization: `Bearer ${token}` } });
const j = await r.json();
console.log(`Package ${pkg}: HTTP ${r.status}, matches: ${j.value?.length ?? 0}`);
for (const p of j.value ?? []) {
  console.log(`  ${p.Version}  ${p.Published}`);
}
