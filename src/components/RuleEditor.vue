<template>
  <div class="page">
    <div class="topbar">
      <div class="title">Fraud Rule Builder</div>

      <div class="controls">
        <button class="btn primary" @click="downloadRule">Save</button>
        <button class="btn" @click="copyRuleJson">Copy JSON</button>
        <button class="btn" @click="evaluateNow">Evaluate</button>
        <button class="btn" @click="fit">Fit</button>
      </div>
    </div>

    <div class="content">
      <div class="side">
        <div class="tabs">
          <button
            class="tab"
            :class="{ active: activeTab === 'properties' }"
            @click="activeTab = 'properties'"
          >
            Properties
          </button>
          <button
            class="tab"
            :class="{ active: activeTab === 'information' }"
            @click="activeTab = 'information'"
          >
            Information
          </button>
        </div>

        <div v-if="activeTab === 'properties'" class="tabBody">
          <div class="panel">
            <div class="panelTitle">Selected</div>
            <div class="kv">
              <div class="k">Node</div>
              <div class="v">{{ selectedNodeLabel }}</div>
            </div>
            <div class="panelActions">
              <button class="btn" :disabled="!selectedNode" @click="deleteSelected">Delete</button>
            </div>
          </div>

          <div class="panel">
            <div class="panelTitle">Split Condition</div>
            <div v-if="conditionData">
              <ConditionControl :data="conditionData" />
            </div>
            <div v-else class="hint">Select a Conditions node to edit rules.</div>
          </div>
        </div>

        <div v-else class="tabBody">
          <div class="panel">
            <div class="panelTitle">Sample input</div>
            <div class="form">
              <label class="field">
                <span>amount</span>
                <input v-model.number="sampleTx.amount" type="number" inputmode="numeric" class="input" />
              </label>
              <label class="field">
                <span>country</span>
                <input v-model="sampleTx.country" type="text" class="input" />
              </label>
              <label class="field">
                <span>device_risk</span>
                <input v-model.number="sampleTx.device_risk" type="number" inputmode="numeric" class="input" />
              </label>
              <label class="field">
                <span>velocity_tx</span>
                <input v-model.number="sampleTx.velocity_tx" type="number" inputmode="numeric" class="input" />
              </label>
            </div>
            <div class="panelActions">
              <button class="btn" @click="evaluateNow">Evaluate</button>
              <button class="btn" @click="clearResult">Clear</button>
            </div>
          </div>

          <div class="panel">
            <div class="panelTitle">Result</div>
            <pre class="mono">{{ resultPretty }}</pre>
          </div>

          <div class="panel">
            <div class="panelTitle">Tips</div>
            <div class="hint">
              Drag nodes to reposition. Connect TRUE/FALSE outputs to PASS/FRAUD. Use the + buttons in canvas to add nodes.
            </div>
          </div>
        </div>
      </div>

      <div class="canvasWrap">
        <div class="canvas" ref="containerEl"></div>

        <div class="dock dockLeft">
          <button class="btn" @click="addCondition">+ Condition</button>
          <button class="btn" @click="addOutcome('PASS')">+ PASS</button>
          <button class="btn" @click="addOutcome('FRAUD')">+ FRAUD</button>
        </div>

        <div class="dock dockRight">
          <button class="btn icon" @click="zoomOut" aria-label="Zoom out">-</button>
          <button class="btn" @click="fit">Fit</button>
          <button class="btn icon" @click="zoomIn" aria-label="Zoom in">+</button>
        </div>

        <div v-if="toast" class="toast">{{ toast }}</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue";
import ConditionControl from "./ConditionControl.vue";
import { createRuleEditor } from "../rete/editor";
import { ConditionNode, OutcomeNode, StartNode } from "../rete/node";
import type { ConditionControlPayload } from "../rete/node";
import type { TxInput } from "../rete/types";

const containerEl = ref<HTMLElement | null>(null);
const api = ref<Awaited<ReturnType<typeof createRuleEditor>> | null>(null);

const activeTab = ref<"properties" | "information">("properties");

const selectedNode = ref<StartNode | ConditionNode | OutcomeNode | null>(null);
const selectedConditionNode = ref<ConditionNode | null>(null);
let unsubSelection: null | (() => void) = null;

