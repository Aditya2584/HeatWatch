export function TemperatureCard({
  label,
  value,
  unit = '',
  subtitle,
  tone = 'neutral',
  icon: Icon,
}) {
  const toneStyles = {
    neutral: 'border-slate-800 bg-slate-900/80 hover:border-slate-700',
    cyan: 'border-slate-800 bg-slate-900/80 hover:border-cyan-500/40',
    orange: 'border-slate-800 bg-slate-900/80 hover:border-orange-500/40',
    red: 'border-slate-800 bg-slate-900/80 hover:border-rose-500/40',
  };

  const iconColors = {
    neutral: 'text-slate-400 bg-slate-800/80',
    cyan: 'text-cyan-400 bg-cyan-500/10',
    orange: 'text-orange-400 bg-orange-500/10',
    red: 'text-rose-400 bg-rose-500/10',
  };

  const isUnavailable = value === null || value === undefined || value === '';

  return (
    <div
      className={`rounded-xl border p-5 transition-colors ${toneStyles[tone] || toneStyles.neutral}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
        {Icon && (
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-lg ${iconColors[tone] || iconColors.neutral}`}
          >
            <Icon className="h-4 w-4" />
          </span>
        )}
      </div>

      <div className="mt-3">
        {isUnavailable ? (
          <p className="text-lg font-medium text-slate-500">Unavailable</p>
        ) : (
          <p className="text-2xl font-semibold tracking-tight text-white">
            {value}
            {unit && (
              <span className="ml-1 text-sm font-normal text-slate-400">
                {unit}
              </span>
            )}
          </p>
        )}
      </div>

      {subtitle && (
        <p className="mt-1.5 text-xs text-slate-500">{subtitle}</p>
      )}
    </div>
  );
}

export default TemperatureCard;
