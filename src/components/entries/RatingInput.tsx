import { useState } from 'react'
import { ratingColor, ratingText, ratingValues, type RatingScale } from '../../core/ratings'

export function RatingInput({ name, label, scale, initial, required }: {
  name: string
  label: string
  scale: RatingScale
  initial: string
  required: boolean
}) {
  const [value, setValue] = useState(initial)
  const choices = ratingValues(scale).map(String)
  if (initial && !choices.includes(initial)) choices.unshift(initial)
  const description = scale.description && <small>{scale.description}</small>

  if (scale.style === 'slider') return <fieldset className="rating-input">
    <legend>{label}</legend>
    {description}
    <input type="hidden" name={name} value={value} />
    {value || required ? <label>{value ? ratingText(scale, Number(value)) : 'Choose a value'}
      <input type="range" min={scale.min} max={scale.max} step={scale.step}
        value={value || scale.min} onChange={(event) => setValue(event.target.value)} />
      {!value && <button type="button" className="today-button" onClick={() => setValue(String(scale.min))}>Use minimum</button>}
    </label> : <button type="button" className="today-button" onClick={() => setValue(String(scale.min))}>Set rating</button>}
    {required && !value && <select className="rating-required" aria-label={label} required value="" onChange={(event) => setValue(event.target.value)}>
      <option value="">Choose a value</option>
      {choices.map((choice) => <option key={choice} value={choice}>{ratingText(scale, Number(choice))}</option>)}
    </select>}
    {!required && value && <button type="button" className="today-button" onClick={() => setValue('')}>Clear rating</button>}
  </fieldset>

  if (scale.style === 'buttons' && choices.length <= 12) return <fieldset className="rating-input">
    <legend>{label}</legend>
    {description}
    <div className="rating-buttons">
      {choices.map((choice) => <label key={choice} style={{ borderColor: ratingColor(scale, Number(choice)) }}>
        <input name={name} type="radio" value={choice} checked={value === choice} required={required}
          onChange={() => setValue(choice)} />
        {ratingText(scale, Number(choice))}
      </label>)}
    </div>
    {!required && value && <button type="button" className="today-button" onClick={() => setValue('')}>Clear rating</button>}
  </fieldset>

  return <label>{label}{description}
    <select name={name} defaultValue={initial} required={required}>
      <option value="">Choose a rating</option>
      {choices.map((choice) => <option key={choice} value={choice} style={{ color: ratingColor(scale, Number(choice)) }}>
        {ratingText(scale, Number(choice))}
      </option>)}
    </select>
  </label>
}
