import type { LostReasonRecord } from "../types/funnel";
import { formatCount, sortLostReasons, widthPercent } from "../utils/funnel";

interface LostReasonBarsProps {
  reasons: readonly LostReasonRecord[];
}

/**
 * 未成交原因条形图：按数量降序，条长按最大项归一。
 * 排序在渲染前再做一次，避免上游数据顺序变动导致降序失效。
 */
export function LostReasonBars({ reasons }: LostReasonBarsProps) {
  const rows = sortLostReasons(reasons);
  const max = rows.reduce((acc, row) => Math.max(acc, row.count), 0);
  const total = rows.reduce((acc, row) => acc + row.count, 0);

  if (!rows.length) {
    return (
      <div className="opp-empty" data-testid="lost-reason-empty">
        当前维度没有未成交记录，未成交原因图暂无可展示数据
      </div>
    );
  }

  return (
    <div className="opp-lost" data-testid="lost-reason-bars" data-reason-count={rows.length} data-total={total}>
      {rows.map((row, index) => (
        <div
          key={row.reason}
          className="opp-lost-row"
          data-testid={"lost-row-" + index}
          data-reason={row.reason}
          data-count={row.count}
          data-rank={index + 1}
        >
          <span className="opp-lost-reason" data-testid={"lost-reason-label-" + index}>
            {row.reason}
          </span>
          <span className="opp-lost-track">
            <span
              className="opp-lost-fill"
              data-testid={"lost-bar-" + index}
              style={{ width: widthPercent(row.count, max) + "%" }}
            />
          </span>
          <span className="opp-lost-count" data-testid={"lost-count-" + index}>
            {formatCount(row.count)}
          </span>
        </div>
      ))}
    </div>
  );
}
