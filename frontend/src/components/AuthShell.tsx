import type { ReactNode } from "react";
import FadeImage from "@/components/FadeImage";

type AuthShellProps = {
  image: string;
  imageAlt: string;
  kicker: string;
  quote: ReactNode;
  children: ReactNode;
};

/** Split-screen editorial frame shared by sign-in and registration. */
export default function AuthShell({ image, imageAlt, kicker, quote, children }: AuthShellProps) {
  return (
    <main className="grid flex-1 lg:min-h-[calc(100svh-76px)] lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-noir text-ivory lg:block">
        <FadeImage src={image} alt={imageAlt} sizes="50vw" priority />
        <div className="absolute inset-0 bg-gradient-to-t from-noir/85 via-noir/10 to-noir/20" />
        <div className="absolute inset-x-0 bottom-0 p-12 xl:p-16">
          <p className="eyebrow text-ivory/60">{kicker}</p>
          <p className="mt-5 max-w-lg font-display text-5xl font-light leading-[1.02]">{quote}</p>
        </div>
      </div>
      <div className="flex items-center justify-center px-4 py-16 sm:px-6 md:px-10 md:py-24">
        <div className="w-full max-w-[440px]">{children}</div>
      </div>
    </main>
  );
}