const toast = ref("");
let toastTimer: number | null = null;

function pushToast(msg: string) {
  toast.value = msg;
  if (toastTimer) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = "";
  }, 2000);
}

const selectedNodeLabel = computed(() => selectedNode.value?.label ?? "None");

const conditionData = computed<ConditionControlPayload | null>(() => {
  const node = selectedConditionNode.value;
  if (!node) return null;

  return {
    kind: "conditions",
    get: () => node.tables,
    set: (next) => node.setTables(next)
  };
});

const sampleTx = ref<TxInput>({
  amount: 1500,
  country: "ID",
  device_risk: 90,
  velocity_tx: 7
});

const result = ref<unknown | null>(null);
const resultPretty = computed(() => (result.value ? JSON.stringify(result.value, null, 2) : "No result"));

onMounted(async () => {
  if (!containerEl.value) return;
  api.value = await createRuleEditor(containerEl.value);
  unsubSelection = api.value.onSelectionChange((node) => {
    selectedNode.value = (node as any) ?? null;
    selectedConditionNode.value = node instanceof ConditionNode ? node : null;
  });
});

onBeforeUnmount(() => {
  unsubSelection?.();
  api.value?.destroy();
  if (toastTimer) window.clearTimeout(toastTimer);
});

function evaluateNow() {
  if (!api.value) return;
  result.value = api.value.evaluate(sampleTx.value);
  activeTab.value = "information";
}

function clearResult() {
  result.value = null;
}

function fit() {
  if (!api.value) return;
  void api.value.fit();
}

const zoomScale = ref(1);

function zoomTo(scale: number) {
  if (!api.value) return;
  zoomScale.value = Math.min(2.5, Math.max(0.4, scale));
  void api.value.zoom(zoomScale.value);
}

function zoomIn() {
  zoomTo(zoomScale.value * 1.15);
}

function zoomOut() {
  zoomTo(zoomScale.value / 1.15);
}

const nextPos = ref({ x: 260, y: 220 });

async function addCondition() {
  if (!api.value) return;
  const node = await api.value.addCondition({ ...nextPos.value });
  nextPos.value = { x: nextPos.value.x, y: nextPos.value.y + 190 };
  selectedNode.value = node;
  selectedConditionNode.value = node;
  void api.value.fit();
  pushToast("Condition added");
}

async function addOutcome(label: "PASS" | "FRAUD") {
  if (!api.value) return;
  const node = await api.value.addOutcome(label, { x: nextPos.value.x + 380, y: nextPos.value.y });
  nextPos.value = { x: nextPos.value.x, y: nextPos.value.y + 190 };
  selectedNode.value = node;
  selectedConditionNode.value = null;
  void api.value.fit();
  pushToast(`${label} added`);
}

async function deleteSelected() {
  if (!api.value || !selectedNode.value) return;
  const editorAny = api.value.editor as any;
  if (typeof editorAny.removeNode !== "function") {
    pushToast("Delete not supported");
    return;
  }

  await editorAny.removeNode(selectedNode.value.id);
  selectedNode.value = null;
  selectedConditionNode.value = null;
  pushToast("Deleted");
}

function exportGraph() {
  if (!api.value) return null;

  const nodes = api.value.editor.getNodes().map((n) => ({
    id: n.id,
    type:
      n instanceof StartNode
        ? "start"
        : n instanceof ConditionNode
          ? "condition"
          : n instanceof OutcomeNode
            ? "outcome"
            : "node",
    label: n.label,
    ...(n instanceof ConditionNode ? { tables: n.tables } : {}),
    ...(n instanceof OutcomeNode ? { outcome: n.outcome } : {})
  }));

  const connections = api.value.editor.getConnections().map((c: any) => ({
    id: c.id,
    source: c.source,
    sourceOutput: c.sourceOutput,
    target: c.target,
    targetInput: c.targetInput
  }));

  return { version: 1, nodes, connections };
}

function downloadRule() {
  const data = exportGraph();
  if (!data) {
    pushToast("Editor not ready");
    return;
  }

  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "rule.json";
  a.click();
  URL.revokeObjectURL(url);
  pushToast("Saved rule.json");
}

