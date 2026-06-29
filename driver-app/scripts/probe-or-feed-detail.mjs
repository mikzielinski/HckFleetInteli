#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const cfg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.uipath/deploy-config.staging.json'), 'utf8'));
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

const ids = [
  'DPDCarInvestigator.AppV2.DPDDriverExpense',
  'dpdcarinvestigatorappv2dpddriverexpense',
  'DPDCarInvestigator.AppV2.DPDAppMonitor',
];

for (const id of ids) {
  for (const url of [
    `${base}/Processes/GetPackageVersions(packageId='${id}')`,
    `${base}/Processes?$filter=contains(Id,'${id.split('.').pop()}')&$top=5`,
    `${base}/Processes?$filter=Id eq '${id}'&$top=10`,
  ]) {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    const t = await r.text();
    console.log('\n', url.replace(base, ''), r.status, t.slice(0, 500));
  }
}

// Recent packages
const recent = await fetch(`${base}/Processes?$orderby=Published desc&$top=15&$select=Id,Version,Published`, {
  headers: { Authorization: `Bearer ${token}` },
});
console.log('\nRecent packages:');
for (const p of (await recent.json()).value || []) {
  if (/dpd|driver|monitor|carinvestigator/i.test(p.Id)) console.log(`  ${p.Id} ${p.Version} ${p.Published}`);
}

const driverPkgs = await fetch(
  `${base}/Processes?$filter=contains(Id,'DPDDriverExpense') or contains(Id,'DPDAppMonitor') or contains(Id,'dpddriver')&$select=Id,Version,Published&$top=30&$orderby=Published desc`,
  { headers: { Authorization: `Bearer ${token}` } },
);
console.log('\nDriver/Monitor packages (full):');
for (const p of (await driverPkgs.json()).value || []) {
  console.log(`  ${p.Id} | ${p.Version} | ${p.Published}`);
}
