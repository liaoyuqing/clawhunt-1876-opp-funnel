import { describe, expect, it } from "vitest";
import {
  DATASETS,
  DATASET_BY_DEMAND,
  DATASET_BY_SOURCE,
  DATASET_BY_STAFF,
  DEFAULT_DIMENSION,
  DIMENSION_ORDER,
  NORTH_STAR,
  getDataset,
} from "../src/mocks/funnel";
import { STAGE_ORDER, buildFunnelRows, calcConversion, isOverdue, sortLostReasons } from "../src/utils/funnel";

describe("三份维度数据集的结构完整性", () => {
  it("每个维度都恰好 5 个阶段，且键集合一致", () => {
    DIMENSION_ORDER.forEach((key) => {
      const dataset = DATASETS[key];
      expect(Object.keys(dataset.stageCounts).sort()).toEqual([...STAGE_ORDER].sort());
      expect(Object.keys(dataset.dwell).sort()).toEqual([...STAGE_ORDER].sort());
    });
  });

  it("每个维度都至少 5 类未成交原因，且已按数量降序", () => {
    DIMENSION_ORDER.forEach((key) => {
      const reasons = DATASETS[key].lostReasons;
      expect(reasons.length).toBeGreaterThanOrEqual(5);
      const counts = reasons.map((row) => row.count);
      expect(counts).toEqual([...counts].sort((left, right) => right - left));
    });
  });

  it("三个维度推荐顺序为员工 / 需求类型 / 来源，默认为员工", () => {
    expect(DIMENSION_ORDER).toEqual(["staff", "demand", "source"]);
    expect(DEFAULT_DIMENSION).toBe("staff");
    expect(getDataset("demand")).toBe(DATASET_BY_DEMAND);
    expect(getDataset("source")).toBe(DATASET_BY_SOURCE);
    expect(getDataset("staff")).toBe(DATASET_BY_STAFF);
  });
});

describe("三份维度数据的第一段数量与手算转化率", () => {
  it("员工维度：线索 120，第一段转化率 62.5%", () => {
    expect(DATASET_BY_STAFF.stageCounts.lead).toBe(120);
    expect(calcConversion(DATASET_BY_STAFF.stageCounts.lead, DATASET_BY_STAFF.stageCounts.qualified)).toBe(62.5);
  });

  it("需求类型维度：线索 96，第一段转化率 56.3%", () => {
    expect(DATASET_BY_DEMAND.stageCounts.lead).toBe(96);
    expect(calcConversion(DATASET_BY_DEMAND.stageCounts.lead, DATASET_BY_DEMAND.stageCounts.qualified)).toBe(56.3);
  });

  it("来源维度：线索 143，第一段转化率 61.5%", () => {
    expect(DATASET_BY_SOURCE.stageCounts.lead).toBe(143);
    expect(calcConversion(DATASET_BY_SOURCE.stageCounts.lead, DATASET_BY_SOURCE.stageCounts.qualified)).toBe(61.5);
  });

  it("三个维度的第一段数量互不相同（证明确实换了一份数据）", () => {
    const leads = DIMENSION_ORDER.map((key) => DATASETS[key].stageCounts.lead);
    expect(new Set(leads).size).toBe(3);
    expect(leads).toEqual([120, 96, 143]);
  });

  it("四个转化率在手算值上逐条对齐（员工维度）", () => {
    const counts = DATASET_BY_STAFF.stageCounts;
    expect(calcConversion(counts.lead, counts.qualified)).toBe(62.5);
    expect(calcConversion(counts.qualified, counts.proposal)).toBe(64);
    expect(calcConversion(counts.proposal, counts.negotiation)).toBe(43.8);
    expect(calcConversion(counts.negotiation, counts.won)).toBe(57.1);
  });

  it("漏斗逐段数量单调不增（漏斗形状成立）", () => {
    DIMENSION_ORDER.forEach((key) => {
      const rows = buildFunnelRows(DATASETS[key].stageCounts);
      for (let index = 1; index < rows.length; index += 1) {
        expect(rows[index].count).toBeLessThanOrEqual(rows[index - 1].count);
      }
    });
  });
});

describe("SLA 超时阶段在 mock 里的分布", () => {
  it("员工维度超时阶段为需求确认与方案沟通两段", () => {
    const overdue = STAGE_ORDER.filter((stage) => {
      const record = DATASET_BY_STAFF.dwell[stage];
      return isOverdue(record.actualHours, record.slaHours);
    });
    expect(overdue).toEqual(["qualified", "proposal"]);
  });

  it("需求类型维度超时阶段为方案沟通、商务谈判、成交三段", () => {
    const overdue = STAGE_ORDER.filter((stage) => {
      const record = DATASET_BY_DEMAND.dwell[stage];
      return isOverdue(record.actualHours, record.slaHours);
    });
    expect(overdue).toEqual(["proposal", "negotiation", "won"]);
  });

  it("来源维度超时阶段为线索与商务谈判两段（同维度内仍有反向对照）", () => {
    const overdue = STAGE_ORDER.filter((stage) => {
      const record = DATASET_BY_SOURCE.dwell[stage];
      return isOverdue(record.actualHours, record.slaHours);
    });
    expect(overdue).toEqual(["lead", "negotiation"]);
  });

  it("每个维度都至少有一个超时阶段与一个未超时阶段（正反两面都能验证）", () => {
    DIMENSION_ORDER.forEach((key) => {
      const flags = STAGE_ORDER.map((stage) => {
        const record = DATASETS[key].dwell[stage];
        return isOverdue(record.actualHours, record.slaHours);
      });
      expect(flags.some(Boolean)).toBe(true);
      expect(flags.some((flag) => flag === false)).toBe(true);
    });
  });
});

describe("北极星指标", () => {
  it("有效连接数为 2847，趋势恰 12 个点且末点等于当前值", () => {
    expect(NORTH_STAR.label).toBe("有效连接数");
    expect(NORTH_STAR.value).toBe(2847);
    expect(NORTH_STAR.trend.length).toBe(12);
    expect(NORTH_STAR.trend[NORTH_STAR.trend.length - 1]).toBe(NORTH_STAR.value);
  });

  it("环比对上期为 +12.4%", () => {
    const delta = Math.round(((NORTH_STAR.value - NORTH_STAR.previousValue) / NORTH_STAR.previousValue) * 1000) / 10;
    expect(delta).toBe(12.4);
  });

  it("未成交原因总数与维度对应（来源维度最大）", () => {
    const totals = DIMENSION_ORDER.map((key) =>
      DATASETS[key].lostReasons.reduce((acc, row) => acc + row.count, 0),
    );
    expect(totals).toEqual([107, 83, 128]);
    expect(Math.max(...totals)).toBe(128);
  });

  it("sortLostReasons 对真实 mock 数据是幂等的", () => {
    DIMENSION_ORDER.forEach((key) => {
      const reasons = DATASETS[key].lostReasons;
      expect(sortLostReasons(reasons)).toEqual(reasons);
    });
  });
});
