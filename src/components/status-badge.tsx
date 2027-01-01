import {
  REQUEST_STATUS_LABELS,
  type RequestStatus,
} from "@/lib/types/domain";

const STATUS_STYLES: Record<
  RequestStatus,
  { badge: string; dot: string }
> = {
  new: {
    badge: "bg-sky-50 text-sky-800 ring-sky-200/80",
    dot: "bg-sky-500",
  },
  contacted: {
    badge: "bg-amber-50 text-amber-800 ring-amber-200/80",
    dot: "bg-amber-500",
  },
  matched: {
    badge: "bg-indigo-50 text-indigo-800 ring-indigo-200/80",
    dot: "bg-indigo-500",
  },
  closed: {
    badge: "bg-emerald-50 text-emerald-800 ring-emerald-200/80",
    dot: "bg-emerald-500",
  },
};

export function StatusBadge({
  status,
  size = "sm",
}: {
  status: RequestStatus;
  size?: "xs" | "sm";
}) {
  const styles = STATUS_STYLES[status];
  const sizing =
    size === "xs"
      ? "px-2 py-0.5 text-[11px] gap-1"
      : "px-2.5 py-1 text-xs gap-1.5";

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ring-1 ring-inset ${sizing} ${styles.badge}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${styles.dot}`}
        aria-hidden="true"
      />
      {REQUEST_STATUS_LABELS[status]}
    </span>
  );
}
