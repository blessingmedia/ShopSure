import React, { useState, useEffect, useId } from "react";
import { studioMoney } from "../domain";
export default function RevenueChart({ points }) {
  const [active, setActive] = useState(points.length - 1),
    id = useId().replaceAll(":", "");
  useEffect(() => setActive(points.length - 1), [points]);
  const width = 360,
    height = 190,
    left = 34,
    right = 22,
    top = 15,
    bottom = 36,
    plotHeight = height - top - bottom;
  const maximum = Math.max(10000, ...points.map((p) => p.value)),
    ceiling = Math.ceil(maximum / 10000) * 10000;
  const coords = points.map((p, i) => ({
    x: left + (i * (width - left - right)) / Math.max(1, points.length - 1),
    y: top + (1 - p.value / ceiling) * plotHeight,
  }));
  const line = coords.map((p, i) => `${i ? "L" : "M"}${p.x},${p.y}`).join(" "),
    area =
      line +
      ` L${coords.at(-1).x},${height - bottom} L${left},${height - bottom} Z`;
  const date = (at) =>
    new Date(at).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      timeZone: "Africa/Harare",
    });
  return (
    <div>
      <svg
        className="studio-chart"
        viewBox={`0 0 ${width} ${height}`}
        role="group"
        aria-label="Completed item sales in USD by date"
      >
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor="var(--studio-primary)"
              stopOpacity=".22"
            />
            <stop
              offset="100%"
              stopColor="var(--studio-primary)"
              stopOpacity=".02"
            />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((i) => {
          const y = top + (i * plotHeight) / 3;
          return (
            <g key={i}>
              <line
                x1={left}
                x2={width - right}
                y1={y}
                y2={y}
                stroke="var(--studio-border)"
              />
              <text
                x={left - 7}
                y={y + 4}
                textAnchor="end"
                fontSize="12"
                fill="var(--studio-muted)"
              >
                {Math.round((ceiling * (1 - i / 3)) / 100)}
              </text>
            </g>
          );
        })}
        <path d={area} fill={`url(#${id})`} />
        <path
          d={line}
          fill="none"
          stroke="var(--studio-primary)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        {points.map((p, i) => (
          <g
            key={p.at}
            role="button"
            tabIndex="0"
            aria-label={`${date(p.at)}: ${studioMoney(p.value)}`}
            onClick={() => setActive(i)}
            onFocus={() => setActive(i)}
            onKeyDown={(e) => {
              if (["Enter", " "].includes(e.key)) {
                e.preventDefault();
                setActive(i);
              }
            }}
            onPointerEnter={() => setActive(i)}
          >
            <circle
              cx={coords[i].x}
              cy={coords[i].y}
              r="12"
              fill="transparent"
            />
            <circle
              cx={coords[i].x}
              cy={coords[i].y}
              r={active === i ? 5 : 3}
              fill="var(--studio-primary)"
              stroke="white"
              strokeWidth="1.5"
            />
            {(i % Math.ceil(points.length / 3) === 0 ||
              i === points.length - 1) && (
              <text
                x={coords[i].x}
                y={height - 13}
                fontSize="12"
                textAnchor="middle"
                fill="var(--studio-muted)"
              >
                {date(p.at)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <p className="studio-chart-tooltip" role="status">
        {points[active]
          ? `${date(points[active].at)} · ${studioMoney(points[active].value)}`
          : "No sales in this range"}
      </p>
    </div>
  );
}
