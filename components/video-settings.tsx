import DurationControl from "./duration-control";
import { useState } from "react";
import type { ModelOption } from "@/hooks/use-models";
import { VIDEO_ASPECT_RATIOS, VIDEO_RESOLUTIONS, type VideoModelConfig } from "@/lib/types";
import { configFor, durationRange, defaults, durationLabel, emptyPreferences, type Choices, type Preferences } from "@/lib/video-settings";

const selectStyle = "block w-full mt-2 bg-surface text-foreground border border-border rounded-lg p-2.5 text-sm";
const resetStyle = "text-xs text-accent cursor-pointer hover:underline";
const unique = <T,>(values: T[]) => [...new Set(values)];

function Fields({ choices, options, inherit, change }: {
  choices: Choices;
  options: VideoModelConfig;
  inherit?: typeof defaults;
  change: (next: Choices) => void;
}) {
  const [invalid, setInvalid] = useState<string>();
  function field(key: Exclude<keyof Choices, "duration">, title: string, values: (string | boolean)[]) {
    const label = (v: string | number | boolean) => typeof v === "boolean" ? v ? "On" : "Off"
      : typeof v === "number" ? durationLabel(v) : v;
    const locked = key === "generateAudio" && options.requiresAudio;
    const current = choices[key];
    return (
      <label className="text-xs text-muted">
        {title}
        <select className={selectStyle} disabled={locked || !values.length}
          value={locked ? "true" : !values.length ? "" : String(current ?? "")}
          onChange={event => {
            const next = { ...choices };
            const value = event.target.value;
            if (!value) delete next[key];
            else if (key === "generateAudio") next[key] = value === "true";
            else next[key] = value;
            change(next);
          }}>
          {!values.length ? <option value="">{key === "generateAudio" ? "Unavailable" : "Provider default"}</option>
            : locked ? <option value="true">On (required)</option>
            : <>
              {inherit && <option value="">Inherit ({label(inherit[key])})</option>}
              {current !== undefined && !values.includes(current) && <option disabled value={String(current)}>{label(current)} (unavailable)</option>}
              {values.map(v => <option key={String(v)} value={String(v)}>{label(v)}</option>)}
            </>}
        </select>
      </label>
    );
  }
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div className="sm:col-span-2 lg:col-span-3 space-y-2">
        <DurationControl values={options.durations} invalid={invalid} onInvalid={setInvalid}
          value={choices.duration ?? inherit?.duration}
          onChange={duration => change({ ...choices, duration })} />
        {inherit && <button className={resetStyle} onClick={() => {
          const next = { ...choices };
          delete next.duration;
          setInvalid(undefined);
          change(next);
        }}>{choices.duration === undefined ? "Inheriting" : "Inherit"} global duration ({durationLabel(inherit.duration)})</button>}
      </div>
      {field("aspectRatio", "Aspect ratio", options.aspectRatios)}
      {field("resolution", "Resolution", options.resolutions)}
      {field("generateAudio", "Audio", options.supportsAudio ? [true, false] : [])}
    </div>
  );
}

export default function VideoSettings({ models, configs, preferences, onChange, selected }: {
  models: ModelOption[];
  configs: Record<string, VideoModelConfig>;
  preferences: Preferences;
  onChange: (next: Preferences) => void;
  selected: string;
}) {
  const [resetVersion, setResetVersion] = useState(0);
  const [selection, setSelection] = useState(selected);
  const id = selection || models[0]?.id;
  const available = models.map(m => configFor(m.id, configs));
  const global = { ...defaults, ...preferences.global };
  function updateModel(choices: Choices) {
    const models = { ...preferences.models };
    if (Object.keys(choices).length) models[id] = choices;
    else delete models[id];
    onChange({ ...preferences, models });
  }
  return (
    <main className="max-w-5xl mx-auto px-6 py-8 space-y-6">
      <section className="p-6 bg-surface border border-border rounded-xl space-y-4">
        <div className="flex justify-between gap-4">
          <h2 className="font-heading font-bold">Video defaults</h2>
          <button className={resetStyle} onClick={() => { setResetVersion(v => v + 1); onChange(emptyPreferences); }}>Reset all video defaults</button>
        </div>
        <p className="text-sm text-muted">Changes save in this browser. Output Settings take priority for the current draft. Each model uses the closest duration it supports.</p>
        <Fields key={resetVersion} choices={global} change={global => onChange({ ...preferences, global })} options={{
          durations: unique([1, 2, 3, 5, ...available.flatMap(c => c.durations)]).sort((a,b) => a-b),
          resolutions: unique([...VIDEO_RESOLUTIONS, ...available.flatMap(c => c.resolutions)]),
          aspectRatios: unique([...VIDEO_ASPECT_RATIOS, ...available.flatMap(c => c.aspectRatios)]),
          supportsAudio: true,
        }} />
      </section>
      {id && <section className="p-6 bg-surface border border-border rounded-xl space-y-4">
        <div className="flex justify-between gap-4">
          <h2 className="font-heading font-bold">Model overrides</h2>
          <button className={resetStyle} onClick={() => { setResetVersion(v => v + 1); updateModel({}); }}>Reset this model</button>
        </div>
        <select aria-label="Model to customize" className={selectStyle} value={id} onChange={e => setSelection(e.target.value)}>
          {models.map(m => <option key={m.id} value={m.id}>{m.label} — {durationRange(configFor(m.id, configs).durations)}</option>)}
        </select>
        <Fields key={id + resetVersion} choices={preferences.models[id] ?? {}} options={configFor(id, configs)} inherit={global} change={updateModel} />
      </section>}
    </main>
  );
}
