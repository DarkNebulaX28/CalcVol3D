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

async function smoothDrag(page, x1, y1, x2, y2, steps = 60, stepMs = 28) {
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

async function smoothScroll(page, x, y, totalDeltaY, steps = 36, stepMs = 35) {
  await page.mouse.move(x, y);
  const perStep = totalDeltaY / steps;
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, perStep);
    await sleep(stepMs);
  }
}

function transcodeClip(rawWebm, outMp4, trimStartSec = 3.2, extraVf = '') {
  const vf = extraVf
    ? `${extraVf},fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2`
    : 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2';
  execFileSync(
    'ffmpeg',
    [
      '-y',
      '-ss',
      String(trimStartSec),
      '-i',
      rawWebm,
      '-vf',
      vf,
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '15',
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

function extractFrame(mp4Path, timeSec, outPng) {
  execFileSync(
    'ffmpeg',
    ['-y', '-ss', String(timeSec), '-i', mp4Path, '-frames:v', '1', outPng],
    { stdio: 'pipe' }
  );
}

async function launchBrowser(angleBackend) {
  return chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: [
      '--use-gl=angle',
      `--use-angle=${angleBackend}`,
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(DIAG_DIR, { recursive: true });

  console.log('Capturing real Expo Web app at', APP_URL);
  const browser = await launchBrowser('d3d11');

  try {
    // 1. macro-solid.mp4 (1600x900 @ 1x, cropped cleanly to the real 3D viewport!)
    {
      const ctx = await browser.newContext({
        viewport: { width: 1600, height: 900 },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: 1600, height: 900 } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);
      const box = await page.locator('canvas').first().boundingBox();
      const cx = box.x + box.width * 0.5;
      const cy = box.y + box.height * 0.5;

      await smoothDrag(page, cx - 110, cy + 20, cx + 210, cy - 40, 110, 32);
      await sleep(500);
      await smoothDrag(page, cx + 140, cy - 20, cx - 110, cy + 25, 80, 30);
      await sleep(400);
      const videoPath = await page.video().path();
      await ctx.close();

      const cw = Math.floor(box.width / 2) * 2;
      const ch = Math.floor(box.height / 2) * 2;
      const cx0 = Math.max(0, Math.floor(box.x));
      const cy0 = Math.max(0, Math.floor(box.y));
      const outMp4 = path.join(OUT_DIR, 'macro-solid.mp4');
      transcodeClip(videoPath, outMp4, 3.0, `crop=${cw}:${ch}:${cx0}:${cy0}`);
      extractFrame(outMp4, 1.5, path.join(DIAG_DIR, 'frame-macro.png'));
      console.log('Built macro-solid.mp4', `${cw}x${ch}`);
    }

    // 2. app-solid-slice.mp4 (mobile 412x892 @ 1x -> 412x892 exact)
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);

      const box = await page.locator('canvas').first().boundingBox();
      const cx = box.x + box.width * 0.5;
      const cy = box.y + box.height * 0.5;
      await smoothDrag(page, cx - 45, cy, cx + 75, cy - 12, 35, 25);
      await sleep(350);

      // Click Cortes tab
      await page.getByRole('tab', { name: 'Cortes' }).click();
      await sleep(550);

      // Toggle Sombra XY ON
      await page.getByRole('button', { name: 'Sombra XY' }).click();
      await sleep(550);

      // Enable Plano de corte (Slice) switch reliably
      const checkbox = page.locator('input[type="checkbox"]').first();
      if (await checkbox.count()) {
        await checkbox.click({ force: true });
      } else {
        const sw = page.locator('[role="switch"]').first();
        const swBox = await sw.boundingBox();
        if (swBox) {
          await page.mouse.click(swBox.x + swBox.width * 0.5, swBox.y + swBox.height * 0.5);
        }
      }

      // Wait for Cortar sólido button to appear once sliceEnabled is true
      await page.getByText('Cortar sólido', { exact: true }).waitFor({ timeout: 5000 });
      await sleep(450);

      // Drag the slice slider smoothly
      const sliderBox = await page.evaluate(() => {
        const all = Array.from(document.querySelectorAll('div'));
        for (const el of all) {
          const r = el.getBoundingClientRect();
          if (r.y > 490 && r.y < 780 && r.width > 220 && r.height >= 24 && r.height <= 56) {
            const bg = getComputedStyle(el).backgroundColor;
            if (bg === 'rgba(0, 0, 0, 0)' && el.children.length >= 2) {
              return { x: r.x, y: r.y, w: r.width, h: r.height };
            }
          }
        }
        return null;
      });
      if (sliderBox) {
        await smoothDrag(
          page,
          sliderBox.x + sliderBox.w * 0.5,
          sliderBox.y + sliderBox.h * 0.5,
          sliderBox.x + sliderBox.w * 0.28,
          sliderBox.y + sliderBox.h * 0.5,
          28,
          28
        );
        await sleep(250);
        await smoothDrag(
          page,
          sliderBox.x + sliderBox.w * 0.28,
          sliderBox.y + sliderBox.h * 0.5,
          sliderBox.x + sliderBox.w * 0.65,
          sliderBox.y + sliderBox.h * 0.5,
          34,
          28
        );
      }
      await sleep(450);

      await page.getByText('Cortar sólido', { exact: true }).click();
      await sleep(1200);
      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-solid-slice.mp4');
      transcodeClip(videoPath, outMp4, 3.0);
      extractFrame(outMp4, 4.5, path.join(DIAG_DIR, 'frame-slice.png'));
      console.log('Built app-solid-slice.mp4');
    }

    // 3. app-integrals.mp4
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);
      await page.getByRole('tab', { name: 'Integrales' }).click();
      await sleep(1600);
      const canvasCount = await page.locator('canvas').count();
      if (canvasCount > 0) {
        const box = await page.locator('canvas').last().boundingBox();
        if (box && box.height > 80) {
          await smoothDrag(page, box.x + box.width * 0.4, box.y + box.height * 0.5, box.x + box.width * 0.72, box.y + box.height * 0.45, 45, 26);
        }
      }
      await sleep(450);
      await smoothScroll(page, 206, 620, 440, 34, 34);
      await sleep(1200);
      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-integrals.mp4');
      transcodeClip(videoPath, outMp4, 4.4);
      extractFrame(outMp4, 1.8, path.join(DIAG_DIR, 'frame-integrals.png'));
      console.log('Built app-integrals.mp4');
    }

    // 4. app-line.mp4 (starts on Hélice circular, switches to Trabajo rotacional vector field F=(-y,x,0))
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);
      await page.getByRole('tab', { name: 'Línea' }).click();
      await sleep(1500);
      const box = await page.locator('canvas').last().boundingBox();
      if (box && box.height > 80) {
        await smoothDrag(page, box.x + box.width * 0.38, box.y + box.height * 0.52, box.x + box.width * 0.68, box.y + box.height * 0.44, 35, 28);
      }
      await sleep(300);
      await page.getByText('Trabajo rotacional', { exact: true }).click();
      await sleep(950);
      if (box && box.height > 80) {
        await smoothDrag(page, box.x + box.width * 0.68, box.y + box.height * 0.44, box.x + box.width * 0.35, box.y + box.height * 0.56, 60, 28);
      }
      await sleep(700);
      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-line.mp4');
      transcodeClip(videoPath, outMp4, 4.3);
      extractFrame(outMp4, 3.2, path.join(DIAG_DIR, 'frame-line.png'));
      console.log('Built app-line.mp4');
    }

    // 5. app-library.mp4
    {
      const ctx = await browser.newContext({
        viewport: { width: MOBILE_W, height: MOBILE_H },
        deviceScaleFactor: 1,
        recordVideo: { dir: RAW_DIR, size: { width: MOBILE_W, height: MOBILE_H } },
      });
      const page = await ctx.newPage();
      await openHydratedApp(page);
      await page.getByRole('tab', { name: 'Biblioteca' }).click();
      await sleep(1300);
      await smoothScroll(page, 206, 520, 480, 45, 36);
      await sleep(900);
      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-library.mp4');
      transcodeClip(videoPath, outMp4, 4.0);
      extractFrame(outMp4, 1.2, path.join(DIAG_DIR, 'frame-library.png'));
      console.log('Built app-library.mp4');
    }

    // 6. app-practice.mp4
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
      await smoothScroll(page, 206, 520, 320, 38, 36);
      await sleep(1100);
      const videoPath = await page.video().path();
      await ctx.close();
      const outMp4 = path.join(OUT_DIR, 'app-practice.mp4');
      transcodeClip(videoPath, outMp4, 4.1);
      extractFrame(outMp4, 1.2, path.join(DIAG_DIR, 'frame-practice.png'));
      console.log('Built app-practice.mp4');
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
