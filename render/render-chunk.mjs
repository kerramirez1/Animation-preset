#!/usr/bin/env node
// Headless proof-frame + playback verification for a built Three.js episode player.
//
// Usage:
//   node proof.mjs <diagnosticHtmlPath> <outDir> <t1,t2,...>
//   node proof.mjs .../Episode-LighthouseTrap/diagnostic.html ./out 1,9,23.2,36,45.8,62
//   node proof.mjs .../diagnostic.html ./out        (default beat times below)
//
// No puppeteer/playwright: spawns Chrome headless and speaks CDP over the
// global WebSocket (Node 24). Prints exactly one JSON object to stdout;
// progress/diagnostics go to stderr. Exit 0 only if every requested frame was
// captured non-blank, playback advanced the seek bar, and the canvas changed.
//
// Player contract assumed (per task): canvas#view, input#seek (max=duration,
// setting .value + dispatching 'input' renders that time), button#play,
// select#format with option '540,960' (change resizes canvas),
// button#audio + input#sounds (file), p#status. voice.mp3 beside the html
// is loaded into #sounds before playback; if the diagnostic html was built
// elsewhere, the episode's own voice.mp3 (relative to this script) is used.

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Default proof times: one frame inside each voice-over beat of The
// Lighthouse Trap (65.15 s), including the underwater dip at 45.8 and the
// blueprint instants 23.2 / 31 / 36.
const DEFAULT_TIMES = [1.5, 5, 9, 13, 16, 19.8, 23.2, 26, 31, 33.5, 36, 40.5, 45.8, 48.5, 53, 58, 62.5];
// Episode voice-over, used when no voice.mp3 sits beside the diagnostic html.
const EPISODE_VOICE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../Animation-Workflow-Preset/Animation-Studio-V2/Episode-LighthouseTrap/voice.mp3',
);
const CHROME = process.env.CHROME_BIN || 'google-chrome';
const OVERALL_TIMEOUT_MS = Number(process.env.PROOF_TIMEOUT_MS || 3_000_000);
const READY_TIMEOUT_MS = 180_000;
const CDP_TIMEOUT_MS = 30_000;
// One show() render under SwiftShader can block the page main thread for
// tens of seconds. Evaluates sent meanwhile queue behind it in the page, so
// they need a timeout far longer than the render, not a short one.
const EVAL_TIMEOUT_MS = 240_000;
const EXTRA_CHROME_FLAGS = (process.env.PROOF_CHROME_FLAGS || '').split(/\s+/).filter(Boolean);

const startedAt = Date.now();
const log = (...args) =>
  console.error(`[proof +${((Date.now() - startedAt) / 1000).toFixed(1)}s]`, ...args);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- CDP client
