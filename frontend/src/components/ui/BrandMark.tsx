export function BrandMark({
  className = "h-5 w-5",
  tone = "light",
}: {
  className?: string;
  tone?: "light" | "dark";
}) {
  const ink = tone === "dark" ? "#faf8f7" : "#171417";
  const accent = tone === "dark" ? "#e6a3b0" : "#7f1830";
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" className={className}>
      <circle cx="7" cy="7" r="3" fill={ink} />
      <circle cx="17" cy="7" r="3" fill={accent} />
      <circle cx="7" cy="17" r="3" fill={ink} opacity="0.38" />
      <circle cx="17" cy="17" r="3" fill={ink} />
    </svg>
  );
}
