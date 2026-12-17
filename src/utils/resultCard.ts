export function renderResultCardDataUrl(params: {
  topic: string;
  modeLabel: string;
  score: number;
  accuracy: number;
  bestStreak: number;
  levelName: string;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm vibrant gradient backdrop
  const grad = ctx.createLinearGradient(0, 0, 960, 540);
  grad.addColorStop(0, '#0284C7');
  grad.addColorStop(0.55, '#2563EB');
  grad.addColorStop(1, '#4F46E5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 540);

  // Decorative soft circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(840, 95, 140, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(110, 460, 120, 0, Math.PI * 2);
  ctx.fill();

  // Inner crisp white card
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(48, 48, 864, 444, 32);
  ctx.fill();

  // Header brand
  ctx.fillStyle = '#0284C7';
  ctx.font = '700 24px Outfit, system-ui, sans-serif';
  ctx.fillText("Explain Like I'm 10 · Play Zone", 92, 112);

  // Headline
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 44px Outfit, system-ui, sans-serif';
  const headline = `I scored ${params.score} on ${params.topic}!`;
  ctx.fillText(headline.slice(0, 38), 92, 186);

  ctx.fillStyle = '#475569';
  ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`${params.modeLabel} · Rank: ${params.levelName}`, 92, 234);

  // Stat boxes
  const stats = [
    { label: 'SCORE', value: `${params.score}`, bg: '#EFF6FF', border: '#BFDBFE', fg: '#1D4ED8' },
    { label: 'ACCURACY', value: `${params.accuracy}%`, bg: '#ECFDF5', border: '#A7F3D0', fg: '#047857' },
    { label: 'BEST STREAK', value: `${params.bestStreak}x`, bg: '#FFFBEB', border: '#FDE68A', fg: '#B45309' },
  ];

  stats.forEach((stat, idx) => {
    const x = 92 + idx * 265;
    const y = 284;
    ctx.fillStyle = stat.bg;
    ctx.strokeStyle = stat.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y, 240, 136, 20);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#64748B';
    ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.fillText(stat.label, x + 24, y + 44);

    ctx.fillStyle = stat.fg;
    ctx.font = '800 46px Outfit, system-ui, sans-serif';
    ctx.fillText(stat.value, x + 24, y + 104);
  });

  // Footer
  ctx.fillStyle = '#64748B';
  ctx.font = '600 20px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('Can you beat my score? Jump in and play!', 92, 460);

  return canvas.toDataURL('image/png');
}

export function launchConfettiBurst(container: HTMLElement | null) {
  if (!container || typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const colors = ['#0284C7', '#10B981', '#F59E0B', '#EC4899', '#6366F1'];
  const pieces = 36;
  const created: HTMLSpanElement[] = [];

  for (let i = 0; i < pieces; i += 1) {
    const el = document.createElement('span');
    el.style.position = 'fixed';
    el.style.left = `${10 + Math.random() * 80}vw`;
    el.style.top = '-16px';
    el.style.width = `${8 + Math.random() * 6}px`;
    el.style.height = `${8 + Math.random() * 10}px`;
    el.style.borderRadius = Math.random() > 0.5 ? '9999px' : '3px';
    el.style.backgroundColor = colors[i % colors.length];
    el.style.pointerEvents = 'none';
    el.style.zIndex = '9999';
    el.style.transition = `transform ${1100 + Math.random() * 900}ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 1800ms ease-out`;
    document.body.appendChild(el);
    created.push(el);

    const driftX = (Math.random() - 0.5) * 180;
    const dropY = window.innerHeight * (0.65 + Math.random() * 0.45);
    const spin = (Math.random() - 0.5) * 720;

    window.requestAnimationFrame(() => {
      el.style.transform = `translate(${driftX}px, ${dropY}px) rotate(${spin}deg)`;
      el.style.opacity = '0';
    });
  }

  window.setTimeout(() => {
    created.forEach((el) => el.remove());
  }, 2200);
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): number {
  const words = text.split(/\s+/);
  let line = '';
  let currentY = y;
  let lineCount = 0;

  for (let i = 0; i < words.length; i += 1) {
    const testLine = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, currentY);
      currentY += lineHeight;
      lineCount += 1;
      if (lineCount >= maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        const truncated = remaining.length > 52 ? `${remaining.slice(0, 49)}...` : remaining;
        ctx.fillText(truncated, x, currentY);
        return currentY + lineHeight;
      }
      line = words[i];
    } else {
      line = testLine;
    }
  }
  if (line) {
    ctx.fillText(line, x, currentY);
    currentY += lineHeight;
  }
  return currentY;
}

export function renderExplanationCardDataUrl(params: {
  topicTitle: string;
  oneLineAnswer: string;
  analogy: string;
  funFact: string;
  levelLabel: string;
}): string {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 600;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const grad = ctx.createLinearGradient(0, 0, 960, 600);
  grad.addColorStop(0, '#0EA5E9');
  grad.addColorStop(1, '#4F46E5');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 960, 600);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(44, 44, 872, 512, 32);
  ctx.fill();

  ctx.fillStyle = '#0284C7';
  ctx.font = '700 22px Outfit, system-ui, sans-serif';
  ctx.fillText(`Explain Like I'm 10 · ${params.levelLabel}`, 88, 102);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 40px Outfit, system-ui, sans-serif';
  ctx.fillText(params.topicTitle.slice(0, 36), 88, 158);

  // One-line answer box
  ctx.fillStyle = '#EFF6FF';
  ctx.beginPath();
  ctx.roundRect(88, 188, 784, 114, 20);
  ctx.fill();
  ctx.fillStyle = '#0369A1';
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ONE-LINE ANSWER', 112, 220);
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 21px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCanvasText(ctx, params.oneLineAnswer, 112, 252, 736, 28, 2);

  // Analogy box
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.roundRect(88, 322, 784, 130, 20);
  ctx.fill();
  ctx.fillStyle = '#B45309';
  ctx.font = '700 16px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('ANALOGY', 112, 354);
  ctx.fillStyle = '#1E293B';
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  wrapCanvasText(ctx, params.analogy, 112, 386, 736, 27, 3);

  ctx.fillStyle = '#64748B';
  ctx.font = '600 17px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(
    params.funFact ? `Fun Fact: ${params.funFact.slice(0, 78)}` : "Explained simply with Explain Like I'm 10",
    88,
    508
  );

  return canvas.toDataURL('image/png');
}
