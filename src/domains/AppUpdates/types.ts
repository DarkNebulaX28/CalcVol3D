export interface GitHubReleaseAsset {
  name: string;
  downloadUrl: string;
  sizeBytes: number;
  contentType: string;
}

export interface ReleaseInfo {
  tagName: string;
  version: string;
  title: string;
  notes: string;
  releaseUrl: string;
  publishedAt: string | null;
  apkDownloadUrl: string | null;
  apkSizeBytes: number | null;
  assets: GitHubReleaseAsset[];
}

export type UpdateCheckStatus = 'up-to-date' | 'update-available' | 'error';

export interface UpdateCheckResult {
  status: UpdateCheckStatus;
  currentVersion: string;
  latest?: ReleaseInfo;
  error?: string;
}

export interface UpdateCheckOptions {
  owner?: string;
  repo?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}
