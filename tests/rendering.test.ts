import { describe, expect, it } from 'vitest';
import {
  base64ToFloat32,
  buildWebViewSceneHtml,
  float32ToBase64,
} from '../src/rendering';

describe('Rendering codec & WebView scene', () => {
  it('round-trips Float32Array through Base64 accurately', () => {
    expect(float32ToBase64(new Float32Array(0))).toBe('');
    expect(base64ToFloat32('')).toHaveLength(0);

    const sample = new Float32Array([-3.5, 0, 1.25, Math.PI, -0.00012, 42.75]);
    const encoded = float32ToBase64(sample);
    const decoded = base64ToFloat32(encoded);
    expect(decoded).toHaveLength(sample.length);
    for (let i = 0; i < sample.length; i++) {
      expect(decoded[i]).toBeCloseTo(sample[i], 6);
    }

    const large = new Float32Array(10000);
    for (let i = 0; i < large.length; i++) {
      large[i] = Math.sin(i * 0.01) * 5;
    }
    const decodedLarge = base64ToFloat32(float32ToBase64(large));
    expect(decodedLarge).toHaveLength(large.length);
    expect(decodedLarge[9999]).toBeCloseTo(large[9999], 6);
  });

  it('builds offline WebView HTML with antialiasing, valid JS syntax, and __calcvol bridge', () => {
    const html = buildWebViewSceneHtml();
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('antialias: true');
    expect(html).toContain('window.__calcvol');
    expect(html).toContain('setInteractionMode');
    expect(html).toContain('creases');
    expect(html).toContain('lineOverlay');
    expect(html).toContain('showNumbers');
    expect(html).toContain('keyMarkers');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');

    const match = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(match).not.toBeNull();
    // Ensure the embedded script parses without any SyntaxError
    expect(() => new Function(match![1])).not.toThrow();

    // Regression: drawMesh & drawLines must disable vertex attribute arrays after drawing
    // so switching between scalar curtains and vector field arrows never leaves dangling attribs.
    expect(html).toContain('gl.disableVertexAttribArray(mLoc.aCol)');
    expect(html).toContain('gl.disableVertexAttribArray(lLoc.aCol)');
  });
});
