<template>
  <div class="wrap" @pointerdown.stop="">
    <div class="header">
      <div class="title">Conditions</div>
      <button class="btn addTable" @click="addTable">+ Table</button>
    </div>

    <div class="tables">
      <div v-for="(t, ti) in tables" :key="ti" class="tableCard">
        <div class="tableHead">
          <div class="tableTitle">Table {{ ti + 1 }} (AND)</div>
          <div class="tableActions">
            <button class="btn small" @click="addRow(ti)">+ Row</button>
            <button class="btn small danger" :disabled="tables.length === 1" @click="removeTable(ti)">Remove</button>
          </div>
        </div>

        <div class="rows">
          <div v-for="(r, ri) in t" :key="ri" class="row">
            <select
              class="field"
              :value="r.field"
              @change="onField(ti, ri, ($event.target as HTMLSelectElement).value)"
            >
              <option value="amount">amount</option>
              <option value="country">country</option>
              <option value="device_risk">device_risk</option>
              <option value="velocity_tx">velocity_tx</option>
            </select>

            <select class="op" :value="r.op" @change="onOp(ti, ri, ($event.target as HTMLSelectElement).value)">
              <option v-for="op in opsFor(r.field)" :key="op" :value="op">{{ op }}</option>
            </select>

            <input
              class="val"
              :type="valueType(r.field)"
              :value="String(r.value)"
              @input="onValue(ti, ri, ($event.target as HTMLInputElement).value)"
            />

            <button class="btn icon" @click="removeRow(ti, ri)">-</button>
          </div>
        </div>
      </div>
    </div>

    <div class="hint">OR antar table. AND di dalam table.</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import type { ConditionRow, NumericOp, RuleField, StringOp } from "../rete/types";
import type { ConditionControlPayload } from "../rete/node";

const props = defineProps<{ data: ConditionControlPayload }>();

const tables = computed({
  get: () => props.data.get(),
  set: (v) => props.data.set(v)
});

function opsFor(field: RuleField): Array<NumericOp | StringOp> {
  if (field === "country") return ["==", "!="];
  return [">", ">=", "<", "<=", "==", "!="];
}

function valueType(field: RuleField) {
  if (field === "country") return "text";
  return "number";
}

function setTables(next: ConditionRow[][]) {
  tables.value = next;
}

function setRow(ti: number, ri: number, nextRow: ConditionRow) {
  const next = tables.value.map((t) => t.slice());
  next[ti][ri] = nextRow;
  setTables(next);
}

function onField(ti: number, ri: number, fieldRaw: string) {
  const field = fieldRaw as RuleField;
  const existing = tables.value[ti][ri];

  if (field === "country") {
    setRow(ti, ri, { field, op: "==", value: String((existing as any)?.value ?? "ID") });
    return;
  }

  setRow(
    ti,
    ri,
    { field: field as any, op: ">", value: Number((existing as any)?.value ?? 0) } as any
  );
}

function onOp(ti: number, ri: number, opRaw: string) {
  const existing = tables.value[ti][ri];
  setRow(ti, ri, { ...(existing as any), op: opRaw } as any);
}

function onValue(ti: number, ri: number, valueRaw: string) {
  const existing = tables.value[ti][ri];
  if (existing.field === "country") {
    setRow(ti, ri, { ...existing, value: valueRaw });
    return;
  }

  const n = valueRaw === "" ? 0 : Number(valueRaw);
  setRow(ti, ri, { ...(existing as any), value: Number.isFinite(n) ? n : 0 } as any);
}

function addRow(ti: number) {
  const next = tables.value.map((t) => t.slice());
  next[ti].push({ field: "amount", op: ">", value: 0 } as any);
  setTables(next);
}

function removeRow(ti: number, ri: number) {
  const next = tables.value.map((t) => t.slice());
  next[ti] = next[ti].filter((_, idx) => idx !== ri);
  setTables(next);
}

function addTable() {
  setTables(tables.value.concat([[{ field: "amount", op: ">", value: 0 }]] as any));
}

function removeTable(ti: number) {
  setTables(tables.value.filter((_, idx) => idx !== ti));
}
</script>

<style scoped>
.wrap {
  display: grid;
  gap: 10px;
  width: 100%;
}

.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.title {
  font-size: 13px;
  font-weight: 700;
  opacity: 0.9;
}

.tables {
  display: grid;
  gap: 10px;
}

.tableCard {
  border: 1px solid rgba(15, 23, 42, 0.12);
  border-radius: 12px;
  padding: 10px;
  background: rgba(255, 255, 255, 0.9);
}

.tableHead {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.tableTitle {
  font-size: 12px;
  font-weight: 700;
  opacity: 0.9;
}

.tableActions {
  display: flex;
  gap: 6px;
}

.rows {
  display: grid;
  gap: 6px;
}

.row {
  display: grid;
  grid-template-columns: 1.2fr 0.8fr 1fr 28px;
  gap: 6px;
  align-items: center;
}

.field,
.op,
.val {
  width: 100%;
  height: 28px;
  border: 1px solid rgba(0, 0, 0, 0.18);
  border-radius: 6px;
  padding: 0 8px;
  background: white;
  font-size: 12px;
}

.btn {
  height: 28px;
  border-radius: 8px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  background: rgba(255, 255, 255, 0.9);
  color: #0f172a;
  cursor: pointer;
  transition: transform 0.04s ease, box-shadow 0.15s ease, border-color 0.15s ease;
}

.btn:hover {
  border-color: rgba(15, 23, 42, 0.2);
  box-shadow: rgba(15, 23, 42, 0.08) 0 8px 20px -10px;
}

.btn:active {
  transform: translateY(1px);
}

.btn:focus-visible {
  outline: 2px solid rgba(59, 130, 246, 0.9);
  outline-offset: 2px;
}

.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.btn.small {
  height: 26px;
  padding: 0 8px;
  font-size: 12px;
}

.btn.icon {
  width: 28px;
  padding: 0;
}

.btn.danger {
  border-color: rgba(239, 68, 68, 0.45);
  background: rgba(239, 68, 68, 0.06);
  color: rgba(127, 29, 29, 0.95);
}

.addTable {
  padding: 0 10px;
}

.hint {
  font-size: 11px;
  opacity: 0.7;
}
</style>