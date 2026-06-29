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
const base = `https://staging.uipath.com/${cfg.organizationId}/apps_/default/api/v1/default/models`;
const folderKeys = [
  cfg.folderKey,
  '7316ffba-0b5a-48d8-8391-8ef793aab853',
  '3ca027f6-1064-41f7-8096-b92e7bd1e655',
  null,
];

for (const fk of folderKeys) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'x-uipath-internal-tenantid': cfg.tenantId,
    ...(fk ? { 'x-uipath-folderkey': fk } : {}),
  };
  const r = await fetch(`${base}/deployed/apps?origin=uip&command=codedapp`, { headers });
  const data = await r.json();
  const hits = (data.value || []).filter((a) => /driver|monitor/i.test(a.routingName || '') || a.systemName?.includes('IDc160bae') || a.systemName?.includes('ID2c5833'));
  console.log(`\nfolderKey=${fk || 'none'} HTTP ${r.status} hits=${hits.length}`);
  for (const a of hits) {
    console.log(`  ${a.routingName} id=${a.id} sys=${a.systemName} deployV=${a.deployVersion} sem=${a.semVersion} folder=${a.deploymentFolder?.key}`);
  }
}

// Studio publish with folder keys
const studioSystem = 'IDc160bae696824cedb5e4b6b75bb2465c';
for (const fk of [cfg.folderKey, '7316ffba-0b5a-48d8-8391-8ef793aab853']) {
  const headers = {
    Authorization: `Bearer ${token}`,
    'x-uipath-internal-tenantid': cfg.tenantId,
    'x-uipath-folderkey': fk,
    'Content-Type': 'application/json',
  };
  const r = await fetch(`${base}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, {
    method: 'POST',
    headers,
    body: '{}',
  });
  console.log(`\nPOST publish folder=${fk} => ${r.status}`, (await r.text()).slice(0, 200));
}
