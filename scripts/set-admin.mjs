/**
 * Grant or revoke the Firebase Auth `admin: true` custom claim for a user by email.
 *
 * Usage (POSIX):
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json npx -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]
 *
 * Usage (PowerShell):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\path\to\serviceAccountKey.json"; npx --yes -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]
 *
 * Fallback (if npx cache resolution fails):
 *   npm --prefix /tmp/fb-admin install firebase-admin
 *   NODE_PATH=/tmp/fb-admin/node_modules GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json node scripts/set-admin.mjs <email> [--revoke]
 */

import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);

const USAGE =
  'Usage: GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json npx -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]';
const POWERSHELL_USAGE =
  'PowerShell: $env:GOOGLE_APPLICATION_CREDENTIALS="C:\\path\\to\\serviceAccountKey.json"; npx --yes -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]';
const FALLBACK_USAGE =
  'Fallback: npm --prefix /tmp/fb-admin install firebase-admin && NODE_PATH=/tmp/fb-admin/node_modules GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json node scripts/set-admin.mjs <email> [--revoke]';

function parseArgs(argv) {
  let email = null;
  let revoke = false;

  for (const arg of argv) {
    if (arg === '--revoke') {
      revoke = true;
    } else if (arg.startsWith('-')) {
      console.error(`Error: Unknown option "${arg}".`);
      console.error(USAGE);
      process.exit(1);
    } else if (email === null) {
      email = arg.trim();
    } else {
      console.error(`Error: Unexpected argument "${arg}".`);
      console.error(USAGE);
      process.exit(1);
    }
  }

  if (email === null || email === '') {
    console.error('Error: Missing required <email> argument.');
    console.error(USAGE);
    process.exit(1);
  }

  return { email, revoke };
}

function resolveFirebaseAdminSubpath(subpath) {
  const nodePathDirs = process.env.NODE_PATH
    ? process.env.NODE_PATH.split(path.delimiter).filter(Boolean)
    : [];
  const defaultPaths = require.resolve.paths(subpath) ?? [];
  const resolved = require.resolve(subpath, { paths: [...defaultPaths, ...nodePathDirs] });
  return pathToFileURL(resolved).href;
}

async function loadFirebaseAdmin() {
  try {
    const appUrl = resolveFirebaseAdminSubpath('firebase-admin/app');
    const authUrl = resolveFirebaseAdminSubpath('firebase-admin/auth');
    const [appModule, authModule] = await Promise.all([import(appUrl), import(authUrl)]);

    return {
      initializeApp: appModule.initializeApp,
      applicationDefault: appModule.applicationDefault,
      getApps: appModule.getApps,
      getAuth: authModule.getAuth,
    };
  } catch (error) {
    console.error('Error: Failed to import "firebase-admin".');
    console.error(
      'Run this script via npx so firebase-admin is provided without adding it to package.json:'
    );
    console.error(`  ${USAGE}`);
    console.error(`  ${POWERSHELL_USAGE}`);
    console.error(`  ${FALLBACK_USAGE}`);
    if (error instanceof Error && error.message) {
      console.error(`Details: ${error.message}`);
    }
    process.exit(1);
  }
}

async function main() {
  const { email, revoke } = parseArgs(process.argv.slice(2));

  const credentialsPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!credentialsPath) {
    console.error('Error: GOOGLE_APPLICATION_CREDENTIALS environment variable is not set.');
    console.error(USAGE);
    process.exit(1);
  }

  let isCredentialsFile = false;
  try {
    isCredentialsFile = fs.statSync(credentialsPath).isFile();
  } catch {
    isCredentialsFile = false;
  }
  if (!isCredentialsFile) {
    console.error(
      `Error: GOOGLE_APPLICATION_CREDENTIALS must point to an existing file: ${credentialsPath}`
    );
    console.error(USAGE);
    process.exit(1);
  }

  const { initializeApp, applicationDefault, getApps, getAuth } = await loadFirebaseAdmin();

  if (getApps().length === 0) {
    initializeApp({
      credential: applicationDefault(),
    });
  }

  const auth = getAuth();
  const user = await auth.getUserByEmail(email);

  if (!revoke && !user.emailVerified) {
    console.error(
      `Error: Refusing to grant admin: true to ${user.email ?? email} (uid: ${user.uid}) because emailVerified is false.`
    );
    console.error(
      'Only verified email accounts should be granted admin privileges. Verify the email in Firebase Console first.'
    );
    process.exit(1);
  }

  const existingClaims = user.customClaims ? { ...user.customClaims } : {};

  let nextClaims;
  if (revoke) {
    delete existingClaims.admin;
    nextClaims = Object.keys(existingClaims).length > 0 ? existingClaims : null;
  } else {
    nextClaims = { ...existingClaims, admin: true };
  }

  await auth.setCustomUserClaims(user.uid, nextClaims);

  const actionLabel = revoke ? 'Revoked admin claim from' : 'Granted admin: true claim to';
  console.log(`${actionLabel} ${user.email ?? email} (uid: ${user.uid}).`);
  console.log(
    `Updated custom claims: ${nextClaims ? JSON.stringify(nextClaims) : 'null (none)'}`
  );
  if (revoke) {
    console.log(
      'Note: Existing ID tokens remain valid for up to 1 hour until refreshed or expired. Sign out and sign back in to refresh the session immediately.'
    );
  } else {
    console.log(
      'Reminder: Please sign out and sign back in so Firebase issues a refreshed ID token carrying the updated claim.'
    );
  }
}

main().catch((error) => {
  console.error('Error: Failed to update custom claims.');
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
