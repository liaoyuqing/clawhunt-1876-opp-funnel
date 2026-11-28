import { describe, expect, it } from "vitest";
import {
  BAR_COLOR_NORMAL,
  BAR_COLOR_OVERDUE,
  BOARD_PATH,
  OVERDUE_LABEL,
  STAGE_LABELS,
  STAGE_ORDER,
  buildBoardUrl,
  buildFunnelRows,
  calcConversion,
  calcDeltaPct,
  deltaDirection,
  formatCount,
  formatDelta,
  formatHours,
  formatPercent,
  isOverdue,
  nextStage,
  sortLostReasons,
  truncateTenth,
  widthPercent,
} from "../src/utils/funnel";
import type { StageKey } from "../src/types/funnel";

describe("buildBoardUrl：阶段参数逐值断言", () => {
  it("五个阶段各自生成带对应 stage 的地址", () => {
    expect(buildBoardUrl("lead")).toBe("/opps/board?stage=lead");
    expect(buildBoardUrl("qualified")).toBe("/opps/board?stage=qualified");
    expect(buildBoardUrl("proposal")).toBe("/opps/board?stage=proposal");
    expect(buildBoardUrl("negotiation")).toBe("/opps/board?stage=negotiation");
    expect(buildBoardUrl("won")).toBe("/opps/board?stage=won");
  });

  it("路径固定为商机看板，且只带一个查询参数", () => {
    const url = buildBoardUrl("proposal");
    expect(url.startsWith(BOARD_PATH + "?")).toBe(true);
    expect(url.split("?").length).toBe(2);
    expect(new URLSearchParams(url.split("?")[1]).getAll("stage")).toEqual(["proposal"]);
  });

  it("带维度时追加 dimension 参数且不覆盖 stage", () => {
    expect(buildBoardUrl("negotiation", "source")).toBe("/opps/board?stage=negotiation&dimension=source");
    const params = new URLSearchParams(buildBoardUrl("won", "demand").split("?")[1]);
    expect(params.get("stage")).toBe("won");
    expect(params.get("dimension")).toBe("demand");
  });

  it("阶段顺序覆盖五个枚举且不重复（防错位）", () => {
    const urls = STAGE_ORDER.map((stage) => buildBoardUrl(stage));
    expect(urls.length).toBe(5);
    expect(new Set(urls).size).toBe(5);
    STAGE_ORDER.forEach((stage, index) => {
      expect(urls[index]).toBe("/opps/board?stage=" + stage);
    });
  });

  it("URL 里的 stage 值与阶段枚举逐字一致，不是索引", () => {
    STAGE_ORDER.forEach((stage) => {
      const url = buildBoardUrl(stage);
      const value = new URLSearchParams(url.split("?")[1]).get("stage");
      expect(value).toBe(stage);
      expect(/^\d+$/.test(String(value))).toBe(false);
    });
  });
});

