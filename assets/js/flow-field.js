// Inspired by Charlotte Dann's https://charlottedann.com/article/magical-vector-fields
(() => {
  const canvas = document.getElementById('flow-field');
  const context = canvas.getContext('2d');
  if (!context) return;

  // Smooth waves at different scales bend nearby strokes in the same direction.
  function angle(x, y) {
    return 2.1 * Math.sin(x + 0.6 * Math.cos(y * 1.5))
      + 1.6 * Math.cos(y + 0.5 * Math.sin(x * 1.7))
      + 0.65 * Math.sin(2.4 * x + 1.8 * y) + 0.28 * Math.sin(3 * y - 4 * x);
  }

  function draw() {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!width || !height) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(4000000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.scale(ratio, ratio);
    context.strokeStyle = '#41778b';
    context.lineWidth = 0.85;
    context.lineCap = 'round';

    // Seeded starts keep the pattern stable between pages and theme changes.
    let seed = 23;
    function random() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }

    const scale = Math.max(75, Math.min(140, width / 8));
    const count = Math.min(6500, (width + 200) * (height + 200) / (scale * 2));
    for (let i = 0; i < count; i++) {
      let x = random() * (width + 200) - 100;
      let y = random() * (height + 200) - 100;
      const length = scale * (0.25 + random() * 1.1);
      context.globalAlpha = 0.24 + random() * 0.46;
      context.beginPath();
      context.moveTo(x, y);
      for (let step = 0; step < length; step += 3) {
        const a = angle(x / scale, y / scale);
        x += 3 * Math.cos(a);
        y += 3 * Math.sin(a);
        context.lineTo(x, y);
      }
      context.stroke();
    }
  }

  draw();
  let resize;
  window.addEventListener('resize', () => {
    clearTimeout(resize);
    resize = setTimeout(draw, 150);
  });
})();
