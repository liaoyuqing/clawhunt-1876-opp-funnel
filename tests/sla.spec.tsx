import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { OppFunnelPanel } from "../src/pages/OppFunnelPanel";
import { StageDurationBars } from "../src/components/StageDurationBars";
import { LostReasonBars } from "../src/components/LostReasonBars";
import { DATASET_BY_STAFF, SLA_HOURS } from "../src/mocks/funnel";
import { BAR_COLOR_NORMAL, BAR_COLOR_OVERDUE, OVERDUE_LABEL, STAGE_ORDER, isOverdue } from "../src/utils/funnel";
import type { DwellRecord, StageKey } from "../src/types/funnel";

/** jsdom 不会把 hex 转成 rgb，这里手动换算是为了断言与浏览器 getComputedStyle 同一口径。 */
function hexToRgb(hex: string): string {
  const value = hex.replace("#", "");
  const red = parseInt(value.slice(0, 2), 16);
  const green = parseInt(value.slice(2, 4), 16);
  const blue = parseInt(value.slice(4, 6), 16);
  return "rgb(" + red + ", " + green + ", " + blue + ")";
}

function dwellFixture(overrides: Partial<Record<StageKey, DwellRecord>> = {}): Record<StageKey, DwellRecord> {
  const base = {} as Record<StageKey, DwellRecord>;
  STAGE_ORDER.forEach((stage) => {
    base[stage] = { slaHours: SLA_HOURS[stage], actualHours: 1 };
  });
  return { ...base, ...overrides };
}

describe("超 SLA 的阶段既换色又有文字", () => {
  it("方案沟通 61.2h 超 48h：底色为 rgb(213, 73, 65) 且标签含「超出时限」", () => {
    render(<StageDurationBars dwell={DATASET_BY_STAFF.dwell} />);
    const bar = screen.getByTestId("dwell-bar-proposal");
    expect(bar.style.backgroundColor).toBe(hexToRgb(BAR_COLOR_OVERDUE));
    expect(bar.style.backgroundColor).toBe("rgb(213, 73, 65)");
    expect(screen.getByTestId("dwell-label-proposal")).toHaveTextContent(OVERDUE_LABEL);
    expect(screen.getByTestId("dwell-row-proposal").getAttribute("data-overdue")).toBe("true");
  });

  it("反向对照：未超时的商务谈判 68.5h ≤ 72h，底色为品牌蓝且不含「超出时限」", () => {
    render(<StageDurationBars dwell={DATASET_BY_STAFF.dwell} />);
    const bar = screen.getByTestId("dwell-bar-negotiation");
    expect(bar.style.backgroundColor).toBe(hexToRgb(BAR_COLOR_NORMAL));
    expect(bar.style.backgroundColor).toBe("rgb(0, 82, 217)");
    expect(screen.getByTestId("dwell-label-negotiation")).not.toHaveTextContent(OVERDUE_LABEL);
    expect(screen.queryByTestId("dwell-overdue-tag-negotiation")).toBeNull();
    expect(screen.getByTestId("dwell-row-negotiation").getAttribute("data-overdue")).toBe("false");
  });

  it("恰好等于 SLA（4h）不算超时：标签无「超出时限」，色为正常", () => {
    render(<StageDurationBars dwell={dwellFixture({ lead: { slaHours: 4, actualHours: 4 } })} />);
    const row = screen.getByTestId("dwell-row-lead");
    expect(row.getAttribute("data-overdue")).toBe("false");
    expect(screen.queryByTestId("dwell-overdue-tag-lead")).toBeNull();
    expect(screen.getByTestId("dwell-bar-lead").style.backgroundColor).toBe("rgb(0, 82, 217)");
  });

  it("超 SLA 一丁点（4.1h > 4h）即算超时并出现标签", () => {
    render(<StageDurationBars dwell={dwellFixture({ lead: { slaHours: 4, actualHours: 4.1 } })} />);
    expect(screen.getByTestId("dwell-row-lead").getAttribute("data-overdue")).toBe("true");
    expect(screen.getByTestId("dwell-overdue-tag-lead")).toHaveTextContent(OVERDUE_LABEL);
  });

  it("超时行的标签文字是「超出时限」四个字，不是颜色代称或图标", () => {
    render(<StageDurationBars dwell={DATASET_BY_STAFF.dwell} />);
    const tag = screen.getByTestId("dwell-overdue-tag-proposal");
    expect(tag.textContent).toBe("超出时限");
    expect(tag.getAttribute("data-overdue-tag")).toBe("true");
  });

  it("整块停留时长图里超时行数等于数据集里超时的阶段数", () => {
    render(<StageDurationBars dwell={DATASET_BY_STAFF.dwell} />);
    const rows = screen.getAllByTestId(/^dwell-row-/);
    const overdueRows = rows.filter((row) => row.getAttribute("data-overdue") === "true");
    const expected = STAGE_ORDER.filter((stage) =>
      isOverdue(DATASET_BY_STAFF.dwell[stage].actualHours, DATASET_BY_STAFF.dwell[stage].slaHours),
    );
    expect(rows.length).toBe(5);
    expect(overdueRows.length).toBe(expected.length);
    expect(overdueRows.length).toBe(2);
  });

  it("超时与未超时的颜色常量不同，且都是 6 位十六进制色", () => {
    expect(BAR_COLOR_OVERDUE).toBe("#d54941");
    expect(BAR_COLOR_NORMAL).toBe("#0052d9");
    expect(hexToRgb(BAR_COLOR_OVERDUE)).not.toBe(hexToRgb(BAR_COLOR_NORMAL));
  });
});