describe("calcConversion：正常 / 零分母 / 取整", () => {
  it("员工维度第一段到第二段为 62.5", () => {
    expect(calcConversion(120, 75)).toBe(62.5);
  });

  it("三份 mock 数据的第一段转化率与手算一致", () => {
    expect(calcConversion(120, 75)).toBe(62.5);
    expect(calcConversion(96, 54)).toBe(56.3);
    expect(calcConversion(143, 88)).toBe(61.5);
  });

  it("分母为 0 时返回 null 而不是 Infinity", () => {
    expect(calcConversion(0, 10)).toBeNull();
    expect(Number.isFinite(calcConversion(0, 10) as number)).toBe(false);
  });

  it("非有限输入返回 null", () => {
    expect(calcConversion(Number.NaN, 10)).toBeNull();
    expect(calcConversion(10, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("保留一位小数，向下与向上都按四舍五入", () => {
    expect(calcConversion(3, 1)).toBe(33.3);
    expect(calcConversion(3, 2)).toBe(66.7);
    expect(calcConversion(21, 12)).toBe(57.1);
    expect(calcConversion(48, 21)).toBe(43.8);
  });

  it("truncateTenth 为保守向下取整", () => {
    expect(truncateTenth(66.66)).toBe(66.6);
    expect(truncateTenth(57.19)).toBe(57.1);
    expect(truncateTenth(Number.NaN)).toBe(0);
  });
});

describe("formatPercent 与 formatHours", () => {
  it("null 渲染成破折号，其余固定一位小数", () => {
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(62.5)).toBe("62.5%");
    expect(formatPercent(100)).toBe("100.0%");
    expect(formatPercent(0)).toBe("0.0%");
  });

  it("停留时长固定一位小数并带 h", () => {
    expect(formatHours(61.2)).toBe("61.2h");
    expect(formatHours(9)).toBe("9.0h");
  });

  it("计数千分位", () => {
    expect(formatCount(2847)).toBe("2,847");
    expect(formatCount(120)).toBe("120");
  });
});

describe("isOverdue：边界口径", () => {
  it("严格大于 SLA 才算超时", () => {
    expect(isOverdue(61.2, 48)).toBe(true);
    expect(isOverdue(26.4, 24)).toBe(true);
  });

  it("恰好等于 SLA 不算超时", () => {
    expect(isOverdue(48, 48)).toBe(false);
    expect(isOverdue(24, 24)).toBe(false);
    expect(isOverdue(0, 0)).toBe(false);
  });

  it("小于 SLA 不算超时", () => {
    expect(isOverdue(3.2, 4)).toBe(false);
    expect(isOverdue(68.5, 72)).toBe(false);
  });

  it("超时色与正常色是不同常量，且超时有文字标签", () => {
    expect(BAR_COLOR_OVERDUE).toBe("#d54941");
    expect(BAR_COLOR_NORMAL).toBe("#0052d9");
    expect(BAR_COLOR_OVERDUE).not.toBe(BAR_COLOR_NORMAL);
    expect(OVERDUE_LABEL).toBe("超出时限");
  });
});

describe("宽度归一与环比", () => {
  it("widthPercent 按最大值归一且夹在 0-100", () => {
    expect(widthPercent(120, 120)).toBe(100);
    expect(widthPercent(75, 120)).toBe(62.5);
    expect(widthPercent(200, 120)).toBe(100);
    expect(widthPercent(0, 120)).toBe(0);
  });

  it("widthPercent 分母为 0 时返回 0 而不是 NaN", () => {
    expect(widthPercent(10, 0)).toBe(0);
    expect(Number.isNaN(widthPercent(10, 0))).toBe(false);
  });

  it("环比涨幅与方向", () => {
    expect(calcDeltaPct(2847, 2533)).toBe(12.4);
    expect(deltaDirection(12.4)).toBe("up");
    expect(deltaDirection(-3.1)).toBe("down");
    expect(deltaDirection(0)).toBe("flat");
    expect(deltaDirection(null)).toBe("flat");
  });

  it("环比为零显示持平而不是 0.0%", () => {
    const text = formatDelta(0, 12);
    expect(text).toContain("持平");
    expect(text).not.toContain("0.0%");
  });

  it("环比为正带向上的箭头与加号，为负带向下的箭头", () => {
    expect(formatDelta(12.4, 12)).toBe("较上 12 周 ↑ +12.4%");
    expect(formatDelta(-3.1, 12)).toBe("较上 12 周 ↓ -3.1%");
  });

  it("上期为 0 时环比返回 null 且文案为持平", () => {
    expect(calcDeltaPct(10, 0)).toBeNull();
    expect(formatDelta(calcDeltaPct(10, 0), 12)).toContain("持平");
  });
});

describe("漏斗行与阶段邻接", () => {
  it("buildFunnelRows 返回 5 行且阶段顺序固定", () => {
    const rows = buildFunnelRows({ lead: 120, qualified: 75, proposal: 48, negotiation: 21, won: 12 });
    expect(rows.length).toBe(5);
    expect(rows.map((row) => row.stage)).toEqual(["lead", "qualified", "proposal", "negotiation", "won"]);
  });

  it("末段没有到下一段的转化率，其余四段都有", () => {
    const rows = buildFunnelRows({ lead: 120, qualified: 75, proposal: 48, negotiation: 21, won: 12 });
    expect(rows[4].conversionToNext).toBeNull();
    expect(rows.slice(0, 4).every((row) => row.conversionToNext !== null)).toBe(true);
  });

  it("每段的转化率等于该段数量除以下一段数量", () => {
    const rows = buildFunnelRows({ lead: 120, qualified: 75, proposal: 48, negotiation: 21, won: 12 });
    expect(rows[0].conversionToNext).toBe(62.5);
    expect(rows[1].conversionToNext).toBe(64);
    expect(rows[2].conversionToNext).toBe(43.8);
    expect(rows[3].conversionToNext).toBe(57.1);
  });

  it("第一段的条最长（宽度 100）", () => {
    const rows = buildFunnelRows({ lead: 120, qualified: 75, proposal: 48, negotiation: 21, won: 12 });
    expect(rows[0].widthPct).toBe(100);
    expect(rows[4].widthPct).toBe(10);
  });

  it("nextStage 覆盖五段，末段为 null", () => {
    expect(nextStage("lead")).toBe("qualified");
    expect(nextStage("qualified")).toBe("proposal");
    expect(nextStage("proposal")).toBe("negotiation");
    expect(nextStage("negotiation")).toBe("won");
    expect(nextStage("won")).toBeNull();
  });

  it("阶段中文名与枚举一一对应", () => {
    const labels = STAGE_ORDER.map((stage) => STAGE_LABELS[stage]);
    expect(labels).toEqual(["线索", "需求确认", "方案沟通", "商务谈判", "成交"]);
  });
});

describe("未成交原因排序", () => {
  it("按数量降序", () => {
    const sorted = sortLostReasons([
      { reason: "甲", count: 3 },
      { reason: "乙", count: 9 },
      { reason: "丙", count: 6 },
    ]);
    expect(sorted.map((row) => row.reason)).toEqual(["乙", "丙", "甲"]);
  });

  it("数量相同时保持原顺序（稳定）", () => {
    const sorted = sortLostReasons([
      { reason: "甲", count: 5 },
      { reason: "乙", count: 5 },
      { reason: "丙", count: 1 },
    ]);
    expect(sorted.map((row) => row.reason)).toEqual(["甲", "乙", "丙"]);
  });

  it("不修改入参数组", () => {
    const input = [
      { reason: "甲", count: 1 },
      { reason: "乙", count: 4 },
    ];
    sortLostReasons(input);
    expect(input[0].reason).toBe("甲");
  });
});

describe("阶段键类型一致性", () => {
  it("STAGE_ORDER 的元素都在 StageKey 联合里", () => {
    const allowed: StageKey[] = ["lead", "qualified", "proposal", "negotiation", "won"];
    expect([...STAGE_ORDER].sort()).toEqual([...allowed].sort());
  });
});
