import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';

export const secret = () => randomBytes(20).toString('hex');
export const owner = 'owner@example.test';

export async function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'fpms-test-'));
  const free = createServer();
  free.listen(0, '127.0.0.1');
  await once(free, 'listening');
  const { port } = free.address();
  await new Promise(resolve => free.close(resolve));
  let child;
  const password = secret();
  async function stop() {
    if (child && child.exitCode === null && !child.signalCode) {
      const exited = once(child, 'exit');
      child.kill();
      await exited;
    }
  }
  return {
    dir, port, password,
    async start(origin = 'https://college.example.test', first = true) {
      await stop();
      child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
        env: { ...process.env, DOTENV_CONFIG_PATH: join(dir, 'absent'), NODE_ENV: 'production',
          FPMS_ADMIN_EMAIL: owner, FPMS_ADMIN_PASSWORD: first ? password : '', GEMINI_API_KEY: '',
          HOST: '127.0.0.1', PORT: String(port), FPMS_ORIGIN: origin, FPMS_DATA_DIR: dir },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      let logs = '';
      child.stderr.on('data', b => { logs += b; });
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(Error('Startup timeout')), 15000);
        child.stdout.on('data', b => {
          if (String(b).includes('FPMS listening')) { clearTimeout(timeout); resolve(); }
        });
        child.once('exit', () => { clearTimeout(timeout); reject(Error(logs.slice(-800))); });
      });
    },
    stop,
    async close() { await stop(); rmSync(dir, { recursive: true, force: true }); },
  };
}
