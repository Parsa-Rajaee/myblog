// Inspired by https://charlottedann.com/article/magical-vector-fields
(() => {
  const curves = document.getElementById('field-curves');
  const root = document.documentElement;
  const palette = getComputedStyle(root);
  const color = name => palette.getPropertyValue('--field-' + name).trim();

  // Seed the gradient lattice and the stroke origins for repeatable prints.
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

  function field(frequency, multiplier, octaves, persistence) {
    return (x, y) => {
      let sum = 0, scale = frequency, amplitude = 1;
      for (let i = 0; i < octaves; i++) {
        sum += amplitude * noise(x * scale, y * scale);
        scale *= 2.7;
        amplitude *= persistence;
      }
      return Math.PI * multiplier * sum;
    };
  }

  if (!curves) return;
  const frame = curves.closest('.home-field');
  const controls = frame.querySelector('.home-field-controls');
  const socials = frame.querySelector('.home-field-socials');
  const menuLinks = Array.from(frame.querySelectorAll('.home-field-menu a'));
  const links = Array.from(socials?.querySelectorAll('a') ?? []);
  const drift = field(1.7, 0.5, 4, 0.34);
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

    // Two off-centre currents give the print its shape even away from the links.
    const eddies = [[w * 0.22, h * 0.26, 0.85], [w * 0.77, h * 0.74, -1.05]];
    function velocity(x, y) {
      let u = 1.1 + 0.17 * Math.cos(y / h * 7);
      let v = 0.48 * Math.sin(x / w * Math.PI * 2.4 - 0.8) + 0.32 * drift(x / w, y / h);
      for (const [cx, cy, strength] of eddies) {
        const dx = x - cx, dy = y - cy;
        const k = strength * h / (Math.hypot(dx, dy) + h * 0.25) ** 2;
        u -= k * dy;
        v += k * dx;
      }
      const mainU = u, mainV = v;
      // Deflect the flow tangentially around the measured position of each icon.
      for (const o of obstacles) {
        const dx = x - o.x, dy = y - o.y;
        const rr = Math.max(dx * dx + dy * dy, 1);
        const strength = Math.min(1, o.r ** 2 / rr);
        const a = (dx * dx - dy * dy) / rr, b = 2 * dx * dy / rr;
        u -= strength * (a * mainU + b * mainV);
        v += strength * (a * mainV - b * mainU);
      }
      return [u, v];
    }
    const blocked = (x, y) => obstacles.some(o => Math.hypot(x - o.x, y - o.y) < o.r - 1)
      || labels.some(r => x > r.left && x < r.right && y > r.top && y < r.bottom);
    const rand = generator(42261);
    const step = 2;
    const spacing = w < 480 ? 7 : 8;
    ctx.lineCap = 'round';
    for (let sy = -18; sy < h + 18; sy += spacing) {
      for (let sx = -50; sx < w + 35; sx += spacing) {
        let x = sx + rand() * spacing, y = sy + rand() * spacing;
        if (blocked(x, y)) continue;
        ctx.strokeStyle = color('ink');
        ctx.globalAlpha = 0.25 + 0.16 * rand();
        ctx.lineWidth = 0.65 + 0.3 * rand();
        ctx.beginPath();
        ctx.moveTo(x, y);
        const count = 19 + Math.floor(rand() * 48);
        for (let i = 0; i < count; i++) {
          const [u, v] = velocity(x, y);
          const length = Math.hypot(u, v);
          if (length < 0.035) break;
          x += u / length * step;
          y += v / length * step;
          if (blocked(x, y) || x > w + 60 || y < -40 || y > h + 40) break;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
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
