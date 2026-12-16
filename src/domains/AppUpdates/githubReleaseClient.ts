import { GitHubReleaseAsset, ReleaseInfo, UpdateCheckOptions, UpdateCheckResult } from './types';
import { isNewerVersion, parseSemver } from './versionCompare';

const DEFAULT_OWNER = 'DarkNebulaX28';
const DEFAULT_REPO = 'CalcVol3D';
const DEFAULT_TIMEOUT_MS = 6000;

export function parseGitHubReleasePayload(payload: unknown): ReleaseInfo | null {
  if (!payload || typeof payload !== 'object') return null;
  const raw = payload as Record<string, unknown>;

  if (raw.draft === true || raw.prerelease === true) return null;

  const tagName = typeof raw.tag_name === 'string' ? raw.tag_name.trim() : '';
  const releaseUrl = typeof raw.html_url === 'string' ? raw.html_url.trim() : '';
  if (!tagName || !releaseUrl) return null;

  const parsed = parseSemver(tagName);
  if (!parsed) return null;
  const version = `${parsed.major}.${parsed.minor}.${parsed.patch}`;

  const rawAssets = Array.isArray(raw.assets) ? raw.assets : [];
  const assets: GitHubReleaseAsset[] = [];

  for (const item of rawAssets) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const name = typeof a.name === 'string' ? a.name : '';
    const downloadUrl =
      typeof a.browser_download_url === 'string' ? a.browser_download_url : '';
    if (!name || !downloadUrl) continue;
    assets.push({
      name,
      downloadUrl,
      sizeBytes: typeof a.size === 'number' ? a.size : 0,
      contentType: typeof a.content_type === 'string' ? a.content_type : '',
    });
  }

  const apkAsset =
    assets.find((a) => a.name.toLowerCase().endsWith('.apk')) ?? null;

  const title =
    typeof raw.name === 'string' && raw.name.trim().length > 0
      ? raw.name.trim()
      : `CalcVol 3D v${version}`;

  const notes = typeof raw.body === 'string' ? raw.body.trim() : '';
  const publishedAt =
    typeof raw.published_at === 'string' ? raw.published_at : null;

  return {
    tagName,
    version,
    title,
    notes,
    releaseUrl,
    publishedAt,
    apkDownloadUrl: apkAsset ? apkAsset.downloadUrl : null,
    apkSizeBytes: apkAsset && apkAsset.sizeBytes > 0 ? apkAsset.sizeBytes : null,
    assets,
  };
}

/**
 * Queries GitHub Releases API for the latest published release and compares
 * its semver tag against `currentVersion`. Safe offline: never throws.
 */
export async function checkForGitHubUpdate(
  currentVersion: string,
  options: UpdateCheckOptions = {}
): Promise<UpdateCheckResult> {
  const owner = options.owner ?? DEFAULT_OWNER;
  const repo = options.repo ?? DEFAULT_REPO;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const fetchFn = options.fetchImpl ?? fetch;

  const endpoint = `https://api.github.com/repos/${owner}/${repo}/releases/latest`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0
      ? setTimeout(() => controller.abort(), timeoutMs)
      : null;

  try {
    const response = await fetchFn(endpoint, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      signal: controller?.signal,
    });

    if (!response.ok) {
      return {
        status: 'error',
        currentVersion,
        error: `No se pudo consultar GitHub (HTTP ${response.status}).`,
      };
    }

    const json = (await response.json()) as unknown;
    const latest = parseGitHubReleasePayload(json);
    if (!latest) {
      return {
        status: 'up-to-date',
        currentVersion,
      };
    }

    if (isNewerVersion(latest.version, currentVersion)) {
      return {
        status: 'update-available',
        currentVersion,
        latest,
      };
    }

    return {
      status: 'up-to-date',
      currentVersion,
      latest,
    };
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Tiempo de espera agotado al consultar GitHub.'
        : 'Sin conexión a internet para verificar actualizaciones.';
    return {
      status: 'error',
      currentVersion,
      error: msg,
    };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
