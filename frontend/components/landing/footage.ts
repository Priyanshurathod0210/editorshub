/**
 * "Footage" for the landing page's player: a WebGL fragment shader of a sun
 * setting over water (the Sundown mark, filmed). It is the only colour on the
 * page, the way a client's footage is the only colour in an edit bay.
 *
 * Uniforms are driven by the scroll story, not a clock:
 *   uPlay     0..1  playhead through the clip (the sun sets as it plays)
 *   uGrade    0..1  v1 → v2 colour grade (flat and cool → warm and contrasty)
 *   uQuality  0..1  watermarked 1080p preview (blocky, banded) → full master
 *   uTime     s     only for water shimmer and grain
 *
 * Plain WebGL 1, one full-screen triangle, no dependencies. The canvas is
 * capped at 1.5x device pixels; on context loss it stops and rebuilds on
 * restore.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime, uPlay, uGrade, uQuality;
varying vec2 vUv;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}

vec3 skyAt(float h, float grade, float play) {
  vec3 low = mix(vec3(0.93, 0.58, 0.42), vec3(1.0, 0.45, 0.18), grade);
  vec3 mid = mix(vec3(0.38, 0.30, 0.42), vec3(0.58, 0.20, 0.20), grade);
  vec3 top = mix(vec3(0.05, 0.06, 0.11), vec3(0.06, 0.035, 0.08), grade);
  vec3 s = mix(low, mid, smoothstep(0.0, 0.38, h));
  s = mix(s, top, smoothstep(0.32, 1.0, h));
  return s * mix(1.0, 0.5, smoothstep(0.35, 1.0, play));
}

void main() {
  vec2 uv = vUv;
  // Preview: a coarse macroblock grid that resolves into the master.
  float q = smoothstep(0.0, 1.0, uQuality);
  float blocks = mix(280.0, 1600.0, q);
  vec2 bs = vec2(blocks, blocks * uRes.y / uRes.x);
  vec2 quv = (floor(uv * bs) + 0.5) / bs;
  uv = mix(quv, uv, smoothstep(0.55, 1.0, q));

  float aspect = uRes.x / uRes.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float horizon = 0.43;
  float sunY = horizon + mix(0.21, -0.035, uPlay);
  vec2 sunP = vec2(0.22 * aspect * 0.56, sunY);
  vec3 sunCol = mix(vec3(1.0, 0.86, 0.66), vec3(1.0, 0.68, 0.38), uGrade);
  float above = step(horizon, p.y);

  // Sky, thin cloud streaks lit from below, sun disc and bloom.
  float h = clamp((p.y - horizon) / (1.0 - horizon), 0.0, 1.0);
  vec3 col = skyAt(h, uGrade, uPlay);
  float cl = fbm(vec2(p.x * 1.4 + uTime * 0.008, p.y * 7.5));
  float streak = smoothstep(0.56, 0.82, cl) * smoothstep(horizon, horizon + 0.28, p.y) * (1.0 - h);
  col = mix(col, col * 1.35 + sunCol * 0.12, streak * 0.85);
  float d = length(p - sunP);
  float glow = exp(-d * 6.5) * 0.5 + exp(-d * 20.0) * 0.55;
  col += sunCol * glow * (1.0 - 0.45 * uPlay) * above;
  col = mix(col, sunCol * 1.35, smoothstep(0.064, 0.058, d) * above);

  // Water: mirrored sky, perspective waves, a broken column of sun glitter.
  if (p.y < horizon) {
    float depth = (horizon - p.y) / horizon;
    float wy = 1.0 / (depth + 0.035);
    float w = fbm(vec2(p.x * 3.0 * (1.0 + depth * 2.0), wy * 1.1 - uTime * 0.32));
    float rh = clamp(((horizon - p.y) * 0.9 + (w - 0.5) * 0.05 * depth) / (1.0 - horizon), 0.0, 1.0);
    vec3 refl = skyAt(rh, uGrade, uPlay);
    vec3 water = mix(vec3(0.015, 0.02, 0.045), refl * 0.6, exp(-depth * 2.4));
    float cx = abs(p.x - sunP.x + (w - 0.5) * 0.14 * depth);
    float column = exp(-cx * cx * mix(220.0, 30.0, depth));
    float sparkle = smoothstep(0.6, 0.92, noise(vec2(p.x * 85.0, wy * 5.5 - uTime * 1.6)));
    float sunVisible = smoothstep(-0.06, 0.02, sunY - horizon);
    water += sunCol * column * (0.28 + sparkle * 1.5) * (1.0 - 0.55 * uPlay) * sunVisible;
    col = water;
  }
  col += sunCol * exp(-abs(p.y - horizon) * 80.0) * 0.22 * (1.0 - 0.5 * uPlay);

  // Grade: saturation and contrast step up from v1 to v2.
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, mix(0.72, 1.12, uGrade));
  col = (col - 0.5) * mix(0.9, 1.1, uGrade) + 0.5;

  vec2 vv = vUv - 0.5;
  col *= 1.0 - dot(vv, vv) * 1.15;
  float g = hash(vUv * uRes + fract(uTime * 24.0) * vec2(17.0, 31.0));
  col += (g - 0.5) * mix(0.075, 0.03, q);
  // Preview banding from the low bitrate.
  col = mix(floor(col * 30.0 + 0.5) / 30.0, col, q);

  // 2.39:1 letterbox inside the 16:9 frame.
  float bar = (1.0 - (uRes.x / 2.39) / uRes.y) * 0.5;
  col *= step(bar, vUv.y) * step(vUv.y, 1.0 - bar);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

export type FootageUniforms = { play: number; grade: number; quality: number; time: number };

export class Footage {
  private gl: WebGLRenderingContext | null = null;
  private prog: WebGLProgram | null = null;
  private buf: WebGLBuffer | null = null;
  private loc: Record<string, WebGLUniformLocation | null> = {};
  private w = 0;
  private h = 0;
  readonly ok: boolean;

  constructor(private canvas: HTMLCanvasElement) {
    this.ok = this.init();
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", this.onRestored);
  }

  private onLost = (e: Event) => {
    e.preventDefault();
    this.gl = null;
    this.prog = null;
  };

  private onRestored = () => {
    this.init();
    this.resize(this.w, this.h, true);
  };

  private init() {
    const gl = this.canvas.getContext("webgl", { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "high-performance" });
    if (!gl || gl.isContextLost()) return false;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
      return s;
    };
    try {
      const p = gl.createProgram()!;
      gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? "link");
      for (const s of gl.getAttachedShaders(p) ?? []) gl.deleteShader(s);
      gl.useProgram(p);
      const buf = gl.createBuffer();
      this.buf = buf;
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      // One oversized triangle covers the viewport without a diagonal seam.
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const a = gl.getAttribLocation(p, "aPos");
      gl.enableVertexAttribArray(a);
      gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
      for (const u of ["uRes", "uTime", "uPlay", "uGrade", "uQuality"]) this.loc[u] = gl.getUniformLocation(p, u);
      this.gl = gl;
      this.prog = p;
      return true;
    } catch (err) {
      console.warn("footage shader unavailable", err);
      return false;
    }
  }

  /** Size in CSS px; the backing store is capped at 1.5x for fill-rate. */
  resize(cssW: number, cssH: number, force = false) {
    const dpr = Math.min(window.devicePixelRatio || 1, cssW > 900 ? 1.25 : 1.5);
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    this.w = cssW;
    this.h = cssH;
    if (!force && this.canvas.width === w && this.canvas.height === h) return;
    this.canvas.width = w;
    this.canvas.height = h;
    this.gl?.viewport(0, 0, w, h);
  }

  render(u: FootageUniforms) {
    const gl = this.gl;
    if (!gl || !this.prog) return;
    gl.uniform2f(this.loc.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(this.loc.uTime, u.time);
    gl.uniform1f(this.loc.uPlay, u.play);
    gl.uniform1f(this.loc.uGrade, u.grade);
    gl.uniform1f(this.loc.uQuality, u.quality);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  destroy() {
    this.canvas.removeEventListener("webglcontextlost", this.onLost);
    this.canvas.removeEventListener("webglcontextrestored", this.onRestored);
    // Free what we made but keep the context: a canvas hands back the same
    // context on every getContext call, so losing it here would leave a
    // remount (React StrictMode, Fast Refresh) with a dead one.
    const gl = this.gl;
    if (gl && !gl.isContextLost()) {
      gl.deleteBuffer(this.buf);
      gl.deleteProgram(this.prog);
    }
    this.gl = null;
    this.prog = null;
    this.buf = null;
  }
}
