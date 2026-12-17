/**
 * WebGL2 renderer for the gallery slider.
 *
 * The DOM stays the source of truth for layout and interaction (Embla moves
 * the slide elements); each frame the caller passes the slides' rects and the
 * renderer redraws them as subdivided planes, deformed by scroll velocity.
 */

const SEGMENTS_X = 32;
const SEGMENTS_Y = 16;
/** Base zoom into the texture, leaving headroom for the parallax shift. */
const BASE_ZOOM = 1.12;
/** Extra zoom at the start of the reveal, settling to BASE_ZOOM. */
const REVEAL_ZOOM = 0.25;

const VERTEX_SHADER = /* glsl */ `#version 300 es
precision highp float;

in vec2 aPos;

uniform vec2 uResolution; // canvas size, CSS px
uniform vec4 uRect;       // slide x, y, w, h in CSS px (top-left origin)
uniform float uVelocity;  // smoothed, signed, -1..1 (positive = moving right)
uniform float uPress;     // 0..1 while the pointer is held

out vec2 vUv;
out float vEdge;

void main() {
  vUv = aPos;

  vec2 center = uRect.xy + uRect.zw * 0.5;
  vec2 p = uRect.xy + aPos * uRect.zw;

  // Grab: shrink the slide around its own center.
  p = center + (p - center) * (1.0 - 0.06 * uPress);

  float speed = abs(uVelocity);
  float sx = p.x / uResolution.x * 2.0 - 1.0;
  float edge = speed * sx * sx;

  // Curved glass: slides pinch vertically toward the screen edges.
  float cy = uResolution.y * 0.5;
  p.y = cy + (p.y - cy) * (1.0 - 0.2 * edge);

  // Drag: the middle of each slide trails behind its edges like a sail.
  float ny = aPos.y * 2.0 - 1.0;
  p.x -= uVelocity * uResolution.x * 0.035 * (1.0 - ny * ny);

  vEdge = edge;
  gl_Position = vec4(
    p.x / uResolution.x * 2.0 - 1.0,
    1.0 - p.y / uResolution.y * 2.0,
    0.0,
    1.0
  );
}
`;

const FRAGMENT_SHADER = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
in float vEdge;

uniform sampler2D uTexture;
uniform vec2 uCover;      // object-fit: cover uv scale
uniform float uParallax;  // slide center offset from canvas center, in canvas widths
uniform float uVelocity;
uniform float uReveal;    // 0..1
uniform float uZoom;

out vec4 outColor;

void main() {
  // Reveal: a slanted, soft-edged wipe from the bottom edge up.
  const float slant = 0.15;
  const float soft = 0.03;
  float front = uReveal * (1.0 + slant + soft) - vUv.x * slant;
  float alpha = 1.0 - smoothstep(front - soft, front, 1.0 - vUv.y);
  if (alpha <= 0.0) discard;

  vec2 scale = uCover / uZoom;
  vec2 uv = (vUv - 0.5) * scale + 0.5;
  // Parallax: the image lags behind its frame, within the zoom headroom.
  uv.x += clamp(uParallax, -1.0, 1.0) * (1.0 - scale.x) * 0.5;

  // RGB split along the direction of travel.
  float shift = uVelocity * 0.006;
  vec3 color = vec3(
    texture(uTexture, uv + vec2(shift, 0.0)).r,
    texture(uTexture, uv).g,
    texture(uTexture, uv - vec2(shift, 0.0)).b
  );

  // Toward the screen edges, motion drains colour and light.
  float luma = dot(color, vec3(0.299, 0.587, 0.114));
  color = mix(color, vec3(luma), clamp(vEdge * 0.8, 0.0, 1.0));
  color *= 1.0 - 0.35 * vEdge;

  // Caption legibility: darken the bottom half (was a CSS gradient).
  color *= 1.0 - 0.3 * clamp((vUv.y - 0.5) * 2.0, 0.0, 1.0);

  outColor = vec4(color * alpha, alpha);
}
`;

export interface SlideRect {
  index: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SliderFrame {
  /** Canvas size in CSS px. */
  width: number;
  height: number;
  velocity: number;
  press: number;
  reveal: number;
}

interface SlideTexture {
  texture: WebGLTexture;
  width: number;
  height: number;
}

type UniformName =
  | "uResolution"
  | "uRect"
  | "uVelocity"
  | "uPress"
  | "uTexture"
  | "uCover"
  | "uParallax"
  | "uReveal"
  | "uZoom";

const UNIFORMS: UniformName[] = [
  "uResolution",
  "uRect",
  "uVelocity",
  "uPress",
  "uTexture",
  "uCover",
  "uParallax",
  "uReveal",
  "uZoom",
];

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Slider shader failed to compile: ${log}`);
  }
  return shader;
}

