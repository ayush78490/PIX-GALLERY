import LogoMark from "@/components/LogoMark";

type LoaderProps = {
  /** Announced to screen readers, and shown under the mark when `showLabel` is set. */
  label?: string;
  showLabel?: boolean;
  /** Mark size in px. */
  size?: number;
  /** Fill the available page height (for route-level loading screens). */
  fullPage?: boolean;
  className?: string;
};

/**
 * Branded loading indicator: the logo's aperture blades twist in, then the
 * photo tiles pop in, then everything fades and repeats. It fades in after a
 * short delay so quick loads don't flash it.
 */
export default function Loader({
  label = "Loading",
  showLabel = false,
  size = 56,
  fullPage = false,
  className = "",
}: LoaderProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`logo-loader flex flex-col items-center justify-center gap-5 ${
        fullPage ? "min-h-[60vh] flex-1 py-24" : "py-16"
      } ${className}`}
    >
      <LogoMark style={{ width: size, height: size }} />
      {showLabel ? (
        <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.25em] text-muted">{label}</span>
      ) : (
        <span className="sr-only">{label}</span>
      )}
    </div>
  );
}
