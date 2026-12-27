import { PageLoader } from "@/components/ui/Loader";

export default function GlobalLoading() {
  return (
    <PageLoader
      title="Loading PairWork"
      subtitle="Preparing live businesses, listings & deals..."
      fullScreen
    />
  );
}
