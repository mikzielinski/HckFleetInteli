#!/usr/bin/env node
/**
 * Deploy Driver App via Studio system (IDc160bae) publish versions — bypasses Orchestrator feed.
 * Usage: node scripts/deploy-studio-version.mjs [routingName] [folderKey]
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const routingName = process.argv[2] || cfg.routingName;
const folderKey = process.argv[3] || cfg.folderKey;
const studioSystem = 'IDc160bae696824cedb5e4b6b75bb2465c';
const pkgTitle = cfg.packageName;

const auth = Object.fromEntries(
  fs.readFileSync(path.join(os.homedir(), '.uipath', '.auth'), 'utf8')
    .split(/\r?\n/)
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);

function headers(token) {
  return {
    Authorization: `Bearer ${token}`,
    'x-uipath-internal-tenantid': cfg.tenantId,
    'x-uipath-folderkey': folderKey,
    'Content-Type': 'application/json',
  };
}

const base = `https://staging.uipath.com/${cfg.organizationId}/apps_/default/api/v1/default/models`;
const token = auth.UIPATH_ACCESS_TOKEN;

const versionsRes = await fetch(`${base}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, {
  headers: headers(token),
});
const versions = await versionsRes.json();
if (!Array.isArray(versions) || versions.length === 0) throw new Error('No publish versions for studio system');
const latest = versions[0];
const deployVersion = latest.deployVersion;
console.log(`Latest studio publish: deployV${deployVersion} (${latest.datePublished})`);

const listUrl = `${base}/deployed/apps?origin=uip&command=codedapp`;
const listHeaders = { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId };
let deployed = ((await (await fetch(listUrl, { headers: listHeaders })).json()).value || []).find(
  (a) => a.routingName === routingName,
);

if (deployed) {
  console.log(`PATCH existing /${routingName}/ id=${deployed.id} -> deployV${deployVersion}`);
  const patch = await fetch(`${base}/deployed/apps/${deployed.id}?origin=uip&command=codedapp`, {
    method: 'PATCH',
    headers: headers(token),
    body: JSON.stringify({ title: pkgTitle, version: deployVersion }),
  });
  console.log('PATCH', patch.status, await patch.text());
} else {
  console.log(`POST new deploy /${routingName}/ deployV${deployVersion}`);
  const dep = await fetch(
    `${base}/${studioSystem}/publish/versions/${deployVersion}/deploy?origin=uip&command=codedapp`,
    {
      method: 'POST',
      headers: headers(token),
      body: JSON.stringify({ title: pkgTitle, routingName }),
    },
  );
  console.log('POST', dep.status, await dep.text());
}

const expected = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
const url = cfg.hostedUrl.endsWith('/') ? cfg.hostedUrl : `${cfg.hostedUrl}/`;
for (let i = 0; i < 10; i++) {
  await new Promise((r) => setTimeout(r, 8000));
  const html = await (await fetch(url, { cache: 'no-store' })).text();
  const live = html.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  const cdn = html.match(/cdn-base" content="[^"]+\/(\d+)"/)?.[1];
  const js = live ? await (await fetch(new URL(`assets/index-${live}.js`, url).href, { cache: 'no-store' })).text() : '';
  const maestro = js.includes('startMaestroReanalysis') && js.includes('5266330f');
  console.log(`verify ${i + 1}: index-${live}.js cdn=${cdn} want=${deployVersion} maestro=${maestro}`);
  if (live === expected && maestro) {
    console.log('SUCCESS', url);
    process.exit(0);
  }
}
process.exit(1);
