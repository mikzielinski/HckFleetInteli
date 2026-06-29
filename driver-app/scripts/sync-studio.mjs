#!/usr/bin/env node
/**
 * Sync local code with Studio Web (Keep in sync panel).
 * Usage: node scripts/sync-studio.mjs push|pull
 */
import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const action = process.argv[2];
if (action !== 'push' && action !== 'pull') {
  console.error('Użycie: node scripts/sync-studio.mjs <push|pull>');
  process.exit(1);
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(
  readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'),
);
const projectId =
  process.env.UIPATH_PROJECT_ID || cfg.studioProjectId || cfg.projectId;

if (!projectId) {
  console.error('Brak studioProjectId w deploy-config.staging.json lub UIPATH_PROJECT_ID w .env');
  process.exit(1);
}

if (action === 'push') {
  console.log('==> Build przed push');
  const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const args =
  action === 'push'
    ? ['codedapp', 'push', '--project-id', projectId, '--build-dir', 'dist']
    : ['codedapp', 'pull', '--project-id', projectId, '--overwrite'];

console.log(`==> uip ${args.join(' ')}`);
const result = spawnSync('npx', ['uip', ...args], { cwd: root, stdio: 'inherit' });
process.exit(result.status ?? 1);
