/** 阶段枚举：与 /opps/board 看板的五个列一一对应，顺序即漏斗顺序。 */
export type StageKey = "lead" | "qualified" | "proposal" | "negotiation" | "won";

/** 拆分维度：员工 / 需求类型 / 来源。 */
export type DimensionKey = "staff" | "demand" | "source";

export interface DwellRecord {
  /** 该阶段约定的最长停留小时数。 */
  slaHours: number;
  /** 该阶段的平均停留小时数（本单为 mock 值）。 */
  actualHours: number;
}

export interface LostReasonRecord {
  reason: string;
  count: number;
}

export interface DimensionDataset {
  key: DimensionKey;
  label: string;
  /** 五个阶段各自的商机数量。 */
  stageCounts: Record<StageKey, number>;
  /** 五个阶段各自的平均停留时长与 SLA。 */
  dwell: Record<StageKey, DwellRecord>;
  /** 未成交原因，已按数量降序。 */
  lostReasons: LostReasonRecord[];
}

export interface NorthStarMetric {
  label: string;
  value: number;
  previousValue: number;
  windowWeeks: number;
  /** 最近 12 周的指标快照，末位等于 value。 */
  trend: number[];
}
