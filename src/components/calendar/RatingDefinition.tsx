import type { RatingScale } from '../../core/ratings'

export function RatingDefinition({ scale, onChange }: {
  scale: RatingScale
  onChange: (scale: RatingScale) => void
}) {
  function update(patch: Partial<RatingScale>) {
    onChange({ ...scale, ...patch })
  }

  return <details className="rating-definition">
    <summary>Rating scale</summary>
    <label>Description<input value={scale.description} onChange={(event) => update({ description: event.target.value })} /></label>
    {(['min', 'max', 'step', 'defaultValue'] as const).map((key, index) =>
      <label key={key}>{['Minimum', 'Maximum', 'Step size', 'Default (optional)'][index]}
        <input type="number" step="any" required={key !== 'defaultValue'}
          value={Number.isNaN(scale[key]) ? '' : scale[key] ?? ''}
          onChange={(event) => update({ [key]: key === 'defaultValue' && !event.target.value ? undefined : event.target.valueAsNumber })} />
      </label>)}
    <label>Values<select value={scale.precision} onChange={(event) => update({ precision: event.target.value as RatingScale['precision'] })}>
      <option value="integer">Integer</option><option value="decimal">Decimal</option>
    </select></label>
    <label>Input style<select value={scale.style} onChange={(event) => update({ style: event.target.value as RatingScale['style'] })}>
      <option value="buttons">Numbered buttons</option><option value="slider">Slider</option><option value="options">Labelled options</option>
    </select></label>
    <label>Interpretation<select value={scale.interpretation} onChange={(event) => update({ interpretation: event.target.value as RatingScale['interpretation'] })}>
      <option value="neutral">Neutral</option><option value="positive">Higher is positive</option><option value="negative">Higher is negative</option>
    </select></label>
    <label className="shortcut-check"><input type="checkbox" checked={Boolean(scale.colors)}
      onChange={(event) => update({ colors: event.target.checked ? ['#7dd3fc', '#c4b5fd'] : undefined })} />Use a colour gradient</label>
    {scale.colors?.map((color, index) => <label key={index}>{index ? 'High colour' : 'Low colour'}
      <input type="color" value={color} onChange={(event) => {
        const colors: [string, string] = [...scale.colors!]
        colors[index] = event.target.value
        update({ colors })
      }} />
    </label>)}
    {scale.labels.map((label, index) => {
      const change = (patch: Partial<typeof label>) =>
        update({ labels: scale.labels.map((current, position) => position === index ? { ...current, ...patch } : current) })
      return <fieldset key={index}>
        <legend>Value or range label</legend>
        {(['from', 'to'] as const).map((key) => <label key={key}>{key === 'from' ? 'From' : 'To'}
          <input type="number" step="any" value={Number.isNaN(label[key]) ? '' : label[key]} required
            onChange={(event) => change({ [key]: event.target.valueAsNumber })} />
        </label>)}
        <label>Label<input required value={label.text} onChange={(event) => change({ text: event.target.value })} /></label>
        <label className="shortcut-check"><input type="checkbox" checked={Boolean(label.color)}
          onChange={(event) => change({ color: event.target.checked ? '#7dd3fc' : undefined })} />Custom colour</label>
        {label.color && <label>Colour<input type="color" value={label.color} onChange={(event) => change({ color: event.target.value })} /></label>}
        <button type="button" className="today-button" onClick={() => update({ labels: scale.labels.filter((_, position) => position !== index) })}>Remove label</button>
      </fieldset>
    })}
    <button type="button" className="today-button"
      onClick={() => update({ labels: [...scale.labels, { from: scale.min, to: scale.min, text: '' }] })}>Add label</button>
  </details>
}
