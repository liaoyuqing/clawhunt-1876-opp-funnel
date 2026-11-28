import type { DimensionKey, StageKey } from "../types/funnel";
import { buildBoardUrl, buildFunnelRows, formatCount, formatPercent } from "../utils/funnel";

interface FunnelBarsProps {
  stageCounts: Record<StageKey, number>;
  dimension: DimensionKey;
  /** 点击某一段时跳转；测试里注入 spy，生产里由 react-router 提供。 */
  onStageClick: (stage: StageKey) => void;
}

/**
 * 五阶段横向漏斗条形图：纯 div + CSS 宽度百分比，不引图表库。
 * 每段展示阶段名、数量与到下一段的转化率；末段没有「到下一段」，显示破折号。
 * 每一段都可点击，跳转地址由 buildBoardUrl 统一生成，保证 URL 与阶段枚举一一对应。
 */
export function FunnelBars({ stageCounts, dimension, onStageClick }: FunnelBarsProps) {
  const rows = buildFunnelRows(stageCounts);

  return (
    <div className="opp-funnel" data-testid="funnel-bars" data-dimension={dimension} data-stage-count={rows.length}>
      {rows.map((row) => (
        <button
          key={row.stage}
          type="button"
          className="opp-funnel-row"
          data-testid={"funnel-row-" + row.stage}
          data-stage={row.stage}
          data-count={row.count}
          data-conversion={row.conversionToNext === null ? "none" : row.conversionToNext}
          data-target-url={buildBoardUrl(row.stage, dimension)}
          onClick={() => onStageClick(row.stage)}
        >
          <span className="opp-funnel-stage" data-testid={"funnel-stage-label-" + row.stage}>
            {row.label}
          </span>
          <span className="opp-funnel-track">
            <span
              className="opp-funnel-fill"
              data-testid={"funnel-bar-" + row.stage}
              style={{ width: row.widthPct + "%" }}
            />
          </span>
          <span className="opp-funnel-count" data-testid={"funnel-count-" + row.stage}>
            {formatCount(row.count)}
          </span>
          <span
            className="opp-funnel-conversion"
            data-testid={"funnel-conversion-" + row.stage}
            data-empty={row.conversionToNext === null ? "true" : "false"}
          >
            {row.conversionToNext === null ? "—" : "→ " + formatPercent(row.conversionToNext)}
          </span>
        </button>
      ))}
    </div>
  );
}
