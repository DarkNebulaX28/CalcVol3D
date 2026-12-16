export function buildWebViewSceneHtml(): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-user-select: none; user-select: none; }
  html, body { width: 100%; height: 100%; overflow: hidden; background: #070B14; touch-action: none; }
  canvas { display: block; width: 100%; height: 100%; touch-action: none; }
  .axis-pill {
    position: absolute;
    left: 0;
    top: 0;
    padding: 1px 5px;
    border-radius: 6px;
    background: rgba(7, 11, 20, 0.78);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    font-size: 12px;
    font-weight: 800;
    pointer-events: none;
    will-change: transform;
    display: none;
  }
  #lbl-x { color: #F87171; }
  #lbl-y { color: #34D399; }
  #lbl-z { color: #38BDF8; }
  #labels {
    position: absolute;
    inset: 0;
    pointer-events: none;
    overflow: hidden;
  }
  .tick {
    position: absolute;
    top: 0;
    left: 0;
    padding: 0 3px;
    border-radius: 4px;
    background: rgba(7, 11, 20, 0.74);
    color: #94A3B8;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    pointer-events: none;
    will-change: transform;
    display: none;
  }
  .tick-x { color: #FCA5A5; }
  .tick-y { color: #6EE7B7; }
  .tick-z { color: #7DD3FC; }
  .kpin {
    position: absolute;
    top: 0;
    left: 0;
    display: none;
    align-items: center;
    gap: 4px;
    padding: 2px 6px;
    border-radius: 999px;
    background: rgba(13, 19, 34, 0.90);
    border: 1px solid rgba(148, 163, 184, 0.26);
    color: #F8FAFC;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 10px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
    pointer-events: none;
    will-change: transform;
  }
  .kpin-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  #fallback {
    position: absolute;
    inset: 0;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 20px;
    color: #FCA5A5;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    font-size: 13px;
    text-align: center;
  }
</style>
</head>
<body>
<canvas id="gl"></canvas>
<div id="labels"></div>
<div id="lbl-x" class="axis-pill">X</div>
<div id="lbl-y" class="axis-pill">Y</div>
<div id="lbl-z" class="axis-pill">Z</div>
<div id="fallback">WebGL no está disponible en este dispositivo.</div>
<script>
(function () {
  var canvas = document.getElementById('gl');
  var fallbackEl = document.getElementById('fallback');
  var labelsLayer = document.getElementById('labels');
  var lblX = document.getElementById('lbl-x');
  var lblY = document.getElementById('lbl-y');
  var lblZ = document.getElementById('lbl-z');

  function postRN(obj) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(obj));
      }
    } catch (e) {}
  }

  window.onerror = function (msg) {
    fallbackEl.textContent = 'Error gráfico: ' + msg;
    fallbackEl.style.display = 'flex';
    postRN({ type: 'error', message: String(msg) });
  };

  var gl = canvas.getContext('webgl', {
    antialias: true,
    alpha: false,
    depth: true,
    powerPreference: 'high-performance'
  }) || canvas.getContext('experimental-webgl', { antialias: true, alpha: false });

  if (!gl) {
    fallbackEl.style.display = 'flex';
    postRN({ type: 'error', message: 'WebGL no está disponible en este dispositivo.' });
    return;
  }

  function b64ToF32(b64) {
    if (!b64) return new Float32Array(0);
    var bin = atob(b64);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new Float32Array(bytes.buffer);
  }

  var NL = String.fromCharCode(10);

  var MESH_VS = [
    'attribute vec3 aPosition;',
    'attribute vec3 aNormal;',
    'attribute vec3 aColor;',
    'uniform mat4 uMVP;',
    'varying vec3 vNormal;',
    'varying vec3 vColor;',
    'varying vec3 vWorldPos;',
    'void main() {',
    '  vNormal = aNormal;',
    '  vColor = aColor;',
    '  vWorldPos = aPosition;',
    '  gl_Position = uMVP * vec4(aPosition, 1.0);',
    '}'
  ].join(NL);

  var MESH_FS = [
    'precision mediump float;',
    'varying vec3 vNormal;',
    'varying vec3 vColor;',
    'varying vec3 vWorldPos;',
    'uniform vec3 uEyePos;',
    'uniform vec3 uLightDir1;',
    'uniform vec3 uLightDir2;',
    'uniform float uAlpha;',
    'uniform float uClipEnabled;',
    'uniform vec4 uClipPlane;',
    'void main() {',
    '  if (uClipEnabled > 0.5) {',
    '    if (dot(vWorldPos, uClipPlane.xyz) > uClipPlane.w) discard;',
    '  }',
    '  vec3 N = normalize(vNormal);',
    '  vec3 V = normalize(uEyePos - vWorldPos);',
    '  if (dot(N, V) < 0.0) N = -N;',
    '  vec3 L1 = normalize(uLightDir1);',
    '  vec3 L2 = normalize(uLightDir2);',
    '  float diff1 = max(dot(N, L1), 0.0);',
    '  float diff2 = max(dot(N, L2), 0.0);',
    '  vec3 H1 = normalize(L1 + V);',
    '  float spec = pow(max(dot(N, H1), 0.0), 28.0) * 0.22;',
    '  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.12;',
    '  float lighting = 0.28 + 0.56 * diff1 + 0.24 * diff2;',
    '  vec3 litColor = clamp(vColor * lighting + vec3(spec + rim * 0.7), 0.0, 1.0);',
    '  gl_FragColor = vec4(litColor, uAlpha);',
    '}'
  ].join(NL);

  var LINE_VS = [
    'attribute vec3 aPosition;',
    'attribute vec3 aColor;',
    'uniform mat4 uMVP;',
    'varying vec3 vColor;',
    'void main() {',
    '  vColor = aColor;',
    '  gl_Position = uMVP * vec4(aPosition, 1.0);',
    '}'
  ].join(NL);

  var LINE_FS = [
    'precision mediump float;',
    'varying vec3 vColor;',
    'uniform float uAlpha;',
    'void main() {',
    '  gl_FragColor = vec4(vColor, uAlpha);',
    '}'
  ].join(NL);

  function compileShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
    }
    return s;
  }

  function createProg(vs, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compileShader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compileShader(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(p) || 'Program link error');
    }
    return p;
  }

  var meshProg = createProg(MESH_VS, MESH_FS);
  var lineProg = createProg(LINE_VS, LINE_FS);

  var mLoc = {
    aPos: gl.getAttribLocation(meshProg, 'aPosition'),
    aNorm: gl.getAttribLocation(meshProg, 'aNormal'),
    aCol: gl.getAttribLocation(meshProg, 'aColor'),
    uMVP: gl.getUniformLocation(meshProg, 'uMVP'),
    uEyePos: gl.getUniformLocation(meshProg, 'uEyePos'),
    uLightDir1: gl.getUniformLocation(meshProg, 'uLightDir1'),
    uLightDir2: gl.getUniformLocation(meshProg, 'uLightDir2'),
    uAlpha: gl.getUniformLocation(meshProg, 'uAlpha'),
    uClipEnabled: gl.getUniformLocation(meshProg, 'uClipEnabled'),
    uClipPlane: gl.getUniformLocation(meshProg, 'uClipPlane')
  };

  var lLoc = {
    aPos: gl.getAttribLocation(lineProg, 'aPosition'),
    aCol: gl.getAttribLocation(lineProg, 'aColor'),
    uMVP: gl.getUniformLocation(lineProg, 'uMVP'),
    uAlpha: gl.getUniformLocation(lineProg, 'uAlpha')
  };

  function mulMat4(a, b) {
    var out = new Float32Array(16);
    for (var col = 0; col < 4; col++) {
      for (var row = 0; row < 4; row++) {
        out[col * 4 + row] =
          a[row] * b[col * 4] +
          a[4 + row] * b[col * 4 + 1] +
          a[8 + row] * b[col * 4 + 2] +
          a[12 + row] * b[col * 4 + 3];
      }
    }
    return out;
  }

  function perspective(fov, aspect, near, far) {
    var f = 1.0 / Math.tan(fov / 2);
    var nf = 1 / (near - far);
    var out = new Float32Array(16);
    out[0] = f / (aspect || 1);
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = 2 * far * near * nf;
    return out;
  }

  function lookAt(eye, target) {
    var zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    var zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;
    var xx = -zy, xy = zx, xz = 0;
    var xLen = Math.hypot(xx, xy);
    if (xLen < 1e-8) { xx = 1; xy = 0; xz = 0; } else { xx /= xLen; xy /= xLen; }
    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;
    var out = new Float32Array(16);
    out[0] = xx; out[1] = yx; out[2] = zx;
    out[4] = xy; out[5] = yy; out[6] = zy;
    out[8] = xz; out[9] = yz; out[10] = zz;
    out[12] = -(xx * eye[0] + xy * eye[1] + xz * eye[2]);
    out[13] = -(yx * eye[0] + yy * eye[1] + yz * eye[2]);
    out[14] = -(zx * eye[0] + zy * eye[1] + zz * eye[2]);
    out[15] = 1;
    return out;
  }

  function projectToScreen(pt, mvp, w, h) {
    var x = pt[0], y = pt[1], z = pt[2];
    var cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
    var cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
    var cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
    if (cw <= 1e-5) return null;
    var nx = cx / cw, ny = cy / cw;
    if (nx < -1.1 || nx > 1.1 || ny < -1.1 || ny > 1.1) return null;
    var sx = Math.max(18, Math.min(w - 18, (nx * 0.5 + 0.5) * w));
    var sy = Math.max(18, Math.min(h - 52, (0.5 - ny * 0.5) * h));
    return [sx, sy];
  }

  function uploadMesh(enc) {
    if (!enc || !enc.vertexCount) return null;
    var pos = b64ToF32(enc.positions);
    var norm = b64ToF32(enc.normals);
    var col = b64ToF32(enc.colors);
    var pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    var nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, norm, gl.STATIC_DRAW);
    var cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    return { posBuf: pb, normBuf: nb, colBuf: cb, count: enc.vertexCount };
  }

  function deleteMesh(b) {
    if (!b) return;
    gl.deleteBuffer(b.posBuf);
    gl.deleteBuffer(b.normBuf);
    gl.deleteBuffer(b.colBuf);
  }

  function uploadLines(pos, col) {
    if (!pos || pos.length === 0) return null;
    var pb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pb); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    var cb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
    return { posBuf: pb, colBuf: cb, count: pos.length / 3 };
  }

  function deleteLines(b) {
    if (!b) return;
    gl.deleteBuffer(b.posBuf);
    gl.deleteBuffer(b.colBuf);
  }

  var state = {
    az: 0.72,
    el: 0.52,
    dist: 8.5,
    baseTarget: [0, 0, 1.5],
    panOffset: [0, 0, 0],
    interactionMode: 'orbit',
    bounds: { minX: -2.4, maxX: 2.4, minY: -2.4, maxY: 2.4, minZ: 0, maxZ: 4.4 },
    showWireframe: true,
    showNumbers: true,
    clipEnabled: false,
    clipPlane: [0, 0, 1, 0],
    maxDpr: 2
  };
  var presetIsCustom = false;
  var lastNumbersVisible = true;

  var tickData = [];
  var tickEls = [];
  var markerData = [];
  var markerEls = [];

  var solidBuf = null;
  var creaseBuf = null;
  var projBufs = [];
  var projLineBufs = [];
  var refBufs = [];
  var sliceBuf = null;
  var sliceOutlineBuf = null;
  var axesBuf = null;
  var gridBuf = null;
  var wfBuf = null;
  var curtainBuf = null;
  var curveBuf = null;
  var arrowBuf = null;
  var vectorFieldBuf = null;

  function updateLabel(el, pos) {
    if (!pos) {
      el.style.display = 'none';
      return;
    }
    el.style.display = 'block';
    el.style.transform = 'translate3d(' + (pos[0] - 10).toFixed(1) + 'px,' + (pos[1] - 10).toFixed(1) + 'px,0)';
  }

  var rafPending = false;
  function scheduleDraw() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(function () {
      rafPending = false;
      draw();
    });
  }

  function resizeIfNeeded() {
    var dpr = Math.min(window.devicePixelRatio || 1, state.maxDpr || 2);
    var w = canvas.clientWidth || 320;
    var h = canvas.clientHeight || 260;
    var pw = Math.round(w * dpr);
    var ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    return { cssW: w, cssH: h, pw: pw, ph: ph };
  }

  function drawMesh(b, mvp, eye, alpha, clipOn, clipPlane) {
    gl.useProgram(meshProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
    gl.enableVertexAttribArray(mLoc.aPos);
    gl.vertexAttribPointer(mLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, b.normBuf);
    gl.enableVertexAttribArray(mLoc.aNorm);
    gl.vertexAttribPointer(mLoc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, b.colBuf);
    gl.enableVertexAttribArray(mLoc.aCol);
    gl.vertexAttribPointer(mLoc.aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(mLoc.uMVP, false, mvp);
    gl.uniform3f(mLoc.uEyePos, eye[0], eye[1], eye[2]);
    gl.uniform3f(mLoc.uLightDir1, 0.65, 0.55, 0.9);
    gl.uniform3f(mLoc.uLightDir2, -0.7, -0.4, 0.35);
    gl.uniform1f(mLoc.uAlpha, alpha);
    gl.uniform1f(mLoc.uClipEnabled, clipOn ? 1.0 : 0.0);
    gl.uniform4f(mLoc.uClipPlane, clipPlane[0], clipPlane[1], clipPlane[2], clipPlane[3]);
    gl.drawArrays(gl.TRIANGLES, 0, b.count);
    gl.disableVertexAttribArray(mLoc.aPos);
    gl.disableVertexAttribArray(mLoc.aNorm);
    gl.disableVertexAttribArray(mLoc.aCol);
  }

  function drawLines(b, mvp, alpha) {
    gl.useProgram(lineProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, b.posBuf);
    gl.enableVertexAttribArray(lLoc.aPos);
    gl.vertexAttribPointer(lLoc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, b.colBuf);
    gl.enableVertexAttribArray(lLoc.aCol);
    gl.vertexAttribPointer(lLoc.aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(lLoc.uMVP, false, mvp);
    gl.uniform1f(lLoc.uAlpha, alpha);
    gl.drawArrays(gl.LINES, 0, b.count);
    gl.disableVertexAttribArray(lLoc.aPos);
    gl.disableVertexAttribArray(lLoc.aCol);
  }

  function draw() {
    var sz = resizeIfNeeded();
    gl.viewport(0, 0, sz.pw, sz.ph);
    gl.clearColor(0.027, 0.043, 0.078, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    var el = Math.max(-1.48, Math.min(1.48, state.el));
    var ce = Math.cos(el);
    var tgt = [
      state.baseTarget[0] + state.panOffset[0],
      state.baseTarget[1] + state.panOffset[1],
      state.baseTarget[2] + state.panOffset[2]
    ];
    var eye = [
      tgt[0] + state.dist * ce * Math.cos(state.az),
      tgt[1] + state.dist * ce * Math.sin(state.az),
      tgt[2] + state.dist * Math.sin(el)
    ];
    var mvp = mulMat4(perspective((42 * Math.PI) / 180, sz.pw / (sz.ph || 1), 0.1, 200), lookAt(eye, tgt));

    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (gridBuf) drawLines(gridBuf, mvp, 1.0);
    if (axesBuf) drawLines(axesBuf, mvp, 1.0);
    if (state.showWireframe && wfBuf) drawLines(wfBuf, mvp, 1.0);

    if (solidBuf) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.0, 1.0);
      drawMesh(solidBuf, mvp, eye, 1.0, state.clipEnabled, state.clipPlane);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (creaseBuf && !state.clipEnabled) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      drawLines(creaseBuf, mvp, 0.8);
      gl.disable(gl.BLEND);
    }

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    for (var i = 0; i < projBufs.length; i++) drawMesh(projBufs[i], mvp, eye, 0.34, false, [0, 0, 0, 0]);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);

    for (var j = 0; j < projLineBufs.length; j++) drawLines(projLineBufs[j], mvp, 0.9);
    var refAlpha = solidBuf ? 0.28 : 0.78;
    for (var k = 0; k < refBufs.length; k++) drawMesh(refBufs[k], mvp, eye, refAlpha, false, [0, 0, 0, 0]);
    if (sliceBuf) drawMesh(sliceBuf, mvp, eye, 0.52, false, [0, 0, 0, 0]);
    if (sliceOutlineBuf) drawLines(sliceOutlineBuf, mvp, 1.0);
    if (curtainBuf) drawMesh(curtainBuf, mvp, eye, 0.36, false, [0, 0, 0, 0]);

    gl.depthMask(true);
    if (vectorFieldBuf) drawLines(vectorFieldBuf, mvp, 0.95);
    if (curveBuf) drawLines(curveBuf, mvp, 1.0);
    if (arrowBuf) drawLines(arrowBuf, mvp, 1.0);
    gl.disable(gl.BLEND);

    var b = state.bounds;
    updateLabel(lblX, projectToScreen([Math.max(2.5, b.maxX + 0.7), 0, 0], mvp, sz.cssW, sz.cssH));
    updateLabel(lblY, projectToScreen([0, Math.max(2.5, b.maxY + 0.7), 0], mvp, sz.cssW, sz.cssH));
    updateLabel(lblZ, projectToScreen([0, 0, Math.max(2.5, b.maxZ + 0.7)], mvp, sz.cssW, sz.cssH));

    if (state.showNumbers || lastNumbersVisible) {
      lastNumbersVisible = state.showNumbers;
      var placed = [];
      for (var ti = 0; ti < tickEls.length; ti++) {
        var tel = tickEls[ti];
        if (!state.showNumbers || ti >= tickData.length) {
          tel.style.display = 'none';
          continue;
        }
        var tp = projectToScreen(tickData[ti].pos, mvp, sz.cssW, sz.cssH);
        if (!tp) {
          tel.style.display = 'none';
          continue;
        }
        var tooClose = false;
        for (var pi = 0; pi < placed.length; pi++) {
          if (Math.abs(placed[pi][0] - tp[0]) < 24 && Math.abs(placed[pi][1] - tp[1]) < 16) {
            tooClose = true;
            break;
          }
        }
        if (tooClose) {
          tel.style.display = 'none';
          continue;
        }
        placed.push(tp);
        tel.style.display = 'block';
        tel.style.transform = 'translate3d(' + (tp[0] - 8).toFixed(1) + 'px,' + (tp[1] - 7).toFixed(1) + 'px,0)';
      }

      for (var mi = 0; mi < markerEls.length; mi++) {
        var mel = markerEls[mi];
        if (!state.showNumbers || mi >= markerData.length) {
          mel.style.display = 'none';
          continue;
        }
        var mp = projectToScreen(markerData[mi].pos, mvp, sz.cssW, sz.cssH);
        if (!mp) {
          mel.style.display = 'none';
          continue;
        }
        mel.style.display = 'flex';
        mel.style.transform = 'translate3d(' + (mp[0] + 6).toFixed(1) + 'px,' + (mp[1] - 11).toFixed(1) + 'px,0)';
      }
    }
  }

  function syncTickPool() {
    while (tickEls.length < tickData.length) {
      var d = document.createElement('div');
      d.className = 'tick';
      labelsLayer.appendChild(d);
      tickEls.push(d);
    }
    for (var i = 0; i < tickEls.length; i++) {
      if (i < tickData.length) {
        tickEls[i].textContent = tickData[i].label;
        tickEls[i].className = 'tick ' + tickData[i].cls;
      } else {
        tickEls[i].style.display = 'none';
      }
    }
  }

  function syncMarkerPool(list) {
    markerData = Array.isArray(list) ? list : [];
    while (markerEls.length < markerData.length) {
      var wrap = document.createElement('div');
      wrap.className = 'kpin';
      var dot = document.createElement('span');
      dot.className = 'kpin-dot';
      var txt = document.createElement('span');
      wrap.appendChild(dot);
      wrap.appendChild(txt);
      labelsLayer.appendChild(wrap);
      markerEls.push(wrap);
    }
    for (var i = 0; i < markerEls.length; i++) {
      if (i < markerData.length) {
        var el = markerEls[i];
        var col = markerData[i].color || '#38BDF8';
        el.style.borderColor = col;
        el.firstChild.style.backgroundColor = col;
        el.lastChild.textContent = markerData[i].label;
      } else {
        markerEls[i].style.display = 'none';
      }
    }
  }

  function buildGuides(b, wfB64) {
    deleteLines(axesBuf); deleteLines(gridBuf); deleteLines(wfBuf);
    var xLen = Math.max(2.5, b.maxX + 0.8), yLen = Math.max(2.5, b.maxY + 0.8), zLen = Math.max(2.5, b.maxZ + 0.8);
    var xMin = Math.min(0, b.minX - 0.3), yMin = Math.min(0, b.minY - 0.3), zMin = Math.min(0, b.minZ - 0.3);
    var axPos = [xMin, 0, 0, xLen, 0, 0, 0, yMin, 0, 0, yLen, 0, 0, 0, zMin, 0, 0, zLen];
    var axCol = [0.96, 0.38, 0.38, 0.96, 0.38, 0.38, 0.22, 0.86, 0.56, 0.22, 0.86, 0.56, 0.24, 0.68, 0.98, 0.24, 0.68, 0.98];
    var maxSpan = Math.max(b.maxX - b.minX, b.maxY - b.minY, b.maxZ - b.minZ);
    var tStep = maxSpan > 9 ? 2 : 1;
    var tLen = Math.max(0.08, maxSpan * 0.022);
    tickData = [];
    for (var tx = Math.ceil(xMin / tStep) * tStep; tx <= Math.floor(xLen); tx += tStep) {
      if (tx === 0) continue;
      axPos.push(tx, -tLen, 0, tx, tLen, 0);
      axCol.push(0.96, 0.38, 0.38, 0.96, 0.38, 0.38);
      if (tickData.length < 28) tickData.push({ label: String(tx), pos: [tx, -tLen * 1.8, 0], cls: 'tick-x' });
    }
    for (var ty = Math.ceil(yMin / tStep) * tStep; ty <= Math.floor(yLen); ty += tStep) {
      if (ty === 0) continue;
      axPos.push(-tLen, ty, 0, tLen, ty, 0);
      axCol.push(0.22, 0.86, 0.56, 0.22, 0.86, 0.56);
      if (tickData.length < 28) tickData.push({ label: String(ty), pos: [-tLen * 1.8, ty, 0], cls: 'tick-y' });
    }
    for (var tz = Math.ceil(zMin / tStep) * tStep; tz <= Math.floor(zLen); tz += tStep) {
      if (tz === 0) continue;
      axPos.push(-tLen, 0, tz, tLen, 0, tz);
      axCol.push(0.24, 0.68, 0.98, 0.24, 0.68, 0.98);
      if (tickData.length < 28) tickData.push({ label: String(tz), pos: [0, -tLen * 1.8, tz], cls: 'tick-z' });
    }
    syncTickPool();
    axesBuf = uploadLines(new Float32Array(axPos), new Float32Array(axCol));
    var gPos = [], gCol = [];
    for (var x = Math.floor(b.minX); x <= Math.ceil(b.maxX); x++) {
      gPos.push(x, b.minY, b.minZ, x, b.maxY, b.minZ);
      gCol.push(0.16, 0.22, 0.33, 0.16, 0.22, 0.33);
    }
    for (var y = Math.floor(b.minY); y <= Math.ceil(b.maxY); y++) {
      gPos.push(b.minX, y, b.minZ, b.maxX, y, b.minZ);
      gCol.push(0.16, 0.22, 0.33, 0.16, 0.22, 0.33);
    }
    gridBuf = uploadLines(new Float32Array(gPos), new Float32Array(gCol));

    var wfPos = b64ToF32(wfB64);
    if (wfPos.length > 0) {
      var wc = new Float32Array(wfPos.length);
      for (var i = 0; i < wfPos.length / 3; i++) {
        wc[i * 3] = 0.24; wc[i * 3 + 1] = 0.32; wc[i * 3 + 2] = 0.46;
      }
      wfBuf = uploadLines(wfPos, wc);
    } else {
      wfBuf = null;
    }
  }

  // Touch orbit + free pan (2 fingers or 1 finger in 'pan' mode)
  var drag = { active: false, count: 0, sx: 0, sy: 0, mx: 0, my: 0, az: 0, el: 0, pDist: 0, sDist: 8.5, sPan: [0, 0, 0] };

  function applyPanDelta(dx, dy) {
    var scale = state.dist * 0.0022;
    var rx = -Math.sin(state.az);
    var ry = Math.cos(state.az);
    var se = Math.sin(state.el), ce = Math.cos(state.el);
    var ux = -se * Math.cos(state.az);
    var uy = -se * Math.sin(state.az);
    var uz = ce;
    state.panOffset = [
      drag.sPan[0] - dx * scale * rx + dy * scale * ux,
      drag.sPan[1] - dx * scale * ry + dy * scale * uy,
      drag.sPan[2] + dy * scale * uz
    ];
  }

  canvas.addEventListener('touchstart', function (e) {
    e.preventDefault();
    postRN({ type: 'interact', active: true });
    var t = e.touches;
    drag.active = true;
    drag.count = t.length;
    drag.az = state.az;
    drag.el = state.el;
    drag.sDist = state.dist;
    drag.sPan = state.panOffset.slice();
    if (t.length >= 2) {
      drag.pDist = Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      drag.mx = 0.5 * (t[0].clientX + t[1].clientX);
      drag.my = 0.5 * (t[0].clientY + t[1].clientY);
    } else {
      drag.sx = t[0].clientX;
      drag.sy = t[0].clientY;
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', function (e) {
    e.preventDefault();
    var t = e.touches;
    if (t.length !== drag.count) {
      drag.count = t.length;
      drag.az = state.az;
      drag.el = state.el;
      drag.sDist = state.dist;
      drag.sPan = state.panOffset.slice();
      if (t.length >= 2) {
        drag.pDist = Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
        drag.mx = 0.5 * (t[0].clientX + t[1].clientX);
        drag.my = 0.5 * (t[0].clientY + t[1].clientY);
      } else if (t.length === 1) {
        drag.sx = t[0].clientX;
        drag.sy = t[0].clientY;
      }
      return;
    }
    if (t.length >= 2) {
      var d = Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
      if (drag.pDist > 10) {
        state.dist = Math.max(1.8, Math.min(35, drag.sDist * (drag.pDist / Math.max(10, d))));
      }
      var curMx = 0.5 * (t[0].clientX + t[1].clientX);
      var curMy = 0.5 * (t[0].clientY + t[1].clientY);
      applyPanDelta(curMx - drag.mx, curMy - drag.my);
    } else if (t.length === 1) {
      if (state.interactionMode === 'pan') {
        applyPanDelta(t[0].clientX - drag.sx, t[0].clientY - drag.sy);
      } else {
        state.az = drag.az - (t[0].clientX - drag.sx) * 0.011;
        state.el = Math.max(-1.45, Math.min(1.45, drag.el + (t[0].clientY - drag.sy) * 0.01));
        if (!presetIsCustom) {
          presetIsCustom = true;
          postRN({ type: 'preset', value: 'custom' });
        }
      }
    }
    scheduleDraw();
  }, { passive: false });

  function endTouch() {
    drag.active = false;
    postRN({ type: 'interact', active: false });
  }
  canvas.addEventListener('touchend', endTouch);
  canvas.addEventListener('touchcancel', endTouch);

  window.addEventListener('resize', scheduleDraw);
  if (typeof ResizeObserver !== 'undefined') {
    try {
      new ResizeObserver(scheduleDraw).observe(canvas);
    } catch (e) {}
  }

  window.__calcvol = {
    setScene: function (p) {
      state.bounds = p.bounds;
      state.baseTarget = [
        (p.bounds.minX + p.bounds.maxX) * 0.5,
        (p.bounds.minY + p.bounds.maxY) * 0.5,
        (p.bounds.minZ + p.bounds.maxZ) * 0.5
      ];
      deleteMesh(solidBuf);
      solidBuf = uploadMesh(p.solid);

      deleteLines(creaseBuf);
      if (p.creases) {
        var cp = b64ToF32(p.creases);
        if (cp.length) {
          var cc = new Float32Array(cp.length);
          for (var ci = 0; ci < cp.length / 3; ci++) {
            cc[ci * 3] = 0.06; cc[ci * 3 + 1] = 0.1; cc[ci * 3 + 2] = 0.18;
          }
          creaseBuf = uploadLines(cp, cc);
        } else {
          creaseBuf = null;
        }
      } else {
        creaseBuf = null;
      }

      for (var i = 0; i < refBufs.length; i++) deleteMesh(refBufs[i]);
      refBufs = (p.refs || []).map(uploadMesh).filter(Boolean);

      if (p.projs !== undefined || p.projLines !== undefined) {
        for (var j = 0; j < projBufs.length; j++) deleteMesh(projBufs[j]);
        projBufs = (p.projs || []).map(uploadMesh).filter(Boolean);

        for (var k = 0; k < projLineBufs.length; k++) deleteLines(projLineBufs[k]);
        projLineBufs = (p.projLines || []).map(function (o) {
          var pos = b64ToF32(o.lines);
          if (!pos.length) return null;
          var col = new Float32Array(pos.length);
          for (var q = 0; q < pos.length / 3; q++) {
            col[q * 3] = o.color[0]; col[q * 3 + 1] = o.color[1]; col[q * 3 + 2] = o.color[2];
          }
          return uploadLines(pos, col);
        }).filter(Boolean);
      }

      if (p.slice !== undefined || p.sliceLines !== undefined) {
        deleteMesh(sliceBuf);
        sliceBuf = p.slice ? uploadMesh(p.slice) : null;

        deleteLines(sliceOutlineBuf);
        if (p.sliceLines) {
          var sp = b64ToF32(p.sliceLines);
          if (sp.length) {
            var sc = new Float32Array(sp.length);
            for (var m = 0; m < sp.length / 3; m++) {
              sc[m * 3] = 1.0; sc[m * 3 + 1] = 0.68; sc[m * 3 + 2] = 0.2;
            }
            sliceOutlineBuf = uploadLines(sp, sc);
          } else {
            sliceOutlineBuf = null;
          }
        } else {
          sliceOutlineBuf = null;
        }
      }

      deleteMesh(curtainBuf); curtainBuf = null;
      deleteLines(curveBuf); curveBuf = null;
      deleteLines(arrowBuf); arrowBuf = null;
      deleteLines(vectorFieldBuf); vectorFieldBuf = null;
      if (p.lineOverlay) {
        var lo = p.lineOverlay;
        if (lo.curtain) curtainBuf = uploadMesh(lo.curtain);
        if (lo.curveLines) {
          var cl = b64ToF32(lo.curveLines);
          if (cl.length) {
            var clCol = new Float32Array(cl.length);
            for (var ci2 = 0; ci2 < cl.length / 3; ci2++) {
              clCol[ci2 * 3] = 0.22; clCol[ci2 * 3 + 1] = 0.74; clCol[ci2 * 3 + 2] = 0.97;
            }
            curveBuf = uploadLines(cl, clCol);
          }
        }
        if (lo.arrowLines) {
          var al = b64ToF32(lo.arrowLines);
          if (al.length) {
            var alCol = new Float32Array(al.length);
            for (var ai2 = 0; ai2 < al.length / 3; ai2++) {
              alCol[ai2 * 3] = 0.98; alCol[ai2 * 3 + 1] = 0.75; alCol[ai2 * 3 + 2] = 0.14;
            }
            arrowBuf = uploadLines(al, alCol);
          }
        }
        if (lo.vectorFieldLines && lo.vectorFieldColors) {
          var vfl = b64ToF32(lo.vectorFieldLines);
          var vfc = b64ToF32(lo.vectorFieldColors);
          if (vfl.length && vfc.length === vfl.length) {
            vectorFieldBuf = uploadLines(vfl, vfc);
          }
        }
      }

      syncMarkerPool(p.keyMarkers);
      buildGuides(p.bounds, p.wireframe);
      scheduleDraw();
    },
    setProjections: function (p) {
      for (var j = 0; j < projBufs.length; j++) deleteMesh(projBufs[j]);
      projBufs = (p.projs || []).map(uploadMesh).filter(Boolean);

      for (var k = 0; k < projLineBufs.length; k++) deleteLines(projLineBufs[k]);
      projLineBufs = (p.projLines || []).map(function (o) {
        var pos = b64ToF32(o.lines);
        if (!pos.length) return null;
        var col = new Float32Array(pos.length);
        for (var q = 0; q < pos.length / 3; q++) {
          col[q * 3] = o.color[0]; col[q * 3 + 1] = o.color[1]; col[q * 3 + 2] = o.color[2];
        }
        return uploadLines(pos, col);
      }).filter(Boolean);
      scheduleDraw();
    },
    setSlice: function (p) {
      deleteMesh(sliceBuf);
      sliceBuf = p && p.slice ? uploadMesh(p.slice) : null;

      deleteLines(sliceOutlineBuf);
      if (p && p.sliceLines) {
        var sp = b64ToF32(p.sliceLines);
        if (sp.length) {
          var sc = new Float32Array(sp.length);
          for (var m = 0; m < sp.length / 3; m++) {
            sc[m * 3] = 1.0; sc[m * 3 + 1] = 0.68; sc[m * 3 + 2] = 0.2;
          }
          sliceOutlineBuf = uploadLines(sp, sc);
        } else {
          sliceOutlineBuf = null;
        }
      } else {
        sliceOutlineBuf = null;
      }
      scheduleDraw();
    },
    setVisuals: function (v) {
      state.showWireframe = !!v.showWireframe;
      state.showNumbers = v.showNumbers !== false;
      state.clipEnabled = !!v.clipEnabled;
      state.clipPlane = v.clipPlane || [0, 0, 1, 0];
      if (typeof v.maxDpr === 'number' && v.maxDpr > 0) {
        state.maxDpr = v.maxDpr;
      }
      scheduleDraw();
    },
    setCamera: function (c) {
      presetIsCustom = false;
      state.az = c.azimuth;
      state.el = c.elevation;
      state.dist = c.distance;
      scheduleDraw();
    },
    zoom: function (delta) {
      state.dist = Math.max(1.8, Math.min(35, state.dist + delta));
      scheduleDraw();
    },
    setInteractionMode: function (mode) {
      state.interactionMode = mode === 'pan' ? 'pan' : 'orbit';
    },
    resetPan: function () {
      state.panOffset = [0, 0, 0];
      scheduleDraw();
    }
  };

  buildGuides(state.bounds, '');
  draw();
  postRN({ type: 'ready' });
  setTimeout(function () { postRN({ type: 'ready' }); }, 150);
})();
</script>
</body>
</html>`;
}
