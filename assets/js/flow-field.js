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
  const frame = canvas.closest('.home-field');
  const controls = frame.querySelector('.home-field-controls');
  const links = Array.from(frame.querySelectorAll('.home-field-socials a'));
  const labels = Array.from(frame.querySelectorAll('.home-field-menu a'));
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

  function draw() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(canvas.width / W, canvas.height / H);
    const palette = getComputedStyle(root);
    ctx.fillStyle = palette.getPropertyValue('--field-base').trim();
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = palette.getPropertyValue('--field-ink').trim();
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 1;
    ctx.lineCap = ctx.lineJoin = 'round';

    const box = canvas.getBoundingClientRect();
    const xAt = px => (px - box.left) * W / width;
    const yAt = px => (px - box.top) * H / height;
    const icons = links.map(link => {
      const r = link.getBoundingClientRect();
      return [xAt(r.left + r.width / 2), yAt(r.top + r.height / 2)];
    });
    const buttonFields = labels.map(link => {
      const r = link.getBoundingClientRect();
      const cx = xAt(r.left + r.width / 2), cy = yAt(r.top + r.height / 2);
      return {
        cx, cy,
        left: xAt(r.left - 1), right: xAt(r.right + 1),
        top: yAt(r.top + r.height / 2 - 12),
        bottom: yAt(r.top + r.height / 2 + 12),
        rx: Math.max(19, r.width * W / width * 0.39),
        ry: Math.max(8, r.height * H / height * 0.34)
      };
    });
    const clear = (x, y) => !icons.some(([cx, cy]) => Math.hypot(x - cx, y - cy) < 9)
      && !buttonFields.some(b => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom);

    function value(x, y) {
      let out = 0, lacuna = 1, opacity = 1;
      for (let i = 0; i < OCTAVES; i++) {
        out += opacity * noise2D(x * lacuna, y * lacuna);
        lacuna *= LACUNARITY;
        opacity *= PERSISTENCE;
      }
      for (const [a, b] of icons) {
        const d2 = (x * W / FREQUENCY - a) ** 2 + (y * W / FREQUENCY - b) ** 2;
        out += 0.58 * Math.exp(-d2 / (2 * 16 ** 2));
      }
      // Wider, flatter disturbances make the same curl field turn around the text buttons.
      for (const b of buttonFields) {
        const dx = (x * W / FREQUENCY - b.cx) / b.rx;
        const dy = (y * W / FREQUENCY - b.cy) / b.ry;
        const d2 = dx * dx + dy * dy;
        if (d2 < 20) out += 0.5 * Math.exp(-d2 / 2);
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
    for (const [u, v] of seeds) {
      let x = u * W, y = v * H, count = 0;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        if (x >= -5 && x <= W + 5 && y >= -5 && y <= H + 5 && clear(x, y)) {
          if (count++ === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        } else if (count) {
          if (count > 2) ctx.stroke();
          ctx.beginPath();
          count = 0;
        }
        const a = angle(x, y);
        x += Math.cos(a) * W * 0.005;
        y += Math.sin(a) * W * 0.005;
      }
      if (count > 2) ctx.stroke();
    }
  }

  let pending = 0;
  function queueDraw() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; draw(); });
  }
  const resize = new ResizeObserver(queueDraw);
  resize.observe(canvas);
  if (controls) resize.observe(controls);
  new MutationObserver(queueDraw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  queueDraw();
})();
