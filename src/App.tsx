import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { OppFunnelPanel, PANEL_ROUTE } from "./pages/OppFunnelPanel";

/** 商机看板落点：本单只交付漏斗面板，看板页属于另一工单，这里仅承接跳转参数。 */
export const BOARD_ROUTE = "/opps/board";

function BoardPlaceholder() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  return (
    <main className="opp-board-stub" data-testid="board-stub" data-stage={params.get("stage") ?? ""}>
      <h1 className="opp-panel-title">商机看板</h1>
      <p data-testid="board-stub-stage">{"当前阶段列：" + (params.get("stage") ?? "全部")}</p>
      <p data-testid="board-stub-search">{location.search}</p>
      <a href={PANEL_ROUTE} data-testid="board-back">
        返回漏斗面板
      </a>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path={PANEL_ROUTE} element={<OppFunnelPanel />} />
      <Route path={BOARD_ROUTE} element={<BoardPlaceholder />} />
      <Route path="*" element={<Navigate to={PANEL_ROUTE} replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
