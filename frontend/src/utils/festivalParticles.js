/**
 * Shared Canvas Particle Renderer for FestivalBannerSlider & CelebrationPageView.
 * Supports:
 * - 'snow': Drifting snowflakes with horizontal sway
 * - 'fireworks': Rockets launching upward and bursting into radial sparks
 * - 'embers': Rising flickering Meji bonfire embers
 * - 'petals': Rotating, swaying flower/marigold petals
 */
export function startFestivalParticles(canvas, { particleType = 'snow', colors = ['#ffffff'], density = 1, sparksRef = null } = {}) {
  if (!canvas) return () => {};
  const ctx = canvas.getContext('2d');
  let animId;

  const resize = () => {
    if (!canvas.parentElement) return;
    canvas.width = canvas.parentElement.clientWidth || 700;
    canvas.height = canvas.parentElement.clientHeight || 240;
  };
  resize();
  window.addEventListener('resize', resize);

  const count = Math.round(36 * density);
  const ambient = Array.from({ length: count }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 1.5 + Math.random() * 2.5,
    vx: (Math.random() - 0.5) * 0.6,
    vy: particleType === 'embers' ? -(0.6 + Math.random() * 1.4) : 0.45 + Math.random() * 1.0,
    phase: Math.random() * Math.PI * 2,
    rot: Math.random() * Math.PI,
    a: 0.4 + Math.random() * 0.55,
    c: colors[Math.floor(Math.random() * colors.length)]
  }));

  // Firework rockets & burst sparks (used when particleType === 'fireworks')
  let rockets = [];
  let fwSparks = [];
  let frame = 0;

  const spawnRocket = () => {
    rockets.push({
      x: canvas.width * (0.15 + Math.random() * 0.7),
      y: canvas.height + 5,
      vx: (Math.random() - 0.5) * 1.2,
      vy: -(4.2 + Math.random() * 2.4),
      targetY: canvas.height * (0.18 + Math.random() * 0.35),
      c: colors[Math.floor(Math.random() * colors.length)]
    });
  };

  if (particleType === 'fireworks') {
    spawnRocket();
  }

  const render = () => {
    frame++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (particleType === 'fireworks') {
      if (frame % Math.max(24, Math.round(45 / density)) === 0 && rockets.length < 4) {
        spawnRocket();
      }

      const nextRockets = [];
      for (const rk of rockets) {
        rk.x += rk.vx;
        rk.y += rk.vy;
        ctx.save();
        ctx.fillStyle = rk.c;
        ctx.shadowColor = rk.c;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(rk.x, rk.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (rk.y <= rk.targetY) {
          const burstCount = Math.round(26 * density);
          for (let i = 0; i < burstCount; i++) {
            const ang = (Math.PI * 2 * i) / burstCount + Math.random() * 0.2;
            const spd = 1.2 + Math.random() * 2.8;
            fwSparks.push({
              x: rk.x,
              y: rk.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              r: 1.5 + Math.random() * 1.8,
              a: 1,
              c: colors[Math.floor(Math.random() * colors.length)]
            });
          }
        } else {
          nextRockets.push(rk);
        }
      }
      rockets = nextRockets;

      fwSparks = fwSparks.filter((s) => s.a > 0.04);
      for (const s of fwSparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.045;
        s.a -= 0.018;
        ctx.save();
        ctx.globalAlpha = s.a;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      for (const p of ambient) {
        p.phase += 0.03;
        p.x += p.vx + (particleType === 'snow' || particleType === 'petals' ? Math.sin(p.phase) * 0.35 : 0);
        p.y += p.vy;

        if (particleType === 'embers' && p.y < -8) {
          p.y = canvas.height + 8;
          p.x = Math.random() * canvas.width;
        } else if (particleType !== 'embers' && p.y > canvas.height + 8) {
          p.y = -8;
          p.x = Math.random() * canvas.width;
        }

        ctx.save();
        ctx.globalAlpha = p.a;
        ctx.fillStyle = particleType === 'snow' ? '#ffffff' : p.c;
        ctx.beginPath();
        if (particleType === 'petals') {
          p.rot += 0.03;
          ctx.ellipse(p.x, p.y, p.r * 1.5, p.r * 0.75, p.rot, 0, Math.PI * 2);
        } else {
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }
    }

    // Optional manual sparkle bursts (used on CelebrationPageView button)
    if (sparksRef && sparksRef.current) {
      sparksRef.current = sparksRef.current.filter((s) => s.a > 0.03);
      for (const s of sparksRef.current) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.06;
        s.a -= 0.018;
        ctx.save();
        ctx.globalAlpha = s.a;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    animId = requestAnimationFrame(render);
  };

  render();

  return () => {
    cancelAnimationFrame(animId);
    window.removeEventListener('resize', resize);
  };
}
