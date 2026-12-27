import { useEffect, useRef } from 'react';

export function DonutChart({ data, thickness = 5, className = 'relative mx-auto h-44 w-44', children }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    el.querySelectorAll('svg').forEach((node) => node.remove());
    const filtered = (data || []).filter((d) => d && d.value > 0);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 42 42');
    svg.setAttribute('class', 'h-full w-full');
    const R = 15.91549430918954;
    const track = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    track.setAttribute('cx', '21');
    track.setAttribute('cy', '21');
    track.setAttribute('r', String(R));
    track.setAttribute('fill', 'none');
    track.setAttribute('stroke', '#e2e8f0');
    track.setAttribute('stroke-width', String(thickness));
    svg.appendChild(track);
    const total = filtered.reduce((sum, d) => sum + d.value, 0);
    const segments = [];
    let cumulative = 0;
    filtered.forEach((d) => {
      const pct = total > 0 ? (d.value / total) * 100 : 0;
      const seg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      seg.setAttribute('cx', '21');
      seg.setAttribute('cy', '21');
      seg.setAttribute('r', String(R));
      seg.setAttribute('fill', 'none');
      seg.setAttribute('stroke', d.color || '#94a3b8');
      seg.setAttribute('stroke-width', String(thickness));
      seg.setAttribute('stroke-linecap', pct >= 99.9 ? 'butt' : 'round');
      seg.setAttribute('stroke-dasharray', '0 100');
      seg.setAttribute('stroke-dashoffset', String(25 - cumulative));
      seg.style.transition = 'stroke-dasharray 900ms cubic-bezier(0.4, 0, 0.2, 1)';
      const tip = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tip.textContent = `${d.label || ''} : ${d.value}`;
      seg.appendChild(tip);
      svg.appendChild(seg);
      const visible = filtered.length > 1 ? Math.max(pct - 0.9, 0.4) : pct;
      segments.push({ node: seg, dash: `${visible} ${100 - visible}` });
      cumulative += pct;
    });
    el.insertBefore(svg, el.firstChild);
    const frame = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        segments.forEach((s) => s.node.setAttribute('stroke-dasharray', s.dash));
      });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [data, thickness]);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

export function BarsChart({ data }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    el.innerHTML = '';
    if (!data?.length) return undefined;
    const max = data.reduce((m, d) => Math.max(m, d.value), 0);
    const chart = document.createElement('div');
    chart.className = 'flex h-44 items-end gap-1 sm:gap-1.5';
    const labels = document.createElement('div');
    labels.className = 'mt-2 flex gap-1 border-t border-slate-100 pt-2 sm:gap-1.5';
    const showEvery = data.length > 8 ? 2 : 1;
    data.forEach((d, i) => {
      const col = document.createElement('div');
      col.className = 'group relative flex h-full flex-1 items-end justify-center';
      col.title = `${d.label} : ${d.value} ${d.value > 1 ? 'inscriptions' : 'inscription'}`;
      const bubble = document.createElement('span');
      bubble.className = 'pointer-events-none absolute -top-1 left-1/2 z-10 -translate-x-1/2 rounded-md bg-brand-navy px-1.5 py-0.5 text-[10px] font-bold text-white opacity-0 shadow transition-opacity duration-200 group-hover:opacity-100';
      bubble.textContent = String(d.value);
      col.appendChild(bubble);
      const bar = document.createElement('div');
      bar.className = `w-full max-w-[28px] rounded-t-md transition-all duration-700 ease-out ${
        d.value > 0
          ? 'bg-gradient-to-t from-brand-navy2 to-brand-blue group-hover:from-brand-orange group-hover:to-amber-400'
          : 'bg-slate-200'
      }`;
      bar.style.height = '2%';
      bar.style.transitionDelay = `${i * 35}ms`;
      col.appendChild(bar);
      chart.appendChild(col);
      const lab = document.createElement('span');
      lab.className = 'flex-1 text-center text-[10px] font-medium text-slate-400';
      lab.textContent = i % showEvery === 0 ? d.label : '';
      labels.appendChild(lab);
      const target = max > 0 ? Math.max((d.value / max) * 100, d.value > 0 ? 6 : 2) : 2;
      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          bar.style.height = `${target}%`;
        });
      });
    });
    el.appendChild(chart);
    el.appendChild(labels);
    return undefined;
  }, [data]);
  return <div ref={ref} />;
}
