import { CheckCircle2, AlertCircle, Circle, MinusCircle } from "lucide-react";
import type { TopicStatus } from "../types";

interface StatusTextProps {
  status: TopicStatus;
}

export function StatusText({ status }: StatusTextProps) {
  if (status === "Weak") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B91C1C] whitespace-nowrap shrink-0">
        <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        Weak
      </span>
    );
  }
  if (status === "Okay") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#B45309] whitespace-nowrap shrink-0">
        <MinusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        Okay
      </span>
    );
  }
  if (status === "Strong") {
    return (
      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        Strong
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#525252] whitespace-nowrap shrink-0">
      <Circle className="w-4 h-4 shrink-0" aria-hidden="true" />
      Not started
    </span>
  );
}
