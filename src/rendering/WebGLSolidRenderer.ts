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
  uniform vec3 uLightDir1;
  uniform vec3 uLightDir2;
  uniform float uAlpha;
  uniform vec4 uClipPlane;
  void main() {
    if (uClipPlane.w > 0.5) {
      if (dot(vWorldPos, uClipPlane.xyz) > 0.0) {
        discard;
      }
      // Wait: uClipPlane encodes (nx, ny, nz, -value) when active? Let's pass uClipActive separately or encode carefully.
    }
    vec3 N = normalize(vNormal);
    float d1 = abs(dot(N, normalize(uLightDir1)));
    float d2 = abs(dot(N, normalize(uLightDir2)));
    float lighting = 0.34 + 0.48 * d1 + 0.22 * d2;
    vec3 litColor = clamp(vColor * lighting, 0.0, 1.0);
    gl_FragColor = vec4(litColor, uAlpha);
  }
`;

// Use explicit uClipEnabled uniform so clip plane offset d can be any real number
const MESH_FRAGMENT_SHADER_CLEAN = `
  precision mediump float;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vWorldPos;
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
    float d1 = abs(dot(N, normalize(uLightDir1)));
    float d2 = abs(dot(N, normalize(uLightDir2)));
    float lighting = 0.34 + 0.48 * d1 + 0.22 * d2;
    vec3 litColor = clamp(vColor * lighting, 0.0, 1.0);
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

  private solidBuf: MeshBuffers | null = null;
  private projBuffers: MeshBuffers[] = [];
  private refBuffers: MeshBuffers[] = [];
  private sliceBuf: MeshBuffers | null = null;

  private axesBuf: LineBuffers | null = null;
  private gridBuf: LineBuffers | null = null;
  private wireframeBuf: LineBuffers | null = null;
  private sliceOutlineBuf: LineBuffers | null = null;

  constructor(gl: WebGLRenderingContext & { endFrameEXP?: () => void }) {
    this.gl = gl;
    void MESH_FRAGMENT_SHADER;
    this.meshProg = createProgram(gl, MESH_VERTEX_SHADER, MESH_FRAGMENT_SHADER_CLEAN);
    this.lineProg = createProgram(gl, LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);
  }

  private uploadMesh(mesh: TriangleMesh): MeshBuffers | null {
    if (mesh.vertexCount === 0) return null;
    const gl = this.gl;
    const posBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.positions, gl.STATIC_DRAW);

    const normBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.normals, gl.STATIC_DRAW);

    const colBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.colors, gl.STATIC_DRAW);

    return { posBuf, normBuf, colBuf, vertexCount: mesh.vertexCount };
  }

  private deleteMesh(buf: MeshBuffers | null): void {
    if (!buf) return;
    this.gl.deleteBuffer(buf.posBuf);
    this.gl.deleteBuffer(buf.normBuf);
    this.gl.deleteBuffer(buf.colBuf);
  }

  private uploadLines(positions: Float32Array, colors: Float32Array): LineBuffers | null {
    if (positions.length === 0) return null;
    const gl = this.gl;
    const posBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    const colBuf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
    gl.bufferData(gl.ARRAY_BUFFER, colors, gl.STATIC_DRAW);

    return { posBuf, colBuf, vertexCount: positions.length / 3 };
  }

  private deleteLines(buf: LineBuffers | null): void {
    if (!buf) return;
    this.gl.deleteBuffer(buf.posBuf);
    this.gl.deleteBuffer(buf.colBuf);
  }

  setSolidMesh(mesh: TriangleMesh): void {
    this.deleteMesh(this.solidBuf);
    this.solidBuf = this.uploadMesh(mesh);
  }

  setProjectionMeshes(meshes: TriangleMesh[]): void {
    for (const b of this.projBuffers) this.deleteMesh(b);
    this.projBuffers = meshes
      .map((m) => this.uploadMesh(m))
      .filter((b): b is MeshBuffers => b !== null);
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
        colors[i * 3 + 1] = 0.65;
        colors[i * 3 + 2] = 0.15;
      }
      this.sliceOutlineBuf = this.uploadLines(contourLines, colors);
    } else {
      this.sliceOutlineBuf = null;
    }
  }

  setBoundsAndGuides(bounds: BoundingBox3D, wireframeEdges: Float32Array): void {
    this.deleteLines(this.axesBuf);
    this.deleteLines(this.gridBuf);
    this.deleteLines(this.wireframeBuf);

    // Coordinate axes
    const xLen = Math.max(2.5, bounds.maxX + 0.8);
    const yLen = Math.max(2.5, bounds.maxY + 0.8);
    const zLen = Math.max(2.5, bounds.maxZ + 0.8);
    const xMin = Math.min(0, bounds.minX - 0.3);
    const yMin = Math.min(0, bounds.minY - 0.3);
    const zMin = Math.min(0, bounds.minZ - 0.3);

    const axesPos = new Float32Array([
      xMin, 0, 0, xLen, 0, 0,
      0, yMin, 0, 0, yLen, 0,
      0, 0, zMin, 0, 0, zLen,
    ]);
    const axesCol = new Float32Array([
      0.96, 0.38, 0.38, 0.96, 0.38, 0.38,
      0.22, 0.86, 0.56, 0.22, 0.86, 0.56,
      0.24, 0.68, 0.98, 0.24, 0.68, 0.98,
    ]);
    this.axesBuf = this.uploadLines(axesPos, axesCol);

    // Base grid at z = bounds.minZ
    const gridPos: number[] = [];
    const gridCol: number[] = [];
    const gx0 = Math.floor(bounds.minX);
    const gx1 = Math.ceil(bounds.maxX);
    const gy0 = Math.floor(bounds.minY);
    const gy1 = Math.ceil(bounds.maxY);
    const gz = bounds.minZ;
    for (let x = gx0; x <= gx1; x++) {
      gridPos.push(x, bounds.minY, gz, x, bounds.maxY, gz);
      gridCol.push(0.18, 0.24, 0.35, 0.18, 0.24, 0.35);
    }
    for (let y = gy0; y <= gy1; y++) {
      gridPos.push(bounds.minX, y, gz, bounds.maxX, y, gz);
      gridCol.push(0.18, 0.24, 0.35, 0.18, 0.24, 0.35);
    }
    this.gridBuf = this.uploadLines(new Float32Array(gridPos), new Float32Array(gridCol));

    // Wireframe bounding box
    const wfCount = wireframeEdges.length / 3;
    const wfCol = new Float32Array(wfCount * 3);
    for (let i = 0; i < wfCount; i++) {
      wfCol[i * 3] = 0.28;
      wfCol[i * 3 + 1] = 0.36;
      wfCol[i * 3 + 2] = 0.5;
    }
    this.wireframeBuf = this.uploadLines(wireframeEdges, wfCol);
  }

  computeMVP(state: RenderSceneState, width: number, height: number): Mat4 {
    const aspect = height > 0 ? width / height : 1;
    const proj = perspectiveMat4((42 * Math.PI) / 180, aspect, 0.1, 120);
    const eye = orbitCameraPosition(
      state.cameraAzimuth,
      state.cameraElevation,
      state.cameraDistance,
      state.target
    );
    const view = lookAtMat4(eye, state.target, [0, 0, 1]);
    return multiplyMat4(proj, view);
  }

  private drawMeshBuffer(
    buf: MeshBuffers,
    mvp: Mat4,
    alpha: number,
    clipEnabled: boolean,
    clipPlane: [number, number, number, number]
  ): void {
    const gl = this.gl;
    gl.useProgram(this.meshProg);

    const aPos = gl.getAttribLocation(this.meshProg, 'aPosition');
    const aNorm = gl.getAttribLocation(this.meshProg, 'aNormal');
    const aCol = gl.getAttribLocation(this.meshProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.normBuf);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.colBuf);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.meshProg, 'uMVP'), false, mvp);
    gl.uniform3f(gl.getUniformLocation(this.meshProg, 'uLightDir1'), 0.6, 0.5, 0.9);
    gl.uniform3f(gl.getUniformLocation(this.meshProg, 'uLightDir2'), -0.7, -0.4, 0.3);
    gl.uniform1f(gl.getUniformLocation(this.meshProg, 'uAlpha'), alpha);
    gl.uniform1f(gl.getUniformLocation(this.meshProg, 'uClipEnabled'), clipEnabled ? 1.0 : 0.0);
    gl.uniform4f(
      gl.getUniformLocation(this.meshProg, 'uClipPlane'),
      clipPlane[0],
      clipPlane[1],
      clipPlane[2],
      clipPlane[3]
    );

    gl.drawArrays(gl.TRIANGLES, 0, buf.vertexCount);
  }

  private drawLinesBuffer(buf: LineBuffers, mvp: Mat4, alpha: number): void {
    const gl = this.gl;
    gl.useProgram(this.lineProg);

    const aPos = gl.getAttribLocation(this.lineProg, 'aPosition');
    const aCol = gl.getAttribLocation(this.lineProg, 'aColor');

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.posBuf);
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, buf.colBuf);
    gl.enableVertexAttribArray(aCol);
    gl.vertexAttribPointer(aCol, 3, gl.FLOAT, false, 0, 0);

    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
    gl.uniform1f(gl.getUniformLocation(this.lineProg, 'uAlpha'), alpha);

    gl.drawArrays(gl.LINES, 0, buf.vertexCount);
  }

  render(state: RenderSceneState, width: number, height: number): Mat4 {
    const gl = this.gl;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0.043, 0.063, 0.125, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);

    const mvp = this.computeMVP(state, width, height);

    // 1. Opaque guides
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    if (this.gridBuf) this.drawLinesBuffer(this.gridBuf, mvp, 1.0);
    if (this.axesBuf) this.drawLinesBuffer(this.axesBuf, mvp, 1.0);
    if (state.showWireframe && this.wireframeBuf) {
      this.drawLinesBuffer(this.wireframeBuf, mvp, 1.0);
    }

    // 2. Opaque main solid
    if (this.solidBuf) {
      this.drawMeshBuffer(this.solidBuf, mvp, 1.0, state.clipEnabled, state.clipPlane);
    }

    // 3. Translucent overlays (projections, reference surfaces, slice)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);

    for (const pb of this.projBuffers) {
      this.drawMeshBuffer(pb, mvp, 0.35, false, [0, 0, 0, 0]);
    }
    for (const rb of this.refBuffers) {
      this.drawMeshBuffer(rb, mvp, 0.18, false, [0, 0, 0, 0]);
    }
    if (this.sliceBuf) {
      this.drawMeshBuffer(this.sliceBuf, mvp, 0.55, false, [0, 0, 0, 0]);
    }
    if (this.sliceOutlineBuf) {
      this.drawLinesBuffer(this.sliceOutlineBuf, mvp, 1.0);
    }

    gl.depthMask(true);
    gl.disable(gl.BLEND);

    if (typeof gl.endFrameEXP === 'function') {
      gl.endFrameEXP();
    }
    return mvp;
  }

  dispose(): void {
    this.deleteMesh(this.solidBuf);
    this.projBuffers.forEach((b) => this.deleteMesh(b));
    this.refBuffers.forEach((b) => this.deleteMesh(b));
    this.deleteMesh(this.sliceBuf);
    this.deleteLines(this.axesBuf);
    this.deleteLines(this.gridBuf);
    this.deleteLines(this.wireframeBuf);
    this.deleteLines(this.sliceOutlineBuf);
    this.gl.deleteProgram(this.meshProg);
    this.gl.deleteProgram(this.lineProg);
  }
}
