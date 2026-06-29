#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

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
const orgId = 'c9ffe0f3-25c8-4539-a40f-1cb8e9248fd2';
const tenantId = '545f9d31-8f94-4c22-9476-9f91417cc156';
const base = `https://staging.uipath.com/${orgId}/apps_/default/api/v1/default/models`;
const headers = { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': tenantId };

for (const q of ['dpddriver', 'dpdmonitor', 'DPDCarInvestigator', 'dpdcarinvestigator']) {
  const r = await fetch(`${base}/tenants/${tenantId}/publish/apps?searchText=${encodeURIComponent(q)}&folderFeedType=tenant&origin=uip&command=codedapp`, { headers });
  const j = await r.json();
  console.log(`\nsearch=${q} count=${j['@odata.count']}`);
  for (const a of j.value || []) {
    console.log(`  title=${a.title} sys=${a.systemName} deployV=${a.deployVersion} date=${a.datePublished}`);
  }
}

// Try apps publish with DPDCarInvestigator.AppV2.DPDDriverExpense title
const driverCfg = JSON.parse(fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.uipath/deploy-config.staging.json'), 'utf8'));
const fleetCfg = JSON.parse(fs.readFileSync('C:/Users/mikolaj.zielinski_xe/dpdFleetManager/.uipath/deploy-config.staging.json', 'utf8'));

const attempts = [
  { pkg: 'DPDCarInvestigator.AppV2.DPDDriverExpense', ver: '1.2.11', folder: driverCfg.folderKey },
  { pkg: driverCfg.packageName, ver: '1.0.6', folder: driverCfg.folderKey },
  { pkg: fleetCfg.packageId, ver: '2.2.2', folder: fleetCfg.folderKey },
  { pkg: fleetCfg.packageId, ver: '1.0.8', folder: fleetCfg.folderKey },
];

for (const a of attempts) {
  const h = { ...headers, 'x-uipath-folderkey': a.folder, 'Content-Type': 'application/json' };
  const r = await fetch(`${base}/apps/codedapp/publish?origin=uip&command=codedapp`, {
    method: 'POST',
    headers: h,
    body: JSON.stringify({
      tenantName: 'DefaultTenant',
      packageName: a.pkg,
      packageVersion: a.ver,
      title: a.pkg,
      schema: {},
    }),
  });
  console.log(`\npublish ${a.pkg}:${a.ver} => ${r.status}`, (await r.text()).slice(0, 300));
}
