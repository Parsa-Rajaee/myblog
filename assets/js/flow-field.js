// Inspired by https://charlottedann.com/article/magical-vector-fields
(() => {
  const background = document.getElementById('flow-field');
  if (!background.getContext('2d')) return;
  const arrows = document.getElementById('field-arrows');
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

  function prepare(canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(4000000 / (w * h)));
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);
    ctx.fillStyle = color('base');
    ctx.fillRect(0, 0, w, h);
    ctx.lineCap = 'round';
    return { ctx, w, h };
  }

  function drawArrows(angle) {
    const { ctx, w, h } = prepare(arrows);
    // Interpolate the blue wash from a small raster of the underlying noise.
    const wash = document.createElement('canvas');
    wash.width = 120;
    wash.height = 60;
    const g = wash.getContext('2d');
    g.fillStyle = color('ink');
    for (let y = 0; y < wash.height; y++) {
      for (let x = 0; x < wash.width; x++) {
        g.globalAlpha = Math.min(1, Math.max(0, 0.5 + 0.19 * angle(x / wash.width, y / wash.width)));
        g.fillRect(x, y, 1, 1);
      }
    }
    ctx.drawImage(wash, 0, 0, w, h);
    ctx.strokeStyle = color('arrow');
    ctx.lineWidth = 1.5;
    const dx = w / Math.ceil(w / 30), dy = h / Math.ceil(h / 30);
    const arrow = new Path2D('M0 6V-6M-4.5 -1.5L0 -6L4.5 -1.5');
    for (let y = dy / 2; y < h; y += dy) {
      for (let x = dx / 2; x < w; x += dx) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle(x / w, y / w));
        ctx.stroke(arrow);
        ctx.restore();
      }
    }
  }

  function drawCurves(canvas, angle) {
    const { ctx, w, h } = prepare(canvas);
    const rand = generator(41);
    const span = Math.max(w, Math.min(480, h));
    const step = span * 0.005;
    // Scale the area per stroke with its length to keep ink density constant.
    const spacing = Math.sqrt(Math.max(span * 0.17, w * h / 5500));
    const rows = Math.ceil(1.2 * h / spacing);
    const columns = Math.ceil(w / spacing);
    ctx.strokeStyle = color('ink');
    ctx.globalAlpha = 0.4;
    // Jitter one starting point per grid cell to avoid regular stripes.
    for (let row = 0; row < rows; row++) {
      for (let col = -5; col < columns + 5; col++) {
        let x = (col + rand()) * spacing;
        let y = (row + rand()) * spacing - h * 0.1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 40; k++) {
          const a = angle(x / span, y / span);
          x += step * Math.sin(a);
          y -= step * Math.cos(a);
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
  }

  function draw() {
    if (!background.clientWidth) return;
    drawCurves(background, field(0.9, 0.3, 2, 0.6));
    if (!arrows?.clientWidth) return;
    const angle = field(arrows.clientWidth > 420 ? 0.5 : 0.7, 0.7, 8, 0.3);
    drawArrows(angle);
    drawCurves(curves, angle);
  }

  draw();
  new MutationObserver(draw).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(draw, 150);
  });
})();
