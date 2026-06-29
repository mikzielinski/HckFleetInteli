#!/usr/bin/env node
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'));
const projectId = process.argv[2] || cfg.studioProjectId;
const ver = process.argv[3] || JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version;
const org = cfg.organization || 'mzpocevylrxu';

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
const base = `https://staging.uipath.com/${org}/studio_/backend/api`;
const headers = {
  Authorization: `Bearer ${token}`,
  'x-uipath-tenantid': cfg.tenantId,
  'x-uipath-folderkey': cfg.folderKey,
};

for (const url of [
  `${base}/resourcebuilder/solutions/v2/publish-location?folderKey=${cfg.folderKey}`,
  `${base}/resourcebuilder/solutions/publish-location?folderKey=${cfg.folderKey}`,
  `${base}/Project/${projectId}`,
]) {
  const r = await fetch(url, { headers });
  console.log('\nGET', url.replace(base, ''), '=>', r.status);
  console.log((await r.text()).slice(0, 1000));
}
