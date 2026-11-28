interface SparklineProps {
  /** 至少两个点；点数即周边数。 */
  points: number[];
  width?: number;
  height?: number;
}

/**
 * 12 周迷你趋势：纯 inline SVG 折线 + 端点圆点，不引任何图表库。
 * 每个点都带 data-testid="spark-point"，测试与截图脚本据此数点数。
 */
export function Sparkline({ points, width = 168, height = 44 }: SparklineProps) {
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = max - min || 1;
  const stepX = points.length > 1 ? width / (points.length - 1) : width;
  const ratio = (value: number) => height - ((value - min) / span) * (height - 6) - 3;

  const coordinates = points.map((value, index) => ({
    x: Math.round(index * stepX * 100) / 100,
    y: Math.round(ratio(value) * 100) / 100,
  }));
  const polyline = coordinates.map((point) => point.x + "," + point.y).join(" ");
  const areaPath =
    "M " +
    coordinates.map((point) => point.x + " " + point.y).join(" L ") +
    " L " +
    width +
    " " +
    height +
    " L 0 " +
    height +
    " Z";
  const last = coordinates[coordinates.length - 1];

  return (
    <svg
      data-testid="sparkline"
      data-point-count={points.length}
      className="opp-sparkline"
      width={width}
      height={height}
      viewBox={"0 0 " + width + " " + height}
      role="img"
      aria-label={"最近 " + points.length + " 周趋势"}
    >
      <path d={areaPath} fill="rgba(0, 82, 217, 0.10)" stroke="none" />
      <polyline
        points={polyline}
        fill="none"
        stroke="#0052d9"
        strokeWidth={2}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {coordinates.map((point, index) => (
        <circle
          key={index}
          data-testid="spark-point"
          data-value={points[index]}
          cx={point.x}
          cy={point.y}
          r={index === coordinates.length - 1 ? 3 : 1.8}
          fill={index === coordinates.length - 1 ? "#0052d9" : "#7ba7ef"}
        />
      ))}
      {last ? (
        <title>
          {"最近 " + points.length + " 周：最低 " + min + "，最高 " + max + "，最新 " + points[points.length - 1]}
        </title>
      ) : null}
    </svg>
  );
}
