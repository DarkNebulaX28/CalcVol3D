import { describe, expect, it } from 'vitest';
import {
  checkForGitHubUpdate,
  compareSemver,
  isNewerVersion,
  parseGitHubReleasePayload,
  parseSemver,
} from '../src/domains/AppUpdates';

describe('AppUpdates domain', () => {
  it('parses and compares semantic versions accurately', () => {
    expect(parseSemver('v1.1.0')).toEqual({ major: 1, minor: 1, patch: 0 });
    expect(parseSemver('1.2.3-beta.1')).toEqual({ major: 1, minor: 2, patch: 3 });
    expect(parseSemver('invalid')).toBeNull();

    expect(compareSemver('1.2.0', '1.1.0')).toBeGreaterThan(0);
    expect(compareSemver('1.1.0', 'v1.1.0')).toBe(0);
    expect(isNewerVersion('v1.2.0', '1.1.0')).toBe(true);
    expect(isNewerVersion('v1.1.0', '1.1.0')).toBe(false);
    expect(isNewerVersion('v1.0.9', '1.1.0')).toBe(false);
  });

  it('extracts APK download URL and metadata from GitHub Release JSON', () => {
    const release = parseGitHubReleasePayload({
      tag_name: 'v1.2.0',
      name: 'CalcVol 3D v1.2.0',
      html_url: 'https://github.com/DarkNebulaX28/CalcVol3D/releases/tag/v1.2.0',
      body: 'Teoremas vectoriales y mejoras.',
      published_at: '2026-12-20T00:00:00Z',
      draft: false,
      prerelease: false,
      assets: [
        {
          name: 'CalcVol3D-v1.2.0.apk',
          browser_download_url:
            'https://github.com/DarkNebulaX28/CalcVol3D/releases/download/v1.2.0/CalcVol3D-v1.2.0.apk',
          size: 51200000,
          content_type: 'application/vnd.android.package-archive',
        },
      ],
    });

    expect(release).not.toBeNull();
    expect(release!.version).toBe('1.2.0');
    expect(release!.apkDownloadUrl).toContain('CalcVol3D-v1.2.0.apk');
    expect(release!.apkSizeBytes).toBe(51200000);
  });

  it('detects available updates and stays safe on up-to-date, HTTP errors, and offline mode', async () => {
    const newerFetch: typeof fetch = async () =>
      ({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v1.2.0',
          name: 'CalcVol 3D v1.2.0',
          html_url: 'https://github.com/DarkNebulaX28/CalcVol3D/releases/tag/v1.2.0',
          body: 'Novedades',
          assets: [
            {
              name: 'CalcVol3D-v1.2.0.apk',
              browser_download_url: 'https://example.com/app.apk',
              size: 123456,
              content_type: 'application/vnd.android.package-archive',
            },
          ],
        }),
      }) as Response;

    const up = await checkForGitHubUpdate('1.1.0', { fetchImpl: newerFetch });
    expect(up.status).toBe('update-available');
    expect(up.latest?.version).toBe('1.2.0');

    const same = await checkForGitHubUpdate('1.2.0', { fetchImpl: newerFetch });
    expect(same.status).toBe('up-to-date');

    const httpErrFetch: typeof fetch = async () =>
      ({ ok: false, status: 503 }) as Response;
    const errRes = await checkForGitHubUpdate('1.1.0', { fetchImpl: httpErrFetch });
    expect(errRes.status).toBe('error');

    const offlineFetch: typeof fetch = async () => {
      throw new Error('Network request failed');
    };
    const offlineRes = await checkForGitHubUpdate('1.1.0', { fetchImpl: offlineFetch });
    expect(offlineRes.status).toBe('error');
    expect(offlineRes.error).toContain('Sin conexión');
  });
});
