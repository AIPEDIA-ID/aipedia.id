/**
 * CLI for member support operations (D7). Run through the Makefile targets:
 *
 *   make ops-member-grant   EMAIL=a@b.c GRANT=course/ai-for-beginners [EXPIRES=2026-12-31 | DAYS=30]
 *   make ops-member-revoke  EMAIL=a@b.c GRANT=course/ai-for-beginners
 *   make ops-member-extend  EMAIL=a@b.c GRANT=membership/pro DAYS=14
 *   make ops-member-status  EMAIL=a@b.c
 *
 * Requires DATABASE_URL in the environment (see .env.example).
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../db/schema';
import {
  extendEntitlement,
  getMemberStatus,
  grantEntitlement,
  revokeEntitlement,
  type MemberOpsDb,
} from './member-ops';

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(2);
}

function parseFlags(args: string[]): Record<string, string> {
  const flags: Record<string, string> = {};
  for (let i = 0; i < args.length; i += 2) {
    let key = args[i];
    if (!key.startsWith('--')) fail(`unexpected argument "${key}"`);
    key = key.slice(2);
    flags[key] = args[i + 1] ?? fail(`flag --${key} is missing a value`);
  }
  return flags;
}

function parseExpiry(flags: Record<string, string>): Date | null {
  if (flags.expires) {
    const date = new Date(flags.expires);
    if (Number.isNaN(date.getTime())) fail(`invalid --expires value "${flags.expires}"`);
    return date;
  }
  if (flags.days) {
    const days = Number(flags.days);
    if (!Number.isFinite(days) || days <= 0) fail(`invalid --days value "${flags.days}"`);
    return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  }
  return null; // perpetual
}

async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === '--help') {
    console.log('Usage: tsx ops/member-ops-cli.ts <grant|revoke|extend|status> --email <email> [--grant <grant>] [--expires <ISO> | --days <N>]');
    process.exit(command ? 2 : 0);
  }

  const url = process.env.DATABASE_URL;
  if (!url) fail('DATABASE_URL is not set');

  const client = postgres(url, { max: 1 });
  const db: MemberOpsDb = drizzle(client, { schema });

  try {
    const flags = parseFlags(args);
    const email = flags.email;
    if (!email) fail('--email is required');
    const grant = flags.grant;

    switch (command) {
      case 'grant': {
        if (!grant) fail('--grant is required');
        const result = await grantEntitlement(db, email, grant, parseExpiry(flags));
        if (!result.ok) fail(`${result.reason}`);
        console.log(result.message);
        break;
      }
      case 'revoke': {
        if (!grant) fail('--grant is required');
        const result = await revokeEntitlement(db, email, grant);
        if (!result.ok) fail(`${result.reason}`);
        console.log(result.message);
        break;
      }
      case 'extend': {
        if (!grant) fail('--grant is required');
        if (!flags.days) fail('--days is required');
        const result = await extendEntitlement(db, email, grant, Number(flags.days));
        if (!result.ok) fail(`${result.reason}`);
        console.log(result.message);
        break;
      }
      case 'status': {
        const status = await getMemberStatus(db, email);
        if (!status) fail('user_not_found');
        console.log(JSON.stringify(status, null, 2));
        break;
      }
      default:
        fail(`unknown command "${command}"`);
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
