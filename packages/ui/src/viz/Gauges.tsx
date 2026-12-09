/**
 * Instruments drawn as simple bar gauges: a thermometer and a manometer. Each shows the
 * measured value (with its error bar when known) and labelled reference marks.
 */

export interface GaugeMark {
  value: number;
  label: string;
  className?: string;
}

export interface GaugeProps {
  label: string;
  /** Text shown under the gauge (formatted value). */
  readout: string;
  value: number | null;
  error?: number;
  min: number;
  max: number;
  marks?: GaugeMark[];
  className?: string;
}

export function Gauge({
  label,
  readout,
  value,
  error,
  min,
  max,
  marks = [],
  className,
}: GaugeProps) {
  const W = 220;
  const H = 58;
  const TRACK = 22;
  const x = (v: number) => 10 + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * (W - 20);
  const ok = value !== null && Number.isFinite(value);
  return (
    <div className={['gauge', className].filter(Boolean).join(' ')}>
      <div className="gauge__label">{label}</div>
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true">
        <rect className="gauge__track" x={10} y={TRACK} width={W - 20} height={12} rx={6} />
        {ok && (
          <rect
            className="gauge__fill"
            x={10}
            y={TRACK}
            width={x(value!) - 10}
            height={12}
            rx={6}
          />
        )}
        {ok && error !== undefined && Number.isFinite(error) && (
          <line
            className="gauge__error"
            x1={x(value! - error)}
            x2={x(value! + error)}
            y1={TRACK + 6}
            y2={TRACK + 6}
          />
        )}
        {marks.map((m, i) => {
          // Alternate labels below and above the track so neighbouring marks stay legible.
          const below = i % 2 === 0;
          return (
            <g key={m.label} className={['gauge__mark', m.className].filter(Boolean).join(' ')}>
              <line
                x1={x(m.value)}
                x2={x(m.value)}
                y1={below ? TRACK - 4 : 12}
                y2={below ? TRACK + 20 : TRACK + 16}
              />
              <text x={x(m.value)} y={below ? TRACK + 31 : 9} textAnchor="middle">
                {m.label}
              </text>
            </g>
          );
        })}
      </svg>
      <output className="gauge__readout">{readout}</output>
    </div>
  );
}
