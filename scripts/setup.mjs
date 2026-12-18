import { existsSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { temporaryPassword, validEmail } from '../src/server/password.ts';

const email = process.argv[2]?.trim().toLowerCase();
const directory = process.env.FPMS_DATA_DIR || join(homedir(), '.fpms');
if (!validEmail(email)) throw Error('Use npm run setup -- your-college-email');
if (existsSync('.env') || existsSync(join(directory, 'fpms.json'))) {
  throw Error('Existing configuration or database found. Setup never resets an existing account.');
}
const password = temporaryPassword();
process.env.FPMS_DATA_DIR = directory;
process.env.FPMS_ADMIN_EMAIL = email;
process.env.FPMS_ADMIN_PASSWORD = password;
process.env.FPMS_CHANGE_AT_LOGIN = 'true';
await import('../src/server/db.ts');
writeFileSync('.env', 'FPMS_DATA_DIR="' + directory.replaceAll('\\', '/') + '"\n', { flag: 'wx', mode: 0o600 });
console.log('Administrator', email);
console.log('Temporary password (shown once)', password);
console.log('Run npm run dev and open http://127.0.0.1:3000/login. Change this password at first sign-in.');
