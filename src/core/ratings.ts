export interface RatingScale {
  description: string
  min: number
  max: number
  step: number
  precision: 'integer' | 'decimal'
  style: 'buttons' | 'slider' | 'options'
  interpretation: 'neutral' | 'positive' | 'negative'
  defaultValue?: number
  labels: { from: number; to: number; text: string; color?: string }[]
  colors?: [string, string]
}

export const standardRating: RatingScale = {
  description: '', min: 1, max: 5, step: 1, precision: 'integer',
  style: 'buttons', interpretation: 'neutral', labels: [],
}

export function validRating(scale: RatingScale, value: unknown): value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < scale.min || value > scale.max) return false
  const index = (value - scale.min) / scale.step
  return (scale.precision === 'decimal' || Number.isSafeInteger(value)) &&
    Math.abs(index - Math.round(index)) < 1e-8
}

export function validateRating(scale: RatingScale) {
  const color = (value: string) => /^#[0-9a-f]{6}$/i.test(value)
  if (scale.max <= scale.min || scale.step <= 0 || !validRating(scale, scale.max) || !validRating(scale, scale.min) ||
    (scale.precision === 'integer' && !Number.isSafeInteger(scale.step)) ||
    (scale.max - scale.min) / scale.step > 1000 ||
    (scale.defaultValue !== undefined && !validRating(scale, scale.defaultValue)) ||
    scale.colors?.some((value) => !color(value)) ||
    scale.labels.some(({ from, to, text, color: tint }) =>
      !validRating(scale, from) || !validRating(scale, to) || from > to || !text.trim() || (tint && !color(tint)))) {
    throw new Error('Check rating limits, step size, default, and labels. Use up to 1,001 values.')
  }
}

export function ratingValues(scale: RatingScale) {
  const count = Math.round((scale.max - scale.min) / scale.step) + 1
  if (!Number.isFinite(count) || count < 1 || count > 1001) return []
  return Array.from({ length: count }, (_, index) =>
    index === count - 1 ? scale.max : Number((scale.min + index * scale.step).toPrecision(15)))
}

export function ratingLabel(scale: RatingScale, value: number) {
  return scale.labels.find(({ from, to }) => from === value && to === value) ??
    scale.labels.find(({ from, to }) => from <= value && to >= value)
}

export function ratingText(scale: RatingScale, value: number) {
  const label = ratingLabel(scale, value)
  return label ? `${value} · ${label.text}` : String(value)
}

export function ratingColor(scale: RatingScale, value: number) {
  return ratingLabel(scale, value)?.color ?? (scale.colors &&
    `color-mix(in srgb, ${scale.colors[1]} ${100 * (value - scale.min) / (scale.max - scale.min)}%, ${scale.colors[0]})`)
}

export function ratingMeaning(scale: RatingScale) {
  return JSON.stringify([scale.min, scale.max, scale.step, scale.precision, scale.interpretation, scale.description,
    scale.labels.map(({ from, to, text }) => [from, to, text])])
}
