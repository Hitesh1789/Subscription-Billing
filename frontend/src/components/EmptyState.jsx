import { FileX } from "lucide-react";

export default function EmptyState({
  title = "No records found",
  description = "There is nothing to display here yet.",
}) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-6 py-12 text-center">
      <FileX className="mx-auto mb-3 text-slate-500" size={32} />
      <h3 className="font-semibold text-white">{title}</h3>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
    </div>
  );
}