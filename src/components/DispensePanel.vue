<script setup lang="ts">
import { computed, ref } from 'vue'
import type { TableName } from '../core/types'
import { calibration, candidates, pendulumKind, recommend, ruleFor, tables } from '../domain/dispense'
import { numberLabel, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'

const app = useWorkspace()
const error = ref('')
const busy = ref('')
const choosing = ref<Record<string, string>>({})

function claimFor(table: TableName) {
  return app.state.dispenses.find(row => row.table === table)
}
function itemOf(id: string) {
  return app.state.items.find(item => item.id === id)
}
function board(table: TableName) {
  const eligible = candidates(app.state.items, app.state.runs, app.state.dispenses, table)
  const rows = app.state.items
    .filter(item => !app.state.dispenses.some(row => row.itemId === item.id))
    .filter(item => pendulumKind(item) === '短摆' || ruleFor(table)?.allowsLong)
    .map(item => ({ item, kind: pendulumKind(item), calibration: calibration(item, app.state.runs) }))
  return { eligible, rows, pick: recommend(eligible, table) }
}
function chosen(table: TableName) {
  const id = choosing.value[table]
  return id ? board(table).rows.find(row => row.item.id === id) : board(table).pick
}
async function take(table: TableName, itemId: string) {
  error.value = ''
  busy.value = table
  const message = await workspace.dispense(table, itemId)
  busy.value = ''
  if (message) error.value = message
}
const canTake = computed(() => app.state.role !== 'reader')
</script>

<template>
  <section class="panel dispense-panel">
    <div class="actions"><h2>发摆安排</h2>
      <StatusPill :tone="app.state.role === 'reader' ? 'neutral' : 'good'">{{ app.state.role === 'reader' ? '只读' : '可发摆' }}</StatusPill>
    </div>
    <p>每桌领一只：东桌仅可领短摆，西桌长短均可。只有最近标定合格、且读数未改动的摆才能领走；领走后不能改派。</p>
    <div class="dispense-grid">
      <article v-for="table in tables" :key="table" class="dispense-column">
        <h3>{{ table }}<small>{{ ruleFor(table)?.hint }}</small></h3>
        <p v-if="claimFor(table)" class="signed-note">
          已领：{{ itemOf(claimFor(table)!.itemId)?.name ?? claimFor(table)!.itemId }}
          <br /><small>{{ rowTime(claimFor(table)!.at) }} · 领走后不可改派</small>
        </p>
        <template v-else>
          <p v-if="!board(table).rows.length" class="empty">没有可发的摆了。</p>
          <ol v-else class="dispense-list">
            <li v-for="row in board(table).rows" :key="row.item.id" class="dispense-row">
              <div><strong>{{ row.item.name }}</strong><small>{{ row.kind }} · {{ numberLabel(Number(row.item.values.length)) }} mm</small></div>
              <StatusPill :tone="row.calibration.tone">{{ row.calibration.label }}</StatusPill>
              <AppButton
                :primary="chosen(table)?.item.id === row.item.id"
                :disabled="row.calibration.state !== 'ok' || busy === table || !canTake"
                @click="chosen(table)?.item.id === row.item.id ? take(table, row.item.id) : (choosing[table] = row.item.id)">
                {{ row.calibration.state !== 'ok' ? '待重测' : chosen(table)?.item.id === row.item.id ? '确认发放' : '改发这只' }}
              </AppButton>
            </li>
          </ol>
          <p v-if="chosen(table)" class="hint">将发 {{ chosen(table)!.item.name }}（{{ chosen(table)!.kind }}）{{ table === '西桌' && chosen(table)!.kind === '长摆' ? '，把短摆留给东桌' : '' }}。</p>
          <p v-else-if="board(table).rows.length" class="hint">当前没有标定合格的摆，先重算合格再来领。</p>
        </template>
      </article>
    </div>
    <p v-if="error" class="feedback" role="alert">{{ error }}</p>
    <p v-if="!canTake" class="hint">访客仅可查看发摆安排。</p>
  </section>
</template>
<style scoped>
.dispense-panel { margin-bottom: 20px; }
.dispense-grid { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit,minmax(250px,1fr)); margin: 16px 0 0; }
.dispense-column { border: 1px solid var(--line); background: var(--bg); padding: 14px; display: grid; gap: 10px; align-content: start; }
.dispense-column h3 { display: flex; align-items: baseline; gap: 8px; margin: 0; }
.dispense-column h3 small { font-weight: 400; color: var(--muted); }
.dispense-list { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
.dispense-row { display: grid; grid-template-columns: 1fr auto; gap: 4px 8px; align-items: center; padding-top: 8px; border-top: 1px solid var(--line); }
.dispense-row > div { display: grid; gap: 2px; }
.dispense-row small { font-size: 12px; }
.dispense-row .pill { justify-self: start; }
.dispense-row .app-button { grid-column: 2; grid-row: 1 / span 2; align-self: center; }
.hint { font-size: 13px; margin: 0; }
</style>
