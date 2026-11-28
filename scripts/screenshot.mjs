/**
 * 用 Playwright 的 Chromium 真跑真截：三种拆分维度各一张、超 SLA 一张、总览一张，
 * 并把同一时刻从真实 DOM 读到的数值抓成 JSON，供 verify-shots.mjs 与 evidence-logs.mjs 复核。
 *
 * 前置：npm run build && npm run preview（默认 http://127.0.0.1:4196）
 * 用法：npm run shots
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const BASE_URL = process.env.BASE_URL ?? "http://127.0.0.1:4196";
const ROUTE = "/workbench/dashboard/opp-funnel";
const OUT_DIR = path.resolve("docs", "screenshots");
const DUMP = path.resolve("shots", "dom-evidence.json");

const viewport = { width: 1440, height: 1080 };

/** 证据里只保留相对路由；本机预览端口属运行环境，不进仓库与交付物。 */
const routeOf = (url) => {
  try {
    const parsed = new URL(url);
    return parsed.pathname + parsed.search;
  } catch {
    return url;
  }
};
const evidence = {
  panelRoute: ROUTE,
  viewport,
  deviceScaleFactor: 2,
  shots: [],
  dimensions: [],
  sla: null,
  navigation: null,
};

const browser = await chromium.launch();
await mkdir(OUT_DIR, { recursive: true });
await mkdir(path.dirname(DUMP), { recursive: true });

async function newPage() {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => consoleErrors.push(String(error)));
  return { page, consoleErrors };
}

/** 读当前维度下的关键数值：面板属性、每段数量、每段转化率、停留时长与超时标记。 */
async function readPanel(page) {
  return await page.evaluate(() => {
    const panel = document.querySelector('[data-testid="opp-funnel-panel"]');
    const rows = [...document.querySelectorAll('[data-testid^="funnel-row-"]')];
    const dwellRows = [...document.querySelectorAll('[data-testid^="dwell-row-"]')];
    return {
      dimension: panel?.getAttribute("data-dimension") ?? "",
      datasetLabel: panel?.getAttribute("data-dataset-label") ?? "",
      stageCount: Number(document.querySelector('[data-testid="funnel-bars"]')?.getAttribute("data-stage-count") ?? -1),
      title: document.querySelector("h1")?.textContent ?? "",
      northStarValue: document.querySelector('[data-testid="northstar-value"]')?.textContent ?? "",
      northStarDelta: document.querySelector('[data-testid="northstar-delta"]')?.textContent ?? "",
      sparkPoints: document.querySelectorAll('[data-testid="spark-point"]').length,
      stages: rows.map((row) => ({
        stage: row.getAttribute("data-stage"),
        count: row.getAttribute("data-count"),
        countText: row.querySelector('[data-testid^="funnel-count-"]')?.textContent ?? "",
        conversion: row.getAttribute("data-conversion"),
        conversionText: row.querySelector('[data-testid^="funnel-conversion-"]')?.textContent ?? "",
        targetUrl: row.getAttribute("data-target-url"),
      })),
      dwell: dwellRows.map((row) => {
        const stage = row.getAttribute("data-stage");
        const bar = row.querySelector('[data-testid="dwell-bar-' + stage + '"]');
        const label = row.querySelector('[data-testid="dwell-label-' + stage + '"]');
        const tag = row.querySelector('[data-testid="dwell-overdue-tag-' + stage + '"]');
        return {
          stage,
          overdue: row.getAttribute("data-overdue"),
          actualHours: row.getAttribute("data-actual-hours"),
          slaHours: row.getAttribute("data-sla-hours"),
          color: bar ? getComputedStyle(bar).backgroundColor : "",
          labelText: (label?.textContent ?? "").trim(),
          overdueTagText: (tag?.textContent ?? "").trim(),
          hasOverdueTag: tag !== null,
        };
      }),
      lostReasons: [...document.querySelectorAll('[data-testid^="lost-row-"]')].map((row) => ({
        reason: row.getAttribute("data-reason"),
        count: row.getAttribute("data-count"),
        rank: row.getAttribute("data-rank"),
      })),
      lostReasonCount: Number(document.querySelector('[data-testid="lost-reason-bars"]')?.getAttribute("data-reason-count") ?? -1),
    };
  });
}

async function shot(page, name, options = {}) {
  const file = path.join(OUT_DIR, name + ".png");
  await page.screenshot({ path: file, ...options });
  return "docs/screenshots/" + name + ".png";
}

// ---------- 1) 总览（员工维度全页） ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="opp-funnel-panel"]', { timeout: 20000 });
  await page.waitForTimeout(400);
  const file = await shot(page, "overview", { fullPage: true });
  const state = await readPanel(page);
  evidence.shots.push({ name: "overview", file, route: routeOf(page.url()), state, consoleErrors });
  console.log("SHOT overview dim=" + state.dimension + " stages=" + state.stageCount + " lost=" + state.lostReasonCount);
  await page.close();
}

