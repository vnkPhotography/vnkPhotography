/**
 * Page curl for the calendar viewer (WebGL).
 * The sheet bends around a soft roll, like real paper, and turns upward
 * over the top edge, the way a wall calendar is turned.
 * If WebGL is not available, the viewer simply fades between pages.
 */
const VS = `
attribute vec2 aPos;
uniform vec2 uSize, uOrigin, uCanvas;
uniform float uD, uA, uR, uF, uMode;
varying vec2 vUv;
varying float vPhi, vS;
const float PI = 3.14159265;
void main() {
  vec2 p = aPos * uSize;
  vec2 n = vec2(-sin(uA), cos(uA));
  float s = dot(p - vec2(uSize.x * 0.5, uD), n);
  vec3 q = vec3(p, 0.0);
  float phi = 0.0;
  if (uMode > 0.5 && s > 0.0) {
    float sNew, z;
    if (s < PI * uR) { phi = s / uR; sNew = uR * sin(phi); z = uR * (1.0 - cos(phi)); }
    else { phi = PI; sNew = -(s - PI * uR); z = 2.0 * uR; }
    q = vec3(p - n * s + n * sNew, z);
  }
  vUv = aPos; vPhi = phi; vS = s;
  vec2 c = uCanvas * 0.5;
  vec2 w = uOrigin + q.xy;
  vec2 sp = c + (w - c) * (uF / (uF - q.z));
  gl_Position = vec4(sp.x / uCanvas.x * 2.0 - 1.0, 1.0 - sp.y / uCanvas.y * 2.0, -q.z / 20000.0, 1.0);
}`;

const FS = `
precision mediump float;
uniform sampler2D uTex;
uniform float uModeF, uRF, uAlpha;
varying vec2 vUv;
varying float vPhi, vS;
const float PI = 3.14159265;
void main() {
  vec3 col;
  if (uModeF < 0.5) {
    // the page underneath, with a soft shadow where the turning sheet lifts away
    col = texture2D(uTex, vUv).rgb;
    float sh = vS > 0.0 ? 0.42 * exp(-vS / (uRF * 1.4)) : 0.0;
    col *= 1.0 - sh;
  } else if (vPhi <= PI * 0.5) {
    // front of the turning sheet: light falls off as the paper bends away
    col = texture2D(uTex, vUv).rgb;
    float light = 0.80 + 0.20 * cos(vPhi) + 0.10 * pow(max(cos(vPhi - 0.55), 0.0), 24.0);
    col *= light;
  } else {
    // back of the sheet: plain paper, with the print faintly showing through
    vec3 paper = vec3(0.955, 0.948, 0.932);
    vec3 through = texture2D(uTex, vUv).rgb;
    col = mix(paper, through, 0.07) * (0.74 + 0.26 * -cos(vPhi));
  }
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}`;

export function createPageCurl(canvas) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) return null;
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(prog);

  // a fine grid, so the paper can bend smoothly
  const COLS = 36, ROWS = 64;
  const pts = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) pts.push(x / COLS, y / ROWS);
  const idx = [];
  for (let y = 0; y < ROWS; y++)
    for (let x = 0; x < COLS; x++) {
      const i = y * (COLS + 1) + x;
      idx.push(i, i + 1, i + COLS + 1, i + 1, i + COLS + 2, i + COLS + 1);
    }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, "aPos");
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  ["uSize", "uOrigin", "uCanvas", "uD", "uA", "uR", "uF", "uMode", "uTex", "uAlpha", "uModeF", "uRF"].forEach(
    (k) => (u[k] = gl.getUniformLocation(prog, k))
  );
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const textures = new Map();
  const tex = (img) => {
    let t = textures.get(img.src);
    if (t) return t;
    t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    textures.set(img.src, t);
    return t;
  };

  const size = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
  };

  /** Where the roll is, for progress p (0 = flat, 1 = turned over the top). */
  const geometry = (W, H, a) => {
    const R = Math.min(W, H) * 0.1;
    const d0 = H + (W / 2) * Math.abs(Math.tan(a)) + 2;
    const dEnd = -(Math.PI * R + (W / 2) * Math.abs(Math.sin(a))) / Math.cos(a) - 2;
    return { R, d0, dEnd };
  };

  /**
   * front: the sheet being turned (an <img>), base: the sheet underneath,
   * rect: where the sheet sits on screen, p: progress 0..1, a: tilt of the roll.
   */
  const draw = ({ front, base, rect, p, a }) => {
    size();
    const cr = canvas.getBoundingClientRect();
    const W = rect.width, H = rect.height;
    const { R, d0, dEnd } = geometry(W, H, a);
    const d = d0 + (dEnd - d0) * p;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(u.uSize, W, H);
    gl.uniform2f(u.uOrigin, rect.left - cr.left, rect.top - cr.top);
    gl.uniform2f(u.uCanvas, cr.width, cr.height);
    gl.uniform1f(u.uD, d);
    gl.uniform1f(u.uA, a);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uRF, R);
    gl.uniform1f(u.uF, Math.max(W, H) * 3);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uTex, 0);
    const n = idx.length;
    // 1. the page underneath
    gl.bindTexture(gl.TEXTURE_2D, tex(base));
    gl.uniform1f(u.uMode, 0);
    gl.uniform1f(u.uModeF, 0);
    gl.uniform1f(u.uAlpha, 1);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
    // 2. the turning sheet (fades away once it has gone over the top)
    gl.bindTexture(gl.TEXTURE_2D, tex(front));
    gl.uniform1f(u.uMode, 1);
    gl.uniform1f(u.uModeF, 1);
    gl.uniform1f(u.uAlpha, p > 0.8 ? Math.max(0, 1 - (p - 0.8) / 0.2) : 1);
    gl.drawElements(gl.TRIANGLES, n, gl.UNSIGNED_SHORT, 0);
  };

  const clear = () => {
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  };

  const dispose = () => {
    textures.forEach((t) => gl.deleteTexture(t));
    textures.clear();
  };

  return { draw, clear, dispose, geometry };
}