function createGrid() {
  const positions = new Float32Array((SEGMENTS_X + 1) * (SEGMENTS_Y + 1) * 2);
  let p = 0;
  for (let y = 0; y <= SEGMENTS_Y; y++) {
    for (let x = 0; x <= SEGMENTS_X; x++) {
      positions[p++] = x / SEGMENTS_X;
      positions[p++] = y / SEGMENTS_Y;
    }
  }
  const indices = new Uint16Array(SEGMENTS_X * SEGMENTS_Y * 6);
  let i = 0;
  for (let y = 0; y < SEGMENTS_Y; y++) {
    for (let x = 0; x < SEGMENTS_X; x++) {
      const a = y * (SEGMENTS_X + 1) + x;
      const b = a + SEGMENTS_X + 1;
      indices[i++] = a;
      indices[i++] = b;
      indices[i++] = a + 1;
      indices[i++] = a + 1;
      indices[i++] = b;
      indices[i++] = b + 1;
    }
  }
  return { positions, indices };
}

export class SliderRenderer {
  private readonly program: WebGLProgram;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffers: WebGLBuffer[];
  private readonly uniforms: Record<UniformName, WebGLUniformLocation | null>;
  private readonly indexCount: number;
  private readonly textures: Array<SlideTexture | undefined> = [];
  private disposed = false;

  /** Returns null when WebGL2 is unavailable or the shaders do not compile. */
  static create(canvas: HTMLCanvasElement): SliderRenderer | null {
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
    if (!gl) return null;
    try {
      return new SliderRenderer(canvas, gl);
    } catch (error) {
      console.warn(error);
      return null;
    }
  }

  private constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly gl: WebGL2RenderingContext,
  ) {
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(`Slider program failed to link: ${log}`);
    }
    this.program = program;

    const { positions, indices } = createGrid();
    this.indexCount = indices.length;
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const positionBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
    const indexBuffer = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    this.buffers = [positionBuffer, indexBuffer];

    this.uniforms = Object.fromEntries(
      UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
    ) as Record<UniformName, WebGLUniformLocation | null>;

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
  }

  hasTexture(index: number): boolean {
    return this.textures[index] !== undefined;
  }

  /** Fetches (CORS) and uploads a slide image. Rejects if it cannot be used. */
  async loadTexture(index: number, src: string, signal: AbortSignal) {
    const response = await fetch(src, { mode: "cors", signal });
    if (!response.ok) throw new Error(`${response.status} loading ${src}`);
    const bitmap = await createImageBitmap(await response.blob());
    if (this.disposed) {
      bitmap.close();
      return;
    }
    const { gl } = this;
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.textures[index] = { texture, width: bitmap.width, height: bitmap.height };
    bitmap.close();
  }

  render(frame: SliderFrame, slides: readonly SlideRect[]) {
    const { gl, canvas, uniforms: u } = this;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.round(frame.width * dpr);
    const pixelHeight = Math.round(frame.height * dpr);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);
    gl.uniform2f(u.uResolution, frame.width, frame.height);
    gl.uniform1f(u.uVelocity, frame.velocity);
    gl.uniform1f(u.uPress, frame.press);
    gl.uniform1f(u.uReveal, frame.reveal);
    gl.uniform1f(u.uZoom, BASE_ZOOM + REVEAL_ZOOM * (1 - frame.reveal));
    gl.uniform1i(u.uTexture, 0);
    gl.activeTexture(gl.TEXTURE0);

    // The sail bow can push a slide past its rect; cull with that margin.
    const margin = frame.width * 0.05;
    for (const slide of slides) {
      const tex = this.textures[slide.index];
      if (!tex || slide.w <= 0 || slide.h <= 0) continue;
      if (slide.x > frame.width + margin || slide.x + slide.w < -margin) continue;

      const rectAspect = slide.w / slide.h;
      const imageAspect = tex.width / tex.height;
      if (rectAspect > imageAspect) {
        gl.uniform2f(u.uCover, 1, imageAspect / rectAspect);
      } else {
        gl.uniform2f(u.uCover, rectAspect / imageAspect, 1);
      }
      gl.uniform4f(u.uRect, slide.x, slide.y, slide.w, slide.h);
      gl.uniform1f(
        u.uParallax,
        (slide.x + slide.w / 2 - frame.width / 2) / frame.width,
      );
      gl.bindTexture(gl.TEXTURE_2D, tex.texture);
      gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0);
    }
    gl.bindVertexArray(null);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    const { gl } = this;
    for (const tex of this.textures) if (tex) gl.deleteTexture(tex.texture);
    this.textures.length = 0;
    for (const buffer of this.buffers) gl.deleteBuffer(buffer);
    gl.deleteVertexArray(this.vao);
    gl.deleteProgram(this.program);
    // Free the context now rather than at GC; matters across client navigations.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
