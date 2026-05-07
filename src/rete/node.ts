import { ClassicPreset } from "rete";
import { evaluateConditions } from "./evaluate";
import type { ConditionRow, TxInput } from "./types";

export const socket = new ClassicPreset.Socket("flow");

export type ConditionControlPayload = {
  kind: "conditions";
  get: () => ConditionRow[][];
  set: (next: ConditionRow[][]) => void;
};

export class StartNode extends ClassicPreset.Node {
  width = 180;
  height = 80;

  constructor() {
    super("Start");
    this.addOutput("next", new ClassicPreset.Output(socket, "NEXT"));
  }
}

export class ConditionNode extends ClassicPreset.Node {
  width = 220;
  height = 140;

  private _tables: ConditionRow[][] = [
    [
      { field: "amount", op: ">", value: 1000 },
      { field: "country", op: "==", value: "ID" },
      { field: "device_risk", op: ">=", value: 80 },
      { field: "velocity_tx", op: ">", value: 5 }
    ]
  ];

  constructor() {
    super("Conditions");

    this.addInput("in", new ClassicPreset.Input(socket, "IN"));
    this.addOutput("true", new ClassicPreset.Output(socket, "TRUE"));
    this.addOutput("false", new ClassicPreset.Output(socket, "FALSE"));
  }

  get tables() {
    return this._tables;
  }

  setTables(next: ConditionRow[][]) {
    this._tables = next;
  }

  decide(tx: TxInput) {
    return this._tables.some((t) => t.length > 0 && evaluateConditions(tx, t));
  }
}

export class OutcomeNode extends ClassicPreset.Node {
  width = 200;
  height = 110;

  constructor(label: "PASS" | "FRAUD") {
    super(label);
    this.addInput("in", new ClassicPreset.Input(socket, "IN"));
  }

  get outcome() {
    return this.label as "PASS" | "FRAUD";
  }
}
