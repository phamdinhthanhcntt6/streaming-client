import HistoryTab from "@/components/client/main/library/HistoryTab";
import LibraryTabs from "@/components/client/main/library/LibraryTabs";
import OverviewTab from "@/components/client/main/library/OverviewTab";
import { Suspense } from "react";

export const metadata = {
  title: "Library | Streaming App",
  description: "Your liked music, listen history, playlists and follows.",
};

export default function LibraryPage() {
  return (
    <div className="w-full px-3 py-4 sm:px-6 lg:px-8">
      {/* LibraryTabs reads ?tab= and ?type= with useSearchParams, which needs a Suspense boundary */}
      <Suspense
        fallback={
          <div className="h-28 w-full animate-pulse rounded-2xl bg-muted" />
        }
      >
        <LibraryTabs
          panels={{ overview: <OverviewTab />, history: <HistoryTab /> }}
        />
      </Suspense>
    </div>
  );
}
