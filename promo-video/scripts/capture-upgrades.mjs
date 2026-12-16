import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';

const ROOT = path.resolve(import.meta.dirname, '..');
const RAW_DIR = path.join(ROOT, '.capture-raw');
const OUT_DIR = path.join(ROOT, 'assets', 'captures');
const DIAG_DIR = path.join(ROOT, '.capture-diag');

const APP_URL = 'http://127.0.0.1:8089';
const BUNDLE_URL = `${APP_URL}/node_modules/expo-router/entry.bundle?platform=web&dev=true&hot=false`;
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const MOBILE_W = 412;
const MOBILE_H = 892;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function openHydratedApp(page) {
  await page.goto(APP_URL, { waitUntil: 'load', timeout: 60000 });
  await page.addScriptTag({ url: BUNDLE_URL });
  await page.waitForSelector('canvas', { timeout: 60000 });
  await sleep(2400);
}

async function smoothDrag(page, x1, y1, x2, y2, steps = 45, stepMs = 26) {
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
    await page.mouse.move(x1 + (x2 - x1) * ease, y1 + (y2 - y1) * ease);
    await sleep(stepMs);
  }
  await page.mouse.up();
}

async function smoothScroll(page, x, y, totalDeltaY, steps = 30, stepMs = 30) {
  await page.mouse.move(x, y);
  const perStep = totalDeltaY / steps;
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, perStep);
    await sleep(stepMs);
  }
}

function transcodeClip(rawWebm, outMp4, trimStartSec = 3.0) {
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(trimStartSec),
      '-i',
      rawWebm,
      '-vf',
      'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '15',
      '-g',
      '30',
      '-keyint_min',
      '30',
      '-preset',
      'medium',
      '-an',
      '-movflags',
      '+faststart',
      outMp4,
    ],
    { stdio: 'pipe' }
  );
}

function rekeyExistingClip(mp4Path) {
  const tmp = mp4Path.replace(/\.mp4$/, '.rekey.mp4');
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-i',
      mp4Path,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '15',
      '-r',
      '30',
      '-g',
      '30',
      '-keyint_min',
      '30',
      '-an',
      '-movflags',
      '+faststart',
      tmp,
    ],
    { stdio: 'pipe' }
  );
  fs.renameSync(tmp, mp4Path);
}

function extractFrame(mp4Path, timeSec, outPng) {
  execFileSync(
    'ffmpeg',
    ['-y', '-ss', String(timeSec), '-i', mp4Path, '-frames:v', '1', outPng],
    { stdio: 'pipe' }
  );
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(DIAG_DIR, { recursive: true });

  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-gl=angle',
      '--use-angle=d3d11',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });

  try {
    // 1. app-keyboard-build.mp4: real GeoGebra math keyboard typing + 3D solid live update
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);

      // Focus the real "Nueva ecuación..." input so GeoGebraMathKeyboard opens
      const newInput = page.getByPlaceholder(/Nueva ecuación/i).first();
      await newInput.click();
      await sleep(750);

      // Type "z >= 1.2" slowly so viewer sees the live equation + real keyboard
      await newInput.type('z >= 1.2', { delay: 120 });
      await sleep(450);
      await page.keyboard.press('Enter');
      await sleep(1100);

      // Orbit the newly clipped paraboloid above
      const box = await page.locator('canvas').first().boundingBox();
      if (box) {
        await smoothDrag(
          page,
          box.x + box.width * 0.35,
          box.y + box.height * 0.5,
          box.x + box.width * 0.72,
          box.y + box.height * 0.42,
          45,
          26
        );
      }
      await sleep(900);

      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-keyboard-build.mp4');
      transcodeClip(videoPath, outMp4, 2.8);
      extractFrame(outMp4, 1.5, path.join(DIAG_DIR, 'diag-kbd-1.png'));
      extractFrame(outMp4, 3.8, path.join(DIAG_DIR, 'diag-kbd-2.png'));
      console.log('Built app-keyboard-build.mp4');
    }

    // 2. app-practice-verify.mp4: real diagnostic error -> fix -> green ¡Correcto!
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);
      await page.getByRole('tab', { name: 'Práctica' }).click();
      await sleep(1400);

      // Scroll down to expose the 6 limit inputs + Verificar mis límites button
      await smoothScroll(page, 206, 520, 470, 28, 28);
      await sleep(400);

      // Fill inputs: 0, pi (half-domain error!), 0, 2, 0, 4-r^2
      const mins = page.getByPlaceholder('mín');
      const maxs = page.getByPlaceholder('máx');
      await mins.nth(0).fill('0');
      await maxs.nth(0).fill('pi');
      await mins.nth(1).fill('0');
      await maxs.nth(1).fill('2');
      await mins.nth(2).fill('0');
      await maxs.nth(2).fill('4-r^2');
      await sleep(300);

      const verifyBtn = page.getByText('Verificar mis límites', { exact: true });
      await verifyBtn.click();
      await sleep(1200);

      // Fix half-domain pi -> 2*pi and verify again -> green "¡Correcto!"
      await maxs.nth(0).fill('2*pi');
      await sleep(300);
      await verifyBtn.click();
      await sleep(1600);

      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-practice-verify.mp4');
      transcodeClip(videoPath, outMp4, 4.6);
      extractFrame(outMp4, 2.2, path.join(DIAG_DIR, 'diag-prac-wrong.png'));
      extractFrame(outMp4, 4.2, path.join(DIAG_DIR, 'diag-prac-right.png'));
      console.log('Built app-practice-verify.mp4');
    }

    // 3. Re-key existing clips with -g 30 for instant Studio preview seeking
    for (const name of [
      'macro-solid.mp4',
      'app-solid-slice.mp4',
      'app-integrals.mp4',
      'app-line.mp4',
      'app-library.mp4',
    ]) {
      const p = path.join(OUT_DIR, name);
      if (fs.existsSync(p)) {
        rekeyExistingClip(p);
        console.log('Rekeyed', name);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
