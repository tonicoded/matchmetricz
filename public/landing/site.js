{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];

  // The ball rolls along the lime line, rests, and comes round again.
  for (const scene of $$('.scene')) {
    const ball = $('.ball', scene);
    if (!ball) continue;
    const pts = scene.dataset.line.split(' ').map(p => p.split(',').map(Number));
    const place = t => {
      const x = -3 + 106 * t, i = Math.max(1, pts.findIndex(p => p[0] >= x));
      const [a, b] = [pts[i - 1], pts[i]], y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      const w = scene.clientWidth, px = x / 100 * w;
      ball.style.transform = `translate(${px}px,${y / 100 * scene.clientHeight - ball.clientHeight / 2 - 17}px) rotate(${px / ball.clientWidth * 115}deg)`;
    };
    if (calm) { place(.32); addEventListener('resize', () => place(.32)); continue; }
    let seen = false, start = 0;
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !seen) { seen = true; start = 0; requestAnimationFrame(step); }
      seen = e.isIntersecting;
    }).observe(scene);
    const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
    const step = now => {
      if (!seen) return;
      start ||= now;
      const s = (now - start) / 1000;
      place(s < 1.6 ? ease(s / 1.6) : Math.min(1, ((s - 1.6) % 11) / 8.5));
      requestAnimationFrame(step);
    };
  }

  // Hero posters take turns at the front and lean away from the pointer.
  const fan = $('.fan');
  if (!calm) {
    setInterval(() => { if (!document.hidden) for (const p of fan.children) p.dataset.p = (+p.dataset.p + 2) % 3; }, 4200);
    if (matchMedia('(hover:hover)').matches) $('.hero').addEventListener('pointermove', e => {
      fan.style.setProperty('--mx', (e.clientX / innerWidth - .5) * 2);
      fan.style.setProperty('--my', (e.clientY / innerHeight - .5) * 2);
    });
  }

  // Gallery arrows
  const gal = $('#gal');
  const move = d => gal.scrollBy({ left: d * ($('.poster', gal).offsetWidth + 16) * 2, behavior: calm ? 'auto' : 'smooth' });
  for (const b of $$('.round')) b.addEventListener('click', () => move(+b.dataset.d));
  gal.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); move(d); } });

  // Blocks spring in as they are reached
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of $$('.in')) io.observe(el);

  // Score grid: independent Poisson goals for each side
  const H = $('#h'), A = $('#a'), grid = $('#grid'), N = 13, SHOW = 6;
  const pois = m => { const out = [Math.exp(-m)]; for (let k = 1; k < N; k++) out.push(out[k - 1] * m / k); return out; };
  grid.innerHTML = '<span></span>' + [...Array(SHOW).keys()].map(n => `<span>${n}</span>`).join('') +
    [...Array(SHOW).keys()].map(h => `<span>${h}</span>` + '<i></i>'.repeat(SHOW)).join('');
  const cells = $$('i', grid), bars = $$('.wdl i'), pct = v => Math.round(v * 100) + '%';
  const draw = () => {
    const ph = pois(+H.value), pa = pois(+A.value);
    let w = 0, d = 0, l = 0, over = 0, both = 0, sum = 0, best = [0, 0, 0];
    for (let h = 0; h < N; h++) for (let a = 0; a < N; a++) {
      const p = ph[h] * pa[a];
      sum += p;
      if (h > a) w += p; else if (h === a) d += p; else l += p;
      if (h + a > 2) over += p;
      if (h && a) both += p;
      if (p > best[0]) best = [p, h, a];
    }
    [w, d, l].forEach((v, i) => bars[i].style.width = v / sum * 100 + '%');
    $('#pw').textContent = pct(w / sum); $('#pd').textContent = pct(d / sum); $('#pl').textContent = pct(l / sum);
    $('#fs').textContent = `${best[1]}–${best[2]}`; $('#fo').textContent = pct(over / sum); $('#fb').textContent = pct(both / sum);
    cells.forEach((c, i) => {
      const h = Math.floor(i / SHOW), a = i % SHOW, p = ph[h] * pa[a] / sum, rgb = h > a ? '31,214,85' : h === a ? '189,183,168' : '91,141,239';
      c.style.backgroundColor = `rgba(${rgb},${.08 + .92 * p / best[0]})`;
      c.textContent = p >= .005 ? Math.round(p * 100) : '';
      c.className = h === best[1] && a === best[2] ? 'top' : '';
    });
    for (const [el, out] of [[H, '#ho'], [A, '#ao']]) {
      $(out).textContent = (+el.value).toFixed(1);
      el.style.setProperty('--v', (el.value - el.min) / (el.max - el.min) * 100 + '%');
    }
    for (const b of $$('.pre button')) { const [h, a] = b.dataset.x.split(',').map(Number); b.setAttribute('aria-pressed', h === +H.value && a === +A.value); }
  };
  H.addEventListener('input', draw); A.addEventListener('input', draw);
  for (const b of $$('.pre button')) b.addEventListener('click', () => { [H.value, A.value] = b.dataset.x.split(','); draw(); });
  draw();
}
