import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ContentAreaProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
}

export function ContentArea({
  children,
  className,
  innerClassName,
}: ContentAreaProps) {
  return (
    <div className={cn("flex-1 overflow-auto", className)}>
      <div className="bg-white/70 backdrop-blur-xl  shadow-2xl border border-white/20 min-h-full h-full">
        <div className={cn(innerClassName)}>{children}</div>
      </div>
    </div>
  );
}
