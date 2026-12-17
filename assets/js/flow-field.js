// Octaval curl-noise print based on Charlotte Dann’s demo.
// https://charlottedann.com/article/magical-vector-fields#octaval-curl-noise
/*
 * A fast javascript implementation of simplex noise by Jonas Wagner

Based on a speed-improved simplex noise algorithm for 2D, 3D and 4D in Java.
Which is based on example code by Stefan Gustavson (stegu@itn.liu.se).
With Optimisations by Peter Eastman (peastman@drizzle.stanford.edu).
Better rank ordering method by Stefan Gustavson in 2012.

 Copyright (c) 2024 Jonas Wagner

 Permission is hereby granted, free of charge, to any person obtaining a copy
 of this software and associated documentation files (the "Software"), to deal
 in the Software without restriction, including without limitation the rights
 to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 copies of the Software, and to permit persons to whom the Software is
 furnished to do so, subject to the following conditions:

 The above copyright notice and this permission notice shall be included in all
 copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 SOFTWARE.
 */
(() => {
const SQRT3 = /*#__PURE__*/ Math.sqrt(3.0);
const F2 = 0.5 * (SQRT3 - 1.0);
const G2 = (3.0 - SQRT3) / 6.0;
const fastFloor = (x) => Math.floor(x) | 0;
const grad2 = /*#__PURE__*/ new Float64Array([1, 1,
    -1, 1,
    1, -1,
    -1, -1,
    1, 0,
    -1, 0,
    1, 0,
    -1, 0,
    0, 1,
    0, -1,
    0, 1,
    0, -1]);
function createNoise2D(random = Math.random) {
    const perm = buildPermutationTable(random);
    // precalculating this yields a little ~3% performance improvement.
    const permGrad2x = new Float64Array(perm).map(v => grad2[(v % 12) * 2]);
    const permGrad2y = new Float64Array(perm).map(v => grad2[(v % 12) * 2 + 1]);
    return function noise2D(x, y) {
        // if(!isFinite(x) || !isFinite(y)) return 0;
        let n0 = 0; // Noise contributions from the three corners
        let n1 = 0;
        let n2 = 0;
        // Skew the input space to determine which simplex cell we're in
        const s = (x + y) * F2; // Hairy factor for 2D
        const i = fastFloor(x + s);
        const j = fastFloor(y + s);
        const t = (i + j) * G2;
        const X0 = i - t; // Unskew the cell origin back to (x,y) space
        const Y0 = j - t;
        const x0 = x - X0; // The x,y distances from the cell origin
        const y0 = y - Y0;
        // For the 2D case, the simplex shape is an equilateral triangle.
        // Determine which simplex we are in.
        let i1, j1; // Offsets for second (middle) corner of simplex in (i,j) coords
        if (x0 > y0) {
            i1 = 1;
            j1 = 0;
        } // lower triangle, XY order: (0,0)->(1,0)->(1,1)
        else {
            i1 = 0;
            j1 = 1;
        } // upper triangle, YX order: (0,0)->(0,1)->(1,1)
        // A step of (1,0) in (i,j) means a step of (1-c,-c) in (x,y), and
        // a step of (0,1) in (i,j) means a step of (-c,1-c) in (x,y), where
        // c = (3-sqrt(3))/6
        const x1 = x0 - i1 + G2; // Offsets for middle corner in (x,y) unskewed coords
        const y1 = y0 - j1 + G2;
        const x2 = x0 - 1.0 + 2.0 * G2; // Offsets for last corner in (x,y) unskewed coords
        const y2 = y0 - 1.0 + 2.0 * G2;
        // Work out the hashed gradient indices of the three simplex corners
        const ii = i & 255;
        const jj = j & 255;
        // Calculate the contribution from the three corners
        let t0 = 0.5 - x0 * x0 - y0 * y0;
        if (t0 >= 0) {
            const gi0 = ii + perm[jj];
            const g0x = permGrad2x[gi0];
            const g0y = permGrad2y[gi0];
            t0 *= t0;
            // n0 = t0 * t0 * (grad2[gi0] * x0 + grad2[gi0 + 1] * y0); // (x,y) of grad3 used for 2D gradient
            n0 = t0 * t0 * (g0x * x0 + g0y * y0);
        }
        let t1 = 0.5 - x1 * x1 - y1 * y1;
        if (t1 >= 0) {
            const gi1 = ii + i1 + perm[jj + j1];
            const g1x = permGrad2x[gi1];
            const g1y = permGrad2y[gi1];
            t1 *= t1;
            // n1 = t1 * t1 * (grad2[gi1] * x1 + grad2[gi1 + 1] * y1);
            n1 = t1 * t1 * (g1x * x1 + g1y * y1);
        }
        let t2 = 0.5 - x2 * x2 - y2 * y2;
        if (t2 >= 0) {
            const gi2 = ii + 1 + perm[jj + 1];
            const g2x = permGrad2x[gi2];
            const g2y = permGrad2y[gi2];
            t2 *= t2;
            // n2 = t2 * t2 * (grad2[gi2] * x2 + grad2[gi2 + 1] * y2);
            n2 = t2 * t2 * (g2x * x2 + g2y * y2);
        }
        // Add contributions from each corner to get the final noise value.
        // The result is scaled to return values in the interval [-1,1].
        return 70.0 * (n0 + n1 + n2);
    };
}
function buildPermutationTable(random) {
    const tableSize = 512;
    const p = new Uint8Array(tableSize);
    for (let i = 0; i < tableSize / 2; i++) {
        p[i] = i;
    }
    for (let i = 0; i < tableSize / 2 - 1; i++) {
        const r = i + ~~(random() * (256 - i));
        const aux = p[i];
        p[i] = p[r];
        p[r] = aux;
    }
    for (let i = 256; i < tableSize; i++) {
        p[i] = p[i - 256];
    }
    return p;
}
  const canvas = document.getElementById('field-curves');
  if (!canvas) return;
  const root = document.documentElement;
  const W = 440, H = 218, SEED = 8147;
  const FREQUENCY = 0.8, OCTAVES = 7, LACUNARITY = 1.6, PERSISTENCE = 0.5;
  const EPS = 0.001;
  function rng(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const noise2D = createNoise2D(rng(SEED));

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const frames = 26, duration = 4800, step = W * 0.005;
  let animation = 0;

  function draw() {
    cancelAnimationFrame(animation);
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(canvas.width / W, canvas.height / H);
    const palette = getComputedStyle(root);
    const clean = root.dataset.theme !== 'dark';
    const octaves = clean ? 3 : OCTAVES;
    const maxSteps = clean ? 120 : 40;
    const minPoints = clean ? 13 : 3;
    const background = palette.getPropertyValue('--field-base').trim();
    const colors = ['#3A0BA3', '#7109B6', '#4360ED', '#4CC8EF', '#F62485'];
    const bins = 80;
    const swatches = Array.from({ length: bins }, (_, i) => {
      const t = i * colors.length / bins, j = Math.floor(t);
      return 'color-mix(in oklab, ' + colors[j] + ' ' + (100 * (1 - t + j)) +
        '%, ' + colors[(j + 1) % colors.length] + ')';
    });
    ctx.lineWidth = clean ? 1.65 : 1;
    ctx.lineCap = ctx.lineJoin = 'round';

    // Follow the icon centres if the row needs extra room on a narrow phone.
    const box = canvas.getBoundingClientRect();
    const marks = [...canvas.parentElement.querySelectorAll('.home-field-socials svg')];
    const icons = marks.map(mark => {
      const r = mark.getBoundingClientRect();
      return [(r.left + r.width / 2 - box.left) * W / box.width,
        (r.top + r.height / 2 - box.top) * H / box.height];
    });
    const radius = Math.max(11.5, 14.5 * W / box.width);
    const clear = (x, y) => !icons.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < radius);

    function value(x, y) {
      let out = 0, lacuna = 1, opacity = 1;
      for (let i = 0; i < octaves; i++) {
        out += opacity * noise2D(x * lacuna, y * lacuna);
        lacuna *= LACUNARITY;
        opacity *= PERSISTENCE;
      }
      for (const [a, b] of icons) {
        const d2 = (x * W / FREQUENCY - a) ** 2 + (y * W / FREQUENCY - b) ** 2;
        out += 0.58 * Math.exp(-d2 / (2 * 16 ** 2));
      }
      return out;
    }
    function angle(x, y) {
      x *= FREQUENCY / W;
      y *= FREQUENCY / W;
      const xD = value(x - EPS, y) - value(x + EPS, y);
      const yD = value(x, y - EPS) - value(x, y + EPS);
      return Math.atan2(yD, xD) - Math.PI / 2;
    }

    const rand = rng(SEED ^ 0x91678), seeds = [];
    function add(x, y, gap = 0.01) {
      if (!seeds.some(([a, b]) => (x - a) ** 2 + (y - b) ** 2 < gap ** 2)) seeds.push([x, y]);
    }
    for (let i = 0; i < 2000; i++) add(1.2 * rand() - 0.1, 1.2 * rand() - 0.1);
    for (const [cx, cy] of icons) {
      for (let i = 0; i < 58; i++) {
        const a = rand() * 2 * Math.PI, r = 11 + 23 * rand();
        add((cx + r * Math.cos(a)) / W, (cy + r * Math.sin(a)) / H, 0.0085);
      }
    }
    // Solve C_t + v · grad(C) = 0 along the existing streamlines:
    // each fixed segment takes its color from where it came from upstream.
    // Keep the seed field continuous across paths and unwrapped for interpolation.
    const initial = (x, y) => 1.15 * x / W + 0.33 * y / H
      + 0.26 * noise2D(x / 117 + 15, y / 117 - 8);
    const tracks = [];
    // Space light-mode streamlines in drawing units instead of overprinting
    // thousands of nearby paths. Bin accepted points for local distance checks.
    const spacing = 5.6, cells = new Map();
    const cellKey = (x, y) => x + ':' + y;
    function remember(point) {
      const key = cellKey(Math.floor(point.x / spacing), Math.floor(point.y / spacing));
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(point);
    }
    function crowded(x, y) {
      const a = Math.floor(x / spacing), b = Math.floor(y / spacing);
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const cell = cells.get(cellKey(a + dx, b + dy));
        if (cell?.some(p => (p.x - x) ** 2 + (p.y - y) ** 2 < spacing ** 2)) return true;
      }
      return false;
    }
    for (const [u, v] of seeds) {
      let sx = u * W, sy = v * H;
      if (clean) {
        const usable = (x, y) => x >= -5 && x <= W + 5 && y >= -5 && y <= H + 5
          && clear(x, y) && !crowded(x, y);
        if (!usable(sx, sy)) continue;
        // Start upstream so a seed in the middle doesn't create a short dash.
        for (let j = 0; j < maxSteps / 2; j++) {
          const a = angle(sx, sy);
          const mid = angle(sx - Math.cos(a) * step / 2, sy - Math.sin(a) * step / 2);
          const x = sx - Math.cos(mid) * step, y = sy - Math.sin(mid) * step;
          if (!usable(x, y)) break;
          sx = x; sy = y;
        }
      }
      let x = sx, y = sy;
      const runs = [], samples = new Float32Array(frames + maxSteps + 1);
      let run = [];
      for (let i = 0; i <= maxSteps; i++) {
        samples[frames + i] = initial(x, y);
        const visible = x >= -5 && x <= W + 5 && y >= -5 && y <= H + 5 && clear(x, y);
        const separated = !clean || (!crowded(x, y) &&
          !runs.length && !run.some((p, index) => index < run.length - 4 &&
            (p.x - x) ** 2 + (p.y - y) ** 2 < spacing ** 2));
        if (visible && separated) {
          run.push({ x, y, i: frames + i });
        } else if (run.length) {
          if (run.length >= minPoints) runs.push(run);
          run = [];
          if (clean) break;
        } else if (clean) {
          break;
        }
        const a = angle(x, y);
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
      }
      if (run.length >= minPoints) runs.push(run);
      if (!runs.length) continue;
      if (clean) for (const line of runs) for (const point of line) remember(point);
      x = sx; y = sy;
      for (let i = frames - 1; i >= 0; i--) {
        const a = angle(x, y);
        const mid = angle(x - Math.cos(a) * step / 2, y - Math.sin(a) * step / 2);
        x -= Math.cos(mid) * step;
        y -= Math.sin(mid) * step;
        samples[i] = initial(x, y);
      }
      tracks.push({ runs, samples });
    }

    function render(travel) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = clean ? 0.96 : 0.55;
      const bands = Array.from({ length: bins }, () => new Path2D());
      for (const { runs, samples } of tracks) for (const run of runs) {
        let previous = -1;
        for (let j = 1; j < run.length; j++) {
          const a = run[j - 1], b = run[j];
          const back = a.i + 0.5 - travel;
          const k = Math.floor(back), fraction = back - k;
          const phase = samples[k] * (1 - fraction) + samples[k + 1] * fraction;
          const index = Math.floor(bins * (phase - Math.floor(phase)));
          const path = bands[index];
          if (index !== previous) path.moveTo(a.x, a.y);
          path.lineTo(b.x, b.y);
          previous = index;
        }
      }
      for (let i = 0; i < bins; i++) {
        ctx.strokeStyle = swatches[i];
        ctx.stroke(bands[i]);
      }
    }

    if (reducedMotion.matches) {
      render(frames);
      return;
    }
    const started = performance.now();
    let last = started;
    render(0);
    function tick(now) {
      const elapsed = Math.max(0, now - started);
      if (now - last >= 65 || elapsed >= duration) {
        render(frames * Math.min(elapsed / duration, 1));
        last = now;
      }
      if (elapsed < duration) animation = requestAnimationFrame(tick);
    }
    animation = requestAnimationFrame(tick);
  }

  let pending = 0;
  function queueDraw() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; draw(); });
  }
  const resize = new ResizeObserver(queueDraw);
  resize.observe(canvas);
  reducedMotion.addEventListener('change', queueDraw);
  new MutationObserver(queueDraw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  queueDraw();
})();
