import Icon from './Icon.jsx';
import { buildWhatsAppUrl } from '../utils.js';

export default function WhatsAppPhone({ phone, className = '', showIcon = false, empty = '—' }) {
  const value = String(phone || '').trim();
  if (!value) return empty;

  const href = buildWhatsAppUrl(value);
  if (!href) {
    return (
      <span className={`inline-flex items-center gap-1.5 ${className}`.trim()}>
        {showIcon ? <Icon name="phone" className="h-4 w-4 text-slate-400" /> : null}
        {value}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title="Ouvrir dans WhatsApp"
      className={`phone-whatsapp ${className}`.trim()}
      onClick={(event) => event.stopPropagation()}
    >
      {showIcon ? <Icon name="phone" className="h-4 w-4 text-slate-400" /> : null}
      {value}
    </a>
  );
}