class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map(); // method -> Set<fn(params, sessionId)>
    ws.addEventListener('message', (ev) => {
      let msg;
      try { msg = JSON.parse(String(ev.data)); } catch { return; }
      if (msg.id != null) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(`${p.method}: ${msg.error.message || JSON.stringify(msg.error)}`));
        else p.resolve(msg.result || {});
      } else if (msg.method) {
        for (const fn of this.listeners.get(msg.method) || []) {
          try { fn(msg.params || {}, msg.sessionId); } catch { /* listener bugs must not kill CDP */ }
        }
      }
    });
    const drop = (why) => {
      for (const p of this.pending.values()) {
        clearTimeout(p.timer);
        p.reject(new Error(`CDP connection closed (${why}) while awaiting ${p.method}`));
      }
      this.pending.clear();
    };
    ws.addEventListener('close', () => drop('close'));
    ws.addEventListener('error', () => drop('error'));
  }

  on(method, fn) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(fn);
  }

  send(method, params = {}, sessionId = undefined, timeoutMs = CDP_TIMEOUT_MS) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`${method}: timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer, method });
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      try {
        this.ws.send(JSON.stringify(payload));
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(id);
        reject(err);
      }
    });
  }

  close() {
    try { this.ws.close(); } catch { /* already gone */ }
  }
}

function connectWs(url, timeoutMs = 20_000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const timer = setTimeout(() => {
      try { ws.close(); } catch { /* noop */ }
      reject(new Error(`timed out connecting to DevTools WebSocket ${url}`));
    }, timeoutMs);
    ws.addEventListener('open', () => { clearTimeout(timer); resolve(ws); }, { once: true });
    ws.addEventListener('error', (e) => {
      clearTimeout(timer);
      reject(new Error(`DevTools WebSocket error: ${e.message || 'unknown'}`));
    }, { once: true });
  });
}

// ------------------------------------------------------------------- Chrome
async function launchChrome(userDataDir) {
  const args = [
    '--headless=new',
    '--remote-debugging-port=0', // OS picks a port; real ws URL comes from stderr
    `--user-data-dir=${userDataDir}`,
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--window-size=620,1180',
    '--hide-scrollbars',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
    // Software WebGL for headless: ANGLE on SwiftShader.
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-extensions',
    '--no-first-run',
    '--no-default-browser-check',
    ...EXTRA_CHROME_FLAGS, // e.g. PROOF_CHROME_FLAGS='--use-angle=gl-egl' to try another GL backend
    'about:blank',
  ];
  const chrome = spawn(CHROME, args, { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderrTail = '';
  const wsUrl = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Chrome did not announce DevTools within 30s. stderr tail:\n${stderrTail.slice(-2000)}`));
    }, 30_000);
    chrome.stderr.setEncoding('utf8');
    chrome.stderr.on('data', (chunk) => {
      stderrTail = (stderrTail + chunk).slice(-8000);
      const m = stderrTail.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) { clearTimeout(timer); resolve(m[1]); }
    });
    chrome.on('error', (err) => { clearTimeout(timer); reject(new Error(`failed to spawn Chrome (${CHROME}): ${err.message}`)); });
    chrome.on('exit', (code, signal) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (code=${code} signal=${signal}). stderr tail:\n${stderrTail.slice(-2000)}`));
    });
  });
  // Keep draining stderr so Chrome never blocks on a full pipe.
  chrome.stderr.removeAllListeners('data');
  chrome.stderr.on('data', (chunk) => { stderrTail = (stderrTail + chunk).slice(-8000); });
  chrome.stdout.resume();
  return { chrome, wsUrl, stderrTail: () => stderrTail };
}

async function stopChrome(chrome, cdp) {
  if (cdp) {
    try { await cdp.send('Browser.close', {}, undefined, 3_000); } catch { /* fall through to signals */ }
    cdp.close();
  }
  if (chrome.exitCode != null || chrome.signalCode != null) return;
  const exited = new Promise((r) => chrome.once('exit', r));
  chrome.kill('SIGTERM');
  if (await Promise.race([exited.then(() => true), sleep(3_000).then(() => false)])) return;
  chrome.kill('SIGKILL');
  await Promise.race([exited, sleep(3_000)]);
}

// --------------------------------------------------------------------- main
async function main() {
  const [chunkArg, outArg] = process.argv.slice(2);
  if (chunkArg == null || !outArg) { console.error('Usage: node render-chunk.mjs <chunk 0-19> <outDir>'); return 2; }
  const CHUNK = Number(chunkArg), FPS = Number(process.env.FPS || 30);
  const DURATION = Number(process.env.DURATION || 65.15), CHUNKS = Number(process.env.CHUNKS || 20);
  const TOTAL = Math.ceil(DURATION * FPS), PER = Math.ceil(TOTAL / CHUNKS);
  const START = CHUNK * PER, END = Math.min(TOTAL, START + PER);
  const indexHtml = path.resolve(path.dirname(fileURLToPath(import.meta.url)),
    '../Animation-Studio-V2/Episode-LighthouseTrap/diagnostic.html');
  console.error(`[render] chunk ${CHUNK}/${CHUNKS} frames ${START}..${END-1} (${END-START})`);
  const outDir = path.resolve(outArg);
  if (!existsSync(indexHtml)) throw new Error(`diagnostic html not found: ${indexHtml}`);
  if (CHROME.includes('/') && !existsSync(CHROME)) throw new Error(`Chrome binary not found: ${CHROME}`);

  const times = Array.from({length: END-START}, (_,k)=>(START+k)/FPS);
  await fs.mkdir(outDir, { recursive: true });

  // Prefer voice.mp3 beside the diagnostic html; fall back to the
  // episode's own voice.mp3 so a diagnostic built into another folder
  // still gets its narration loaded.
  const besideVoice = path.join(path.dirname(indexHtml), 'voice.mp3');
  const voicePath = existsSync(besideVoice) ? besideVoice : EPISODE_VOICE;
  const result = {
    ok: false,
    indexHtml,
    outDir,
    times,
    frames: [],
    frameDetails: [],
    uiFrame: null,
    duration: null,
    canvas: null,
    statusText: null,
    finalStatusText: null,
    audio: { present: existsSync(voicePath), path: existsSync(voicePath) ? voicePath : null, statusAfterLoad: null, missingAudio: null },
    playback: { seekSamples: [], seekSampleDetails: [], advanced: null, canvasChanged: false, canvasHashes: [], screenshotHashes: [] },
    consoleErrors: [],
    failures: [],
  };

  const userDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'proof-chrome-'));
  let chrome = null;
  let cdp = null;
  let watchdog = null;
  try {
    watchdog = setTimeout(() => {
      console.error(`[proof] overall timeout ${OVERALL_TIMEOUT_MS}ms exceeded; killing Chrome`);
      if (chrome) chrome.kill('SIGKILL');
      // Give the rejection paths a moment, then force-exit nonzero.
      setTimeout(() => process.exit(1), 1_000).unref();
    }, OVERALL_TIMEOUT_MS);
    watchdog.unref();

    const launched = await launchChrome(userDataDir);
    chrome = launched.chrome;
    log('chrome up:', launched.wsUrl);
    cdp = new Cdp(await connectWs(launched.wsUrl));

    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params, timeoutMs) => cdp.send(method, params, sessionId, timeoutMs);

    cdp.on('Runtime.consoleAPICalled', (p) => {
      if (p.type !== 'error' && p.type !== 'assert') return;
      const text = (p.args || [])
        .map((a) => (a.value != null ? String(a.value) : a.description || a.type || ''))
        .join(' ');
      result.consoleErrors.push(`console.${p.type}: ${text}`.trim());
    });
    cdp.on('Runtime.exceptionThrown', (p) => {
      const d = p.exceptionDetails || {};
      const text = d.exception?.description || d.text || 'unknown exception';
      result.consoleErrors.push(`exception: ${String(text).split('\n')[0]}`);
    });
    cdp.on('Log.entryAdded', (p) => {
      const e = p.entry || {};
      if (e.level !== 'error') return;
      if (String(e.url || '').includes('favicon')) return; // benign on file://
      result.consoleErrors.push(`log: ${e.text || ''}${e.url ? ` (${e.url})` : ''}`.trim());
    });
    cdp.on('Page.javascriptDialogOpening', (_p, sid) => {
      cdp.send('Page.handleJavaScriptDialog', { accept: true }, sid || sessionId).catch(() => {});
    });

    await send('Page.enable');
    await send('Runtime.enable');
    await send('DOM.enable');
    try { await send('Log.enable'); } catch { /* optional */ }
    await send('Emulation.setDeviceMetricsOverride', {
      width: 620, height: 1180, deviceScaleFactor: 1, mobile: false,
    });
    try { await send('Page.bringToFront'); } catch { /* headless: best effort */ }

    const evaluate = async (expression, timeoutMs = EVAL_TIMEOUT_MS) => {
      const r = await send('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true,
      }, timeoutMs);
      if (r.exceptionDetails) {
        const d = r.exceptionDetails;
        throw new Error(`evaluate failed: ${d.exception?.description || d.text || 'unknown'}\n  expr: ${expression.slice(0, 200)}`);
      }
      return r.result?.value;
    };

    const fileUrl = pathToFileURL(indexHtml).href;
    log('navigating', fileUrl);
    const nav = await send('Page.navigate', { url: fileUrl });
    if (nav.errorText) throw new Error(`navigation failed: ${nav.errorText}`);

    // Wait until the player says it is ready: status no longer "Loading"
    // and the seek bar knows the duration.
    const readState = () => evaluate(`(() => {
      const seek = document.querySelector('#seek');
      const status = document.querySelector('#status');
      const view = document.querySelector('#view');
      return {
        readyState: document.readyState,
        status: status ? status.textContent.trim() : null,
        seekMax: seek ? Number(seek.max) : null,
        seekValue: seek ? Number(seek.value) : null,
        canvasWidth: view ? view.width : null,
        canvasHeight: view ? view.height : null,
      };
    })()`);
    let state = null;
    const readyDeadline = Date.now() + READY_TIMEOUT_MS;
    for (;;) {
      try { state = await readState(); } catch { state = null; /* mid-navigation */ }
      if (state && state.status != null && !/loading/i.test(state.status) && state.seekMax > 10) break;
      if (Date.now() > readyDeadline) {
        throw new Error(`player not ready within ${READY_TIMEOUT_MS}ms; last state: ${JSON.stringify(state)}`);
      }
      await sleep(250);
    }
    result.duration = state.seekMax;
    result.statusText = state.status;
    log(`ready: duration=${state.seekMax}s status=${JSON.stringify(state.status)}`);
    const beyond = times.filter((t) => t > state.seekMax + 0.01);
    if (beyond.length) {
      result.failures.push(`requested times beyond duration ${state.seekMax}s: ${beyond.join(',')}`);
    }

    // ------------------------------------------------------------ audio
    if (result.audio.present) {
      // Count file-input events first: DOM.setFileInputFiles may or may not
      // fire 'change' itself depending on Chrome build; only dispatch
      // manually if it didn't, so the player never loads the file twice.
      await evaluate(`(() => {
        const input = document.querySelector('#sounds');
        window.__proofAudioEvents = 0;
        if (input) for (const t of ['input', 'change']) {
          input.addEventListener(t, () => { window.__proofAudioEvents++; });
        }
        return !!input;
      })()`);
      const { root } = await send('DOM.getDocument', { depth: 1 });
      const { nodeId } = await send('DOM.querySelector', { nodeId: root.nodeId, selector: '#sounds' });
      if (!nodeId) throw new Error('#sounds file input not found');
      await send('DOM.setFileInputFiles', { files: [voicePath], nodeId });
      await sleep(600);
      const fired = await evaluate('window.__proofAudioEvents || 0');
      if (!fired) {
        await evaluate(`(() => {
          const input = document.querySelector('#sounds');
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
          return input.files ? input.files.length : 0;
        })()`);
      }
      // Give the player time to decode; keep waiting while it complains
      // about missing audio, up to a bound.
      const audioDeadline = Date.now() + 10_000;
      for (;;) {
        await sleep(700);
        state = await readState();
        if (!/missing audio/i.test(state.status || '') || Date.now() > audioDeadline) break;
      }
      result.audio.statusAfterLoad = state.status;
      result.audio.missingAudio = /missing audio/i.test(state.status || '');
      result.statusText = state.status;
      if (state.seekMax > 10) result.duration = state.seekMax;
      log(`audio loaded via #sounds; status=${JSON.stringify(state.status)}`);
      if (result.audio.missingAudio) {
        result.failures.push(`status still reports missing audio after loading ${voicePath}: ${JSON.stringify(state.status)}`);
      }
    } else {
      log(`no voice.mp3 beside the html or at ${EPISODE_VOICE}; skipping audio load`);
    }

    // ----------------------------------------------------------- format
    // The player applies the selected format at boot, and its onchange runs
    // an async task that resizes AND re-renders the current frame. So only
    // dispatch 'change' when the value actually differs; re-dispatching the
    // already-active 540,960 would just burn one slow software-GL render.
    const formatState = await evaluate(`(() => {
      const format = document.querySelector('#format');
      const view = document.querySelector('#view');
      if (!format) return { error: 'no #format' };
      const has = [...format.options].some((o) => o.value === '540,960');
      if (!has) return { error: 'no 540,960 option', options: [...format.options].map((o) => o.value) };
      const changed = format.value !== '540,960';
      if (changed) {
        format.value = '540,960';
        format.dispatchEvent(new Event('change', { bubbles: true }));
      }
      return { changed, value: format.value, canvasWidth: view?.width, canvasHeight: view?.height };
    })()`);
    if (formatState?.error) throw new Error(`format select: ${formatState.error} ${JSON.stringify(formatState.options || '')}`);
    // Wait for the resize task (if any) to finish: canvas at target size and
    // status no longer the task's "Loading…". Each poll queues behind any
    // in-progress render instead of timing out on it.
    const formatDeadline = Date.now() + 240_000;
    for (;;) {
      state = await readState();
      const sized = state.canvasWidth === 540 && state.canvasHeight === 960;
      if (sized && !/loading/i.test(state.status || '')) break;
      if (Date.now() > formatDeadline) {
        throw new Error(`format 540,960 not applied within 240s; last state: ${JSON.stringify(state)}`);
      }
      await sleep(500);
    }
    result.canvas = { width: state.canvasWidth, height: state.canvasHeight, format: '540,960' };
    log(`format=540,960 (changed=${formatState.changed}) canvas=${state.canvasWidth}x${state.canvasHeight}`);

    // ----------------------------------------------------------- frames
    const seekTo = (t) => evaluate(`(() => {
      const seek = document.querySelector('#seek');
      const view = document.querySelector('#view');
      seek.value = String(${JSON.stringify(t)});
      seek.dispatchEvent(new Event('input', { bubbles: true }));
      // 'change' right after 'input' is what releasing a real drag does:
      // the player settles immediately at full size with ONE render, instead
      // of a preview-size render plus a full-size settle render ~180ms later
      // (each render is many seconds under software GL). Harmless if a
      // player has no change handler: the input path still renders.
      seek.dispatchEvent(new Event('change', { bubbles: true }));
      if (view) view.scrollIntoView({ block: 'start' });
      return { seekValue: Number(seek.value), seekMax: Number(seek.max),
               status: document.querySelector('#status')?.textContent.trim() ?? null };
    })()`);
    const canvasRect = () => evaluate(`(() => {
      const view = document.querySelector('#view');
      const r = view.getBoundingClientRect();
      return { x: r.x, y: r.y, width: r.width, height: r.height,
               devicePixelRatio: window.devicePixelRatio || 1,
               canvasWidth: view.width, canvasHeight: view.height };
    })()`);
    const captureCanvasPng = async () => {
      const rect = await canvasRect();
      if (!(rect.width > 10 && rect.height > 10)) {
        throw new Error(`canvas bounding rect too small: ${JSON.stringify(rect)}`);
      }
      const shot = await send('Page.captureScreenshot', {
        format: 'png',
        fromSurface: true,
        captureBeyondViewport: false,
        clip: {
          x: rect.x, y: rect.y, width: rect.width, height: rect.height,
          scale: rect.devicePixelRatio,
        },
      }, 180_000);
      return { buffer: Buffer.from(shot.data, 'base64'), rect };
    };

    // The player's seek handler defers the render (rAF at preview size, then
    // a ~180ms settle timer re-renders full size), and show() updates
    // #readout only after rendering. So: dispatch input, wait past the
    // settle timer, then wait in-page until the readout shows the target
    // time. That evaluate queues behind a slow render instead of racing it.
    const waitReadout = (t) => evaluate(`(async () => {
      const want = ${JSON.stringify(Math.min(t, result.duration ?? t))};
      const deadline = Date.now() + 210_000;
      for (;;) {
        const text = document.querySelector('#readout')?.textContent.trim() || '';
        const shown = Number.parseFloat(text);
        if (Number.isFinite(shown) && Math.abs(shown - want) <= 0.02) return text;
        if (Date.now() > deadline) return 'TIMEOUT last=' + text;
        await new Promise((r) => setTimeout(r, 100));
      }
    })()`);
    for (const [i, t] of times.entries()) {
      const sought = await seekTo(t);
      await sleep(120);
      const readout = await waitReadout(t);
      if (String(readout).startsWith('TIMEOUT')) {
        throw new Error(`seek to t=${t} never rendered (${readout})`);
      }
      const { buffer, rect } = await captureCanvasPng();
      const file = path.join(outDir, String(i).padStart(4,'0') + '.png');
      await fs.writeFile(file, buffer);
      result.frames.push(file);
      result.frameDetails.push({
        time: t, path: file, bytes: buffer.length,
        seekValue: sought.seekValue, rect,
      });
      log(`frame t=${t} seek=${sought.seekValue} -> ${file} (${buffer.length} bytes)`);
      if (buffer.length < 4_000) {
        result.failures.push(`frame t=${t} looks blank (${buffer.length} bytes): ${file}`);
      }
      if (false) {
        // Full-page shot at the first frame for UI sanity.
        const ui = await send('Page.captureScreenshot', {
          format: 'png', fromSurface: true, captureBeyondViewport: true,
        }, 180_000);
        const uiFile = path.join(outDir, 'ui.png');
        const uiBuffer = Buffer.from(ui.data, 'base64');
        await fs.writeFile(uiFile, uiBuffer);
        result.uiFrame = uiFile;
        log(`ui frame -> ${uiFile} (${uiBuffer.length} bytes)`);
      }
    }

    result.ok = result.failures.length === 0;
    console.log(JSON.stringify(result, null, 2));
    return result.ok ? 0 : 1;
  } catch (err) {
    result.failures.push(String(err?.message || err));
    result.error = String(err?.message || err);
    console.log(JSON.stringify(result, null, 2));
    console.error('[proof] FAILED:', err?.stack || err);
    return 1;
  } finally {
    if (watchdog) clearTimeout(watchdog);
    if (chrome) await stopChrome(chrome, cdp);
    else if (cdp) cdp.close();
    await fs.rm(userDataDir, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}

try {
  process.exitCode = await main();
} catch (err) {
  // Argument/setup failures before the run proper still get one JSON object.
  console.log(JSON.stringify({ ok: false, error: String(err?.message || err), frames: [], consoleErrors: [] }, null, 2));
  console.error('[proof] FAILED:', err?.stack || err);
  process.exitCode = 1;
}
