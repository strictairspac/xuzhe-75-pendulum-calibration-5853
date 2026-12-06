import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'gravity', label: '参考重力加速度', type: 'number', unit: 'm/s²', min: 8, max: 11, step: .001 },
  { key: 'resolution', label: '整次计时不确定度', type: 'number', unit: 's', min: .01, max: 5, step: .01 },
  { key: 'tolerance', label: '允许摆长偏差', type: 'number', unit: '%', min: .1, max: 50, step: .1 },
  { key: 'minimum', label: '最低往返次数', type: 'number', unit: '次', min: 1, max: 120 },
  { key: 'maxAngle', label: '最大释放角', type: 'number', unit: '°', min: 1, max: 15 },
]

export const scenarios: Scenario[] = [
  { name: '课前筛选', description: '检查计数与小角度近似，留足常规误差。', values: { gravity: 9.806, resolution: .06, tolerance: 5, minimum: 8, maxAngle: 12 } },
  { name: '样机校准', description: '收紧长度偏差、释放角及计数。', values: { gravity: 9.806, resolution: .03, tolerance: 1, minimum: 12, maxAngle: 8 } },
  { name: '学生秒表', description: '保留按键反应误差的较宽区间。', values: { gravity: 9.806, resolution: .25, tolerance: 5, minimum: 10, maxAngle: 10 } },
]
