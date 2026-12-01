"use client";

import { cn } from "@/lib/utils";
import {
  Box,
  Disc3,
  Heart,
  History,
  ListMusic,
  Users,
  type LucideIcon,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";

type TabValue =
  "overview" | "liked" | "playlists" | "albums" | "follow" | "history";
type TypeValue = "music" | "video" | "marketplace";

const tabs: Array<{ title: string; value: TabValue; icon: LucideIcon }> = [
  { title: "Overview", value: "overview", icon: Box },
  { title: "Liked", value: "liked", icon: Heart },
  { title: "Playlists", value: "playlists", icon: ListMusic },
  { title: "Albums", value: "albums", icon: Disc3 },
  { title: "Follow", value: "follow", icon: Users },
  { title: "History", value: "history", icon: History },
];

const types: Array<{ title: string; value: TypeValue }> = [
  { title: "Music", value: "music" },
  { title: "Video", value: "video" },
  { title: "Marketplace", value: "marketplace" },
];

const isTab = (value: string | null): value is TabValue =>
  tabs.some((tab) => tab.value === value);
const isType = (value: string | null): value is TypeValue =>
  types.some((type) => type.value === value);

export default function LibraryTabs({
  panels,
}: {
  // Only the tabs that exist so far; the rest show "coming soon"
  panels: Partial<Record<TabValue, ReactNode>>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Invalid or missing params fall back to defaults without rewriting the URL
  const tabParam = searchParams.get("tab");
  const typeParam = searchParams.get("type");
  const activeTab: TabValue = isTab(tabParam) ? tabParam : "overview";
  const activeType: TypeValue = isType(typeParam) ? typeParam : "music";

  const setParam = (key: "tab" | "type", value: string) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set(key, value);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const activeTitle = tabs.find((tab) => tab.value === activeTab)?.title;
  const panel = activeType === "music" ? panels[activeTab] : undefined;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
        {/* Scrolls sideways on small screens instead of squeezing 6 tabs */}
        <div
          role="tablist"
          aria-label="Library sections"
          className="flex [scrollbar-width:none] gap-1 overflow-x-auto p-2 sm:p-3"
        >
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.value === activeTab;

            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setParam("tab", tab.value)}
                className={cn(
                  "flex h-10 min-w-28 flex-1 shrink-0 items-center justify-center gap-2 rounded-lg px-4 text-sm whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-[#09bcae] focus-visible:outline-none",
                  isActive
                    ? "bg-[#1A75FF] font-semibold text-white"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-700",
                )}
              >
                <Icon className="size-4" />
                {tab.title}
              </button>
            );
          })}
        </div>

        <div
          role="tablist"
          aria-label="Content type"
          className="flex justify-center gap-2 border-t border-slate-100 px-2 sm:gap-6"
        >
          {types.map((type) => {
            const isActive = type.value === activeType;

            return (
              <button
                key={type.value}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setParam("type", type.value)}
                className={cn(
                  "-mb-px h-11 border-b-2 px-4 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-[#09bcae] focus-visible:outline-none sm:px-8",
                  isActive
                    ? "border-[#09bcae] font-semibold text-[#09bcae]"
                    : "border-transparent text-slate-500 hover:text-slate-700",
                )}
              >
                {type.title}
              </button>
            );
          })}
        </div>
      </div>

      <div role="tabpanel" aria-label={activeTitle}>
        {panel ?? (
          <div className="rounded-2xl bg-white p-6 text-slate-500 shadow-[0_8px_30px_rgba(15,23,42,0.04)]">
            {activeType === "music"
              ? `${activeTitle} will be available soon.`
              : `${activeTitle} for ${activeType} will be available soon.`}
          </div>
        )}
      </div>
    </div>
  );
}
