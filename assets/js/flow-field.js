// Inspired by https://charlottedann.com/article/magical-vector-fields
(() => {
  const curves = document.getElementById('field-curves');
  const root = document.documentElement;
  const palette = getComputedStyle(root);
  const color = name => palette.getPropertyValue('--field-' + name).trim();

  // Seed the gradient lattice for repeatable prints.
  function generator(seed) {
    return () => (seed = seed * 16807 % 2147483647) / 2147483647;
  }
  const random = generator(6444156);
  const gradients = Array.from({ length: 256 }, () => {
    const a = random() * 2 * Math.PI;
    return [Math.cos(a), Math.sin(a)];
  });

  // 2D simplex noise. Blend the three gradient contributions in each triangle.
  function corner(i, j, x, y) {
    const weight = 0.5 - x * x - y * y;
    if (weight <= 0) return 0;
    const [dx, dy] = gradients[(i * 73 + j * 151) & 255];
    const squared = weight * weight;
    return squared * squared * (dx * x + dy * y);
  }

  function noise(x, y) {
    const skew = (Math.sqrt(3) - 1) / 2;
    const unskew = (3 - Math.sqrt(3)) / 6;
    const i = Math.floor(x + (x + y) * skew);
    const j = Math.floor(y + (x + y) * skew);
    x += (i + j) * unskew - i;
    y += (i + j) * unskew - j;
    const u = x > y ? 1 : 0;
    const v = 1 - u;
    return 99 * (corner(i, j, x, y)
      + corner(i + u, j + v, x - u + unskew, y - v + unskew)
      + corner(i + 1, j + 1, x - 1 + 2 * unskew, y - 1 + 2 * unskew));
  }

  function terrain(x, y, h) {
    const scale = 2.4 / Math.max(h, 150);
    const u = x * scale, v = y * scale;
    const px = u + 0.6 * noise(0.74 * u + 4, 0.74 * v + 3);
    const py = v + 0.6 * noise(0.74 * u - 5, 0.74 * v + 8);
    return noise(px, py)
      + 0.43 * noise(px * 2.5 + 6, py * 2.5 - 2)
      + 0.13 * noise(px * 6.25 - 3, py * 6.25 + 9);
  }

  if (!curves) return;
  const frame = curves.closest('.home-field');
  const controls = frame.querySelector('.home-field-controls');
  const socials = frame.querySelector('.home-field-socials');
  const menuLinks = Array.from(frame.querySelectorAll('.home-field-menu a'));
  const links = Array.from(socials?.querySelectorAll('a') ?? []);
  let frameRequest = 0;

  function draw() {
    const w = curves.clientWidth, h = curves.clientHeight;
    if (!w || !h) return;
    const ctx = curves.getContext('2d');
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    curves.width = Math.round(w * ratio);
    curves.height = Math.round(h * ratio);
    ctx.scale(ratio, ratio);

    const block = curves.getBoundingClientRect();
    const obstacles = links.map(link => {
      const r = link.getBoundingClientRect();
      return { x: r.left + r.width / 2 - block.left,
        y: r.top + r.height / 2 - block.top, r: Math.min(r.width, r.height) * 0.4 + 2 };
    });
    const labels = menuLinks.map(link => {
      const r = link.getBoundingClientRect();
      // Keep ink out of the text line without drawing any pill or badge.
      return { left: r.left - block.left - 1, right: r.right - block.left + 1,
        top: r.top + r.height / 2 - 12 - block.top,
        bottom: r.top + r.height / 2 + 12 - block.top };
    });
    ctx.fillStyle = color('base');
    ctx.fillRect(0, 0, w, h);

    // Trace level sets of a warped noise surface rather than horizontal streamlines.
    // Blend in a small hill around each link, so its neighbouring contours turn with it.
    for (const o of obstacles) o.level = terrain(o.x, o.y, h);
    function surface(x, y) {
      const base = terrain(x, y, h);
      let adjustment = 0, blendTotal = 0;
      for (const o of obstacles) {
        const d = Math.hypot(x - o.x, y - o.y);
        const t = Math.max(0, Math.min(1, (d - o.r + 1) / 29));
        const blend = 1 - t * t * (3 - 2 * t);
        const hill = o.level + 0.32 - 0.012 * Math.max(0, d - o.r + 1);
        adjustment += blend * (hill - base);
        blendTotal += blend;
      }
      return base + adjustment / Math.max(1, blendTotal);
    }

    const blocked = (x, y) => obstacles.some(o => Math.hypot(x - o.x, y - o.y) < o.r - 1)
      || labels.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
    const cols = Math.ceil(w / 3), rows = Math.ceil(h / 3);
    const dx = w / cols, dy = h / rows, stride = cols + 1;
    const values = new Float32Array(stride * (rows + 1));
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= cols; x++) values[y * stride + x] = surface(x * dx, y * dy);
    }

    const paths = [[], []];
    const spacing = 0.048;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const i = y * stride + x;
        const z = [values[i], values[i + 1], values[i + stride + 1], values[i + stride]];
        const xx = x * dx, yy = y * dy;
        const first = Math.ceil(Math.min(...z) / spacing);
        const last = Math.floor(Math.max(...z) / spacing);
        if (first > last) continue;
        const corners = [[xx, yy], [xx + dx, yy], [xx + dx, yy + dy], [xx, yy + dy]];
        for (let k = first; k <= last; k++) {
          const threshold = k * spacing;
          const points = [];
          for (let edge = 0; edge < 4; edge++) {
            const to = (edge + 1) % 4;
            if ((z[edge] >= threshold) === (z[to] >= threshold)) continue;
            const t = (threshold - z[edge]) / (z[to] - z[edge]);
            const a = corners[edge], b = corners[to];
            points.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
          }
          function segment(a, b) {
            if (blocked(...a) || blocked(...b) || blocked((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) return;
            paths[k % 5 === 0 ? 1 : 0].push(...a, ...b);
          }
          if (points.length === 2) segment(points[0], points[1]);
          if (points.length === 4) {
            const center = (z[0] + z[1] + z[2] + z[3]) / 4;
            if ((center >= threshold) === (z[0] >= threshold)) {
              segment(points[0], points[1]); segment(points[2], points[3]);
            } else {
              segment(points[0], points[3]); segment(points[1], points[2]);
            }
          }
        }
      }
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = color('ink');
    paths.forEach((lines, index) => {
      ctx.globalAlpha = index ? 0.73 : 0.54;
      ctx.lineWidth = index ? 1.28 : 0.8;
      ctx.beginPath();
      for (let i = 0; i < lines.length; i += 4) {
        ctx.moveTo(lines[i], lines[i + 1]);
        ctx.lineTo(lines[i + 2], lines[i + 3]);
      }
      ctx.stroke();
    });
  }

  function queueDraw() {
    if (frameRequest) return;
    frameRequest = requestAnimationFrame(() => { frameRequest = 0; draw(); });
  }
  const resize = new ResizeObserver(queueDraw);
  resize.observe(curves);
  if (controls) resize.observe(controls);
  new MutationObserver(queueDraw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  queueDraw();
})();
