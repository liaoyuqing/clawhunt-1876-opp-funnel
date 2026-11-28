import type { StageKey } from "../types/funnel";
import type { DwellRecord } from "../types/funnel";
import {
  BAR_COLOR_NORMAL,
  BAR_COLOR_OVERDUE,
  OVERDUE_LABEL,
  STAGE_LABELS,
  STAGE_ORDER,
  formatHours,
  isOverdue,
  widthPercent,
} from "../utils/funnel";

interface StageDurationBarsProps {
  dwell: Record<StageKey, DwellRecord>;
}

/**
 * 各阶段平均停留时长条形图。
 * 超过 SLA 的阶段做两件事：底色换成警示红，并在标签上写明「超出时限」——
 * 只换色不算，颜色之外必须还有可读文字。
 */
export function StageDurationBars({ dwell }: StageDurationBarsProps) {
  const rows = STAGE_ORDER.map((stage) => {
    const record = dwell[stage];
    return { stage, ...record, overdue: isOverdue(record.actualHours, record.slaHours) };
  });
  const maxHours = Math.max(...rows.map((row) => Math.max(row.actualHours, row.slaHours)));

  return (
    <div className="opp-dwell" data-testid="stage-duration-bars">
      {rows.map((row) => {
        const color = row.overdue ? BAR_COLOR_OVERDUE : BAR_COLOR_NORMAL;
        return (
          <div
            key={row.stage}
            className="opp-dwell-row"
            data-testid={"dwell-row-" + row.stage}
            data-stage={row.stage}
            data-overdue={row.overdue ? "true" : "false"}
            data-actual-hours={row.actualHours}
            data-sla-hours={row.slaHours}
          >
            <span className="opp-dwell-stage" data-testid={"dwell-stage-" + row.stage}>
              {STAGE_LABELS[row.stage]}
            </span>
            <span className="opp-dwell-track">
              <span
                className="opp-dwell-fill"
                data-testid={"dwell-bar-" + row.stage}
                data-color={color}
                style={{ width: widthPercent(row.actualHours, maxHours) + "%", backgroundColor: color }}
              />
              <span
                className="opp-dwell-sla-marker"
                data-testid={"dwell-sla-marker-" + row.stage}
                style={{ left: widthPercent(row.slaHours, maxHours) + "%" }}
                title={"SLA " + row.slaHours + "h"}
              />
            </span>
            <span className="opp-dwell-label" data-testid={"dwell-label-" + row.stage}>
              <span className="opp-dwell-hours">{formatHours(row.actualHours)}</span>
              <span className="opp-dwell-sla">{"SLA " + row.slaHours + "h"}</span>
              {row.overdue ? (
                <span className="opp-dwell-overdue" data-testid={"dwell-overdue-tag-" + row.stage} data-overdue-tag="true">
                  {OVERDUE_LABEL}
                </span>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}
