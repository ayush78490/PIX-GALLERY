import type { ReactNode } from "react";

type ContainerProps = {
  children: ReactNode;
  className?: string;
  size?: "default" | "narrow" | "wide";
};

const sizes = {
  narrow: "max-w-4xl",
  default: "max-w-[1320px]",
  wide: "max-w-[1600px]",
};

export default function Container({ children, className = "", size = "default" }: ContainerProps) {
  return <div className={`mx-auto w-full px-4 sm:px-6 md:px-10 ${sizes[size]} ${className}`.trim()}>{children}</div>;
}
