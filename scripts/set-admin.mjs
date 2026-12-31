/**
 * Grant or revoke the Firebase Auth `admin: true` custom claim for a user by email.
 *
 * Usage:
 *   GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json npx -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]
 */

import fs from 'node:fs';

const USAGE =
  'Usage: GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json npx -p firebase-admin node scripts/set-admin.mjs <email> [--revoke]';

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
    } else if (!email) {
      email = arg.trim();
    } else {
      console.error(`Error: Unexpected argument "${arg}".`);
      console.error(USAGE);
      process.exit(1);
    }
  }

  if (!email) {
    console.error('Error: Missing required <email> argument.');
    console.error(USAGE);
    process.exit(1);
  }

  return { email, revoke };
}

async function loadFirebaseAdmin() {
  try {
    const [appModule, authModule] = await Promise.all([
      import('firebase-admin/app'),
      import('firebase-admin/auth'),
    ]);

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
  if (!fs.existsSync(credentialsPath)) {
    console.error(`Error: GOOGLE_APPLICATION_CREDENTIALS file not found: ${credentialsPath}`);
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
  console.log(
    'Reminder: Please sign out and sign back in so Firebase issues a refreshed ID token carrying the updated claim.'
  );
}

main().catch((error) => {
  console.error('Error: Failed to update custom claims.');
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
