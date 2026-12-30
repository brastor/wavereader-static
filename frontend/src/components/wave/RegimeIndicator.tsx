"use client";

interface Props {
  score: number | null;
  showLabels?: boolean;
}

export default function RegimeIndicator({ score, showLabels = false }: Props) {
  const value = score ?? 0;
  const position = ((value + 1) / 2) * 100;

  return (
    <div>
      <div className="relative h-[10px] w-full rounded-full bg-gradient-to-r from-red-400 via-yellow-300 to-green-400">
        <div
          className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-gray-800 shadow-md dark:border-gray-700 dark:bg-white"
          style={{ left: `${Math.max(4, Math.min(96, position))}%` }}
        />
      </div>
      {showLabels && (
        <div className="mt-3 flex justify-between text-[10px] text-gray-400">
          <span>-1.0</span>
          <span>Bear</span>
          <span>Neutral</span>
          <span>Bull</span>
          <span>+1.0</span>
        </div>
      )}
    </div>
  );
}
