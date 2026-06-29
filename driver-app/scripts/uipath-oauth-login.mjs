#!/usr/bin/env node
/**
 * OAuth login dla Cloud Agenta (bez działającego localhost użytkownika).
 *
 * 1) npm run login:staging
 *    → wypisuje link do kliknięcia
 * 2) Po zalogowaniu przeglądarka pokaże błąd localhost — SKOPIUJ cały URL z paska adresu
 * 3) npm run login:complete -- "http://localhost:8104/oidc/login?code=..."
 */
import { createHash, randomBytes } from 'crypto';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(
  readFileSync(path.join(root, '.uipath/deploy-config.staging.json'), 'utf8'),
);

const CLIENT_ID = '36dea5b8-e8bb-423d-8e7b-c808df8f1c00';
const REDIRECT_URI = 'http://localhost:8104/oidc/login';
const AUTHORITY = (cfg.authority ?? 'https://staging.uipath.com/identity_').replace(/\/$/, '');
const BASE_URL = AUTHORITY.replace(/\/identity_$/, '');
const PENDING_PATH = path.join(root, '.uipath/oauth-pending.json');
const AUTH_PATH = path.join(root, '.uipath/.auth');

function b64url(buf) {
  return buf
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=/g, '');
}

function parseJwt(token) {
  const payload = token.split('.')[1];
  const json = Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString();
  return JSON.parse(json);
}

function saveAuth(data) {
  mkdirSync(path.dirname(AUTH_PATH), { recursive: true });
  const lines = Object.entries(data)
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${k}=${String(v).includes(' ') ? `"${v}"` : v}`);
  writeFileSync(AUTH_PATH, `${lines.join('\n')}\n`);
}

async function exchangeCode(code, verifier) {
  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: REDIRECT_URI,
    client_id: CLIENT_ID,
    code_verifier: verifier,
  });
  const res = await fetch(`${BASE_URL}/identity_/connect/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(
      `Token exchange failed: ${data.error ?? res.status} — ${data.error_description ?? JSON.stringify(data)}`,
    );
  }
  return data;
}

function startLogin() {
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash('sha256').update(verifier).digest());
  const state = b64url(randomBytes(32));

  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: 'openid profile offline_access',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state,
    acr_values: `tenantName:${cfg.organization}`,
  });

  const loginUrl = `${BASE_URL}/identity_/connect/authorize?${params}`;

  mkdirSync(path.dirname(PENDING_PATH), { recursive: true });
  writeFileSync(
    PENDING_PATH,
    JSON.stringify(
      { verifier, state, loginUrl, createdAt: new Date().toISOString() },
      null,
      2,
    ),
  );

  console.log('🔐 UiPath OAuth — Cloud Agent');
  console.log('');
  console.log('KROK 1 — kliknij link i zaloguj się:');
  console.log('');
  console.log(loginUrl);
  console.log('');
  console.log('KROK 2 — po logowaniu przeglądarka pokaże błąd localhost (to normalne).');
  console.log('Skopiuj CAŁY URL z paska adresu i wklej w czacie albo uruchom:');
  console.log('');
  console.log('  npm run login:complete -- "<wklejony-url>"');
  console.log('');
}

async function completeLogin(callbackInput) {
  if (!callbackInput) {
    console.error('Podaj callback URL jako argument.');
    process.exit(1);
  }

  let pending;
  try {
    pending = JSON.parse(readFileSync(PENDING_PATH, 'utf8'));
  } catch {
    console.error('Brak oauth-pending.json. Najpierw uruchom: npm run login:staging');
    process.exit(1);
  }

  const callbackUrl = callbackInput.startsWith('http')
    ? new URL(callbackInput)
    : new URL(REDIRECT_URI + (callbackInput.startsWith('?') ? callbackInput : `?${callbackInput}`));

  const code = callbackUrl.searchParams.get('code');
  const state = callbackUrl.searchParams.get('state');

  if (!code) {
    console.error('Brak parametru code w URL.');
    process.exit(1);
  }
  if (state !== pending.state) {
    console.error('State się nie zgadza — użyj linku z ostatniego npm run login:staging.');
    process.exit(1);
  }

  console.log('==> Wymiana code na token...');
  const tokens = await exchangeCode(code, pending.verifier);

  const accessToken = tokens.access_token;
  const refreshToken = tokens.refresh_token;
  const jwt = parseJwt(accessToken);
  const orgId =
    jwt.prtId || jwt.organizationId || jwt.prt_id || cfg.organizationId;

  saveAuth({
    UIPATH_ACCESS_TOKEN: accessToken,
    UIPATH_REFRESH_TOKEN: refreshToken,
    UIPATH_URL: BASE_URL,
    UIPATH_ORGANIZATION_ID: orgId,
    UIPATH_ORGANIZATION_NAME: cfg.organization,
    UIPATH_TENANT_NAME: cfg.tenant,
    UIPATH_TENANT_ID: cfg.tenantId,
  });

  try {
    unlinkSync(PENDING_PATH);
  } catch {
    /* ignore */
  }

  console.log('✅ Sesja zapisana w .uipath/.auth');
  console.log(`   Organization: ${cfg.organization}`);
  console.log(`   Tenant: ${cfg.tenant}`);
  const scopes = jwt.scope ?? jwt.scp ?? [];
  console.log(`   Scopes: ${Array.isArray(scopes) ? scopes.join(', ') : scopes}`);
}

const mode = process.argv[2] === 'complete' ? 'complete' : 'start';
const arg = process.argv.slice(mode === 'complete' ? 3 : 2).join(' ').trim();

if (mode === 'complete') {
  await completeLogin(arg);
} else {
  startLogin();
}
