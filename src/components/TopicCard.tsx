import type { ReactNode } from "react";

interface TopicCardProps {
  title: string;
  subtitle?: string;
  /** 右上角补充信息，如数据口径或单位。 */
  extra?: ReactNode;
  testId?: string;
  children: ReactNode;
}

/** 面板内的统一卡片外壳：标题、口径说明、内容区。 */
export function TopicCard({ title, subtitle, extra, testId, children }: TopicCardProps) {
  return (
    <section className="opp-card" data-testid={testId ?? "topic-card"}>
      <header className="opp-card-head">
        <div>
          <h2 className="opp-card-title">{title}</h2>
          {subtitle ? <p className="opp-card-subtitle">{subtitle}</p> : null}
        </div>
        {extra ? <div className="opp-card-extra">{extra}</div> : null}
      </header>
      <div className="opp-card-body">{children}</div>
    </section>
  );
}
