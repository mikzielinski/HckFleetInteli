#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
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
const pkg = cfg.packageName;
const base = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata`;

const urls = [
  `${base}/Processes/GetPackageVersions(packageId='${pkg}')`,
  `${base}/Processes?$filter=Id eq '${pkg}'&$select=Id,Version,Key,Published&$top=50`,
  `https://staging.uipath.com/${orgId}/apps_/default/api/v1/default/models/tenants/${tenantId}/publish/apps?searchText=${encodeURIComponent(pkg)}&folderFeedType=tenant&origin=uip&command=codedapp`,
  `https://staging.uipath.com/${orgId}/apps_/default/api/v1/default/models/deployed/apps?origin=uip&command=codedapp`,
];

for (const u of urls) {
  const r = await fetch(u, {
    headers: {
      Authorization: `Bearer ${token}`,
      'x-uipath-internal-tenantid': tenantId,
    },
  });
  const t = await r.text();
  console.log('\n===', u.replace(`https://staging.uipath.com/${orgId}/`, ''), 'HTTP', r.status);
  console.log(t.slice(0, 1200));
}
