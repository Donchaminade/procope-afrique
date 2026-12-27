import { Link } from 'react-router-dom';
import Icon from './Icon.jsx';
import { qs } from '../utils.js';

export default function Pagination({ page, pages, basePath, query = {} }) {
  if (!pages || pages <= 1) return null;
  const windowSize = 2;
  const shown = [];
  for (let p = 1; p <= pages; p += 1) {
    if (p === 1 || p === pages || Math.abs(p - page) <= windowSize) shown.push(p);
  }
  const href = (p) => `${basePath}${qs({ ...query, page: p })}`;
  let prev = 0;
  return (
    <nav className="mt-6 flex flex-wrap items-center justify-center gap-1.5" aria-label="Pagination">
      <Link className={`page-btn ${page <= 1 ? 'page-btn-disabled' : ''}`} to={href(Math.max(1, page - 1))} title="Page précédente">
        <Icon name="chevron-left" className="h-4 w-4" />
      </Link>
      {shown.map((p) => {
        const gap = p - prev > 1;
        prev = p;
        return (
          <span key={p} className="contents">
            {gap ? <span className="px-1 text-slate-400">…</span> : null}
            {p === page
              ? <span className="page-btn page-btn-active" aria-current="page">{p}</span>
              : <Link className="page-btn" to={href(p)}>{p}</Link>}
          </span>
        );
      })}
      <Link className={`page-btn ${page >= pages ? 'page-btn-disabled' : ''}`} to={href(Math.min(pages, page + 1))} title="Page suivante">
        <Icon name="chevron-right" className="h-4 w-4" />
      </Link>
    </nav>
  );
}
