import { TriangleMesh } from '../domains/SolidGeometry';

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_CODES = new Uint8Array(64);
const B64_LOOKUP = new Uint8Array(256).fill(255);
for (let i = 0; i < B64_CHARS.length; i++) {
  const code = B64_CHARS.charCodeAt(i);
  B64_CODES[i] = code;
  B64_LOOKUP[code] = i;
}
const EQ_CODE = 61; // '='

export function float32ToBase64(arr: Float32Array): string {
  if (arr.length === 0) return '';
  const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
  const len = bytes.length;
  const outLen = Math.ceil(len / 3) * 4;
  const outCodes = new Uint8Array(outLen);

  let i = 0;
  let o = 0;
  while (i < len) {
    const b0 = bytes[i++];
    const has1 = i < len;
    const b1 = has1 ? bytes[i++] : 0;
    const has2 = i < len;
    const b2 = has2 ? bytes[i++] : 0;

    const triplet = (b0 << 16) | (b1 << 8) | b2;
    outCodes[o++] = B64_CODES[(triplet >> 18) & 63];
    outCodes[o++] = B64_CODES[(triplet >> 12) & 63];
    outCodes[o++] = has1 ? B64_CODES[(triplet >> 6) & 63] : EQ_CODE;
    outCodes[o++] = has2 ? B64_CODES[triplet & 63] : EQ_CODE;
  }

  const CHUNK = 4096;
  if (outLen <= CHUNK) {
    return String.fromCharCode(...outCodes);
  }
  const parts: string[] = [];
  for (let start = 0; start < outLen; start += CHUNK) {
    const end = Math.min(outLen, start + CHUNK);
    parts.push(String.fromCharCode(...outCodes.subarray(start, end)));
  }
  return parts.join('');
}

export function base64ToFloat32(b64: string): Float32Array {
  if (!b64) return new Float32Array(0);
  const clean = b64.replace(/\s+/g, '');
  const len = clean.length;
  let pad = 0;
  if (len >= 2 && clean[len - 1] === '=') pad++;
  if (len >= 2 && clean[len - 2] === '=') pad++;

  const byteLen = (len * 3) / 4 - pad;
  const bytes = new Uint8Array(byteLen);
  let p = 0;

  for (let i = 0; i < len; i += 4) {
    const c0 = B64_LOOKUP[clean.charCodeAt(i)];
    const c1 = B64_LOOKUP[clean.charCodeAt(i + 1)];
    const c2 = B64_LOOKUP[clean.charCodeAt(i + 2)];
    const c3 = B64_LOOKUP[clean.charCodeAt(i + 3)];

    const n0 = c0 === 255 ? 0 : c0;
    const n1 = c1 === 255 ? 0 : c1;
    const n2 = c2 === 255 ? 0 : c2;
    const n3 = c3 === 255 ? 0 : c3;

    const triplet = (n0 << 18) | (n1 << 12) | (n2 << 6) | n3;
    if (p < byteLen) bytes[p++] = (triplet >> 16) & 255;
    if (p < byteLen) bytes[p++] = (triplet >> 8) & 255;
    if (p < byteLen) bytes[p++] = triplet & 255;
  }

  return new Float32Array(bytes.buffer);
}

export interface EncodedMesh {
  positions: string;
  normals: string;
  colors: string;
  vertexCount: number;
}

export function encodeMesh(mesh: TriangleMesh): EncodedMesh {
  return {
    positions: float32ToBase64(mesh.positions),
    normals: float32ToBase64(mesh.normals),
    colors: float32ToBase64(mesh.colors),
    vertexCount: mesh.vertexCount,
  };
}
