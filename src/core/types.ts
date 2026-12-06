export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'
export type Snapshot = {
  id: string
  at: string
  scenario: string
  parameters: Parameters
  inputs: string[]
  /** 参与演算的摆组 id，便于精确判断一只摆最近一次标定。 */
  inputIds?: string[]
  /** 演算当时的逐条读数，用于判断记录改动后旧标定是否失效。 */
  inputData?: Record<string, Record<string, InputValue>>
  result: Result
}
export type Handoff = { runId: string; at: string; note: string }
export type TableName = '东桌' | '西桌'
export type Dispense = { id: string; table: TableName; itemId: string; runId: string; at: string }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; dispenses: Dispense[]; role: Role }
