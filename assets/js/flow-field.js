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

  // Charlotte Dann's octaval curl-noise demo, with the screenshot's settings.
  const DERIVATIVE_SAMPLE = 0.001;
  const frequency = 2.4;
  const octaves = 3;
  const lacunarity = 2.5;
  const persistence = 0.5;
  function noise2D(x, y) {
    return noise(x, y);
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

    const units = Math.max(h, 160);
    const centres = obstacles.map(o => ({ x: o.x / units, y: o.y / units }));
    const getOctavalNoise = (x, y) => {
      let val = 0;
      let lacuna = frequency;
      let opacity = 1;
      for (let i = 0; i < octaves; i++) {
        val += opacity * noise2D(x * lacuna, y * lacuna);
        lacuna *= lacunarity;
        opacity *= persistence;
      }
      // A local lift bends nearby curl paths around each social link.
      for (const o of centres) {
        const d2 = ((x - o.x) * units) ** 2 + ((y - o.y) * units) ** 2;
        if (d2 < 72 ** 2) {
          const t = 1 - d2 / 72 ** 2;
          val += 0.78 * t ** 4;
        }
      }
      return val;
    };

    const getAngle = (x, y) => {
      const x1 = getOctavalNoise(x + DERIVATIVE_SAMPLE, y);
      const x2 = getOctavalNoise(x - DERIVATIVE_SAMPLE, y);
      const y1 = getOctavalNoise(x, y + DERIVATIVE_SAMPLE);
      const y2 = getOctavalNoise(x, y - DERIVATIVE_SAMPLE);
      const xD = x2 - x1;
      const yD = y2 - y1;
      return Math.atan2(yD, xD);
    };

    const blocked = (x, y) => obstacles.some(o => Math.hypot(x - o.x, y - o.y) < o.r - 1)
      || labels.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
    const cell = w < 480 ? 2.15 : 2.45;
    const cols = Math.ceil(w / cell), rows = Math.ceil(h / cell);
    const used = new Uint8Array(cols * rows);
    const cellAt = (x, y) => Math.floor(y / cell) * cols + Math.floor(x / cell);
    const visible = (x, y) => x >= 0 && x < w && y >= 0 && y < h && !blocked(x, y);
    const step = 1.15;

    function trace(x, y, sign) {
      const points = [];
      const sx = x, sy = y;
      for (let i = 0; i < 360; i++) {
        const a = getAngle(x / units, y / units) + Math.PI / 2;
        const mx = x + sign * step * 0.5 * Math.cos(a);
        const my = y + sign * step * 0.5 * Math.sin(a);
        if (!visible(mx, my)) break;
        const midAngle = getAngle(mx / units, my / units) + Math.PI / 2;
        x += sign * step * Math.cos(midAngle);
        y += sign * step * Math.sin(midAngle);
        if (!visible(x, y) || used[cellAt(x, y)]) break;
        points.push([x, y]);
        if (i > 16 && Math.hypot(x - sx, y - sy) < step * 1.2) break;
      }
      return points;
    }

    const rand = generator(42261);
    const seeds = [];
    for (let y = 0; y < h; y += cell * 1.5) {
      for (let x = 0; x < w; x += cell * 1.5) {
        seeds.push([x + rand() * cell, y + rand() * cell]);
      }
    }
    for (let i = seeds.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [seeds[i], seeds[j]] = [seeds[j], seeds[i]];
    }

    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = color('ink');
    for (const [x, y] of seeds) {
      if (!visible(x, y) || used[cellAt(x, y)]) continue;
      const forward = trace(x, y, 1);
      const closed = forward.length > 16 && Math.hypot(forward.at(-1)[0] - x, forward.at(-1)[1] - y) < step * 1.2;
      const points = closed ? [[x, y], ...forward] : [...trace(x, y, -1).reverse(), [x, y], ...forward];
      if (points.length < 5) continue;
      ctx.globalAlpha = 0.4 + rand() * 0.36;
      ctx.lineWidth = 0.65 + rand() * 0.64;
      ctx.beginPath();
      ctx.moveTo(...points[0]);
      for (const [px, py] of points) {
        ctx.lineTo(px, py);
        used[cellAt(px, py)] = 1;
      }
      ctx.stroke();
    }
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
