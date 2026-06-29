#!/usr/bin/env node
/** Probe studio system publish versions and try creating new version */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const studioSystem = 'IDc160bae696824cedb5e4b6b75bb2465c';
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
const base = `https://staging.uipath.com/${cfg.organizationId}`;
const appsBase = `${base}/apps_/default/api/v1/default/models`;
const headers = {
  Authorization: `Bearer ${token}`,
  'x-uipath-internal-tenantid': cfg.tenantId,
  'x-uipath-folderkey': cfg.folderKey,
  'Content-Type': 'application/json',
};

// List studio publish versions
const versionsRes = await fetch(`${appsBase}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, { headers });
const versions = await versionsRes.json();
console.log('Studio publish versions count:', Array.isArray(versions) ? versions.length : versions);
if (Array.isArray(versions) && versions.length) {
  const latest = versions[0];
  console.log('Latest:', latest.deployVersion, latest.datePublished, latest.semVersion || latest.appVersion);
  // Check CDN bundle for Maestro in latest
  const cdnUrl = `https://mzpocevylrxu.staging.uipath.host/dpddriver/cdn/${latest.deployVersion}/assets/`;
  const htmlPath = path.join(root, 'dist/index.html');
  const expected = fs.readFileSync(htmlPath, 'utf8').match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
  console.log('Local build hash:', expected);
  for (const v of versions.slice(0, 5)) {
  const tryUrl = `https://mzpocevylrxu.staging.uipath.host/dpddriver/cdn/${v.deployVersion}/assets/index-${expected}.js`;
    const r = await fetch(tryUrl, { method: 'HEAD' });
    console.log(`  deployV${v.deployVersion}: index-${expected}.js HEAD=${r.status}`);
  }
}

// List deployed apps with dpddriver routing
const deployed = await (await fetch(`${appsBase}/deployed/apps?origin=uip&command=codedapp`, {
  headers: { Authorization: `Bearer ${token}`, 'x-uipath-internal-tenantid': cfg.tenantId },
})).json();
for (const a of deployed.value || []) {
  if ((a.routingName || '').includes('dpddriver')) {
    console.log('Deployed:', a.routingName, 'system=', a.systemName, 'deployV=', a.deployVersion, 'sem=', a.semVersion, 'folder=', a.deploymentFolder?.key);
  }
}

// Live hosting check
const live = await (await fetch(cfg.hostedUrl, { cache: 'no-store' })).text();
const liveHash = live.match(/index-([A-Za-z0-9_-]+)\.js/)?.[1];
const cdnVer = live.match(/cdn-base" content="[^"]+\/(\d+)"/)?.[1];
console.log('Live /dpddriver/:', `index-${liveHash}.js`, 'cdn deployV=', cdnVer);
if (liveHash) {
  const js = await (await fetch(new URL(`assets/index-${liveHash}.js`, cfg.hostedUrl).href)).text();
  console.log('Live Maestro:', js.includes('startMaestroReanalysis'), js.includes('5266330f'));
}

// Try POST publish version (common patterns)
const postBodies = [
  {},
  { publishNote: 'cli deploy' },
  { version: JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version },
];
for (const body of postBodies) {
  const r = await fetch(`${appsBase}/${studioSystem}/publish/versions?origin=uip&command=codedapp`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const t = await r.text();
  console.log(`POST publish/versions body=${JSON.stringify(body)} => ${r.status}`, t.slice(0, 300));
}
