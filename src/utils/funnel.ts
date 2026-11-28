import type { DimensionKey, StageKey } from "../types/funnel";

/** 漏斗顺序：线索 → 需求确认 → 方案沟通 → 商务谈判 → 成交。 */
export const STAGE_ORDER: readonly StageKey[] = ["lead", "qualified", "proposal", "negotiation", "won"];

/** 阶段中文名，同时用作图表刻度与看板列名。 */
export const STAGE_LABELS: Record<StageKey, string> = {
  lead: "线索",
  qualified: "需求确认",
  proposal: "方案沟通",
  negotiation: "商务谈判",
  won: "成交",
};

/** 商机看板的路由前缀。 */
export const BOARD_PATH = "/opps/board";

/** 超时阶段的底色与未超时阶段的底色（TDesign 品牌蓝与警示红）。 */
export const BAR_COLOR_NORMAL = "#0052d9";
export const BAR_COLOR_OVERDUE = "#d54941";

/** 超时时长标签文案，颜色之外必须有文字，避免只靠颜色传达。 */
export const OVERDUE_LABEL = "超出时限";

/**
 * 点击漏斗某一段要跳去的地址。
 * 只传阶段时严格得到 /opps/board?stage=<stage>；传维度时追加 dimension 参数。
 */
export function buildBoardUrl(stage: StageKey, dimension?: DimensionKey): string {
  const query = "stage=" + stage + (dimension ? "&dimension=" + dimension : "");
  return BOARD_PATH + "?" + query;
}

/**
 * 第 current 段到第 next 段的转化率，百分比保留一位小数（四舍五入）。
 * 分母为 0 或非有限数时返回 null，由展示层渲染成「—」，不要出现 Infinity 或 NaN。
 */
export function calcConversion(current: number, next: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(next)) return null;
  if (current <= 0) return null;
  return Math.round((next / current) * 1000) / 10;
}

/** 向下取整到一位小数（保守口径，用于不希望把比率说大的场合）。 */
export function truncateTenth(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value * 10) / 10;
}

/** 百分比文案：null 显示破折号，其余固定一位小数。 */
export function formatPercent(value: number | null): string {
  if (value === null) return "—";
  return value.toFixed(1) + "%";
}

/** 计数文案：千分位。 */
export function formatCount(value: number): string {
  return value.toLocaleString("en-US");
}

/** 平均停留时长文案：一位小数 + h。 */
export function formatHours(value: number): string {
  return value.toFixed(1) + "h";
}

/** 只有严格超过 SLA 才算超时；恰好等于 SLA 属于未超时（边界口径）。 */
export function isOverdue(actualHours: number, slaHours: number): boolean {
  return actualHours > slaHours;
}

/** 条形长度占容器宽度的百分比，按一组里的最大值归一。 */
export function widthPercent(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  const raw = (value / max) * 100;
  return Math.round(Math.min(100, Math.max(0, raw)) * 100) / 100;
}

/** 环比涨跌幅，百分比保留一位小数；上期为 0 时返回 null。 */
export function calcDeltaPct(current: number, previous: number): number | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous)) return null;
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export type DeltaDirection = "up" | "down" | "flat";

/** 环比方向：正为涨、负为跌、0 为持平。 */
export function deltaDirection(deltaPct: number | null): DeltaDirection {
  if (deltaPct === null || deltaPct === 0) return "flat";
  return deltaPct > 0 ? "up" : "down";
}

/** 环比文案：涨跌带箭头与百分比，0 写「持平」而不是「0.0%」。 */
export function formatDelta(deltaPct: number | null, windowWeeks: number): string {
  const direction = deltaDirection(deltaPct);
  if (direction === "flat") return "较上 " + windowWeeks + " 周 持平";
  const arrow = direction === "up" ? "↑" : "↓";
  const sign = direction === "up" ? "+" : "";
  return "较上 " + windowWeeks + " 周 " + arrow + " " + sign + (deltaPct as number).toFixed(1) + "%";
}

/** 未成交原因按数量降序，同数量时保持原顺序（稳定排序）。 */
export function sortLostReasons<T extends { count: number }>(rows: readonly T[]): T[] {
  return rows
    .map((row, index) => ({ row, index }))
    .sort((left, right) => right.row.count - left.row.count || left.index - right.index)
    .map((entry) => entry.row);
}

/** 阶段序列里给定阶段的下一段；末段返回 null。 */
export function nextStage(stage: StageKey): StageKey | null {
  const index = STAGE_ORDER.indexOf(stage);
  if (index < 0 || index === STAGE_ORDER.length - 1) return null;
  return STAGE_ORDER[index + 1] ?? null;
}

/** 把一个阶段的商机数整理成漏斗行（含到下一段的转化率）。 */
export interface FunnelRow {
  stage: StageKey;
  label: string;
  count: number;
  conversionToNext: number | null;
  widthPct: number;
}

export function buildFunnelRows(stageCounts: Record<StageKey, number>): FunnelRow[] {
  const max = Math.max(...STAGE_ORDER.map((stage) => stageCounts[stage]));
  return STAGE_ORDER.map((stage) => {
    const next = nextStage(stage);
    const count = stageCounts[stage];
    return {
      stage,
      label: STAGE_LABELS[stage],
      count,
      conversionToNext: next ? calcConversion(count, stageCounts[next]) : null,
      widthPct: widthPercent(count, max),
    };
  });
}
