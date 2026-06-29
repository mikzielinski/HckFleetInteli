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
const swagger = await (await fetch('https://staging.uipath.com/mzpocevylrxu/studio_/backend/swagger/v1/swagger.json', {
  headers: { Authorization: `Bearer ${token}` },
})).json();

const names = Object.keys(swagger.components?.schemas || {}).filter((n) => /publish/i.test(n));
for (const n of names.slice(0, 30)) {
  console.log('\n===', n, '===');
  console.log(JSON.stringify(swagger.components.schemas[n], null, 2).slice(0, 1200));
}

const post = swagger.paths['/api/Publish/{projectId}']?.post;
console.log('\n=== requestBody ===');
console.log(JSON.stringify(post?.requestBody, null, 2));
