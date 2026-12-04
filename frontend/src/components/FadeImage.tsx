"use client";

import { useState } from "react";
import { srcSetFor } from "@/lib/images";

type FadeImageProps = {
  src: string;
  alt: string;
  sizes?: string;
  className?: string;
  priority?: boolean;
  /** Extra classes on the <img> itself (e.g. img-zoom). */
  imgClassName?: string;
};

/**
 * Responsive, lazily-loaded image that cross-fades in over a skeleton once
 * decoded. Fills its (relatively positioned) parent.
 */
export default function FadeImage({
  src,
  alt,
  sizes = "100vw",
  className = "",
  priority = false,
  imgClassName = "",
}: FadeImageProps) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <div className={`absolute inset-0 overflow-hidden ${loaded ? "bg-stone" : "skeleton"} ${className}`}>
      {failed ? (
        <div className="flex h-full w-full items-center justify-center bg-stone text-muted">
          <span className="eyebrow">Image unavailable</span>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          srcSet={srcSetFor(src)}
          sizes={sizes}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          referrerPolicy="no-referrer"
          ref={(node) => {
            if (node?.complete && node.naturalWidth > 0 && !loaded) {
              setLoaded(true);
            }
          }}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`fade-img h-full w-full object-cover transition-opacity duration-1000 ease-editorial ${loaded ? "opacity-100" : "opacity-0"} ${imgClassName}`}
        />
      )}
    </div>
  );
}
