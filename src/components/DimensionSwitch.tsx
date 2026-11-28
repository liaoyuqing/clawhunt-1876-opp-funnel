import { RadioGroup } from "tdesign-react";
import type { DimensionKey } from "../types/funnel";
import { DIMENSION_ORDER, DATASETS } from "../mocks/funnel";

interface DimensionSwitchProps {
  value: DimensionKey;
  onChange: (next: DimensionKey) => void;
}

const OPTIONS = DIMENSION_ORDER.map((key) => ({ label: DATASETS[key].label, value: key }));

/**
 * 拆分维度切换：员工 / 需求类型 / 来源。
 * 用 TDesign 的按钮式单选组；切换后漏斗、停留时长、未成交原因三块都按新维度的数据集重算。
 */
export function DimensionSwitch({ value, onChange }: DimensionSwitchProps) {
  return (
    <div className="opp-dimension" data-testid="dimension-switch" data-active={value}>
      <span className="opp-dimension-label">拆分维度</span>
      <RadioGroup
        name="opp-dimension"
        theme="button"
        variant="default-filled"
        options={OPTIONS}
        value={value}
        onChange={(next) => onChange(next as DimensionKey)}
      />
    </div>
  );
}
