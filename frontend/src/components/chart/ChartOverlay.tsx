"use client";

interface MarkerData {
  time: string;
  type: "entry" | "exit" | "warning" | "opportunity";
  label: string;
  color?: string;
}

interface Props {
  markers: MarkerData[];
}

const MARKER_ICONS: Record<string, string> = {
  entry: "▲",
  exit: "▼",
  warning: "⚠",
  opportunity: "★",
};

const MARKER_COLORS: Record<string, string> = {
  entry: "text-green-500",
  exit: "text-red-500",
  warning: "text-yellow-500",
  opportunity: "text-blue-500",
};

export default function ChartOverlay({ markers }: Props) {
  if (markers.length === 0) return null;

  return (
    <div className="mt-2 rounded-lg bg-gray-50 p-3 dark:bg-gray-800">
      <h4 className="mb-2 text-xs font-medium text-gray-500">AI 마킹</h4>
      <div className="flex flex-wrap gap-2">
        {markers.map((m, i) => (
          <span
            key={i}
            className={`inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs shadow-sm dark:bg-gray-700 ${MARKER_COLORS[m.type]}`}
          >
            <span>{MARKER_ICONS[m.type]}</span>
            <span>{m.label}</span>
            <span className="text-[10px] text-gray-400">
              {new Date(m.time).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