describe("面板整体：超时标注在完整页面里也成立", () => {
  it("面板渲染后方案沟通段确实是红色且带文字标签", () => {
    render(
      <MemoryRouter initialEntries={["/workbench/dashboard/opp-funnel"]}>
        <OppFunnelPanel />
      </MemoryRouter>,
    );
    expect(screen.getByTestId("dwell-bar-proposal").style.backgroundColor).toBe("rgb(213, 73, 65)");
    expect(screen.getByTestId("dwell-overdue-tag-proposal")).toHaveTextContent("超出时限");
    expect(screen.getByTestId("dwell-bar-won").style.backgroundColor).toBe("rgb(0, 82, 217)");
  });

  it("每个阶段都有 SLA 基准线位置（不只是超时行才有）", () => {
    render(
      <MemoryRouter initialEntries={["/workbench/dashboard/opp-funnel"]}>
        <OppFunnelPanel />
      </MemoryRouter>,
    );
    STAGE_ORDER.forEach((stage) => {
      expect(screen.getByTestId("dwell-sla-marker-" + stage)).toBeInTheDocument();
    });
  });
});

describe("空态与几何约束", () => {
  it("未成交原因为空时渲染空态文案", () => {
    render(<LostReasonBars reasons={[]} />);
    expect(screen.getByTestId("lost-reason-empty")).toHaveTextContent("暂无可展示数据");
    expect(screen.queryByTestId("lost-reason-bars")).toBeNull();
  });

  it("有数据时不渲染空态", () => {
    render(<LostReasonBars reasons={DATASET_BY_STAFF.lostReasons} />);
    expect(screen.queryByTestId("lost-reason-empty")).toBeNull();
    expect(screen.getByTestId("lost-reason-bars")).toBeInTheDocument();
  });

  it("漏斗条与停留时长条都有非空宽度（不是 0 宽的隐形图）", () => {
    render(
      <MemoryRouter initialEntries={["/workbench/dashboard/opp-funnel"]}>
        <OppFunnelPanel />
      </MemoryRouter>,
    );
    STAGE_ORDER.forEach((stage) => {
      const funnelBar = screen.getByTestId("funnel-bar-" + stage) as HTMLElement;
      const dwellBar = screen.getByTestId("dwell-bar-" + stage) as HTMLElement;
      expect(parseFloat(funnelBar.style.width)).toBeGreaterThan(0);
      expect(parseFloat(dwellBar.style.width)).toBeGreaterThan(0);
    });
  });
});
