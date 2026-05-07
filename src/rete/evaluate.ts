import type { ConditionRow, TxInput } from "./types";

export function evaluateConditions(tx: TxInput, conditions: ConditionRow[]) {
  for (const c of conditions) {
    const left = tx[c.field];
    const op = c.op;

    if (typeof left === "number") {
      const right = c.value as number;
      if (op === ">" && !(left > right)) return false;
      if (op === ">=" && !(left >= right)) return false;
      if (op === "<" && !(left < right)) return false;
      if (op === "<=" && !(left <= right)) return false;
      if (op === "==" && !(left === right)) return false;
      if (op === "!=" && !(left !== right)) return false;
      continue;
    }

    if (typeof left === "string") {
      const right = c.value as string;
      if (op === "==" && !(left === right)) return false;
      if (op === "!=" && !(left !== right)) return false;
      continue;
    }

    return false;
  }

  return true;
}
