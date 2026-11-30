(() => {
  const canvas = document.getElementById('terrain');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let density = 0;
  let rows = [];
  let across, along, glints, atmosphere, veil;
  let visible = true;
  let elapsed = 0;
  let previousTime = 0;
  let frame = 0;

  // A cross-section of two mountain chains. The empty valley leaves room for the type.
  function elevation(x, depth) {
    const hill = (ax, az, sx, sz) => {
      const dx = (x - ax) / sx;
      const dz = (depth - az) / sz;
      return Math.exp(-dx * dx - dz * dz);
    };
    const leftRidge = .10 + .16 * (depth - .4) + .025 * Math.sin(depth * 8);
    const rightRidge = .92 - .20 * (depth - .3) + .023 * Math.sin(depth * 8 + 1);
    return .78 * hill(leftRidge, .46, .105, .32)
      + .44 * hill(-.10, .66, .17, .28)
      + .38 * hill(.19, .66, .13, .18)
      + 1.03 * hill(rightRidge, .39, .125, .30)
      + .48 * hill(1.09, .65, .12, .23)
      + .18 * hill(.79, .74, .14, .22);
  }

  function resize() {
    const bounds = canvas.getBoundingClientRect();
    const nextWidth = Math.round(bounds.width);
    const nextHeight = Math.round(bounds.height);
    const nextDensity = Math.min(window.devicePixelRatio || 1, 2);
    if (nextWidth === width && nextHeight === height && nextDensity === density) return;
    width = nextWidth;
    height = nextHeight;
    density = nextDensity;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    if (!width || !height) return;
    ctx.setTransform(density, 0, 0, density, 0, 0);

    const narrow = width < 640;
    const columns = Math.min(98, Math.max(38, Math.ceil(width / 16)));
    const bands = narrow ? 34 : 46;
    rows = Array.from({length: bands + 1}, (_, j) => {
      const depth = j / bands;
      return Array.from({length: columns + 1}, (_, i) => {
        const x = i / columns * 1.46 - .23;
        const projectedX = .5 + (x - .5) * (.86 + depth * .25) + (depth - .5) * .12;
        const peak = elevation(x, depth);
        const ripple = .026 * Math.sin(x * 22 + depth * 9) + .012 * Math.cos(x * 36 - depth * 13);
        const baseY = .64 + depth * .49 - (peak + ripple * peak) * (narrow ? .29 : .47);
        const phase = x * 16 + depth * 5;
        const amplitude = (.002 + peak * .011) * height;
        return {
          x: projectedX * width, base: baseY * height, y: 0,
          sine: Math.sin(phase) * amplitude, cosine: Math.cos(phase) * amplitude,
          glint: peak > .12 && (i * 17 + j * 11) % 29 === 0,
        };
      });
    });

    function edgeGradient(rgb, edge, center) {
      const gradient = ctx.createLinearGradient(0, 0, width, 0);
      [[0, edge * .88], [.11, edge], [.26, edge * .56], [.40, center],
        [.60, center], [.74, edge * .5], [.9, edge], [1, edge * .9]].forEach(([stop, alpha]) => {
        gradient.addColorStop(stop, `rgba(${rgb},${alpha})`);
      });
      return gradient;
    }
    across = edgeGradient('111,227,208', .82, .10);
    along = edgeGradient('103,184,197', .53, .055);
    glints = edgeGradient('181,255,236', .85, .12);
    atmosphere = edgeGradient('34,127,128', .17, .015);
    veil = ctx.createLinearGradient(0, height * .85, 0, height);
    veil.addColorStop(0, 'rgba(0,0,0,0)');
    veil.addColorStop(1, 'rgba(0,0,0,.88)');
    paint();
    schedule();
  }

  function paint() {
    if (!width || !height || !rows.length) return;
    ctx.clearRect(0, 0, width, height);
    const angle = elapsed * .00013;
    const sine = Math.sin(angle);
    const cosine = Math.cos(angle);
    for (const row of rows) {
      for (const p of row) p.y = p.base + p.sine * cosine + p.cosine * sine;
    }

    // Back-to-front strips hide receding grid lines on the steep faces.
    ctx.lineJoin = 'round';
    for (let j = 1; j < rows.length; j++) {
      const back = rows[j - 1];
      const front = rows[j];
      const depth = j / (rows.length - 1);
      ctx.beginPath();
      ctx.moveTo(back[0].x, back[0].y);
      for (const p of back) ctx.lineTo(p.x, p.y);
      for (let i = front.length - 1; i >= 0; i--) ctx.lineTo(front[i].x, front[i].y);
      ctx.closePath();
      ctx.globalAlpha = .46 + depth * .37;
      ctx.fillStyle = '#071519';
      ctx.fill();
      ctx.fillStyle = atmosphere;
      ctx.fill();

      ctx.beginPath();
      for (let i = 0; i < front.length; i++) {
        ctx.moveTo(back[i].x, back[i].y);
        ctx.lineTo(front[i].x, front[i].y);
      }
      ctx.globalAlpha = .42 + depth * .50;
      ctx.strokeStyle = along;
      ctx.lineWidth = .65;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(front[0].x, front[0].y);
      for (const p of front) ctx.lineTo(p.x, p.y);
      ctx.globalAlpha = (j % 5 === 0 ? .92 : .60) * (.62 + depth * .38);
      ctx.strokeStyle = across;
      ctx.lineWidth = j % 5 === 0 ? 1.05 : .80;
      ctx.stroke();
      ctx.fillStyle = glints;
      ctx.globalAlpha = .72;
      for (const p of front) if (p.glint) ctx.fillRect(p.x - .7, p.y - .7, 1.4, 1.4);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = veil;
    ctx.fillRect(0, height * .85, width, height * .15 + 1);
    ctx.globalCompositeOperation = 'source-over';
  }

  function animate(time) {
    frame = 0;
    if (!previousTime) previousTime = time;
    if (time - previousTime >= 60) {
      elapsed += Math.min(time - previousTime, 120);
      previousTime = time;
      paint();
    }
    schedule();
  }

  function schedule() {
    if (!visible || document.hidden || motion.matches || !width || !height) {
      cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    } else if (!frame) {
      frame = requestAnimationFrame(animate);
    }
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(canvas);
  window.addEventListener('resize', resize, {passive: true});
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  resize();
})();
