import type { Field, Item, Snapshot } from '../core/types'
import { evaluate } from './analysis'
import { scenarios } from './controls'

export const fields: Field[] = [
  { key: 'length', label: '刻尺摆长', type: 'number', unit: 'mm', min: 50, max: 8000 },
  { key: 'cycles', label: '完整往返', type: 'number', unit: '次', min: 1, max: 120 },
  { key: 'seconds', label: '总计时', type: 'number', unit: 's', min: .1, max: 1200, step: .01 },
  { key: 'angle', label: '释放摆角', type: 'number', unit: '°', min: 0, max: 35, step: .1 },
]

export const seedRecords: Item[] = [
  { id: 'B01', name: '松木挂架', group: '东桌', values: { length: 600, cycles: 12, seconds: 18.67, angle: 6 }, note: '挂点经过标尺复核。' },
  { id: 'B02', name: '亮铜短摆', group: '东桌', values: { length: 420, cycles: 15, seconds: 19.53, angle: 8 }, note: '铜坠中点对齐刻度。' },
  { id: 'B03', name: '玻璃滴摆', group: '西桌', values: { length: 550, cycles: 10, seconds: 14.62, angle: 10 }, note: '细线留有两毫米挂点回差。' },
  { id: 'B04', name: '河石小摆', group: '西桌', values: { length: 350, cycles: 8, seconds: 9.51, angle: 5 }, note: '低年级课堂预演。' },
  { id: 'B05', name: '铁环长摆', group: '器材角', values: { length: 750, cycles: 12, seconds: 21.1, angle: 12 }, note: '释放角略大。' },
  { id: 'B06', name: '陶珠对照', group: '器材角', values: { length: 300, cycles: 16, seconds: 17.64, angle: 7 }, note: '备用对照组。' },
]

/** 开课前的短摆标定记录：三只短摆已按课前筛选方案判定合格，长摆尚未重测完成。 */
const calibratedIds = ['B02', 'B04', 'B06']

function seedRun(ids: string[], at: string): Snapshot {
  const items = seedRecords.filter(item => ids.includes(item.id))
  return {
    id: 'seed-' + ids.join('-'),
    at,
    scenario: scenarios[0].name,
    parameters: { ...scenarios[0].values },
    inputs: items.map(item => item.name + ' · ' + item.id),
    inputIds: ids,
    inputData: Object.fromEntries(items.map(item => [item.id, { ...item.values }])),
    result: evaluate(items, scenarios[0].values),
  }
}

export const seedRuns: Snapshot[] = [seedRun(calibratedIds, '2026-12-06T08:05:00+08:00')]
