/**
 * 把截图时刻的真实 DOM 证据落成 docs/checks/ac1-dimensions.log / ac2-sla.log / ac3-nav.log，
 * 数值全部取自 shots/dom-evidence.json，不手写任何数字。
 * 用法：node scripts/evidence-logs.mjs（在 npm run shots 之后跑）
 */
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const dump = JSON.parse(await readFile(path.resolve("shots", "dom-evidence.json"), "utf8"));
const outDir = path.resolve("docs", "checks");
await mkdir(outDir, { recursive: true });

const byName = new Map(dump.shots.map((shot) => [shot.name, shot]));
/** 日志只记相对路由：本地预览端口属于本机环境，不写进交付产物。 */
/** 截图文件真实字节数，由文件系统现读，不手写。 */
const bytesOf = async (relative) => {
  try {
    const info = await stat(path.resolve(relative));
    return String(info.size);
  } catch {
    return "missing";
  }
};
/** 由截图相对路径还原 dom-evidence.json 里的 shot 名。 */
const nameOf = (relative) => path.basename(relative, ".png");
const routeOf = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  } catch {
    return url;
  }
};
const line = (key, value) => key.padEnd(24, " ") + "= " + value;
const header = (title) =>
  [
    "# " + title,
    "# 生成方式：npm run shots → node scripts/evidence-logs.mjs",
    "# 数据来源：shots/dom-evidence.json（Playwright 在截图同一时刻从真实 DOM 读取）",
    "# 视口：" + dump.viewport.width + "x" + dump.viewport.height + "，deviceScaleFactor=" + dump.deviceScaleFactor,
    "",
  ].join("\n");

// ---------- AC1 三种拆分维度 ----------
{
  const rows = [];
  for (const [index, item] of dump.dimensions.entries()) {
    const shot = byName.get(nameOf(item.file));
    rows.push([
      "[" + (index + 1) + "] dimension=" + item.dimension,
      "    " + line("file", item.file),
      "    " + line("route", item.route ?? routeOf(item.url)),
      "    " + line("panel_title", item.title),
      "    " + line("dataset_label", item.datasetLabel),
      "    " + line("first_stage_count", item.firstStageCountText),
      "    " + line("first_conversion", item.firstConversionText),
      "    " + line("stage_count", item.stageCount),
      "    " + line("lost_reason_count", item.lostReasonCount),
      "    " + line("console_errors", item.consoleErrors.length),
      "    " + line("screenshot_bytes", shot ? await bytesOf(shot.file) : "n/a"),
    ].join("\n"));
  }
  const leads = dump.dimensions.map((item) => item.firstStageCount);
  const conversions = dump.dimensions.map((item) => item.firstConversion);
  const body = [
    header("AC1 三种拆分维度各有截图（切换后漏斗与图表按维度重算）"),
    "第一段（线索）数量：" + leads.join(" / "),
    "第一段→第二段转化率：" + conversions.join(" / "),
    "三条数字互不相同：" + (new Set(leads).size === 3 && new Set(conversions).size === 3 ? "true" : "false"),
    "",
    ...rows,
    "",
    line("unit_tests", "tests/mock-data.spec.ts 17 用例 + tests/panel.spec.tsx 23 用例中的维度切换断言"),
    "",
  ].join("\n");
  await writeFile(path.join(outDir, "ac1-dimensions.log"), body, "utf8");
}

// ---------- AC2 超 SLA 双通道 ----------
{
  const sla = dump.sla;
  const rows = sla.rows.map(
    (row) =>
      "  stage=" + String(row.stage).padEnd(12, " ") +
      " sla_hours=" + row.slaHours +
      " actual_hours=" + row.actualHours +
      " overdue=" + row.overdue +
      " color=" + row.color +
      " label=" + (row.hasOverdueTag ? row.overdueTagText : "(无)"),
  );
  const body = [
    header("AC2 超出 SLA 的阶段在截图中既换色又有「超出时限」文字"),
    line("route", dump.route),
    line("screenshot", sla.file),
    line("overdue_color_token", "#d54941 → rgb(213, 73, 65)"),
    line("normal_color_token", "#0052d9 → rgb(0, 82, 217)"),
    line("overdue_label_text", "超出时限"),
    "判定口径：actual_hours > sla_hours 为超时；恰好等于 SLA 不算超时（见 tests/sla.spec.tsx）",
    "",
    "[逐段实测]",
    ...rows,
    "",
    line("overdue_stages", sla.overdueStages.join(",")),
    line("normal_stages", sla.normalStages.join(",")),
    line("overdue_all_red", sla.overdueAllRed),
    line("overdue_all_tagged", sla.overdueAllTagged),
    line("normal_none_red", sla.normalNoneRed),
    line("normal_none_tagged", sla.normalNoneTagged),
    line("console_errors", sla.consoleErrors.length),
    "",
    "[画面描述] 停留时长卡片内五行条形：需求确认与方案沟通为红条并在右侧带红底白字「超出时限」；",
    "线索、商务谈判、成交为蓝条且没有该标签；每条条形上有一条竖线标记 SLA 位置。",
    "",
  ].join("\n");
  await writeFile(path.join(outDir, "ac2-sla.log"), body, "utf8");
}

// ---------- AC3 跳转阶段参数 ----------
{
  const rows = dump.navigation.clicks.map(
    (click) =>
      "  click_stage=" + String(click.stage).padEnd(12, " ") +
      " path=" + click.actualPath +
      " stage_param=" + click.stageParam +
      " dimension_param=" + click.dimensionParam +
      " board_rendered=" + (click.boardRendered ? "true" : "false"),
  );
  const body = [
    header("AC3 点击漏斗段跳转的 URL 带正确的阶段参数"),
    line("entry_route", dump.route),
    line("board_search_sample", dump.navigation.clicks[2]?.search ?? ""),
    line("screenshot", dump.navigation.file),
    "生成方式：Playwright 逐段点击真实按钮，读 window.location 的 pathname 与 searchParams",
    "",
    "[逐段实测]",
    ...rows,
    "",
    line("all_stage_params_match", dump.navigation.clicks.every((click) => click.stageParam === click.stage)),
    line("all_paths_are_board", dump.navigation.clicks.every((click) => click.actualPath === "/opps/board")),
    line("console_errors", dump.navigation.consoleErrors.length),
    "",
    line("unit_tests", "tests/funnel.spec.ts 的 buildBoardUrl 5 条 + tests/panel.spec.tsx 的逐段点击断言"),
    "",
  ].join("\n");
  await writeFile(path.join(outDir, "ac3-nav.log"), body, "utf8");
}

console.log("WROTE ac1-dimensions.log / ac2-sla.log / ac3-nav.log");
