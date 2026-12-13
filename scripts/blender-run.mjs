// Runs Python files in Blender through the MCP-for-Blender addon socket (localhost:9876).
// Usage: node scripts/blender-run.mjs assets-src/blender/_common.py assets-src/blender/desk.py
import net from 'node:net';
import { readFileSync } from 'node:fs';
const code = process.argv.slice(2).map((f) => readFileSync(f, 'utf8')).join('\n\n');
const sock = net.connect(9876, '127.0.0.1', () => sock.write(JSON.stringify({ type: 'execute_code', params: { code } })));
let buf = '';
sock.on('data', (d) => {
  buf += d;
  try {
    const r = JSON.parse(buf);
    console.log(r.status, typeof r.result === 'string' ? r.result : JSON.stringify(r.result ?? r.message).slice(0, 4000));
    if (r.message) console.log(r.message);
    sock.end(); process.exit(r.status === 'success' ? 0 : 1);
  } catch { /* partial */ }
});
sock.on('error', (e) => { console.error('socket error', e.message); process.exit(1); });
setTimeout(() => { console.error('timeout'); process.exit(2); }, 300000);
