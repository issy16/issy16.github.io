#!/usr/bin/env node
// mindsea-mcp sign-in:  node dist/src/cli.js login [--email you@example.com]  |  logout  |  whoami
import { login, logout, makeClient, SESSION_FILE } from './auth.ts';

const [cmd, ...rest] = process.argv.slice(2);
const emailAt = rest.indexOf('--email');
const email = emailAt >= 0 ? rest[emailAt + 1] : undefined;

try {
  if (cmd === 'login') {
    const who = await login({ email });
    console.log(`Signed in as ${who}. Session saved to ${SESSION_FILE}.`);
  } else if (cmd === 'logout') {
    await logout();
    console.log('Signed out. Session file removed.');
  } else if (cmd === 'whoami') {
    const { data } = await makeClient().auth.getUser();
    console.log(data.user ? `Signed in as ${data.user.email || data.user.id}` : 'Not signed in. Run: npm run login');
  } else {
    console.log('Usage: mindsea-mcp-cli login [--email you@example.com] | logout | whoami');
    process.exitCode = 1;
  }
} catch (e) {
  console.error('Error:', e instanceof Error ? e.message : e);
  process.exitCode = 1;
}
process.exit();
