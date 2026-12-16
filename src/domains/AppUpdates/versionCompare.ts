export interface SemverTuple {
  major: number;
  minor: number;
  patch: number;
}

/**
 * Parses a semantic version string such as "v1.1.0", "1.2.3-beta.1", or "1.0"
 * into numeric major/minor/patch components.
 */
export function parseSemver(raw: string): SemverTuple | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0].split('+')[0];
  if (!cleaned) return null;
  const parts = cleaned.split('.');
  if (parts.length < 2 || parts.length > 3) return null;

  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  const patch = parts.length === 3 ? Number(parts[2]) : 0;

  if (
    !Number.isInteger(major) ||
    !Number.isInteger(minor) ||
    !Number.isInteger(patch) ||
    major < 0 ||
    minor < 0 ||
    patch < 0
  ) {
    return null;
  }

  return { major, minor, patch };
}

/**
 * Returns >0 if a > b, <0 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return 0;

  if (pa.major !== pb.major) return pa.major - pb.major;
  if (pa.minor !== pb.minor) return pa.minor - pb.minor;
  return pa.patch - pb.patch;
}

export function isNewerVersion(candidate: string, current: string): boolean {
  return compareSemver(candidate, current) > 0;
}
