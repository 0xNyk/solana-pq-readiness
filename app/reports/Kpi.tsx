import type { CSSProperties, ReactNode } from "react";

export type KpiTone = "is-mint" | "is-gold" | "is-red";

export default function Kpi({
  label,
  value,
  tone,
  children,
  className,
  style,
  as: Tag = "strong",
}: {
  label: ReactNode;
  value: ReactNode;
  tone?: KpiTone;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  as?: "strong" | "b";
}) {
  return (
    <div
      className={className ? `replay-kpi ${className}` : "replay-kpi"}
      style={style}
    >
      <span className="replay-kpi-label">{label}</span>
      <Tag className={tone ? `replay-kpi-val ${tone}` : "replay-kpi-val"}>
        {value}
      </Tag>
      <small>{children}</small>
    </div>
  );
}
