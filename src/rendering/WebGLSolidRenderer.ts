import type { LineCurveOverlay3D } from '../domains/LineIntegrals';
import { BoundingBox3D, TriangleMesh } from '../domains/SolidGeometry';
import { lookAtMat4, Mat4, multiplyMat4, orbitCameraPosition, perspectiveMat4, Vec3 } from './math3d';

const MESH_VERTEX_SHADER = `
  attribute vec3 aPosition;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  uniform mat4 uMVP;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  void main() {
    vNormal = aNormal;
    vColor = aColor;
    vWorldPos = aPosition;
    gl_Position = uMVP * vec4(aPosition, 1.0);
  }
`;

const MESH_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vWorldPos;
  uniform vec3 uEyePos;
  uniform vec3 uLightDir1;
  uniform vec3 uLightDir2;
  uniform float uAlpha;
  uniform float uClipEnabled;
  uniform vec4 uClipPlane;
  void main() {
    if (uClipEnabled > 0.5) {
      if (dot(vWorldPos, uClipPlane.xyz) > uClipPlane.w) {
        discard;
      }
    }
    vec3 N = normalize(vNormal);
    vec3 V = normalize(uEyePos - vWorldPos);
    if (dot(N, V) < 0.0) {
      N = -N;
    }

    vec3 L1 = normalize(uLightDir1);
    vec3 L2 = normalize(uLightDir2);

    float diff1 = max(dot(N, L1), 0.0);
    float diff2 = max(dot(N, L2), 0.0);

    vec3 H1 = normalize(L1 + V);
    float spec = pow(max(dot(N, H1), 0.0), 28.0) * 0.22;
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.12;

    float lighting = 0.28 + 0.56 * diff1 + 0.24 * diff2;
    vec3 litColor = clamp(vColor * lighting + vec3(spec + rim * 0.7), 0.0, 1.0);
    gl_FragColor = vec4(litColor, uAlpha);
  }
`;

const LINE_VERTEX_SHADER = `
  attribute vec3 aPosition;
  attribute vec3 aColor;
  uniform mat4 uMVP;
  varying vec3 vColor;
  void main() {
    vColor = aColor;
    gl_Position = uMVP * vec4(aPosition, 1.0);
  }
`;

const LINE_FRAGMENT_SHADER = `
  precision mediump float;
  varying vec3 vColor;
  uniform float uAlpha;
  void main() {
    gl_FragColor = vec4(vColor, uAlpha);
  }
