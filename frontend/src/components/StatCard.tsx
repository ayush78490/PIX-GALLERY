type StatCardProps = {
  label: string;
  value: string;
  accent?: "neutral" | "positive" | "warning";
};

const accentStyles: Record<NonNullable<StatCardProps["accent"]>, string> = {
  neutral: "text-ink",
  positive: "text-[#3f6b4a]",
  warning: "text-[#a1392b]",
};

export default function StatCard({ label, value, accent = "neutral" }: StatCardProps) {
  return (
    <article className="border-t border-ink/15 pt-5">
      <p className="eyebrow text-muted">{label}</p>
      <p className={`tabular mt-4 font-display text-5xl font-light leading-none ${accentStyles[accent]}`}>{value}</p>
    </article>
  );
}
