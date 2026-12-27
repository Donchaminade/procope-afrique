import Icon from './Icon.jsx';

export default function EmptyState({ icon = 'inbox', children }) {
  return (
    <div className="flex flex-col items-center gap-3 py-12 text-center">
      <Icon name={icon} className="h-10 w-10 text-slate-300" />
      <div className="text-sm text-slate-500">{children}</div>
    </div>
  );
}