async function copyRuleJson() {
  const data = exportGraph();
  if (!data) {
    pushToast("Editor not ready");
    return;
  }

  const txt = JSON.stringify(data, null, 2);
  try {
    await navigator.clipboard.writeText(txt);
    pushToast("Copied JSON");
  } catch {
    const ta = document.createElement("textarea");
    ta.value = txt;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
    pushToast("Copied JSON");
  }
}
</script>

<style scoped>
.page {
  height: 100%;
  display: grid;
  grid-template-rows: 56px 1fr;
  background: #f3f6fb;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
}

.title {
  color: #0f172a;
  font-weight: 800;
  letter-spacing: 0.2px;
}

.controls {
  display: flex;
  gap: 10px;
}

.btn {
  height: 34px;
  padding: 0 12px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  background: rgba(255, 255, 255, 0.9);
  color: #0f172a;
  border-radius: 10px;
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

.btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.btn:focus-visible {
  outline: 2px solid rgba(59, 130, 246, 0.9);
  outline-offset: 2px;
}

.btn.primary {
  background: #2563eb;
  border-color: rgba(37, 99, 235, 0.5);
  color: white;
}

.btn.primary:hover {
  box-shadow: rgba(37, 99, 235, 0.35) 0 10px 24px -14px;
}

.btn.icon {
  width: 34px;
  padding: 0;
  font-weight: 800;
}

.content {
  height: 100%;
  display: grid;
  grid-template-columns: 340px 1fr;
}

.side {
  height: 100%;
  border-right: 1px solid rgba(15, 23, 42, 0.08);
  padding: 12px;
  display: grid;
  grid-template-rows: auto 1fr;
  gap: 12px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
}

.tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.tab {
  height: 34px;
  border-radius: 10px;
  border: 1px solid rgba(15, 23, 42, 0.12);
  background: rgba(255, 255, 255, 0.85);
  color: rgba(15, 23, 42, 0.8);
  cursor: pointer;
  font-weight: 700;
  font-size: 13px;
}

.tab.active {
  background: rgba(37, 99, 235, 0.1);
  border-color: rgba(37, 99, 235, 0.35);
  color: #0f172a;
}

.tabBody {
  min-height: 0;
  overflow: auto;
  display: grid;
  gap: 12px;
}

.panel {
  border: 1px solid rgba(15, 23, 42, 0.1);
  border-radius: 12px;
  padding: 10px;
  color: #0f172a;
  background: rgba(255, 255, 255, 0.9);
}

.panelTitle {
  font-weight: 800;
  font-size: 13px;
  margin-bottom: 8px;
}

.panelActions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}

.kv {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 8px;
  font-size: 13px;
}

.k {
  color: rgba(15, 23, 42, 0.65);
  font-weight: 700;
}

.v {
  color: rgba(15, 23, 42, 0.95);
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
}

.form {
  display: grid;
  gap: 10px;
}

.field {
  display: grid;
  gap: 6px;
  font-size: 12px;
  color: rgba(15, 23, 42, 0.7);
  font-weight: 700;
}

.input {
  height: 34px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  background: white;
  color: #0f172a;
}

.input:focus-visible {
  outline: 2px solid rgba(59, 130, 246, 0.9);
  outline-offset: 2px;
}

.canvasWrap {
  position: relative;
  height: 100%;
  overflow: hidden;
}

.canvas {
  height: 100%;
  background-color: #f4f7fb;
  background-image: linear-gradient(rgba(15, 23, 42, 0.06) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 23, 42, 0.06) 1px, transparent 1px);
  background-size: 40px 40px;
}

.dock {
  position: absolute;
  display: flex;
  gap: 8px;
  padding: 8px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.75);
  border: 1px solid rgba(15, 23, 42, 0.08);
  backdrop-filter: blur(10px);
}

.dockLeft {
  left: 12px;
  bottom: 12px;
}

.dockRight {
  right: 12px;
  bottom: 12px;
}

.toast {
  position: absolute;
  right: 12px;
  top: 12px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.9);
  color: white;
  font-weight: 700;
  font-size: 12px;
}

.mono {
  margin: 0;
  font-size: 12px;
  white-space: pre-wrap;
  word-break: break-word;
  color: rgba(15, 23, 42, 0.85);
}

.hint {
  font-size: 12px;
  line-height: 1.35;
  color: rgba(15, 23, 42, 0.72);
}
</style>