/**
 * Records the two in-game clips for the submission video, with sound, into docs/video/:
 *   trailer.mp4         the game trailer (minute one of the video; trailerReel.ts)
 *   opening.mp4         the opening scene (Start the Investigation)
 *   technical-demo.mp4  the Technical Demo
 *
 *   npm run capture:demo                      # against the deployed site
 *   CAPTURE_URL=http://localhost:8080 npm run capture:demo
 *   CAPTURE_ONLY=trailer npm run capture:demo # one clip (trailer, opening or technical-demo)
 *
 * Uses desktop Edge at 1920x1080 (on Windows, Playwright's Chrome can come up without a GPU; CAPTURE_CHANNEL=chrome to try it). Playwright's video has no sound, so the game's audio is tapped where it
 * reaches the speakers and recorded in the page, then ffmpeg joins the two. Run `npm run voices` first so every line
 * plays in its recorded Inworld voice; lines that are not recorded fall back to the browser's voice, which is not captured.
 */
import { createRequire } from 'node:module';
import { delimiter, join } from 'node:path';
import { mkdirSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

function loadPlaywright() {
  // `npx -p playwright-core` puts the package's .bin on PATH; resolve the package from there.
  for (const dir of (process.env.PATH ?? '').split(delimiter).filter(d => /node_modules[\\/]\.bin$/.test(d))) {
    try { return createRequire(join(dir, '..', 'noop.js'))('playwright-core'); } catch { /* next */ }
  }
  return createRequire(import.meta.url)('playwright-core');
}
const { chromium } = loadPlaywright();

const URL = process.env.CAPTURE_URL ?? 'https://pixel-perfect-replay-40349.lovable.app';
const OUT = join(process.cwd(), 'docs', 'video');
const CLIPS = [
  { name: 'trailer', button: /^Trailer$/, query: '?reel=trailer' },
  { name: 'opening', button: /Start the Investigation|Continue the Investigation/ },
  { name: 'technical-demo', button: /Technical Demo/ },
].filter(c => !process.env.CAPTURE_ONLY || c.name === process.env.CAPTURE_ONLY);

/** In the page before the game loads: copy everything sent to the speakers into a MediaRecorder. */
const AUDIO_TAP = () => {
  const connect = AudioNode.prototype.connect;
  const taps = new WeakMap();
  const cap = { chunks: [], stream: null, rec: null };
  window.__capture = cap;
  AudioNode.prototype.connect = function (dest, ...rest) {
    const result = connect.call(this, dest, ...rest);
    try {
      if (dest instanceof AudioDestinationNode) {
        let tap = taps.get(this.context);
        if (!tap) { tap = this.context.createMediaStreamDestination(); taps.set(this.context, tap); cap.stream = tap.stream; }
        connect.call(this, tap);
      }
    } catch { /* never break the game's audio */ }
    return result;
  };
  window.__captureStart = () => {
    if (!cap.stream) return false;
    cap.rec = new MediaRecorder(cap.stream, { mimeType: 'audio/webm;codecs=opus' });
    cap.rec.ondataavailable = e => { if (e.data.size) cap.chunks.push(e.data); };
    cap.rec.start(1000); return true;
  };
  window.__captureStop = () => new Promise(resolve => {
    if (!cap.rec) return resolve('');
    cap.rec.onstop = async () => {
      const bytes = new Uint8Array(await new Blob(cap.chunks, { type: 'audio/webm' }).arrayBuffer());
      let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      resolve(btoa(s));
    };
    cap.rec.stop();
  });
};

async function record(clip) {
  const browser = await chromium.launch({
    headless: false, channel: process.env.CAPTURE_CHANNEL ?? 'msedge',
    args: ['--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--window-size=1920,1080', '--hide-scrollbars'],
  });
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, recordVideo: { dir: OUT, size: { width: 1920, height: 1080 } }, permissions: ['microphone'] });
  const t0 = Date.now();
  await context.addInitScript(() => { try { localStorage.setItem('last-inquest-settings', JSON.stringify({ micChecked: true, muted: false })); localStorage.removeItem('occultic-noir-v3'); } catch { /* private mode */ } });
  await context.addInitScript(AUDIO_TAP);
  const page = await context.newPage();
  page.on('console', m => { if (m.type() === 'error') console.log('page error:', m.text().slice(0, 200)); });
  await page.goto(URL + (clip.query ?? ''));
  await page.waitForSelector('[data-scene-ready]', { state: 'attached', timeout: 180_000 }).catch(async e => { await page.screenshot({ path: join(OUT, `${clip.name}-stuck.png`) }); throw e; });
  await page.addStyleTag({ content: '.trailer-skip { display: none !important; }' }); // no Skip button in the video
  await page.waitForTimeout(2500); // let the title settle
  const clickAt = (Date.now() - t0) / 1000; // the video starts here
  await page.getByRole('button', { name: clip.button }).first().click();
  await page.waitForSelector('.trailer-screen', { timeout: 15_000 });
  await page.waitForFunction(() => window.__captureStart(), null, { timeout: 15_000, polling: 50 });
  const audioAt = (Date.now() - t0) / 1000; // the sound starts a moment later, once the game's audio exists
  // The clip's clock waits for voices to finish, so wait for the scene to end rather than a fixed time.
  await page.waitForSelector('.trailer-screen', { state: 'detached', timeout: 150_000 });
  await page.waitForTimeout(800);
  const audio = await page.evaluate(() => window.__captureStop());
  const video = page.video();
  await context.close(); await browser.close();
  const raw = join(OUT, `${clip.name}.webm`), sound = join(OUT, `${clip.name}-audio.webm`), mp4 = join(OUT, `${clip.name}.mp4`);
  renameSync(await video.path(), raw);
  if (audio) writeFileSync(sound, Buffer.from(audio, 'base64'));
  const args = ['-y', '-ss', clickAt.toFixed(2), '-i', raw, ...(audio ? ['-itsoffset', Math.max(0, audioAt - clickAt).toFixed(2), '-i', sound, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k'] : []), '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', '30', mp4];
  const ff = spawnSync('ffmpeg', args, { stdio: 'inherit' });
  if (ff.error || ff.status !== 0) console.log(`ffmpeg not available or failed. Join them yourself:\n  ffmpeg ${args.map(a => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`);
  else console.log(`✓ ${mp4}`);
}

mkdirSync(OUT, { recursive: true });
console.log(`Recording from ${URL}`);
for (const clip of CLIPS) await record(clip);
if (!existsSync(join(OUT, 'opening.mp4')) && !existsSync(join(OUT, 'technical-demo.mp4'))) process.exitCode = 1;
