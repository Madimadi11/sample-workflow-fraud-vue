export type RuleField = "amount" | "country" | "device_risk" | "velocity_tx";

export type NumericOp = ">" | ">=" | "<" | "<=" | "==" | "!=";
export type StringOp = "==" | "!=";

export type RuleOperator = NumericOp | StringOp;

export type ConditionRow =
  | { field: "amount" | "device_risk"; op: NumericOp; value: number }
  | { field: "velocity_tx"; op: NumericOp; value: number }
  | { field: "country"; op: StringOp; value: string };

export type TxInput = {
  amount: number;
  country: string;
  device_risk: number;
  velocity_tx: number;
};
