import { durationLabel, durationRange, nearestDuration } from "@/lib/video-settings";
import type { Estimate } from "@/lib/video-cost";

export interface DurationProps {
  values: number[];
  value?: number;
  invalid?: string;
  onInvalid: (text?: string) => void;
  onChange: (d: number) => void;
  estimate?: Estimate;
  preferred?: number;
  reset?: () => void;
}

export default function DurationControl({ values, value, invalid, onInvalid, onChange, estimate, preferred, reset }: DurationProps) {
  const seconds = values.filter(d => d > 0);
  const numeric = (values.length > 6 && seconds.length > 0) || (!estimate && seconds.length > 1);
  const title = estimate ? "Duration" : "Preferred duration";
  const presets = numeric
    ? values.filter(d => [-1, 1, 2, 3, 5, 10, 15, 30, 60, seconds[0], seconds.at(-1)].includes(d))
    : values;
  const current = invalid === undefined ? value : Number(invalid);
  const down = seconds.filter(d => d < (current ?? 0)).at(-1);
  const up = seconds.find(d => d > (current ?? 0));
  const button = "rounded-lg border border-border px-2.5 py-1.5 cursor-pointer disabled:opacity-40 hover:border-accent";
  function choose(d?: number) {
    if (d === undefined) return;
    onInvalid(undefined);
    onChange(d);
  }
  const suggestion = invalid !== undefined && seconds.length
    ? nearestDuration(seconds, Number.isFinite(Number(invalid)) ? Number(invalid) : seconds[0])
    : undefined;
  return (
    <div className="space-y-2 text-xs text-muted">
      <div className="flex flex-wrap items-center gap-3">
        <span>{title}</span>
        {estimate && <span className="font-medium text-accent" title={estimate.detail} aria-live="polite">{estimate.label}</span>}
      </div>
      {numeric && (
        <div className="flex gap-2 items-center">
          <button type="button" className={button} aria-label="Decrease duration" disabled={!down} onClick={() => choose(down)}>−</button>
          <input className="w-20 px-2 py-1.5 text-center rounded-lg border border-border bg-surface text-foreground"
            aria-label={title + " in seconds"} inputMode="numeric" aria-invalid={invalid !== undefined}
            value={invalid ?? (value === -1 ? "" : value ?? "")} placeholder={value === -1 ? "Auto" : "Seconds"}
            onKeyDown={e => {
              if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                e.preventDefault();
                choose(e.key === "ArrowUp" ? up : down);
              }
            }}
            onChange={e => {
              const raw = e.target.value;
              if (/^\d+$/.test(raw) && seconds.includes(Number(raw))) choose(Number(raw));
              else onInvalid(raw);
            }} />
          <button type="button" className={button} aria-label="Increase duration" disabled={!up} onClick={() => choose(up)}>+</button>
          <span>seconds</span>
        </div>
      )}
      {values.length <= 1 ? <span>{durationLabel(values[0])}</span> :
        <div className="flex gap-1.5 flex-wrap">
          {presets.map(d => <button key={d} type="button" aria-pressed={current === d}
            className={button + (current === d ? " bg-accent text-white" : "")}
            onClick={() => choose(d)}>{durationLabel(d)}</button>)}
        </div>}
      {numeric && <p>Supported: {durationRange(values)}</p>}
      {suggestion && <p role="alert" className="text-amber-400">Enter a supported whole number.{" "}
        <button type="button" className="underline" onClick={() => choose(suggestion)}>Use {suggestion}s</button></p>}
      {estimate && invalid === undefined && value && <p>
        {reset ? "Custom duration for this draft. " : value === preferred ? "Using your preferred duration." : "Preferred duration: " + durationLabel(preferred)}
        {reset && <button type="button" onClick={reset} className="text-accent hover:underline">Use preferred duration ({durationLabel(preferred)})</button>}
      </p>}
    </div>
  );
}
