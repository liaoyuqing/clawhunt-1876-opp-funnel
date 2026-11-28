import type { DimensionDataset, DimensionKey, NorthStarMetric, StageKey } from "../types/funnel";
import { sortLostReasons } from "../utils/funnel";

/**
 * 本单所有数字均为虚构的演示数据，不含任何真实企业或个人信息。
 * 五个阶段的商机数按 线索 → 需求确认 → 方案沟通 → 商务谈判 → 成交 排列，
 * 相邻两段的比值即 README 与交付正文里引用的转化率。
 */

/** 各阶段平均停留时长的 SLA（小时），三个拆分维度共用同一套规则。 */
export const SLA_HOURS: Record<StageKey, number> = {
  lead: 4,
  qualified: 24,
  proposal: 48,
  negotiation: 72,
  won: 12,
};

export const NORTH_STAR: NorthStarMetric = {
  label: "有效连接数",
  value: 2847,
  previousValue: 2533,
  windowWeeks: 12,
  trend: [2104, 2168, 2241, 2207, 2315, 2382, 2351, 2440, 2519, 2478, 2604, 2847],
};

/** 员工维度：按负责销售的所属小组汇总。 */
export const DATASET_BY_STAFF: DimensionDataset = {
  key: "staff",
  label: "员工",
  stageCounts: { lead: 120, qualified: 75, proposal: 48, negotiation: 21, won: 12 },
  dwell: {
    lead: { slaHours: SLA_HOURS.lead, actualHours: 3.2 },
    qualified: { slaHours: SLA_HOURS.qualified, actualHours: 26.4 },
    proposal: { slaHours: SLA_HOURS.proposal, actualHours: 61.2 },
    negotiation: { slaHours: SLA_HOURS.negotiation, actualHours: 68.5 },
    won: { slaHours: SLA_HOURS.won, actualHours: 9.4 },
  },
  lostReasons: sortLostReasons([
    { reason: "预算未获批", count: 38 },
    { reason: "决策周期延后", count: 27 },
    { reason: "已选择同类方案", count: 19 },
    { reason: "需求暂不匹配", count: 12 },
    { reason: "对接人变更", count: 7 },
    { reason: "其他", count: 4 },
  ]),
};

/** 需求类型维度：按商机登记时的需求分类汇总。 */
export const DATASET_BY_DEMAND: DimensionDataset = {
  key: "demand",
  label: "需求类型",
  stageCounts: { lead: 96, qualified: 54, proposal: 31, negotiation: 14, won: 9 },
  dwell: {
    lead: { slaHours: SLA_HOURS.lead, actualHours: 2.8 },
    qualified: { slaHours: SLA_HOURS.qualified, actualHours: 21.6 },
    proposal: { slaHours: SLA_HOURS.proposal, actualHours: 52.7 },
    negotiation: { slaHours: SLA_HOURS.negotiation, actualHours: 80.3 },
    won: { slaHours: SLA_HOURS.won, actualHours: 14.2 },
  },
  lostReasons: sortLostReasons([
    { reason: "预算未获批", count: 29 },
    { reason: "方案范围过大", count: 21 },
    { reason: "决策周期延后", count: 16 },
    { reason: "已选择同类方案", count: 11 },
    { reason: "需求暂不匹配", count: 6 },
  ]),
};

/** 来源维度：按商机首次进入的渠道汇总。 */
export const DATASET_BY_SOURCE: DimensionDataset = {
  key: "source",
  label: "来源",
  stageCounts: { lead: 143, qualified: 88, proposal: 52, negotiation: 26, won: 15 },
  dwell: {
    lead: { slaHours: SLA_HOURS.lead, actualHours: 5.1 },
    qualified: { slaHours: SLA_HOURS.qualified, actualHours: 23.2 },
    proposal: { slaHours: SLA_HOURS.proposal, actualHours: 44.8 },
    negotiation: { slaHours: SLA_HOURS.negotiation, actualHours: 76.4 },
    won: { slaHours: SLA_HOURS.won, actualHours: 8.9 },
  },
  lostReasons: sortLostReasons([
    { reason: "预算未获批", count: 44 },
    { reason: "决策周期延后", count: 31 },
    { reason: "已选择同类方案", count: 24 },
    { reason: "需求暂不匹配", count: 15 },
    { reason: "对接人变更", count: 9 },
    { reason: "来源信息失真", count: 5 },
  ]),
};

export const DATASETS: Record<DimensionKey, DimensionDataset> = {
  staff: DATASET_BY_STAFF,
  demand: DATASET_BY_DEMAND,
  source: DATASET_BY_SOURCE,
};

export const DIMENSION_ORDER: readonly DimensionKey[] = ["staff", "demand", "source"];

/** 面板默认维度。 */
export const DEFAULT_DIMENSION: DimensionKey = "staff";

export function getDataset(dimension: DimensionKey): DimensionDataset {
  return DATASETS[dimension];
}
