import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { DimensionKey, StageKey } from "../types/funnel";
import { DEFAULT_DIMENSION, DIMENSION_ORDER, NORTH_STAR, getDataset } from "../mocks/funnel";
import { buildBoardUrl } from "../utils/funnel";
import { DimensionSwitch } from "../components/DimensionSwitch";
import { FunnelBars } from "../components/FunnelBars";
import { LostReasonBars } from "../components/LostReasonBars";
import { NorthStarCard } from "../components/NorthStarCard";
import { StageDurationBars } from "../components/StageDurationBars";
import { TopicCard } from "../components/TopicCard";

export const PANEL_ROUTE = "/workbench/dashboard/opp-funnel";

function readDimension(raw: string | null): DimensionKey {
  if (raw && (DIMENSION_ORDER as readonly string[]).includes(raw)) {
    return raw as DimensionKey;
  }
  return DEFAULT_DIMENSION;
}

/**
 * 商机漏斗面板。
 * 数据全部来自 src/mocks/funnel.ts 的三份维度数据集；接口按工单要求先用 mock，
 * 后续接 S2-WB 工作台框架时把 getDataset 换成请求即可，组件层不需要改。
 */
export function OppFunnelPanel() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const dimension = readDimension(searchParams.get("dimension"));

  const dataset = useMemo(() => getDataset(dimension), [dimension]);

  const handleDimensionChange = (next: DimensionKey) => {
    const params = new URLSearchParams(searchParams);
    params.set("dimension", next);
    setSearchParams(params, { replace: true });
  };

  const handleStageClick = (stage: StageKey) => {
    navigate(buildBoardUrl(stage, dimension));
  };

  return (
    <main
      className="opp-panel"
      data-testid="opp-funnel-panel"
      data-route={PANEL_ROUTE}
      data-dimension={dimension}
      data-dataset-label={dataset.label}
      data-stage-keys={Object.keys(dataset.stageCounts).join(",")}
    >
      <header className="opp-panel-head">
        <div>
          <h1 className="opp-panel-title">商机漏斗</h1>
          <p className="opp-panel-subtitle">
            有效连接数、五阶段转化与停留时长、未成交原因；点漏斗任一段进入商机看板对应列
          </p>
        </div>
        <DimensionSwitch value={dimension} onChange={handleDimensionChange} />
      </header>

      <NorthStarCard metric={NORTH_STAR} />

      <div className="opp-grid">
        <TopicCard
          title="五阶段漏斗"
          subtitle={"按「" + dataset.label + "」拆分，每段标注数量与到下一段的转化率"}
          extra={<span className="opp-hint">点击任一段查看看板对应列</span>}
          testId="card-funnel"
        >
          <FunnelBars stageCounts={dataset.stageCounts} dimension={dimension} onStageClick={handleStageClick} />
        </TopicCard>

        <TopicCard
          title="各阶段平均停留时长"
          subtitle="超过 SLA 的阶段底色转红并标注「超出时限」"
          testId="card-dwell"
        >
          <StageDurationBars dwell={dataset.dwell} />
        </TopicCard>
      </div>

      <TopicCard
        title="未成交原因"
        subtitle={"按「" + dataset.label + "」拆分，按商机数量降序"}
        testId="card-lost"
      >
        <LostReasonBars reasons={dataset.lostReasons} />
      </TopicCard>

      <footer className="opp-panel-foot" data-testid="panel-foot">
        数据为虚构演示数据，接口以 mock 先行；对接工作台数据服务后替换 src/mocks/funnel.ts 即可
      </footer>
    </main>
  );
}
