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
const studioSystem = 'IDc160bae696824cedb5e4b6b75bb2465c';

for (const v of [19, 18, 4]) {
  const r = await fetch(`${base}/${studioSystem}/publish/versions/${v}?origin=uip&command=codedapp`, {
    headers: { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId },
  });
  console.log(`\nGET publish/versions/${v} => ${r.status}`);
  console.log((await r.text()).slice(0, 800));
}

// List all deployed for routing dpddriver
const r = await fetch(`${base}/deployed/apps?searchText=dpddriver&origin=uip&command=codedapp`, {
  headers: { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId },
});
const j = await r.json();
console.log('\nsearch dpddriver deployments:', j['@odata.count']);
for (const a of j.value || []) {
  console.log(JSON.stringify({ routing: a.routingName, id: a.id, sys: a.systemName, deployV: a.deployVersion, folder: a.deploymentFolder?.key }));
}
