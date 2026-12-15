import { useEffect, useRef } from "react";
import * as echarts from "echarts/core";
import { BarChart, LineChart, ScatterChart } from "echarts/charts";
import {
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  ToolboxComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
echarts.use([
  BarChart,
  LineChart,
  ScatterChart,
  TooltipComponent,
  GridComponent,
  DataZoomComponent,
  ToolboxComponent,
  CanvasRenderer,
]);
export function Chart({
  option,
  label,
  onPick,
}: {
  option: echarts.EChartsCoreOption;
  label: string;
  onPick?: (name: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const instance = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    const el = ref.current!,
      chart = echarts.init(el);
    instance.current = chart;
    chart.on("click", (p) => onPick?.(p.name));
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(el);
    return () => {
      observer.disconnect();
      chart.dispose();
      instance.current = null;
    };
  }, [onPick]);
  useEffect(() => {
    instance.current?.setOption(
      {
        animation: !matchMedia("(prefers-reduced-motion: reduce)").matches,
        color: [
          "#5b37e7",
          "#00ae70",
          "#e59636",
          "#ce4f98",
          "#42a9df",
          "#8385c5",
        ],
        grid: { left: 66, right: 25, bottom: 44, top: 45 },
        tooltip: { renderMode: "richText", confine: true },
        toolbox: {
          feature: { saveAsImage: { title: "Save chart", name: label } },
        },
        ...option,
      },
      { replaceMerge: ["series"] },
    );
  }, [option, label, onPick]);
  return <div className="chart" ref={ref} role="img" aria-label={label} />;
}
export function Plot({
  names,
  values,
  label,
  bars = false,
  base,
}: {
  names: string[];
  values: number[];
  label: string;
  bars?: boolean;
  base?: number;
}) {
  return (
    <Chart
      label={label}
      option={{
        xAxis: {
          type: "category",
          data: names,
          axisLabel: { hideOverlap: true },
        },
        yAxis: {
          type: "value",
          splitLine: { lineStyle: { color: "#eef0f7" } },
        },
        tooltip: { trigger: "axis", renderMode: "richText" },
        series: [
          {
            name: label,
            type: bars ? "bar" : "line",
            areaStyle: { opacity: 0.08 },
            showSymbol: values.length < 20,
            data: values,
            itemStyle: { borderRadius: [6, 6, 0, 0] },
          },
          ...(base != null
            ? [
                {
                  name: "Baseline",
                  type: "line",
                  data: values.map(() => base),
                  showSymbol: false,
                  lineStyle: { type: "dashed" },
                },
              ]
            : []),
        ],
      }}
    />
  );
}
