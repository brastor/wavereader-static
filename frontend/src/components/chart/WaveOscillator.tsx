"use client";

import { useEffect, useRef, useCallback } from "react";
import { WaveOscillatorData } from "@/lib/api";
import type { VisibleRange } from "./TradingChart";
import { useLang } from "@/contexts/LanguageContext";

interface Props {
  data: WaveOscillatorData;
  visibleRange?: VisibleRange | null;
}

const COLORS = {
  slow: { line: "#3b82f6", fill: "rgba(59,130,246,0.08)", width: 3 },
  mid:  { line: "#8b5cf6", fill: "rgba(139,92,246,0.06)", width: 2 },
  fast: { line: "#06b6d4", fill: "rgba(6,182,212,0.05)", width: 1.5 },
};

const KEYS = ["slow", "mid", "fast"] as const;

export default function WaveOscillator({ data, visibleRange }: Props) {
  const { ta } = useLang();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const labels = {
    slow: data.slow_label,
    mid: data.mid_label,
    fast: data.fast_label,
  };

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container || data.points.length < 2) return;

    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = 220;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);

    const pad = { top: 10, right: 50, bottom: 30, left: 10 };
    const cw = width - pad.left - pad.right;
    const ch = height - pad.top - pad.bottom;
    const midY = pad.top + ch / 2;

    ctx.clearRect(0, 0, width, height);

    // Background gradient zones
    const bullGrad = ctx.createLinearGradient(0, pad.top, 0, midY);
    bullGrad.addColorStop(0, "rgba(34,197,94,0.06)");
    bullGrad.addColorStop(1, "rgba(34,197,94,0)");
    ctx.fillStyle = bullGrad;
    ctx.fillRect(pad.left, pad.top, cw, ch / 2);

    const bearGrad = ctx.createLinearGradient(0, midY, 0, pad.top + ch);
    bearGrad.addColorStop(0, "rgba(239,68,68,0)");
    bearGrad.addColorStop(1, "rgba(239,68,68,0.06)");
    ctx.fillStyle = bearGrad;
    ctx.fillRect(pad.left, midY, cw, ch / 2);

    // Zero line
    ctx.strokeStyle = "#374151";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pad.left, midY);
    ctx.lineTo(pad.left + cw, midY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Y-axis labels
    ctx.fillStyle = "#6b7280";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "left";
    const labelX = pad.left + cw + 6;
    ctx.fillText("+1.0", labelX, pad.top + 10);
    ctx.fillText("0", labelX, midY + 3);
    ctx.fillText("-1.0", labelX, pad.top + ch - 2);

    ctx.fillStyle = "rgba(34,197,94,0.4)";
    ctx.font = "9px sans-serif";
    ctx.fillText("Bull", labelX, pad.top + ch / 4);
    ctx.fillStyle = "rgba(239,68,68,0.4)";
    ctx.fillText("Bear", labelX, pad.top + ch * 3 / 4);

    // Guide lines at +0.5 and -0.5
    ctx.strokeStyle = "#1f293780";
    ctx.lineWidth = 0.5;
    ctx.setLineDash([2, 4]);
    for (const v of [0.5, -0.5]) {
      const y = midY - v * (ch / 2);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(pad.left + cw, y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Filter points by visible range from TradingChart
    const allPts = data.points;
    let pts = allPts;
    if (visibleRange) {
      const fromDate = visibleRange.from;
      const toDate = visibleRange.to;
      pts = allPts.filter((p) => {
        const d = p.time.split("T")[0];
        return d >= fromDate && d <= toDate;
      });
      if (pts.length < 2) pts = allPts;
    }

    const xStep = cw / (pts.length - 1);
    const getX = (i: number) => pad.left + i * xStep;
    const getY = (score: number) => midY - score * (ch / 2);

    // Draw each wave
    for (const key of KEYS) {
      const c = COLORS[key];
      const values = pts.map((p) => p[key]);

      // Fill
      ctx.beginPath();
      ctx.moveTo(getX(0), midY);
      for (let i = 0; i < values.length; i++) {
        const v = values[i] ?? 0;
        if (i === 0) {
          ctx.lineTo(getX(0), getY(v));
        } else {
          const prevX = getX(i - 1);
          const currX = getX(i);
          const cpX = (prevX + currX) / 2;
          const prevV = values[i - 1] ?? 0;
          ctx.bezierCurveTo(cpX, getY(prevV), cpX, getY(v), currX, getY(v));
        }
      }
      ctx.lineTo(getX(values.length - 1), midY);
      ctx.closePath();
      ctx.fillStyle = c.fill;
      ctx.fill();

      // Line
      ctx.beginPath();
      for (let i = 0; i < values.length; i++) {
        const v = values[i] ?? 0;
        if (i === 0) {
          ctx.moveTo(getX(0), getY(v));
        } else {
          const prevX = getX(i - 1);
          const currX = getX(i);
          const cpX = (prevX + currX) / 2;
          const prevV = values[i - 1] ?? 0;
          ctx.bezierCurveTo(cpX, getY(prevV), cpX, getY(v), currX, getY(v));
        }
      }
      ctx.strokeStyle = c.line;
      ctx.lineWidth = c.width;
      ctx.stroke();
    }

    // Time axis labels
    ctx.fillStyle = "#6b7280";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "center";
    const labelCount = Math.min(6, pts.length);
    const step = Math.floor((pts.length - 1) / (labelCount - 1));
    for (let i = 0; i < labelCount; i++) {
      const idx = Math.min(i * step, pts.length - 1);
      const date = pts[idx].time.slice(5);
      ctx.fillText(date, getX(idx), height - 8);
    }
  }, [data, visibleRange]);

  // draw 호출 — data/visibleRange 변화 시
  useEffect(() => { draw(); }, [draw]);

  // resize 리스너 — 마운트 시 1회만 등록 (draw ref로 최신 draw 참조)
  const drawRef = useRef(draw);
  drawRef.current = draw;
  useEffect(() => {
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => drawRef.current(), 150);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  return (
    <div className="rounded-xl border border-gray-200 bg-white dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2 dark:border-gray-800">
        <span className="text-xs font-medium text-gray-500">{ta("oscillator_title")}</span>
        <div className="flex items-center gap-3">
          {KEYS.map((key) => (
            <div key={key} className="flex items-center gap-1">
              <span
                className="inline-block w-4 rounded"
                style={{ backgroundColor: COLORS[key].line, height: COLORS[key].width }}
              />
              <span className="text-[10px] text-gray-400">{labels[key]}</span>
            </div>
          ))}
        </div>
      </div>

      <div ref={containerRef} className="w-full px-1">
        <canvas ref={canvasRef} />
      </div>

      <div className="border-t border-gray-200 px-4 py-1.5 dark:border-gray-800">
        <div className="flex items-center justify-between text-[10px] text-gray-400">
          <span>{data.ticker} · {data.timeframe} {ta("oscillator_wave")}</span>
          <span>{data.points.length} bars</span>
        </div>
      </div>
    </div>
  );
}
