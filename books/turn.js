// sujalnegi.tech/books: how a page turns. The sheet is a chain of small stiff pieces, simulated with bending,
// gravity and air drag. A hand lifts the free edge, carries it past the top and lets go; the paper falls by itself.
// It is drawn with WebGL, lit from above, with a shadow on the page below. The sound is made from noise, no files.
(() => {
  'use strict';
  const SN = (window.SN = window.SN || {});
  const N = 24, HZ = 120, LAG = .07;                  // pieces across the sheet, saved frames per second, how far the bottom corner leads

  // ---- physics: the angle of every piece over time, 0 = lying on the right, PI = lying on the left ----
  const simulate = (speed = 1) => {
    const a = new Float64Array(N), v = new Float64Array(N), f = new Float64Array(N), frames = [a.slice()];
    const SUB = 8, dt = 1 / HZ / SUB, STIFF = 7500, INNER = 45, GRAV = 26, AIR = 3.2;
    let held = true, landed = 0;
    for (let k = 1; k < HZ * 2; k++) {
      for (let s = 0; s < SUB; s++) {
        const t = (k - 1) / HZ + s * dt, p = Math.min(1, t * speed / .54), hand = 2.2 * p * p * (3 - 2 * p);
        if (held && a[N - 1] > 1.95) held = false;
        for (let i = 0; i < N; i++) {
          const l = i ? i - 1 : i, r = i < N - 1 ? i + 1 : i, out = i / (N - 1);
          f[i] = STIFF * (a[l] - 2 * a[i] + a[r]) + INNER * (v[l] - 2 * v[i] + v[r]) - GRAV * Math.cos(a[i]) - AIR * v[i] * (.35 + 1.5 * out * out);
          if (held && out > .6) f[i] += (900 * (hand - a[i]) - 46 * v[i]) * (out - .6) / .4;
        }
        for (let i = 0; i < N; i++) {
          v[i] += f[i] * dt; a[i] += v[i] * dt;
          if (a[i] < 0) { a[i] = 0; v[i] *= -.1; } else if (a[i] > Math.PI) { a[i] = Math.PI; v[i] *= -.12; }
        }
      }
      frames.push(a.slice());
      const low = Math.min(...a);
      if (!landed && low > Math.PI - .12) landed = k / HZ;
      if (low > Math.PI - .02) break;
    }
    for (let j = 1; j <= 8; j++) frames.push(a.map((x) => x + (Math.PI - x) * j / 8));      // settle exactly flat
    return { frames, time: frames.length / HZ, landed: landed || frames.length / HZ };
  };
  SN.turnSim = simulate;

  // ---- sound ----
  let ac = null, quiet = false;
  try { quiet = localStorage.getItem('book-quiet') === '1'; } catch (_) { /* private mode */ }
  SN.quiet = (q) => { if (q !== undefined) { quiet = q; try { localStorage.setItem('book-quiet', q ? '1' : '0'); } catch (_) { /* private mode */ } } return quiet; };
  const noise = (sec, shape) => {
    const n = Math.round(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    let grain = 0;
    for (let i = 0; i < n; i++) { if (Math.random() < 260 / ac.sampleRate) grain = .5 + Math.random(); grain *= .9975; d[i] = (Math.random() * 2 - 1) * (.35 + grain) * shape(i / n); }   // fibres rubbing: noise with tiny crackles
    return b;
  };
  const play = (buf, at, type, f0, f1, q, vol, len) => {
    const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = buf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + len);
    g.gain.value = vol; s.connect(b).connect(g).connect(ac.destination); s.start(at);
  };
  const sound = (landed) => {
    if (quiet) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t = ac.currentTime + .01, k = .9 + Math.random() * .2;
      play(noise(.3, (x) => Math.sin(Math.PI * Math.sqrt(x)) ** 2), t, 'bandpass', 2200 * k, 4200 * k, .7, .16, .3);                             // lifting off
      play(noise(landed * .8, (x) => Math.sin(Math.PI * x) ** 1.5), t + landed * .2, 'bandpass', 1500 * k, 800 * k, .6, .11, landed * .8);     // moving through air
      play(noise(.12, (x) => Math.exp(-x * 7)), t + landed - .03, 'lowpass', 1900 * k, 420, .5, .2, .12);                                      // landing
    } catch (_) { /* no audio here */ }
  };

  // ---- drawing ----
  let cv = null, gl = null, P = null, Q = null, vb = null, ib = null, count = 0, dead = false;
  const ROWS = 14, VS = `#version 300 es
    in vec4 p; in vec2 q; uniform vec4 u; uniform float D; out vec2 s; out float a;
    void main(){ float w = (D - p.z) / D; s = q; a = p.w; gl_Position = vec4((p.x - u.x) / u.x, -(p.y - u.y) / u.y, -p.z / D * w, w); }`;
  const FS = `#version 300 es
    precision highp float; in vec2 s; in float a; uniform sampler2D A, B; uniform float m; out vec4 o;
    void main(){
      bool front = gl_FrontFacing == (m > 0.);
      float k = front ? 1. : -1., lit = k * (.36 * sin(a) + .93 * cos(a)) / .93;
      float x = front == (m > 0.) ? s.x : 1. - s.x;
      vec4 c = front ? texture(A, vec2(x, s.y)) : texture(B, vec2(x, s.y));
      if (c.a < .02) discard;
      float shade = .62 + .38 * clamp(lit, 0., 1.);
      float shine = .05 * pow(max(0., k * sin(a + .5)), 24.);
      o = vec4(min(c.rgb * shade + shine * c.a, vec3(c.a)), c.a);
    }`;
  const SS = `#version 300 es
    precision highp float; in vec2 s; in float a; out vec4 o;
    void main(){ float e = smoothstep(1., s.y, s.x); o = vec4(0., 0., 0., a * e); }`;
  const program = (f) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); }
    gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'q'); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    return p;
  };
  const setup = (host) => {
    if (dead) return false;
    if (gl && !gl.isContextLost()) return true;
    try {
      if (cv) cv.remove();
      cv = document.createElement('canvas'); cv.className = 'rd-turn-cv'; cv.setAttribute('aria-hidden', 'true'); host.append(cv);
      gl = cv.getContext('webgl2', { antialias: true, alpha: true });
      if (!gl) throw new Error('no webgl2');
      P = program(FS); Q = program(SS); vb = gl.createBuffer(); ib = gl.createBuffer();
      const idx = [];
      for (let r = 0; r < ROWS; r++) for (let i = 0; i < N; i++) { const k = r * (N + 1) + i; idx.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1); }
      count = idx.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      return true;
    } catch (x) { dead = true; gl = null; if (cv) cv.remove(); return false; }
  };
  const texture = (src) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const feed = (arr) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, arr, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
  };

  // host: the area to draw over. front/back: canvases. dir: 1 = right to left, -1 = left to right.
  // place(): where the sheet is now, { x: the spine, y: top, w, h }, in pixels inside host. under(): called once the sheet is on screen.
  // fast(): true when the reader is already asking for the next page. Resolves when the sheet lies flat; done() then clears it.
  SN.turnPage = ({ host, front, back, dir, place, under, fast }) => {
    if (!setup(host)) return null;
    const W = host.clientWidth, H = host.clientHeight, d = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * d); cv.height = Math.round(H * d); cv.style.display = 'block'; gl.viewport(0, 0, cv.width, cv.height);
    const sim = simulate(.94 + Math.random() * .12), A = texture(front), B = texture(back), V = new Float32Array((ROWS + 1) * (N + 1) * 6);
    const at = (t) => { const k = Math.max(0, Math.min(sim.frames.length - 1.001, t * HZ)), i = k | 0, m = k - i, x = sim.frames[i], y = sim.frames[i + 1]; return (j) => x[j] + (y[j] - x[j]) * m; };
    const draw = (t) => {
      const b = place(), ds = b.w / N, D = Math.max(2300, b.w * 4);
      let o = 0, top = 0, far = 0, near = 0;
      for (let r = 0; r <= ROWS; r++) {
        const f = at(t - LAG * (1 - r / ROWS)); let x = 0, z = 0;
        for (let i = 0; i <= N; i++) {
          const ang = i ? (i < N ? (f(i - 1) + f(i)) / 2 : f(N - 1)) : f(0);
          V.set([b.x + dir * x, b.y + b.h * r / ROWS, z, ang, i / N, r / ROWS], o); o += 6;
          if (z > top) top = z; if (x > far) far = x; if (x < near) near = x;
          if (i < N) { x += Math.cos(f(i)) * ds; z += Math.sin(f(i)) * ds; }
        }
      }
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      // the shadow the sheet throws on the pages below: darker and sharper when it is close
      gl.disable(gl.DEPTH_TEST); gl.useProgram(Q); gl.uniform4f(gl.getUniformLocation(Q, 'u'), W / 2, H / 2, 0, 0); gl.uniform1f(gl.getUniformLocation(Q, 'D'), D);
      const soft = 14 + top * .42, dark = .36 * (1 - .55 * top / b.w) * Math.min(1, top / 50);
      for (const [edge, sg] of [[far, 1], [-near, -1]]) {
        if (edge < 2) continue;
        const end = edge + soft, lim = Math.min(b.w, end), e0 = Math.max(0, edge - soft * .4) / end, X = (x) => b.x + dir * sg * x, v = (x, y) => [X(x), y, 0, dark, x / end, e0];
        feed(new Float32Array([...v(0, b.y), ...v(lim, b.y), ...v(0, b.y + b.h), ...v(lim, b.y + b.h)])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.enable(gl.DEPTH_TEST); gl.useProgram(P); gl.uniform4f(gl.getUniformLocation(P, 'u'), W / 2, H / 2, 0, 0); gl.uniform1f(gl.getUniformLocation(P, 'D'), D);
      // seen from above, a sheet lying on the right is wound clockwise
      gl.frontFace(gl.CW); gl.uniform1f(gl.getUniformLocation(P, 'm'), dir);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, B); gl.activeTexture(gl.TEXTURE0);
      gl.uniform1i(gl.getUniformLocation(P, 'A'), 0); gl.uniform1i(gl.getUniformLocation(P, 'B'), 1);
      feed(V); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    };
    const done = () => { gl.deleteTexture(A); gl.deleteTexture(B); gl.clear(gl.COLOR_BUFFER_BIT); cv.style.display = 'none'; };
    draw(0); under(); sound(sim.landed);
    const end = sim.time + LAG;
    return new Promise((res) => {
      let t = 0, last = performance.now(), over = false;
      const fin = () => { if (!over) { over = true; res(done); } };
      const tick = (now) => {
        if (over) return;
        t += Math.max(0, Math.min(.05, (now - last) / 1000)) * (fast() ? 2.4 : 1); last = now;
        if (SN.turnAt !== undefined) t = SN.turnAt;                           // for testing: hold one moment of the turn
        if (gl.isContextLost() || t >= end) { if (!gl.isContextLost()) draw(end); fin(); return; }
        draw(t); requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      if (SN.turnAt === undefined) setTimeout(fin, 2600);                     // a hidden tab stops drawing; never get stuck
    });
  };
})();
