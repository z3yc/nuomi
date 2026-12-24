// Development-only helper: evaluate JS in the running debug WebView2 via CDP.
// Start the app with WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS="--remote-debugging-port=9222".
// Usage: node scripts/cdp-eval.mjs "<expression>" [--settings] [--screenshot out.png] [--transparent]
import fs from 'node:fs';

const args = process.argv.slice(2);
const expression = args[0] ?? 'window.__NUOMI_PET__?.getSnapshot?.()';
const wantSettings = args.includes('--settings');
const screenshotIndex = args.indexOf('--screenshot');
const screenshotPath = screenshotIndex >= 0 ? args[screenshotIndex + 1] : null;
const transparent = args.includes('--transparent');
const port = Number(process.env.CDP_PORT ?? 9222);

const targets = await fetch(`http://127.0.0.1:${port}/json`).then(response => response.json());
const page = targets.find(target => {
  if (target.type !== 'page') return false;
  const isSettings = target.url.includes('settings.html');
  const isPet = target.url.includes('17810') || target.title.includes('糯米桌宠');
  return wantSettings ? isSettings : isPet && !isSettings;
});
if (!page) {
  console.error('No matching WebView2 page target:', targets.map(target => ({ type: target.type, url: target.url })));
  process.exit(2);
}

const socket = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
socket.addEventListener('message', event => {
  const message = JSON.parse(event.data);
  const entry = pending.get(message.id);
  if (!entry) return;
  pending.delete(message.id);
  if (message.error) entry.reject(new Error(JSON.stringify(message.error)));
  else entry.resolve(message.result);
});

function send(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });
}

await send('Runtime.enable');
const evaluation = await send('Runtime.evaluate', {
  expression,
  awaitPromise: true,
  returnByValue: true
});
if (evaluation.exceptionDetails) {
  console.error(JSON.stringify(evaluation.exceptionDetails, null, 2));
  socket.close();
  process.exit(1);
}
console.log(JSON.stringify(evaluation.result.value ?? evaluation.result.description ?? evaluation.result, null, 2));

if (screenshotPath) {
  if (transparent) {
    await send('Emulation.setDefaultBackgroundColorOverride', {
      color: { r: 0, g: 0, b: 0, a: 0 }
    });
  }
  const shot = await send('Page.captureScreenshot', { format: 'png', fromSurface: true });
  fs.writeFileSync(screenshotPath, Buffer.from(shot.data, 'base64'));
  console.error(`wrote ${screenshotPath}`);
}
socket.close();
