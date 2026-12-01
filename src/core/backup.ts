import { z } from 'zod'
import { fieldTypes } from './fields.ts'
import { durationFieldId } from './entries.ts'
import { periods } from './analytics/ranges.ts'
import { quickActions } from './quickActions.ts'
import { validateRating } from './ratings.ts'
import { sleepMoment, validateSleep } from './sleep.ts'

export const backupVersion = 1
const id = z.string().min(1).refine((key) => !['__proto__', 'constructor', 'prototype'].includes(key))
const name = z.string().refine((value) => Boolean(value.trim()))
const time = z.number().int().min(-8.64e15).max(8.64e15)
const day = z.iso.date()
const color = z.string().regex(/^#[0-9a-f]{6}$/i)
const optionalText = z.string().optional()
const optionalFlag = z.boolean().optional()
const scale = z.strictObject({
  description: z.string(), min: z.number(), max: z.number(), step: z.number(),
  precision: z.enum(['integer', 'decimal']), style: z.enum(['buttons', 'slider', 'options']),
  interpretation: z.enum(['neutral', 'positive', 'negative']), defaultValue: z.number().optional(),
  labels: z.array(z.strictObject({ from: z.number(), to: z.number(), text: z.string(), color: color.optional() })),
  colors: z.tuple([color, color]).optional(),
}).refine((value) => {
  try { validateRating(value); return true } catch { return false }
}, 'Invalid rating scale')
const field = z.strictObject({
  id: id.refine((key) => key !== durationFieldId), name,
  type: z.enum(Object.keys(fieldTypes) as (keyof typeof fieldTypes)[]), unit: optionalText,
  required: optionalFlag, additive: optionalFlag, options: z.array(z.string()).optional(), rating: scale.optional(),
}).refine((item) => item.type !== 'selection' || Boolean(item.options?.length), 'Selection requires choices')

function unique<T extends { id: string }>(schema: z.ZodType<T>) {
  return z.array(schema).refine((rows) => new Set(rows.map((row) => row.id)).size === rows.length, 'Duplicate IDs')
}

const category = z.strictObject({
  id, parentId: id.nullable(), name, color, icon: optionalText,
  description: optionalText, inheritColor: optionalFlag, order: z.number().int().optional(), fields: unique(field).optional(),
})
const values = z.record(id, z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]))
const ratingScales = z.record(id, scale).optional()
const intervals = z.array(z.strictObject({ start: time, end: time }))
  .refine((rows) => rows.every((row, index) => row.start < row.end && (!index || rows[index - 1].end <= row.start)))
  .optional()
const moment = z.strictObject({ at: time, local: z.string(), offset: z.number().int() }).refine((value) => {
  try { return sleepMoment(value.local, value.offset).at === value.at } catch { return false }
}, 'Invalid sleep timestamp')
const sleep = z.strictObject({
  bed: moment, wake: moment, onset: moment.optional(), nap: z.boolean(), actualMinutes: z.number().optional(),
  awake: z.array(z.strictObject({ start: moment, end: moment })),
}).refine((value) => {
  try { validateSleep(value); return true } catch { return false }
}, 'Invalid sleep session')
const entry = z.strictObject({
  id, categoryId: id, date: day, title: z.string().min(1), notes: z.string(), values,
  units: z.record(id, z.string()).optional(), timestamp: time, createdAt: time, updatedAt: time,
  startedAt: time.optional(), endedAt: time.optional(), activeIntervals: intervals, activityType: optionalText,
  activityFieldId: id.optional(), ratingScales, sleep: sleep.optional(),
}).refine((item) => (!item.sleep || (item.date === item.sleep.bed.local.slice(0, 10) &&
  item.timestamp === item.sleep.bed.at && item.startedAt === item.sleep.bed.at && item.endedAt === item.sleep.wake.at)) &&
  (!Object.hasOwn(item.values, durationFieldId) ||
    (typeof item.values[durationFieldId] === 'number' && item.values[durationFieldId] >= 0)), 'Inconsistent entry timing')
const shortcut = z.strictObject({
  id, categoryId: id, name: z.string().min(1), icon: z.string(), color, group: z.string(), compact: z.boolean(),
  order: z.number().int(), actionId: z.string().refine((key) => Object.hasOwn(quickActions, key)),
  fieldId: z.union([id, z.literal('')]), unit: z.string(), amounts: z.array(z.number()), target: z.number().optional(),
  showRecency: optionalFlag, followUp: optionalFlag,
}).refine((row) => row.actionId !== 'counter' || (Boolean(row.fieldId) && row.amounts.length > 0 && row.amounts.every(Boolean)),
  'Invalid counter shortcut')
const timer = z.strictObject({
  id, categoryId: id, date: day, title: z.string(), notes: z.string(), startedAt: time,
  accumulatedMs: z.number().nonnegative(), resumedAt: time.nullable(), shortcutId: id.optional(),
  activeIntervals: intervals, values: values.optional(), ratingScales,
}).refine((row) => row.resumedAt === null || row.resumedAt >= row.startedAt, 'Invalid timer resume time')
const pending = z.strictObject({ id, categoryId: id, bed: moment }).refine((row) => row.id === row.categoryId)

export const analyticsPreferencesSchema = z.strictObject({
  category: z.string(), period: z.enum(periods), anchor: day,
  from: z.union([day, z.literal('')]), to: z.union([day, z.literal('')]),
})
export const backupPreferencesSchema = z.strictObject({
  quickLogOnLaunch: optionalFlag, analytics: analyticsPreferencesSchema.optional(), overviewCategories: z.array(id).optional(),
})
export type BackupPreferences = z.infer<typeof backupPreferencesSchema>

const schema = z.strictObject({
  format: z.literal('logbook'), version: z.literal(backupVersion), exportedAt: z.iso.datetime(),
  entries: unique(entry), categories: unique(category), shortcuts: unique(shortcut),
  activeTimers: unique(timer), pendingSleep: unique(pending), preferences: backupPreferencesSchema,
})

export type Backup = z.infer<typeof schema>
export type ImportMode = 'merge' | 'replace'

export function validateBackup(input: unknown): Backup {
  if (input && typeof input === 'object' && 'format' in input && input.format === 'logbook' &&
    'version' in input && input.version !== backupVersion) throw new Error('This Logbook backup version is unsupported.')
  const result = schema.safeParse(input)
  if (!result.success) {
    const issue = result.error.issues[0]
    throw new Error('Invalid Logbook backup' + (issue.path.length ? ' at ' + issue.path.join('.') : '') + '.')
  }
  const finished = new Set(result.data.entries.map(({ id }) => id))
  if (result.data.activeTimers.some(({ id }) => finished.has(id))) {
    throw new Error('A session is both active and finished in this backup.')
  }
  const bindings = result.data.activeTimers.flatMap(({ shortcutId }) => shortcutId ? [shortcutId] : [])
  if (new Set(bindings).size !== bindings.length) throw new Error('Multiple active timers use the same shortcut.')
  return result.data
}

export function parseBackup(json: string) {
  let data: unknown
  try { data = JSON.parse(json) } catch { throw new Error('Choose a valid JSON backup file.') }
  return validateBackup(data)
}
