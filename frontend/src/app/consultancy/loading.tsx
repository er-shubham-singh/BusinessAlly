import { CardSkeletonGrid } from "@/components/ui/Loader";

export default function ConsultancyLoading() {
  return (
    <main className="mx-auto max-w-7xl px-5 py-10 md:px-8">
      <div className="mb-8 animate-pulse space-y-3">
        <div className="h-5 w-44 rounded-full bg-[#eef1e8] dark:bg-emerald-950/60" />
        <div className="h-10 w-80 max-w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-4 w-96 max-w-full rounded bg-slate-100 dark:bg-slate-800/60" />
      </div>
      <CardSkeletonGrid count={6} />
    </main>
  );
}
