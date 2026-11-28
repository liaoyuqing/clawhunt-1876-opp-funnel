import type { NorthStarMetric } from "../types/funnel";
import { calcDeltaPct, deltaDirection, formatCount, formatDelta } from "../utils/funnel";
import { Sparkline } from "./Sparkline";

interface NorthStarCardProps {
  metric: NorthStarMetric;
}

/**
 * 北极星指标卡：有效连接数大数字 + 12 周迷你趋势 + 环比文案。
 * 环比方向（涨 / 跌 / 持平）同时体现在箭头与语义色上，颜色之外还有文字。
 */
export function NorthStarCard({ metric }: NorthStarCardProps) {
  const delta = calcDeltaPct(metric.value, metric.previousValue);
  const direction = deltaDirection(delta);

  return (
    <section
      className="opp-northstar"
      data-testid="northstar-card"
      data-metric-label={metric.label}
      data-metric-value={metric.value}
      data-delta-pct={delta === null ? "none" : delta}
      data-delta-direction={direction}
    >
      <div className="opp-northstar-main">
        <p className="opp-northstar-label">{metric.label}</p>
        <p className="opp-northstar-value" data-testid="northstar-value">
          {formatCount(metric.value)}
        </p>
        <p
          className={"opp-northstar-delta opp-delta-" + direction}
          data-testid="northstar-delta"
          data-direction={direction}
        >
          {formatDelta(delta, metric.windowWeeks)}
        </p>
        <p className="opp-northstar-note" data-testid="northstar-note">
          {"上期 " + formatCount(metric.previousValue) + "，本统计口径为最近 " + metric.windowWeeks + " 周周均值"}
        </p>
      </div>
      <div className="opp-northstar-spark">
        <Sparkline points={metric.trend} />
        <p className="opp-spark-caption" data-testid="spark-caption">
          {"最近 " + metric.trend.length + " 周趋势"}
        </p>
      </div>
    </section>
  );
}
