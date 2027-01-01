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
  const W = 440;
  const panel = canvas.parentElement;
  const postCards = [...document.querySelectorAll('.post-grid .post-entry')];
  const DAY_MS = 86400000;
  const FIRST_DAY = Math.floor(Date.UTC(2026, 11, 29) / DAY_MS);
  // A curated rotation: each seed was reviewed in both themes.
  const DAILY_SEEDS = [26437, 23567, 62039, 78031, 43829, 35987, 10459, 57371, 41113, 20117];
  function dailySeed() {
    const day = Math.floor(Date.now() / DAY_MS) - FIRST_DAY;
    return DAILY_SEEDS[((day % DAILY_SEEDS.length) + DAILY_SEEDS.length) % DAILY_SEEDS.length];
  }
  const FREQUENCY = 1.14, OCTAVES = 7, LACUNARITY = 1.6, PERSISTENCE = 0.5;
  // Curvature depends on second derivatives: fine noise contributes
  // disproportionately. Preserve the first three octaves exactly and
  // gently attenuate only the higher frequencies, without removing layers.
  const CURVATURE_DAMPING = 0.82;
  const octaveWeights = Array.from({ length: OCTAVES }, (_, i) =>
    PERSISTENCE ** i * CURVATURE_DAMPING ** Math.max(0, i - 2));
  const EPS = 0.001;
  function rng(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  // Preserve the established final color positions, but draw them once.
  const colorOffset = 32, step = W * 0.005 * 26 / colorOffset;
  let previousDraw = '';

  function draw() {
    // Match the smallest rendered postcard, so a wrapped title or extra tags
    // cannot make the vector panel taller than the rest of the grid.
    const heights = postCards.map(card => card.getBoundingClientRect().height).filter(h => h > 0);
    if (heights.length) {
      const size = `${Math.min(...heights)}px`;
      if (panel.style.getPropertyValue('--home-field-card-height') !== size)
        panel.style.setProperty('--home-field-card-height', size);
    }
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) {
      previousDraw = '';
      return;
    }
    const H = W * height / width;
    const desktop = matchMedia('(min-width: 48rem)').matches;
    const deviceRatio = window.devicePixelRatio || 1;
    // Native high-DPI resolution (or 2x on 1x screens for antialiasing).
    // Cap memory use at 4x without changing the exact curve paths.
    const ratio = Math.min(Math.max(deviceRatio, 2), 4);
    // Initial layout can notify both the resize observer and the first frame.
    const seed = dailySeed();
    const drawKey = [width, height, ratio, root.dataset.theme, seed, desktop].join(':');
    if (drawKey === previousDraw) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    previousDraw = drawKey;
    const noise2D = createNoise2D(rng(seed));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(canvas.width / W, canvas.height / H);
    const palette = getComputedStyle(root);
    const background = palette.getPropertyValue('--field-base').trim();
    const colors = ['#3A0BA3', '#7109B6', '#4360ED', '#4CC8EF', '#F62485'];
    const bins = 80;
    const swatches = Array.from({ length: bins }, (_, i) => {
      const t = i * colors.length / bins, j = Math.floor(t);
      return 'color-mix(in oklab, ' + colors[j] + ' ' + (100 * (1 - t + j)) +
        '%, ' + colors[(j + 1) % colors.length] + ')';
    });
    // Crisp strokes over the original, unthinned curl-noise field.
    ctx.lineWidth = root.dataset.theme === 'dark' ? 1.3 : 1.55;
    ctx.lineCap = 'square';
    ctx.lineJoin = 'bevel';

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
      let out = 0, lacuna = 1;
      for (let i = 0; i < OCTAVES; i++) {
        out += octaveWeights[i] * noise2D(x * lacuna, y * lacuna);
        lacuna *= LACUNARITY;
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

    // The curl field is perpendicular to the gradient of value(x,y).
    // Trace level sets of that same potential once, instead of overpainting
    // thousands of overlapping short trajectories.
    // A finer numerical grid reduces polygonal kinks in the generated
    // level sets without filtering the noise or changing contour spacing.
    const spacing = 1.6;
    const nx = Math.ceil(W / spacing) + 2, ny = Math.ceil(H / spacing) + 2;
    const grid = new Float32Array(nx * ny);
    let minimum = Infinity, maximum = -Infinity;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const z = value((x - 1) * spacing * FREQUENCY / W, (y - 1) * spacing * FREQUENCY / W);
      grid[y * nx + x] = z;
      minimum = Math.min(minimum, z);
      maximum = Math.max(maximum, z);
    }
    // A contour cannot cross a cell whose corners all lie on one side.
    // Calculate each cell's bounds once before stepping through the levels.
    const cellLow = new Float32Array(nx * ny), cellHigh = new Float32Array(nx * ny);
    for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      const a = y * nx + x, c = a + nx + 1;
      cellLow[a] = Math.min(grid[a], grid[a + 1], grid[c], grid[c - 1]);
      cellHigh[a] = Math.max(grid[a], grid[a + 1], grid[c], grid[c - 1]);
    }
    const contours = [];
    const extraContours = [];
    const contourInterval = 0.043;
    const firstLevel = Math.ceil(minimum / contourInterval) * contourInterval + 0.00001;
    const levelStep = desktop ? contourInterval / 2 : contourInterval;
    for (let index = 0, level = firstLevel; level < maximum; index++, level += levelStep) {
      const extraLevel = desktop && index % 2 === 1;
      const nodes = new Map(), links = [];
      function crossing(a, b) {
        const key = Math.min(a, b) * 2 + Number(Math.abs(a - b) !== 1);
        if (!nodes.has(key)) {
          const t = (level - grid[a]) / (grid[b] - grid[a]);
          nodes.set(key, {
            x: (a % nx - 1 + t * (b % nx - a % nx)) * spacing,
            y: (Math.floor(a / nx) - 1 + t * (Math.floor(b / nx) - Math.floor(a / nx))) * spacing,
            links: []
          });
        }
        return nodes.get(key);
      }
      function connect(a, b) {
        const link = { a, b, used: false };
        links.push(link);
        a.links.push(link); b.links.push(link);
      }
      for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
        const a = y * nx + x, c = a + nx + 1;
        if (level < cellLow[a] || level >= cellHigh[a]) continue;
        const ids = [a, a + 1, c, c - 1], cuts = [];
        for (let i = 0; i < 4; i++) {
          const u = ids[i], v = ids[(i + 1) % 4];
          if ((grid[u] > level) !== (grid[v] > level)) cuts.push(crossing(u, v));
        }
        if (cuts.length === 2) connect(cuts[0], cuts[1]);
        else if (cuts.length === 4) {
          const q = ids.map(i => grid[i] - level);
          if (q[0] * q[2] >= q[1] * q[3]) {
            connect(cuts[0], cuts[1]); connect(cuts[2], cuts[3]);
          } else {
            connect(cuts[0], cuts[3]); connect(cuts[1], cuts[2]);
          }
        }
      }
      function trace(node) {
        const points = [node];
        let link;
        while ((link = node.links.find(l => !l.used))) {
          link.used = true;
          node = link.a === node ? link.b : link.a;
          points.push(node);
        }
        if (points.length > 3) (extraLevel ? extraContours : contours).push(points);
      }
      for (const node of nodes.values()) if (node.links.length === 1) trace(node);
      for (const link of links) if (!link.used) trace(link.a);
    }

    // Insert half-level contours only in spacious regions. A spatial
    // index of original contour vertices prevents extra ink in tight bands.
    if (desktop) {
      const gap = 3.2, bucket = 4;
      const bins = new Map();
      const key = (x,y) => x + ',' + y;
      for (const path of contours) for (const p of path) {
        const k = key(Math.floor(p.x/bucket), Math.floor(p.y/bucket));
        if (!bins.has(k)) bins.set(k, []);
        bins.get(k).push(p);
      }
      function roomy(p) {
        const x = Math.floor(p.x/bucket), y = Math.floor(p.y/bucket);
        for (let j=-1;j<=1;j++) for(let i=-1;i<=1;i++) {
          const points = bins.get(key(x+i,y+j));
          if (points && points.some(q => (q.x-p.x)**2 + (q.y-p.y)**2 < gap**2)) return false;
        }
        return true;
      }
      for (const path of extraContours) {
        let run = [];
        function finish() { if(run.length > 9) contours.push(run); run=[]; }
        for(const p of path) { if(roomy(p)) run.push(p); else finish(); }
        finish();
      }
    }

    // Sample the original color field upstream along each contour.
    const initial = (x, y) => 1.15 * x / W + 0.33 * y / H
      + 0.26 * noise2D(x / 117 + 15, y / 117 - 8);
    const tracks = [];
    for (const path of contours) {
      const n = Math.floor(path.length / 2), a = path[n - 1], b = path[n];
      const heading = angle(a.x, a.y);
      if ((b.x - a.x) * Math.cos(heading) + (b.y - a.y) * Math.sin(heading) < 0) path.reverse();
      const arc = [0];
      for (let i = 1; i < path.length; i++) {
        arc.push(arc[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y));
      }
      const length = arc[arc.length - 1];
      if (length < 15) continue;
      const closed = path[0] === path[path.length - 1];
      const samples = [];
      let j = 1, x = path[0].x, y = path[0].y;
      const pre = new Float32Array(colorOffset);
      if (!closed) for (let i = colorOffset - 1; i >= 0; i--) {
        const a = angle(x, y), mid = angle(x - Math.cos(a) * step / 2, y - Math.sin(a) * step / 2);
        x -= Math.cos(mid) * step; y -= Math.sin(mid) * step;
        pre[i] = initial(x, y);
      }
      const count = Math.ceil(length / step), increment = length / count;
      const runs = [];
      let run = [];
      for (let i = 0; i <= count; i++) {
        const distance = i * increment;
        while (j < arc.length - 1 && arc[j] < distance) j++;
        const t = (distance - arc[j - 1]) / (arc[j] - arc[j - 1] || 1);
        const a = path[j - 1], b = path[j];
        const x = a.x + t * (b.x - a.x), y = a.y + t * (b.y - a.y);
        samples.push(initial(x, y));
        if (clear(x, y)) run.push({x, y, i});
        else if (run.length) { if (run.length > 1) runs.push(run); run = []; }
      }
      if (run.length > 1) runs.push(run);
      tracks.push({ runs, samples, pre, count, closed });
    }

    function render(travel) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, W, H);
      const bands = Array.from({ length: bins }, () => new Path2D());
      for (const { runs, samples, pre, count, closed } of tracks) for (const run of runs) {
        let previous = -1;
        for (let j = 1; j < run.length; j++) {
          const a = run[j - 1], b = run[j];
          const back = a.i + 0.5 - travel;
          const k = Math.floor(back), fraction = back - k;
          const c0 = closed ? samples[((k % count) + count) % count] : k < 0 ? pre[colorOffset + k] : samples[k];
          const c1 = closed ? samples[(((k + 1) % count) + count) % count] : k + 1 < 0 ? pre[colorOffset + k + 1] : samples[k + 1];
          const phase = c0 * (1 - fraction) + c1 * fraction;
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

    render(colorOffset);
  }

  let pending = 0;
  function queueDraw() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; draw(); });
  }
  const resize = new ResizeObserver(queueDraw);
  resize.observe(canvas);
  for (const card of postCards) resize.observe(card);
  new MutationObserver(queueDraw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  // Refresh open tabs at the next UTC day boundary. A background tab may
  // have its timers suspended, so recheck as soon as it becomes visible.
  function scheduleNextDay() {
    const delay = DAY_MS - Date.now() % DAY_MS + 50;
    setTimeout(() => {
      queueDraw();
      scheduleNextDay();
    }, delay);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) queueDraw();
  });
  scheduleNextDay();
  queueDraw();
})();

