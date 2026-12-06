import { fields, seedRecords, seedRuns } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { allowsKind, calibration, pendulumKind } from '../domain/dispense'
import type { Dispense, Item, Parameters, Role, Snapshot, State, TableName } from './types'

/** 旧存储里没有发摆记录时补一个空数组，避免读取后无法发摆。 */
function normalize(state: State): State {
  return { ...state, dispenses: Array.isArray(state.dispenses) ? state.dispenses : [] }
}

export function createWorkspace() {
  let current: State = normalize(readState() ?? { items: structuredClone(seedRecords), runs: structuredClone(seedRuns), handoffs: [], dispenses: [], role: 'operator' })
  const observers = new Set<() => void>()

  function readFromStore(): State {
    const legacy = readState()
    if (legacy) return normalize(legacy)
    // 站点还没有任何存储：先落一份初始状态（含样例标定），供其他窗口与并发提交共用。
    writeState(current)
    return current
  }

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  function adopt() {
    const stored = readState()
    if (!stored) return
    current = normalize(stored)
    for (const refresh of observers) refresh()
  }

  // 同一站点的其他窗口改动后同步内存状态，避免拿旧数据发摆。
  if (typeof window !== 'undefined') {
    window.addEventListener('storage', event => { if (event.key === null || event.key.includes(':workspace:')) adopt() })
  }

  async function dispense(table: TableName, itemId: string) {
    const apply = (): string => {
      const latest = readFromStore()
      if (latest.role === 'reader') return '访客仅可查看，不能发摆。'
      const item = latest.items.find(row => row.id === itemId)
      if (!item) return '这只摆不在当前记录里。'
      if (latest.dispenses.some(row => row.table === table)) return table + '已经领过一只摆，每桌只能领一只。'
      if (latest.dispenses.some(row => row.itemId === itemId)) return '这只摆已被另一桌领走，不能改派。'
      if (!allowsKind(table, pendulumKind(item))) return table + '不能领用' + pendulumKind(item) + '。'
      const state = calibration(item, latest.runs)
      if (state.state !== 'ok') {
        if (state.state === 'none') return '这只摆还没有标定合格。'
        if (state.state === 'stale') return '摆长读数改过，旧标定已失效，请重算合格后再领。'
        return '这只摆最近一次重测未通过，不能领用。'
      }
      const row: Dispense = { id: crypto.randomUUID(), table, itemId, runId: state.runId ?? '', at: new Date().toISOString() }
      return commit({ ...latest, dispenses: [row, ...latest.dispenses], role: latest.role })
    }
    // 同一站点的多个窗口用 Web Locks 串行化，写入前重新读取，保证同一只摆只归一桌。
    const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined
    if (!locks) return apply()
    return locks.request('pendulum-dispense', apply)
  }
  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: Role) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      if (current.dispenses.some(row => row.itemId === id)) return '这只摆已经领走，不能删除记录。'
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const run: Snapshot = {
          id: crypto.randomUUID(),
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          inputs: items.map(item => item.name + ' · ' + item.id),
          inputIds: items.map(item => item.id),
          inputData: Object.fromEntries(items.map(item => [item.id, { ...item.values }])),
          result: evaluate(items, parameters),
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      if (!current.runs.some(run => run.id === runId)) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
    dispense,
  }
}

export const workspace = createWorkspace()
