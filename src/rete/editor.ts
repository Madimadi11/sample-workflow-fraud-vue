import { ClassicPreset, NodeEditor } from "rete";
import type { GetSchemes } from "rete";
import { AreaPlugin, AreaExtensions } from "rete-area-plugin";
import { ConnectionPlugin, Presets as ConnectionPresets } from "rete-connection-plugin";
import { Presets, VuePlugin } from "rete-vue-plugin";
import type { VueArea2D } from "rete-vue-plugin";

import { ConditionNode, OutcomeNode, StartNode } from "./node";
import type { TxInput } from "./types";

type RuleNode = StartNode | ConditionNode | OutcomeNode;

type Schemes = GetSchemes<
  ClassicPreset.Node,
  ClassicPreset.Connection<ClassicPreset.Node, ClassicPreset.Node>
>;

type AreaExtra = VueArea2D<Schemes>;

function firstConnectionFrom(editor: NodeEditor<Schemes>, nodeId: string, outputKey: string) {
  return editor
    .getConnections()
    .find((c) => c.source === nodeId && c.sourceOutput === outputKey);
}

function findNodeById(editor: NodeEditor<Schemes>, id: string) {
  return editor.getNodes().find((n) => n.id === id);
}

export async function createRuleEditor(container: HTMLElement) {
  const editor = new NodeEditor<Schemes>();
  const area = new AreaPlugin<Schemes, AreaExtra>(container);

  const render = new VuePlugin<Schemes, AreaExtra>();
  render.addPreset(
    Presets.classic.setup({
      customize: {
        control(context) {
          if (context.payload instanceof ClassicPreset.InputControl) return Presets.classic.Control;
          return null;
        }
      }
    })
  );

  const connection = new ConnectionPlugin<Schemes, AreaExtra>();
  connection.addPreset(ConnectionPresets.classic.setup());

  editor.use(area);
  area.use(render);
  area.use(connection);

  AreaExtensions.selectableNodes(area, AreaExtensions.selector(), {
    accumulating: AreaExtensions.accumulateOnCtrl()
  });
  AreaExtensions.simpleNodesOrder(area);

  const selectionListeners = new Set<(node: RuleNode | null) => void>();

  const emitSelection = () => {
    const picked = editor.getNodes().find((n) => (n as any).selected) as unknown;
    const selected =
      picked instanceof StartNode || picked instanceof ConditionNode || picked instanceof OutcomeNode
        ? (picked as RuleNode)
        : null;

    for (const cb of selectionListeners) cb(selected);
  };

  area.addPipe((context) => {
    if (context.type === "nodepicked" || context.type === "pointerdown") {
      queueMicrotask(emitSelection);
    }
    return context;
  });

  const api = {
    editor,
    area,
    onSelectionChange(cb: (node: RuleNode | null) => void) {
      selectionListeners.add(cb);
      emitSelection();
      return () => selectionListeners.delete(cb);
    },
    async addStart(pos = { x: 0, y: 0 }) {
      const node = new StartNode();
      await editor.addNode(node);
      await area.translate(node.id, pos);
      return node;
    },
    async addCondition(pos = { x: 260, y: 0 }) {
      const node = new ConditionNode();
      await editor.addNode(node);
      await area.translate(node.id, pos);
      return node;
    },
    async addOutcome(label: "PASS" | "FRAUD", pos = { x: 640, y: 0 }) {
      const node = new OutcomeNode(label);
      await editor.addNode(node);
      await area.translate(node.id, pos);
      return node;
    },
    async connect(from: ClassicPreset.Node, outKey: string, to: ClassicPreset.Node, inKey: string) {
      await editor.addConnection(
        new ClassicPreset.Connection(from, outKey as any, to, inKey as any)
      );
    },
    fit(scale?: number) {
      return AreaExtensions.zoomAt(area, editor.getNodes(), scale ? ({ scale } as any) : (undefined as any));
    },
    zoom(scale: number) {
      return AreaExtensions.zoomAt(area, editor.getNodes(), { scale } as any);
    },
    evaluate(tx: TxInput) {
      const start = editor.getNodes().find((n) => n instanceof StartNode) as StartNode | undefined;

      if (!start) {
        return { ok: false as const, error: "Start node not found" };
      }

      const visited = new Set<string>();
      const path: string[] = [start.label];

      let current: RuleNode | undefined = start;

      while (current) {
        if (visited.has(current.id)) {
          return { ok: false as const, error: "Loop detected", path };
        }
        visited.add(current.id);

        if (current instanceof OutcomeNode) {
          return { ok: true as const, outcome: current.outcome, path };
        }

        if (current instanceof StartNode) {
          const c = firstConnectionFrom(editor, current.id, "next");
          if (!c) return { ok: false as const, error: "Start has no NEXT connection", path };
          const next = findNodeById(editor, c.target) as RuleNode | undefined;
          if (!next) return { ok: false as const, error: "Broken connection target", path };
          path.push(next.label);
          current = next;
          continue;
        }

        if (current instanceof ConditionNode) {
          const decision = current.decide(tx);
          const outKey = decision ? "true" : "false";
          const c = firstConnectionFrom(editor, current.id, outKey);
          if (!c) {
            return {
              ok: false as const,
              error: `Conditions has no ${decision ? "TRUE" : "FALSE"} connection`,
              path
            };
          }
          const next = findNodeById(editor, c.target) as RuleNode | undefined;
          if (!next) return { ok: false as const, error: "Broken connection target", path };
          path.push(next.label);
          current = next;
          continue;
        }

        return { ok: false as const, error: "Unsupported node type", path };
      }

      return { ok: false as const, error: "Unexpected end", path };
    },
    destroy() {
      area.destroy();
      (editor as any).destroy?.();
    }
  };

  const start = await api.addStart({ x: 0, y: 40 });
  const cond = await api.addCondition({ x: 260, y: 0 });
  const pass = await api.addOutcome("PASS", { x: 640, y: -80 });
  const fraud = await api.addOutcome("FRAUD", { x: 640, y: 120 });

  await api.connect(start, "next", cond, "in");
  await api.connect(cond, "true", fraud, "in");
  await api.connect(cond, "false", pass, "in");

  AreaExtensions.zoomAt(area, editor.getNodes());

  return api;
}
