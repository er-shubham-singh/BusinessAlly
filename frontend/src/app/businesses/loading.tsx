import { CardSkeletonGrid } from "@/components/ui/Loader";

export default function BusinessesLoading() {
  return (
    <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-6 animate-pulse space-y-2.5">
        <div className="h-4 w-36 rounded bg-[#eef1e8] dark:bg-emerald-950/60" />
        <div className="h-8 w-72 max-w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="h-3.5 w-80 max-w-full rounded bg-slate-100 dark:bg-slate-800/60" />
      </div>
      <div className="mb-4 flex animate-pulse items-center gap-2.5">
        <div className="h-10 flex-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-10 w-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70" />
      </div>
      <CardSkeletonGrid count={6} />
    </main>
  );
}
