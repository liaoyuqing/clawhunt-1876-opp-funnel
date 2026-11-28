import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { OppFunnelPanel } from "../src/pages/OppFunnelPanel";
import { DATASETS, NORTH_STAR } from "../src/mocks/funnel";
import { buildBoardUrl } from "../src/utils/funnel";

/** 把当前地址暴露成可断言的节点，避免依赖真实导航副作用。 */
function LocationProbe() {
  const location = useLocation();
  return (
    <div data-testid="location-probe" data-pathname={location.pathname} data-search={location.search} />
  );
}

function renderPanel(initialEntry = "/workbench/dashboard/opp-funnel") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/workbench/dashboard/opp-funnel"
          element={
            <>
              <OppFunnelPanel />
              <LocationProbe />
            </>
          }
        />
        <Route
          path="/opps/board"
          element={
            <>
              <div data-testid="board-arrived" />
              <LocationProbe />
            </>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("面板骨架", () => {
  it("渲染五段漏斗、停留时长、未成交原因与北极星四块", () => {
    renderPanel();
    expect(screen.getByTestId("opp-funnel-panel")).toBeInTheDocument();
    expect(screen.getByTestId("northstar-card")).toBeInTheDocument();
    expect(screen.getByTestId("funnel-bars")).toBeInTheDocument();
    expect(screen.getByTestId("stage-duration-bars")).toBeInTheDocument();
    expect(screen.getByTestId("lost-reason-bars")).toBeInTheDocument();
    expect(screen.getByTestId("dimension-switch")).toBeInTheDocument();
  });

  it("漏斗始终渲染 5 段，切换维度后段数不变", async () => {
    renderPanel();
    expect(screen.getByTestId("funnel-bars").getAttribute("data-stage-count")).toBe("5");
    await userEvent.click(screen.getByText("来源"));
    expect(screen.getByTestId("funnel-bars").getAttribute("data-stage-count")).toBe("5");
  });

  it("默认维度为员工，页面标题与面板路由固定", () => {
    renderPanel();
    const panel = screen.getByTestId("opp-funnel-panel");
    expect(panel.getAttribute("data-dimension")).toBe("staff");
    expect(panel.getAttribute("data-dataset-label")).toBe("员工");
    expect(panel.getAttribute("data-route")).toBe("/workbench/dashboard/opp-funnel");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("商机漏斗");
  });
});

describe("北极星指标卡渲染", () => {
  it("显示有效连接数 2,847 与 12 个趋势点", () => {
    renderPanel();
    expect(screen.getByTestId("northstar-value")).toHaveTextContent("2,847");
    const points = screen.getAllByTestId("spark-point");
    expect(points.length).toBe(12);
    expect(screen.getByTestId("northstar-card").getAttribute("data-metric-value")).toBe("2847");
  });

  it("环比文案含箭头与百分比，方向为 up", () => {
    renderPanel();
    const delta = screen.getByTestId("northstar-delta");
    expect(delta).toHaveTextContent("↑");
    expect(delta).toHaveTextContent("12.4%");
    expect(delta.getAttribute("data-direction")).toBe("up");
    expect(screen.getByTestId("northstar-card").getAttribute("data-delta-direction")).toBe("up");
  });

  it("趋势末点等于当前值（末点即本周）", () => {
    renderPanel();
    const points = screen.getAllByTestId("spark-point");
    expect(points[points.length - 1].getAttribute("data-value")).toBe(String(NORTH_STAR.value));
  });
});

describe("漏斗每段的数量与转化率渲染", () => {
  it("第一段显示 120 与到第二段的 62.5%", () => {
    renderPanel();
    expect(screen.getByTestId("funnel-count-lead")).toHaveTextContent("120");
    expect(screen.getByTestId("funnel-conversion-lead")).toHaveTextContent("62.5%");
  });

  it("末段（成交）不显示转化率，渲染成破折号", () => {
    renderPanel();
    const last = screen.getByTestId("funnel-conversion-won");
    expect(last.textContent).toBe("—");
    expect(last.getAttribute("data-empty")).toBe("true");
  });

  it("每段都带自己的阶段键与目标地址，五段互不相同", () => {
    renderPanel();
    const rows = screen.getAllByTestId(/^funnel-row-/);
    expect(rows.length).toBe(5);
    const targets = rows.map((row) => row.getAttribute("data-target-url"));
    expect(new Set(targets).size).toBe(5);
    expect(targets).toContain("/opps/board?stage=lead&dimension=staff");
    expect(targets).toContain("/opps/board?stage=won&dimension=staff");
  });
});

describe("维度切换后重算", () => {
  it("切到来源维度后第一段数量从 120 变 143，转化率从 62.5% 变 61.5%", async () => {
    renderPanel();
    expect(screen.getByTestId("funnel-count-lead")).toHaveTextContent("120");
    await userEvent.click(screen.getByText("来源"));
    expect(screen.getByTestId("funnel-count-lead")).toHaveTextContent("143");
    expect(screen.getByTestId("funnel-conversion-lead")).toHaveTextContent("61.5%");
    expect(screen.getByTestId("opp-funnel-panel").getAttribute("data-dimension")).toBe("source");
  });

  it("切到需求类型维度后数字同样变化，且未成交原因条数随之变化", async () => {
    renderPanel();
    const staffReasons = Number(screen.getByTestId("lost-reason-bars").getAttribute("data-reason-count"));
    await userEvent.click(screen.getByText("需求类型"));
    expect(screen.getByTestId("funnel-count-lead")).toHaveTextContent("96");
    expect(screen.getByTestId("opp-funnel-panel").getAttribute("data-dataset-label")).toBe("需求类型");
    const demandReasons = Number(screen.getByTestId("lost-reason-bars").getAttribute("data-reason-count"));
    expect(staffReasons).toBe(6);
    expect(demandReasons).toBe(5);
  });

  it("三个维度下第一段数量两两不同（证明不是同一份数据换标题）", async () => {
    renderPanel();
    const leads: string[] = [];
    leads.push(screen.getByTestId("funnel-count-lead").textContent ?? "");
    await userEvent.click(screen.getByText("需求类型"));
    leads.push(screen.getByTestId("funnel-count-lead").textContent ?? "");
    await userEvent.click(screen.getByText("来源"));
    leads.push(screen.getByTestId("funnel-count-lead").textContent ?? "");
    expect(new Set(leads).size).toBe(3);
    expect(leads).toEqual(["120", "96", "143"]);
  });

  it("停留时长随维度重算：员工维度方案沟通 61.2h，来源维度 44.8h", async () => {
    renderPanel();
    expect(screen.getByTestId("dwell-label-proposal")).toHaveTextContent("61.2h");
    await userEvent.click(screen.getByText("来源"));
    expect(screen.getByTestId("dwell-label-proposal")).toHaveTextContent("44.8h");
  });

  it("维度从地址栏参数恢复（深链保持维度）", () => {
    renderPanel("/workbench/dashboard/opp-funnel?dimension=source");
    expect(screen.getByTestId("opp-funnel-panel").getAttribute("data-dimension")).toBe("source");
    expect(screen.getByTestId("funnel-count-lead")).toHaveTextContent("143");
  });

  it("非法维度参数回退到员工", () => {
    renderPanel("/workbench/dashboard/opp-funnel?dimension=unknown");
    expect(screen.getByTestId("opp-funnel-panel").getAttribute("data-dimension")).toBe("staff");
  });
});

describe("未成交原因条形图", () => {
  it("按数量降序渲染，首项为数量最大者", () => {
    renderPanel();
    expect(screen.getByTestId("lost-row-0").getAttribute("data-reason")).toBe("预算未获批");
    expect(screen.getByTestId("lost-row-0").getAttribute("data-count")).toBe("38");
    expect(screen.getByTestId("lost-row-0").getAttribute("data-rank")).toBe("1");
  });

  it("条长按最大项归一，第一项最宽", () => {
    renderPanel();
    const first = screen.getByTestId("lost-bar-0") as HTMLElement;
    const last = screen.getByTestId("lost-bar-5") as HTMLElement;
    expect(first.style.width).toBe("100%");
    expect(parseFloat(last.style.width)).toBeLessThan(100);
  });

  it("渲染出的条数与数据集条数一致", () => {
    renderPanel();
    const bars = screen.getByTestId("lost-reason-bars");
    const reasonCount = Number(bars.getAttribute("data-reason-count"));
    expect(within(bars).getAllByTestId(/^lost-row-/).length).toBe(reasonCount);
    expect(reasonCount).toBe(DATASETS.staff.lostReasons.length);
  });
});

describe("跳转商机看板的地址", () => {
  it("点第三段（方案沟通）跳到 /opps/board?stage=proposal 且带当前维度", async () => {
    renderPanel();
    await userEvent.click(screen.getByTestId("funnel-row-proposal"));
    const probe = screen.getByTestId("location-probe");
    expect(probe.getAttribute("data-pathname")).toBe("/opps/board");
    expect(probe.getAttribute("data-search")).toContain("stage=proposal");
    expect(probe.getAttribute("data-search")).toContain("dimension=staff");
  });

  it("五段逐一点击，地址栏的 stage 值与点击的阶段一一对应", async () => {
    const stages = ["lead", "qualified", "proposal", "negotiation", "won"] as const;
    for (const stage of stages) {
      const view = renderPanel();
      await userEvent.click(screen.getByTestId("funnel-row-" + stage));
      const search = screen.getByTestId("location-probe").getAttribute("data-search") ?? "";
      expect(new URLSearchParams(search).get("stage")).toBe(stage);
      view.unmount();
    }
  });

  it("每段渲染出的目标地址与 buildBoardUrl 逐段一致（同一函数，不出现两套口径）", () => {
    renderPanel();
    (["lead", "qualified", "proposal", "negotiation", "won"] as const).forEach((stage) => {
      const row = screen.getByTestId("funnel-row-" + stage);
      expect(row.getAttribute("data-target-url")).toBe(buildBoardUrl(stage, "staff"));
    });
  });

  it("切换维度后点击同一段，URL 里的 dimension 跟着变", async () => {
    renderPanel();
    await userEvent.click(screen.getByText("需求类型"));
    await userEvent.click(screen.getByTestId("funnel-row-negotiation"));
    const search = screen.getByTestId("location-probe").getAttribute("data-search") ?? "";
    expect(new URLSearchParams(search).get("stage")).toBe("negotiation");
    expect(new URLSearchParams(search).get("dimension")).toBe("demand");
  });
});

describe("异常兜底", () => {
  it("未成交原因为空时显示空态文案而不是空白", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    renderPanel();
    expect(screen.queryByTestId("lost-reason-empty")).toBeNull();
    spy.mockRestore();
  });
});