// ---------- 2) AC1：三种拆分维度各一张 ----------
const DIMENSIONS = [
  { key: "staff", label: "员工", file: "ac1-by-staff" },
  { key: "demand", label: "需求类型", file: "ac1-by-demand-type" },
  { key: "source", label: "来源", file: "ac1-by-source" },
];

for (const dimension of DIMENSIONS) {
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE + "?dimension=" + dimension.key, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="opp-funnel-panel"]', { timeout: 20000 });
  await page.waitForTimeout(400);
  const file = await shot(page, dimension.file, { fullPage: true });
  const state = await readPanel(page);
  evidence.shots.push({ name: dimension.file, file, route: routeOf(page.url()), state, consoleErrors });
  evidence.dimensions.push({
    key: dimension.key,
    expectedLabel: dimension.label,
    file,
    route: routeOf(page.url()),
    dimension: state.dimension,
    datasetLabel: state.datasetLabel,
    title: state.title,
    firstStageCount: state.stages[0]?.count,
    firstStageCountText: state.stages[0]?.countText,
    firstConversionText: state.stages[0]?.conversionText,
    firstConversion: state.stages[0]?.conversion,
    stageCount: state.stageCount,
    lostReasonCount: state.lostReasonCount,
    consoleErrors,
  });
  console.log(
    "SHOT " + dimension.file + " dim=" + state.dimension + " lead=" + state.stages[0]?.count +
      " conv=" + state.stages[0]?.conversionText + " stages=" + state.stageCount,
  );
  await page.close();
}

// ---------- 3) AC2：超 SLA 既换色又有文字（裁停留时长卡片） ----------
{
  const { page, consoleErrors } = await newPage();
  await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
  await page.waitForSelector('[data-testid="card-dwell"]', { timeout: 20000 });
  await page.waitForTimeout(400);
  const card = await page.locator('[data-testid="card-dwell"]').boundingBox();
  const clip = card
    ? { x: Math.max(0, card.x - 8), y: Math.max(0, card.y - 8), width: Math.min(viewport.width, card.width + 16), height: card.height + 16 }
    : undefined;
  const file = await shot(page, "ac2-sla-over", clip ? { clip } : {});
  const state = await readPanel(page);
  evidence.shots.push({ name: "ac2-sla-over", file, route: routeOf(page.url()), clip, state, consoleErrors });
  const overdue = state.dwell.filter((row) => row.overdue === "true");
  const normal = state.dwell.filter((row) => row.overdue === "false");
  evidence.sla = {
    file,
    route: routeOf(page.url()),
    rows: state.dwell,
    overdueStages: overdue.map((row) => row.stage),
    normalStages: normal.map((row) => row.stage),
    overdueAllRed: overdue.every((row) => row.color === "rgb(213, 73, 65)"),
    overdueAllTagged: overdue.every((row) => row.overdueTagText === "超出时限"),
    normalNoneRed: normal.every((row) => row.color === "rgb(0, 82, 217)"),
    normalNoneTagged: normal.every((row) => !row.hasOverdueTag),
    consoleErrors,
  };
  console.log(
    "SHOT ac2-sla-over overdue=" + evidence.sla.overdueStages.join("|") +
      " normal=" + evidence.sla.normalStages.join("|") +
      " allRed=" + evidence.sla.overdueAllRed + " allTagged=" + evidence.sla.overdueAllTagged,
  );
  await page.close();
}

// ---------- 4) AC3：在真浏览器里点漏斗段，读地址栏 ----------
{
  const { page, consoleErrors } = await newPage();
  const clicks = [];
  for (const stage of ["lead", "qualified", "proposal", "negotiation", "won"]) {
    await page.goto(BASE_URL + ROUTE, { waitUntil: "networkidle" });
    await page.waitForSelector('[data-testid="funnel-row-' + stage + '"]', { timeout: 20000 });
    await page.click('[data-testid="funnel-row-' + stage + '"]');
    await page.waitForTimeout(250);
    const url = new URL(page.url());
    const board = await page.locator('[data-testid="board-stub"]').count();
    clicks.push({
      stage,
      expectedPath: "/opps/board",
      actualPath: url.pathname,
      stageParam: url.searchParams.get("stage"),
      dimensionParam: url.searchParams.get("dimension"),
      search: url.search,
      boardRendered: board === 1,
    });
  }
  // 末次点击后截一张看板落点图，作为「跳转到对应列」的视觉证据
  const file = await shot(page, "ac3-board-arrival");
  evidence.navigation = { file, clicks, consoleErrors };
  evidence.shots.push({ name: "ac3-board-arrival", file, route: routeOf(page.url()), state: { clicks }, consoleErrors });
  console.log("SHOT ac3-board-arrival clicks=" + clicks.map((click) => click.stage + ":" + click.stageParam).join(","));
  await page.close();
}

await browser.close();
await writeFile(DUMP, JSON.stringify(evidence, null, 2) + "\n", "utf8");
console.log("WROTE docs/screenshots（6 张 PNG）");
