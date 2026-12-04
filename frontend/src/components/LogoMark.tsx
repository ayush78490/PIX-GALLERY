import type { CSSProperties, SVGProps } from "react";
import { LOGO_PIECES, LOGO_VIEWBOX } from "@/components/logo-paths";

type LogoMarkProps = SVGProps<SVGSVGElement> & {
  /** Accessible name. Omit when the mark is decorative (e.g. next to a text label). */
  title?: string;
};

/**
 * The PixGallery aperture-and-gallery mark, drawn in `currentColor` so it
 * follows the surrounding text color (black on light, white on dark).
 * Each blade/tile is its own <path> so the loader can animate them.
 */
export default function LogoMark({ title, ...props }: LogoMarkProps) {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      fill="currentColor"
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
      {...props}
    >
      {title ? <title>{title}</title> : null}
      {LOGO_PIECES.map((piece, i) => (
        <path
          key={i}
          className="logo-piece"
          data-kind={piece.kind}
          style={{ "--i": i } as CSSProperties}
          fillRule="evenodd"
          d={piece.d}
        />
      ))}
    </svg>
  );
}
