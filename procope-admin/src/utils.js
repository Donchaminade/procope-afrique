export function initials(name) {
  const value = String(name || '').trim();
  if (!value) return '?';
  const match = value.match(/^(\S)\S*\s+(\S)/u);
  if (match) return (match[1] + match[2]).toUpperCase();
  return value.slice(0, 1).toUpperCase();
}

export function formatDatetime(value) {
  if (!value) return '—';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}h${pad(date.getMinutes())}`;
}

export function formatPrice(amount, currency = 'F CFA') {
  if (amount === null || amount === undefined || amount === '') return '—';
  const n = Math.round(Number(amount));
  if (Number.isNaN(n)) return '—';
  return `${n.toLocaleString('fr-FR').replace(/\u202f/g, ' ')} ${currency}`;
}

export function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(String(value).replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function qs(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
  });
  const text = search.toString();
  return text ? `?${text}` : '';
}

export function paginate(rows, page = 1, perPage = 25) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const current = Math.min(Math.max(1, Number(page) || 1), pages);
  const start = (current - 1) * perPage;
  return { rows: rows.slice(start, start + perPage), total, page: current, pages };
}

export function isAtLeast(role, minimum) {
  const rank = { operator: 1, admin: 2, super_admin: 3 };
  return (rank[role] || 0) >= (rank[minimum] || 99);
}

export function daysUntil(value) {
  const ts = new Date(String(value).replace(' ', 'T')).getTime();
  if (Number.isNaN(ts)) return null;
  return Math.ceil((ts - Date.now()) / 86400000);
}

/**
 * Normalise un numéro saisi et construit l'URL WhatsApp (wa.me).
 * Retourne null si le numéro est vide ou trop court pour être composé.
 */
export function buildWhatsAppUrl(phone) {
  const raw = String(phone || '').trim();
  if (!raw) return null;

  let digits = raw.replace(/\D/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (digits.length === 8) {
    digits = `228${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) {
    return null;
  }

  return `https://wa.me/${digits}`;
}

export function confirmAction(message) {
  return window.confirm(message);
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
