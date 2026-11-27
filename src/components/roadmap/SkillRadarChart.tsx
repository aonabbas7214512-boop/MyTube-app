"use client";

import React from "react";

export interface RadarAxisPoint {
  label: string;
  value: number; // 0 to 100
}

interface SkillRadarChartProps {
  axes: RadarAxisPoint[];
}

export function SkillRadarChart({ axes }: SkillRadarChartProps) {
  const size = 320;
  const center = size / 2;
  const maxRadius = 104;
  const levels = [25, 50, 75, 100];
  const count = axes.length;

  const getPoint = (index: number, pct: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    const r = (Math.max(8, pct) / 100) * maxRadius;
    return {
      x: Number((center + r * Math.cos(angle)).toFixed(2)),
      y: Number((center + r * Math.sin(angle)).toFixed(2)),
    };
  };

  const polygonPoints = axes
    .map((axis, idx) => {
      const pt = getPoint(idx, axis.value);
      return `${pt.x},${pt.y}`;
    })
    .join(" ");

  return (
    <div className="flex flex-col items-center justify-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-72 w-full max-w-[320px] overflow-visible"
        role="img"
        aria-label="Engineering Skill Radar Map"
      >
        <defs>
          <linearGradient id="radarFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#6366F1" stopOpacity="0.34" />
          </linearGradient>
          <linearGradient id="radarStroke" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00E5FF" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>
        </defs>

        {/* Concentric grid polygons */}
        {levels.map((level) => {
          const ringPoints = axes
            .map((_, idx) => {
              const pt = getPoint(idx, level);
              return `${pt.x},${pt.y}`;
            })
            .join(" ");
          return (
            <polygon
              key={level}
              points={ringPoints}
              fill="none"
              stroke="rgba(255,255,255,0.09)"
              strokeWidth="1"
            />
          );
        })}

        {/* Radial axes */}
        {axes.map((axis, idx) => {
          const edge = getPoint(idx, 100);
          const labelPt = getPoint(idx, 126);
          return (
            <g key={axis.label}>
              <line
                x1={center}
                y1={center}
                x2={edge.x}
                y2={edge.y}
                stroke="rgba(255,255,255,0.09)"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                className="fill-zinc-300 text-[11px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {/* Active skill polygon */}
        <polygon
          points={polygonPoints}
          fill="url(#radarFill)"
          stroke="url(#radarStroke)"
          strokeWidth="2"
        />

        {/* Vertex dots */}
        {axes.map((axis, idx) => {
          const pt = getPoint(idx, axis.value);
          return (
            <circle
              key={`dot-${axis.label}`}
              cx={pt.x}
              cy={pt.y}
              r="3.5"
              fill="#00E5FF"
              stroke="#0a0a0c"
              strokeWidth="1.5"
            />
          );
        })}
      </svg>
    </div>
  );
}
