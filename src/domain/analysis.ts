import type { Item, Parameters, Result } from '../core/types'

export function evaluate(items: Item[], parameters: Parameters): Result {
  const g = Number(parameters.gravity)
  const resolution = Number(parameters.resolution)
  const tolerance = Number(parameters.tolerance)
  const fromPeriod = (period: number) => 1000 * g * (period / (2 * Math.PI)) ** 2
  const readouts = items.map(item => {
    const { values } = item
    const count = Number(values.cycles)
    const seconds = Number(values.seconds)
    const reference = Number(values.length)
    if (!Number.isInteger(count) || count <= 0) return { item, valid: false, note: '完整往返次数须为正整数' } as const
    const period = seconds / count
    const length = fromPeriod(period)
    const low = fromPeriod(Math.max(0, seconds - resolution) / count)
    const high = fromPeriod((seconds + resolution) / count)
    const difference = (length - reference) / reference * 100
    const issues = [
      count < Number(parameters.minimum) && '往返次数不足',
      Number(values.angle) > Number(parameters.maxAngle) && '释放角过大',
      Math.abs(difference) > tolerance && '摆长偏差超限',
    ].filter(Boolean).join('、')
    return { item, valid: true, period, length, low, high, difference, note: issues } as const
  })
  const usable = readouts.filter(readout => readout.valid)
  const peak = Math.max(0, ...usable.map(row => Math.abs(row.difference)))
  const maximumSpan = Math.max(0, ...usable.map(row => row.high - row.low))
  const fails = readouts.filter(row => row.note).length

  return {
    headline: !items.length ? '等待摆组读数' : fails ? `${fails} 组需要再校` : '本轮摆组达到备课要求',
    summary: '条形图显示估计摆长相对刻尺的绝对偏差。计时区间仅传播整次秒表误差，释放角和往返次数分别检查。',
    metrics: [
      { label: '可投入课堂', value: `${items.length - fails} / ${items.length}`, detail: '周期与释放条件均通过' },
      { label: '最大摆长偏差', value: peak.toFixed(2) + '%', detail: `上限 ${tolerance}%` },
      { label: '最宽计时传播区间', value: maximumSpan.toFixed(1) + ' mm', detail: `整次计时 ±${resolution.toFixed(2)} s` },
    ],
    findings: readouts.map(row => ({
      id: row.item.id, title: row.item.name,
      detail: row.valid
        ? `周期 ${row.period.toFixed(3)} s · 摆长 ${row.length.toFixed(1)} mm · 区间 ${row.low.toFixed(1)}–${row.high.toFixed(1)} mm`
        : '重数完整往返后再计算。',
      value: row.note || '通过', tone: row.note ? 'warn' : 'good',
    })),
    plot: {
      title: '摆长相对偏差', unit: '%', variant: 'bars',
      marks: usable.map(row => ({ label: row.item.name, value: Math.abs(row.difference), limit: tolerance, group: row.item.group })),
    },
  }
}