`;

interface MeshBuffers {
  posBuf: WebGLBuffer;
  normBuf: WebGLBuffer;
  colBuf: WebGLBuffer;
  vertexCount: number;
}

interface LineBuffers {
  posBuf: WebGLBuffer;
  colBuf: WebGLBuffer;
  vertexCount: number;
}

export interface RenderSceneState {
  cameraAzimuth: number;
  cameraElevation: number;
  cameraDistance: number;
  target: Vec3;
  showWireframe: boolean;
  clipEnabled: boolean;
  clipPlane: [number, number, number, number];
}

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('No se pudo crear el shader WebGL.');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader) || 'Error desconocido';
    gl.deleteShader(shader);
    throw new Error(`Error compilando shader: ${info}`);
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('No se pudo crear el programa WebGL.');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog) || 'Error enlazando programa';
    gl.deleteProgram(prog);
    throw new Error(info);
  }
  return prog;
}

export class WebGLSolidRenderer {
  private readonly gl: WebGLRenderingContext & { endFrameEXP?: () => void };
  private readonly meshProg: WebGLProgram;
  private readonly lineProg: WebGLProgram;

  // Cached attribute & uniform locations
  private readonly meshLocs: {
    aPos: number;
    aNorm: number;
    aCol: number;
    uMVP: WebGLUniformLocation | null;
    uEyePos: WebGLUniformLocation | null;
    uLightDir1: WebGLUniformLocation | null;
    uLightDir2: WebGLUniformLocation | null;
    uAlpha: WebGLUniformLocation | null;
    uClipEnabled: WebGLUniformLocation | null;
    uClipPlane: WebGLUniformLocation | null;
  };

  private readonly lineLocs: {
    aPos: number;
    aCol: number;
    uMVP: WebGLUniformLocation | null;
    uAlpha: WebGLUniformLocation | null;
  };

  private solidBuf: MeshBuffers | null = null;
  private creaseBuf: LineBuffers | null = null;
  private projBuffers: MeshBuffers[] = [];
  private projLineBuffers: LineBuffers[] = [];
  private refBuffers: MeshBuffers[] = [];
  private sliceBuf: MeshBuffers | null = null;

  private axesBuf: LineBuffers | null = null;
  private gridBuf: LineBuffers | null = null;
  private wireframeBuf: LineBuffers | null = null;
  private sliceOutlineBuf: LineBuffers | null = null;

  private curtainBuf: MeshBuffers | null = null;
  private curveBuf: LineBuffers | null = null;
  private arrowBuf: LineBuffers | null = null;
  private vectorFieldBuf: LineBuffers | null = null;

  constructor(gl: WebGLRenderingContext & { endFrameEXP?: () => void }) {
    this.gl = gl;
    this.meshProg = createProgram(gl, MESH_VERTEX_SHADER, MESH_FRAGMENT_SHADER);
    this.lineProg = createProgram(gl, LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);

    this.meshLocs = {
      aPos: gl.getAttribLocation(this.meshProg, 'aPosition'),
      aNorm: gl.getAttribLocation(this.meshProg, 'aNormal'),
      aCol: gl.getAttribLocation(this.meshProg, 'aColor'),
      uMVP: gl.getUniformLocation(this.meshProg, 'uMVP'),
      uEyePos: gl.getUniformLocation(this.meshProg, 'uEyePos'),
      uLightDir1: gl.getUniformLocation(this.meshProg, 'uLightDir1'),
      uLightDir2: gl.getUniformLocation(this.meshProg, 'uLightDir2'),
      uAlpha: gl.getUniformLocation(this.meshProg, 'uAlpha'),
      uClipEnabled: gl.getUniformLocation(this.meshProg, 'uClipEnabled'),
      uClipPlane: gl.getUniformLocation(this.meshProg, 'uClipPlane'),
    };

    this.lineLocs = {
      aPos: gl.getAttribLocation(this.lineProg, 'aPosition'),
      aCol: gl.getAttribLocation(this.lineProg, 'aColor'),
      uMVP: gl.getUniformLocation(this.lineProg, 'uMVP'),
      uAlpha: gl.getUniformLocation(this.lineProg, 'uAlpha'),
    };
  }

  private uploadMesh(mesh: TriangleMesh): MeshBuffers | null {
    if (mesh.vertexCount === 0 || this.gl.isContextLost()) return null;
    const gl = this.gl;
    const posBuf = gl.createBuffer();
    const normBuf = gl.createBuffer();
    const colBuf = gl.createBuffer();
    if (!posBuf || !normBuf || !colBuf) return null;

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);

    return { posBuf, normBuf, colBuf, vertexCount: mesh.vertexCount };
  }

  private deleteMesh(buf: MeshBuffers | null): void {
    if (!buf || this.gl.isContextLost()) return;
    this.gl.deleteBuffer(buf.posBuf);
    this.gl.deleteBuffer(buf.normBuf);
    this.gl.deleteBuffer(buf.colBuf);
  }

  private uploadLines(positions: Float32Array, colors: Float32Array): LineBuffers | null {
    if (positions.length === 0 || this.gl.isContextLost()) return null;
    const gl = this.gl;
    const posBuf = gl.createBuffer();
    const colBuf = gl.createBuffer();
    if (!posBuf || !colBuf) return null;

    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);

    return { posBuf, colBuf, vertexCount: positions.length / 3 };
  }

  private deleteLines(buf: LineBuffers | null): void {
    if (!buf || this.gl.isContextLost()) return;
    this.gl.deleteBuffer(buf.posBuf);
    this.gl.deleteBuffer(buf.colBuf);
  }

  setSolidMesh(mesh: TriangleMesh): void {
    this.deleteMesh(this.solidBuf);
    this.solidBuf = this.uploadMesh(mesh);
  }

  setCreaseLines(lines: Float32Array | null): void {
    this.deleteLines(this.creaseBuf);
    if (lines && lines.length > 0) {
      const count = lines.length / 3;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = 0.06;
        colors[i * 3 + 1] = 0.1;
        colors[i * 3 + 2] = 0.18;
      }
      this.creaseBuf = this.uploadLines(lines, colors);
    } else {
      this.creaseBuf = null;
    }
  }

  setProjectionMeshes(
    meshes: TriangleMesh[],
    outlines: Array<{ lines: Float32Array; color: [number, number, number] }> = []
  ): void {
    for (const b of this.projBuffers) this.deleteMesh(b);
    this.projBuffers = meshes
      .map((m) => this.uploadMesh(m))
      .filter((b): b is MeshBuffers => b !== null);

    for (const lb of this.projLineBuffers) this.deleteLines(lb);
    this.projLineBuffers = outlines
      .map((o) => {
        if (o.lines.length === 0) return null;
        const count = o.lines.length / 3;
        const cols = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
          cols[i * 3] = o.color[0];
          cols[i * 3 + 1] = o.color[1];
          cols[i * 3 + 2] = o.color[2];
        }
        return this.uploadLines(o.lines, cols);
      })
      .filter((b): b is LineBuffers => b !== null);
  }

  setReferenceMeshes(meshes: TriangleMesh[]): void {
    for (const b of this.refBuffers) this.deleteMesh(b);
    this.refBuffers = meshes
      .map((m) => this.uploadMesh(m))
      .filter((b): b is MeshBuffers => b !== null);
  }

  setSlice(mesh: TriangleMesh | null, contourLines: Float32Array | null): void {
    this.deleteMesh(this.sliceBuf);
    this.sliceBuf = mesh ? this.uploadMesh(mesh) : null;

    this.deleteLines(this.sliceOutlineBuf);
    if (contourLines && contourLines.length > 0) {
      const count = contourLines.length / 3;
      const colors = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        colors[i * 3] = 1.0;
        colors[i * 3 + 1] = 0.68;
        colors[i * 3 + 2] = 0.2;
      }
      this.sliceOutlineBuf = this.uploadLines(contourLines, colors);
    } else {
      this.sliceOutlineBuf = null;
    }
  }

  setLineOverlay(overlay: LineCurveOverlay3D | null): void {
    this.deleteMesh(this.curtainBuf);
    this.deleteLines(this.curveBuf);
    this.deleteLines(this.arrowBuf);
    this.deleteLines(this.vectorFieldBuf);
    this.curtainBuf = null;
    this.curveBuf = null;
    this.arrowBuf = null;
    this.vectorFieldBuf = null;

    if (!overlay || overlay.isEmpty) return;

    if (overlay.curtainMesh.vertexCount > 0) {
      this.curtainBuf = this.uploadMesh(overlay.curtainMesh);
    }
    if (overlay.curveLines.length > 0) {
      const count = overlay.curveLines.length / 3;
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = 0.22;
        cols[i * 3 + 1] = 0.74;
        cols[i * 3 + 2] = 0.97;
      }
      this.curveBuf = this.uploadLines(overlay.curveLines, cols);
    }
    if (overlay.arrowLines.length > 0) {
      const count = overlay.arrowLines.length / 3;
      const cols = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        cols[i * 3] = 0.98;
        cols[i * 3 + 1] = 0.75;
        cols[i * 3 + 2] = 0.14;
      }
      this.arrowBuf = this.uploadLines(overlay.arrowLines, cols);
    }
    if (overlay.vectorFieldLines.length > 0) {
      this.vectorFieldBuf = this.uploadLines(overlay.vectorFieldLines, overlay.vectorFieldColors);
    }
  }

  setBoundsAndGuides(bounds: BoundingBox3D, wireframeEdges: Float32Array): void {
    this.deleteLines(this.axesBuf);
    this.deleteLines(this.gridBuf);
    this.deleteLines(this.wireframeBuf);

    const xLen = Math.max(2.5, bounds.maxX + 0.8);
    const yLen = Math.max(2.5, bounds.maxY + 0.8);
    const zLen = Math.max(2.5, bounds.maxZ + 0.8);
    const xMin = Math.min(0, bounds.minX - 0.3);
    const yMin = Math.min(0, bounds.minY - 0.3);
    const zMin = Math.min(0, bounds.minZ - 0.3);

    const axesPosArr: number[] = [
      xMin, 0, 0, xLen, 0, 0,
      0, yMin, 0, 0, yLen, 0,
      0, 0, zMin, 0, 0, zLen,
    ];
    const axesColArr: number[] = [
      0.96, 0.38, 0.38, 0.96, 0.38, 0.38,
      0.22, 0.86, 0.56, 0.22, 0.86, 0.56,
      0.24, 0.68, 0.98, 0.24, 0.68, 0.98,
    ];

    const maxSpan = Math.max(
      bounds.maxX - bounds.minX,
      bounds.maxY - bounds.minY,
      bounds.maxZ - bounds.minZ
    );
    const tickStep = maxSpan > 9 ? 2 : 1;
    const tickLen = Math.max(0.08, maxSpan * 0.022);
    const pushTick = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      r: number,
      g: number,
      b: number
    ) => {
      axesPosArr.push(x0, y0, z0, x1, y1, z1);
      axesColArr.push(r, g, b, r, g, b);
    };

    for (let x = Math.ceil(xMin / tickStep) * tickStep; x <= Math.floor(xLen); x += tickStep) {
      if (x === 0) continue;
      pushTick(x, -tickLen, 0, x, tickLen, 0, 0.96, 0.38, 0.38);
    }
    for (let y = Math.ceil(yMin / tickStep) * tickStep; y <= Math.floor(yLen); y += tickStep) {
      if (y === 0) continue;
      pushTick(-tickLen, y, 0, tickLen, y, 0, 0.22, 0.86, 0.56);
    }
    for (let z = Math.ceil(zMin / tickStep) * tickStep; z <= Math.floor(zLen); z += tickStep) {
      if (z === 0) continue;
      pushTick(-tickLen, 0, z, tickLen, 0, z, 0.24, 0.68, 0.98);
    }

    this.axesBuf = this.uploadLines(new Float32Array(axesPosArr), new Float32Array(axesColArr));

    const gridPos: number[] = [];
    const gridCol: number[] = [];
    const gx0 = Math.floor(bounds.minX);
    const gx1 = Math.ceil(bounds.maxX);
    const gy0 = Math.floor(bounds.minY);
    const gy1 = Math.ceil(bounds.maxY);
    const gz = bounds.minZ;
    for (let x = gx0; x <= gx1; x++) {
      gridPos.push(x, bounds.minY, gz, x, bounds.maxY, gz);
      gridCol.push(0.16, 0.22, 0.33, 0.16, 0.22, 0.33);
    }
    for (let y = gy0; y <= gy1; y++) {
      gridPos.push(bounds.minX, y, gz, bounds.maxX, y, gz);
      gridCol.push(0.16, 0.22, 0.33, 0.16, 0.22, 0.33);
    }
    this.gridBuf = this.uploadLines(new Float32Array(gridPos), new Float32Array(gridCol));

    const wfCount = wireframeEdges.length / 3;
    const wfCol = new Float32Array(wfCount * 3);
    for (let i = 0; i < wfCount; i++) {
      wfCol[i * 3] = 0.24;
      wfCol[i * 3 + 1] = 0.32;
      wfCol[i * 3 + 2] = 0.46;
    }
    this.wireframeBuf = this.uploadLines(wireframeEdges, wfCol);
  }

  computeCameraAndMVP(
    state: RenderSceneState,
    width: number,
    height: number
  ): { mvp: Mat4; eye: Vec3 } {
    const aspect = height > 0 ? width / height : 1;
    const proj = perspectiveMat4((42 * Math.PI) / 180, aspect, 0.1, 200);
    const eye = orbitCameraPosition(
      state.cameraAzimuth,
      state.cameraElevation,
      state.cameraDistance,
      state.target
    );
    const view = lookAtMat4(eye, state.target, [0, 0, 1]);
    return { mvp: multiplyMat4(proj, view), eye };
  }

  private drawMeshBuffer(
    buf: MeshBuffers,
    mvp: Mat4,
    eye: Vec3,
    alpha: number,
    clipEnabled: boolean,
    clipPlane: [number, number, number, number]
  ): void {
    const gl = this.gl;
    const L = this.meshLocs;
    gl.useProgram(this.meshProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
    gl.enableVertexAttribArray(L.aPos);
    gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.normBuf);
    gl.enableVertexAttribArray(L.aNorm);
    gl.vertexAttribPointer(L.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.colBuf);
    gl.enableVertexAttribArray(L.aCol);
    gl.vertexAttribPointer(L.aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(L.uMVP, false, mvp);
    gl.uniform3f(L.uEyePos, eye[0], eye[1], eye[2]);
    gl.uniform3f(L.uLightDir1, 0.65, 0.55, 0.9);
    gl.uniform3f(L.uLightDir2, -0.7, -0.4, 0.35);
    gl.uniform1f(L.uAlpha, alpha);
    gl.uniform1f(L.uClipEnabled, clipEnabled ? 1.0 : 0.0);
    gl.uniform4f(L.uClipPlane, clipPlane[0], clipPlane[1], clipPlane[2], clipPlane[3]);

    gl.drawArrays(gl.TRIANGLES, 0, buf.vertexCount);
    gl.disableVertexAttribArray(L.aPos);
    gl.disableVertexAttribArray(L.aNorm);
    gl.disableVertexAttribArray(L.aCol);
  }

  private drawLinesBuffer(buf: LineBuffers, mvp: Mat4, alpha: number): void {
    const gl = this.gl;
    const L = this.lineLocs;
    gl.useProgram(this.lineProg);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
    gl.enableVertexAttribArray(L.aPos);
    gl.vertexAttribPointer(L.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.colBuf);
    gl.enableVertexAttribArray(L.aCol);
    gl.vertexAttribPointer(L.aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(L.uMVP, false, mvp);
    gl.uniform1f(L.uAlpha, alpha);

    gl.drawArrays(gl.LINES, 0, buf.vertexCount);
    gl.disableVertexAttribArray(L.aPos);
    gl.disableVertexAttribArray(L.aCol);
  }

  render(state: RenderSceneState, width: number, height: number): Mat4 {
    const gl = this.gl;
    if (gl.isContextLost()) {
      return new Float32Array(16);
    }

    const fbW = gl.drawingBufferWidth || width;
    const fbH = gl.drawingBufferHeight || height;
    gl.viewport(0, 0, fbW, fbH);
    gl.clearColor(0.027, 0.043, 0.078, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    const { mvp, eye } = this.computeCameraAndMVP(state, fbW, fbH);

    // 1. Opaque guides
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (this.gridBuf) this.drawLinesBuffer(this.gridBuf, mvp, 1.0);
    if (this.axesBuf) this.drawLinesBuffer(this.axesBuf, mvp, 1.0);
    if (state.showWireframe && this.wireframeBuf) {
      this.drawLinesBuffer(this.wireframeBuf, mvp, 1.0);
    }

    // 2. Opaque main solid + crisp intersection creases
    if (this.solidBuf) {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.0, 1.0);
      this.drawMeshBuffer(this.solidBuf, mvp, eye, 1.0, state.clipEnabled, state.clipPlane);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    if (this.creaseBuf && !state.clipEnabled) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this.drawLinesBuffer(this.creaseBuf, mvp, 0.8);
      gl.disable(gl.BLEND);
    }

    // 3. Translucent overlays (projections without double-blending, reference surfaces, slice)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // Use LESS + depthMask(true) so overlapping projected solid triangles never double-blend
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    for (const pb of this.projBuffers) {
      this.drawMeshBuffer(pb, mvp, eye, 0.34, false, [0, 0, 0, 0]);
    }
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);

    for (const plb of this.projLineBuffers) {
      this.drawLinesBuffer(plb, mvp, 0.9);
    }
    const refAlpha = this.solidBuf ? 0.28 : 0.78;
    for (const rb of this.refBuffers) {
      this.drawMeshBuffer(rb, mvp, eye, refAlpha, false, [0, 0, 0, 0]);
    }
    if (this.sliceBuf) {
      this.drawMeshBuffer(this.sliceBuf, mvp, eye, 0.52, false, [0, 0, 0, 0]);
    }
    if (this.sliceOutlineBuf) {
      this.drawLinesBuffer(this.sliceOutlineBuf, mvp, 1.0);
    }

    if (this.curtainBuf) {
      this.drawMeshBuffer(this.curtainBuf, mvp, eye, 0.36, false, [0, 0, 0, 0]);
    }
    gl.depthMask(true);
    if (this.vectorFieldBuf) {
      this.drawLinesBuffer(this.vectorFieldBuf, mvp, 0.95);
    }
    if (this.curveBuf) {
      this.drawLinesBuffer(this.curveBuf, mvp, 1.0);
    }
    if (this.arrowBuf) {
      this.drawLinesBuffer(this.arrowBuf, mvp, 1.0);
    }
    gl.disable(gl.BLEND);

    if (typeof gl.endFrameEXP === 'function') {
      gl.endFrameEXP();
    }
    return mvp;
  }

  dispose(): void {
    if (this.gl.isContextLost()) return;
    this.deleteMesh(this.solidBuf);
    this.deleteLines(this.creaseBuf);
    this.projBuffers.forEach((b) => this.deleteMesh(b));
    this.projLineBuffers.forEach((b) => this.deleteLines(b));
    this.refBuffers.forEach((b) => this.deleteMesh(b));
    this.deleteMesh(this.sliceBuf);
    this.deleteLines(this.axesBuf);
    this.deleteLines(this.gridBuf);
    this.deleteLines(this.wireframeBuf);
    this.deleteLines(this.sliceOutlineBuf);
    this.deleteMesh(this.curtainBuf);
    this.deleteLines(this.curveBuf);
    this.deleteLines(this.arrowBuf);
    this.deleteLines(this.vectorFieldBuf);
    this.gl.deleteProgram(this.meshProg);
    this.gl.deleteProgram(this.lineProg);
  }
}
