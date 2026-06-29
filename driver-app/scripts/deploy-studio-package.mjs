#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const pkgId = process.argv[2] || 'DPDCarInvestigator.AppV2.DPDDriverExpense';
const ver = process.argv[3] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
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
const nupkg = path.join(root, '.uipath', `${pkgId}.${ver}.nupkg`);
if (!fs.existsSync(nupkg)) throw new Error(`Missing ${nupkg}`);

const portalBase = `https://staging.uipath.com/${orgId}`;
const appsBase = `${portalBase}/apps_/default/api/v1/default/models`;
const apiHeaders = {
  Authorization: `Bearer ${token}`,
  'x-uipath-internal-tenantid': tenantId,
  'x-uipath-folderkey': cfg.folderKey,
  'Content-Type': 'application/json',
};

console.log(`==> Upload ${pkgId}.${ver}`);
const form = new FormData();
form.append('uploads[]', new Blob([fs.readFileSync(nupkg)], { type: 'application/octet-stream' }), `${pkgId}.${ver}.nupkg`);
const up = await fetch(
  `${portalBase}/${tenantId}/orchestrator_/odata/Processes/UiPath.Server.Configuration.OData.UploadPackage()?origin=uip&command=codedapp`,
  { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form },
);
const upText = await up.text();
console.log('Upload', up.status, upText.slice(0, 200));

const filter = `$filter=Id eq '${pkgId}'&$select=Id,Version,Published&$orderby=Published desc&$top=10`;
const feed = await fetch(`${portalBase}/${tenantId}/orchestrator_/odata/Processes?${filter}`, {
  headers: { Authorization: `Bearer ${token}` },
});
const feedJ = await feed.json();
console.log('Feed versions:', (feedJ.value || []).map((p) => p.Version).join(', ') || '(none)');

console.log('==> Publish coded app');
const pub = await fetch(`${appsBase}/apps/codedapp/publish?origin=uip&command=codedapp`, {
  method: 'POST',
  headers: apiHeaders,
  body: JSON.stringify({
    tenantName: cfg.tenant,
    packageName: pkgId,
    packageVersion: ver,
    title: pkgId,
    schema: {},
  }),
});
const pubText = await pub.text();
console.log('Publish', pub.status, pubText);
if (!pub.ok) process.exit(1);

const deployVersion = JSON.parse(pubText).deployVersion;
const studioSystem = 'IDc160bae696824cedb5e4b6b75bb2465c';
const routingName = cfg.routingName;

console.log(`==> Deploy deployV${deployVersion} -> /${routingName}/`);
const listUrl = `${appsBase}/deployed/apps?origin=uip&command=codedapp`;
let deployed = ((await (await fetch(listUrl, { headers: apiHeaders })).json()).value || []).find(
  (a) => a.routingName === routingName,
);

if (deployed) {
  console.log(`PATCH id=${deployed.id} from deployV${deployed.deployVersion}`);
  const patch = await fetch(`${appsBase}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
    method: 'PATCH',
    headers: apiHeaders,
    body: JSON.stringify({ title: pkgId, version: deployVersion }),
  });
  console.log('PATCH', patch.status, await patch.text());
} else {
  const dep = await fetch(`${appsBase}/${studioSystem}/publish/versions/${deployVersion}/deploy?origin=uip&command=codedapp`, {
    method: 'POST',
    headers: apiHeaders,
    body: JSON.stringify({ title: pkgId, routingName }),
  });
  console.log('POST deploy', dep.status, await dep.text());
}

// Verify
const expected = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
const url = cfg.hostedUrl;
for (let i = 0; i < 8; i++) {
  await new Promise((r) => setTimeout(r, 6000));
  const html = await (await fetch(url, { cache: 'no-store' })).text();
  const live = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  const cdn = html.match(/cdn-base" content="[^"]+\/(\d+)"/)?.[1];
  const js = live ? await (await fetch(new URL(`assets/index-${live}.js`, url).href)).text() : '';
  const maestro = js.includes('startMaestroReanalysis') && js.includes('5266330f');
  console.log(`verify ${i + 1}: index-${live}.js cdn=${cdn} want=${deployVersion} maestro=${maestro}`);
  if (live === expected && maestro) {
    console.log('SUCCESS', url);
    process.exit(0);
  }
}
process.exit(1);
