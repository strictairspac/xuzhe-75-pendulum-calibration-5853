import type { Dispense, Item, Snapshot, TableName, Tone } from '../core/types'

/** 摆长不超过该值的视为短摆；东桌只能用短摆。 */
export const SHORT_MAX = 500

export type PendulumKind = '短摆' | '长摆'

export function pendulumKind(item: Item): PendulumKind {
  return Number(item.values.length) <= SHORT_MAX ? '短摆' : '长摆'
}

export type TableRule = { table: TableName; allowsLong: boolean; hint: string }

export const tableRules: TableRule[] = [
  { table: '东桌', allowsLong: false, hint: '仅可领短摆（摆长 ≤ ' + SHORT_MAX + ' mm）' },
  { table: '西桌', allowsLong: true, hint: '短摆、长摆均可' },
]

export const tables: TableName[] = tableRules.map(rule => rule.table)

export function ruleFor(table: TableName) {
  return tableRules.find(rule => rule.table === table)
}

export function allowsKind(table: TableName, kind: PendulumKind) {
  const rule = ruleFor(table)
  return Boolean(rule) && (kind === '短摆' || rule!.allowsLong)
}

export type CalibrationState = 'ok' | 'none' | 'stale' | 'fail'
export type Calibration = { state: CalibrationState; label: string; tone: Tone; runId?: string }

function sameReadings(recorded: Record<string, string | number>, current: Record<string, string | number>) {
  const keys = new Set([...Object.keys(recorded), ...Object.keys(current)])
  for (const key of keys) {
    if (String(recorded[key] ?? '') !== String(current[key] ?? '')) return false
  }
  return true
}

function includesItem(run: Snapshot, itemId: string) {
  if (run.inputIds) return run.inputIds.includes(itemId)
  return run.inputs.some(text => text === itemId || text.endsWith(' · ' + itemId))
}

/** 取最近一次包含该摆的演算，作为这只摆当前有效的标定依据。 */
export function latestRunFor(runs: Snapshot[], itemId: string): Snapshot | undefined {
  return [...runs]
    .filter(run => includesItem(run, itemId))
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())[0]
}

/**
 * 判断一只摆能否领用：
 * 必须有一次最近的演算包含它、当时的读数与当前读数一致（摆长等读数改过即失效），
 * 且该次演算判定它合格。
 */
export function calibration(item: Item, runs: Snapshot[]): Calibration {
  const run = latestRunFor(runs, item.id)
  if (!run) return { state: 'none', label: '尚未标定', tone: 'neutral' }
  const recorded = run.inputData?.[item.id]
  // 旧快照没有保存当时读数，无法比对，只能依据当时的判定结果。
  if (run.inputData && !recorded) return { state: 'stale', label: '读数已改，旧标定失效', tone: 'warn', runId: run.id }
  if (recorded && !sameReadings(recorded, item.values)) {
    return { state: 'stale', label: '读数已改，旧标定失效', tone: 'warn', runId: run.id }
  }
  const finding = run.result.findings.find(row => row.id === item.id)
  if (!finding || finding.tone !== 'good') {
    return { state: 'fail', label: '重测未通过', tone: 'warn', runId: run.id }
  }
  return { state: 'ok', label: '已标定合格', tone: 'good', runId: run.id }
}

export type Candidate = { item: Item; kind: PendulumKind; calibration: Calibration }

/** 某桌当前可领的摆：未领走、类型符合该桌、且最近标定合格。 */
export function candidates(items: Item[], runs: Snapshot[], dispenses: Dispense[], table: TableName): Candidate[] {
  return items
    .filter(item => !dispenses.some(row => row.itemId === item.id))
    .filter(item => allowsKind(table, pendulumKind(item)))
    .map(item => ({ item, kind: pendulumKind(item), calibration: calibration(item, runs) }))
    .filter(row => row.calibration.state === 'ok')
}

/**
 * 给出建议发摆：西桌先到的情形下优先发长摆，把短摆留给只能用短摆的东桌；
 * 长摆都还不能领时退而发短摆，保证先到的桌当场领走。
 */
export function recommend(list: Candidate[], table: TableName): Candidate | undefined {
  if (!list.length) return undefined
  // 同分组的摆优先，便于按桌就近取用；不满足时仍可领其他同类型摆。
  const sameGroup = (row: Candidate) => row.item.group === table ? 0 : 1
  if (table === '东桌') return [...list].sort((a, b) => sameGroup(a) - sameGroup(b))[0]
  const longs = list.filter(row => row.kind === '长摆')
  const shorts = list.filter(row => row.kind === '短摆')
  const pick = (rows: Candidate[]) => [...rows].sort((a, b) => sameGroup(a) - sameGroup(b))[0]
  return longs.length ? pick(longs) : pick(shorts)
}
