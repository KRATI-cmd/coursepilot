/* Visual effects: confetti. (Page/list transitions are CSS-only.) */
function confetti(n = 140) {
  if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  let cv = document.getElementById("fx");
  if (!cv) { cv = document.createElement("canvas"); cv.id = "fx"; document.body.appendChild(cv); }
  const ctx = cv.getContext("2d"), dpr = window.devicePixelRatio || 1;
  cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; ctx.scale(dpr, dpr);
  const cols = ["#6c8cff", "#3ecf8e", "#f5b942", "#ff6b6b", "#c084fc", "#38bdf8"];
  const ps = Array.from({ length: n }, () => ({ x: innerWidth / 2 + (Math.random() - .5) * 120, y: innerHeight * .55, vx: (Math.random() - .5) * 15, vy: -Math.random() * 16 - 6,
    s: Math.random() * 7 + 4, r: Math.random() * 6.3, vr: (Math.random() - .5) * .4, c: cols[(Math.random() * cols.length) | 0], life: 1 }));
  let last = performance.now();
  (function tick(t) {
    const dt = Math.min(2, (t - last) / 16.7); last = t;
    ctx.clearRect(0, 0, innerWidth, innerHeight); let alive = 0;
    ps.forEach(p => { p.vy += .38 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.vx *= .99; p.life -= .009 * dt;
      if (p.life > 0 && p.y < innerHeight + 20) { alive++; ctx.save(); ctx.globalAlpha = Math.max(0, p.life); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); } });
    if (alive) requestAnimationFrame(tick); else ctx.clearRect(0, 0, innerWidth, innerHeight);
  })(last);
}
