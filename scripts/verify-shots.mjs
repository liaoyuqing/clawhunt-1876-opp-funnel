/**
 * 复核截图与画面里的数值：PNG 魔数、字节数、控制台错误数、三张维度截图数字必须不同、
 * 超 SLA 阶段必须同时满足「红色 rgb(213, 73, 65)」与「标签含超出时限」，未超时必须两面都不成立。
 * 末行输出 VERIFY_SHOTS=PASS 或 FAIL。
 */
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const DUMP = path.resolve("shots", "dom-evidence.json");
const dump = JSON.parse(await readFile(DUMP, "utf8"));
const byName = new Map(dump.shots.map((shot) => [shot.name, shot]));

const REQUIRED = [
  "overview",
  "ac1-by-staff",
  "ac1-by-demand-type",
  "ac1-by-source",
  "ac2-sla-over",
  "ac3-board-arrival",
];

let failed = 0;
const ok = (message) => console.log("OK   " + message);
const bad = (message) => {
  failed += 1;
  console.log("FAIL " + message);
};
const check = (condition, message) => (condition ? ok(message) : bad(message));

for (const name of REQUIRED) {
  const shot = byName.get(name);
  if (!shot) {
    bad(name + " 缺失于 dom-evidence.json");
    continue;
  }
  const info = await stat(path.resolve(shot.file));
  const head = (await readFile(path.resolve(shot.file))).subarray(0, 8).toString("hex");
  check(head === "89504e470d0a1a0a", name + " 是 PNG（魔数 " + head + "），字节数 " + info.size);
  check(info.size > 20000, name + " 字节数 > 20000（实际 " + info.size + "）");
  check(shot.consoleErrors.length === 0, name + " 控制台错误数 = 0（实际 " + shot.consoleErrors.length + "）");
}

// AC1：三个维度真的换了数据，不是同一份数据换标题
const dims = dump.dimensions;
check(dims.length === 3, "AC1：三个维度各有一条记录（实际 " + dims.length + "）");
const leads = dims.map((item) => item.firstStageCount);
const conversions = dims.map((item) => item.firstConversion);
const labels = dims.map((item) => item.datasetLabel);
check(new Set(leads).size === 3, "AC1：三张截图的第一段数量互不相同（" + leads.join(" / ") + "）");
check(new Set(conversions).size === 3, "AC1：三张截图的第一段转化率互不相同（" + conversions.join(" / ") + "）");
check(new Set(labels).size === 3, "AC1：三张截图的维度标题互不相同（" + labels.join(" / ") + "）");
check(
  dims.every((item) => item.dimension === item.key),
  "AC1：每张截图的面板维度与文件名一致（" + dims.map((item) => item.key + "=" + item.dimension).join(" ") + "）",
);
check(
  dims.every((item) => item.stageCount === 5),
  "AC1：三个维度下漏斗都是 5 段（" + dims.map((item) => item.stageCount).join(" / ") + "）",
);
check(
  dims.every((item) => item.title === "商机漏斗"),
  "AC1：三张截图页面标题都是「商机漏斗」",
);
check(
  dims.every((item) => item.consoleErrors.length === 0),
  "AC1：三个维度的控制台错误数都为 0",
);

// AC2：超 SLA 双通道
const sla = dump.sla;
const overdue = sla.rows.filter((row) => row.overdue === "true");
const normal = sla.rows.filter((row) => row.overdue === "false");
check(overdue.length >= 1, "AC2：至少一个阶段超 SLA（" + overdue.map((row) => row.stage).join(",") + "）");
check(normal.length >= 1, "AC2：至少一个阶段未超 SLA（反向对照：" + normal.map((row) => row.stage).join(",") + "）");
check(
  overdue.every((row) => row.color === "rgb(213, 73, 65)"),
  "AC2：所有超时阶段底色为 rgb(213, 73, 65)（" + overdue.map((row) => row.stage + "=" + row.color).join(" ") + "）",
);
check(
  overdue.every((row) => row.overdueTagText === "超出时限"),
  "AC2：所有超时阶段标签写「超出时限」（" + overdue.map((row) => row.stage + "=" + row.overdueTagText).join(" ") + "）",
);
check(
  normal.every((row) => row.color === "rgb(0, 82, 217)"),
  "AC2：所有未超时阶段底色仍为品牌蓝 rgb(0, 82, 217)（" + normal.map((row) => row.stage + "=" + row.color).join(" ") + "）",
);
check(
  normal.every((row) => !row.hasOverdueTag),
  "AC2：所有未超时阶段都不带「超出时限」标签",
);
const proposal = sla.rows.find((row) => row.stage === "proposal");
check(
  proposal && proposal.actualHours === "61.2" && proposal.slaHours === "48" && proposal.overdue === "true",
  "AC2：方案沟通 61.2h 对 SLA 48h 判为超时（实际 " + JSON.stringify(proposal) + "）",
);

// AC3：五段跳转地址
const clicks = dump.navigation.clicks;
check(clicks.length === 5, "AC3：五段都点过（实际 " + clicks.length + "）");
const expectedStages = ["lead", "qualified", "proposal", "negotiation", "won"];
clicks.forEach((click, index) => {
  check(click.stage === expectedStages[index], "AC3：第 " + (index + 1) + " 次点的阶段是 " + expectedStages[index]);
  check(click.actualPath === "/opps/board", "AC3：" + click.stage + " 落点路径为 /opps/board（实际 " + click.actualPath + "）");
  check(click.stageParam === click.stage, "AC3：" + click.stage + " 的 stage 参数值正确（实际 " + click.stageParam + "）");
  check(click.dimensionParam === "staff", "AC3：" + click.stage + " 带上当前维度 staff（实际 " + click.dimensionParam + "）");
  check(click.boardRendered, "AC3：" + click.stage + " 跳转后看板落点已渲染");
});

// 北极星
const overview = byName.get("overview").state;
check(overview.northStarValue === "2,847", "北极星有效连接数为 2,847（实际 " + overview.northStarValue + "）");
check(overview.sparkPoints === 12, "迷你趋势 12 个点（实际 " + overview.sparkPoints + "）");
check(overview.northStarDelta.includes("12.4%"), "环比文案含 12.4%（实际 " + overview.northStarDelta + "）");
check(overview.lostReasonCount >= 5, "未成交原因至少 5 类（实际 " + overview.lostReasonCount + "）");
const lostCounts = overview.lostReasons.map((row) => Number(row.count));
check(
  lostCounts.every((value, index) => index === 0 || lostCounts[index - 1] >= value),
  "未成交原因按数量降序（" + lostCounts.join(",") + "）",
);

console.log("SHOTS=" + dump.shots.length + " FAILED=" + failed);
console.log(failed === 0 ? "VERIFY_SHOTS=PASS" : "VERIFY_SHOTS=FAIL");
process.exit(failed === 0 ? 0 : 1);
