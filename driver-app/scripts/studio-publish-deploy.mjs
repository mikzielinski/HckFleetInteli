#!/usr/bin/env node
/**
 * Publish coded web app via Studio Web multipart API, then deploy to route.
 * Usage: node scripts/studio-publish-deploy.mjs [version] [routingName]
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const appCfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/app.config.json'), 'utf8'));
const projectId = cfg.studioProjectId;
const ver = process.argv[2] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const routingName = process.argv[3] || cfg.routingName;
const orgId = cfg.organizationId;
const tenantId = cfg.tenantId;
const org = cfg.organization || 'mzpocevylrxu';
const studioSystem = appCfg.systemName;
const pkgTitle = appCfg.appName;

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
const studioBase = `https://staging.uipath.com/${org}/studio_/backend/api`;
const appsBase = `https://staging.uipath.com/${orgId}/apps_/default/api/v1/default/models`;
const publishUrl = `https://staging.uipath.com/${orgId}/${tenantId}/orchestrator_/odata/Processes/UiPath.Server.Configuration.OData.UploadPackage()`;
const feedId = tenantId;

const studioHeaders = {
  Authorization: `Bearer ${token}`,
  'x-uipath-tenantid': tenantId,
  'x-uipath-folderkey': cfg.folderKey,
};
const appsHeaders = {
  ...studioHeaders,
  'x-uipath-internal-tenantid': tenantId,
  'Content-Type': 'application/json',
};

console.log(`==> Studio publish ${pkgTitle} v${ver}`);
const form = new FormData();
form.append('feed.feedId', feedId);
form.append('feed.publishUrl', publishUrl);
form.append('version', ver);
form.append('tenantId', tenantId);
form.append('packageDescription', `Deploy ${ver} with Maestro`);

const pubRes = await fetch(`${studioBase}/Publish/${projectId}`, {
  method: 'POST',
  headers: studioHeaders,
  body: form,
});
const pubText = await pubRes.text();
console.log('Publish', pubRes.status, pubText.slice(0, 800));
if (!pubRes.ok) process.exit(1);

let publishResult;
try {
  publishResult = JSON.parse(pubText);
} catch {
  publishResult = {};
}

// Poll publish status if pending
for (let i = 0; i < 30; i++) {
  if (publishResult.status !== 'pending') break;
  await new Promise((r) => setTimeout(r, 3000));
  const st = await fetch(`${studioBase}/Publish/${projectId}`, { headers: studioHeaders });
  // fallback: check apps publish versions count
  const versions = await fetch(`${appsBase}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, {
    headers: appsHeaders,
  });
  const vlist = await versions.json();
  if (Array.isArray(vlist) && vlist[0]?.deployVersion > 19) {
    console.log('New deploy version detected:', vlist[0].deployVersion);
    break;
  }
  console.log(`poll ${i + 1}: publish status pending...`);
}

// Latest deploy version
const versionsRes = await fetch(`${appsBase}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, {
  headers: appsHeaders,
});
const versions = await versionsRes.json();
if (!Array.isArray(versions) || !versions.length) throw new Error('No publish versions after studio publish');
const deployVersion = versions[0].deployVersion;
console.log(`==> Latest deployV${deployVersion}`);

console.log(`==> Deploy /${routingName}/`);
const listUrl = `${appsBase}/deployed/apps?origin=uip&command=codedapp`;
const deployed = ((await (await fetch(listUrl, { headers: appsHeaders })).json()).value || []).find(
  (a) => a.routingName === routingName,
);

if (deployed) {
  console.log(`PATCH ${deployed.id} (${deployed.systemName} v${deployed.deployVersion} -> ${deployVersion})`);
  const patch = await fetch(`${appsBase}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
    method: 'PATCH',
    headers: appsHeaders,
    body: JSON.stringify({ title: pkgTitle, version: deployVersion }),
  });
  console.log('PATCH', patch.status, await patch.text());
} else {
  const dep = await fetch(`${appsBase}/${studioSystem}/publish/versions/${deployVersion}/deploy?origin=uip&command=codedapp`, {
    method: 'POST',
    headers: appsHeaders,
    body: JSON.stringify({ title: pkgTitle, routingName }),
  });
  console.log('POST deploy', dep.status, await dep.text());
}

const expected = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
const hostedUrl = cfg.hostedUrl.endsWith('/') ? cfg.hostedUrl : `${cfg.hostedUrl}/`;
for (let i = 0; i < 12; i++) {
  await new Promise((r) => setTimeout(r, 8000));
  const html = await (await fetch(hostedUrl, { cache: 'no-store' })).text();
  const live = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  const cdn = html.match(/cdn-base" content="[^"]+\/(\d+)"/)?.[1];
  const js = live ? await (await fetch(new URL(`assets/index-${live}.js`, hostedUrl).href)).text() : '';
  const maestro = js.includes('startMaestroReanalysis') && js.includes('5266330f');
  console.log(`verify ${i + 1}: index-${live}.js cdn=${cdn} want=${deployVersion} maestro=${maestro}`);
  if (live === expected && maestro) {
    console.log('SUCCESS', hostedUrl);
    process.exit(0);
  }
}
process.exit(1);
