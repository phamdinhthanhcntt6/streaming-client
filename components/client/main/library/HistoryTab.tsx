"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { getApiErrorMessage } from "@/lib/api-error";
import {
  musicService,
  PLAY_HISTORY_KEY,
  type PlayHistoryItem,
} from "@/services/music.service";
import usePlayHistoryTrack, { joinArtists } from "@/hooks/usePlayHistoryTrack";
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import { History, Music2, Pause, Play, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

// No padding here: each state sets its own (a shared sm:p-4 would override py-12)
const cardClass =
  "rounded-2xl bg-white shadow-[0_8px_30px_rgba(15,23,42,0.04)]";
const listPadding = "p-3 sm:p-4";

export default function HistoryTab() {
  const {
    data,
    error,
    isPending,
    isError,
    isFetching,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    // Starts with PLAY_HISTORY_KEY, so invalidate / reset / remove on that
    // prefix also refresh this list and the Overview preview
    queryKey: [...PLAY_HISTORY_KEY, "list"],
    // pageParam is the cursor: undefined for page 1, then the previous nextCursor
    queryFn: ({ pageParam }) => musicService.getHistory(pageParam),
    initialPageParam: undefined as string | undefined,
    // Returning undefined tells React Query there is no next page (hasNextPage = false)
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });

  if (isPending) return <RecentSkeleton />;

  if (isError) {
    return (
      <div className={`${cardClass} px-6 py-10 text-center`}>
        <p className="text-slate-600">
          {getApiErrorMessage(
            error,
            "Unable to load your listening history. Please try again.",
          )}
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mt-4 rounded-lg bg-[#01579B] px-4 py-2 font-semibold text-white disabled:opacity-60"
        >
          {isFetching ? "Trying again..." : "Try again"}
        </button>
      </div>
    );
  }

  // Every page fetched so far, as one flat list
  const items = data.pages.flatMap((page) => page.items);

  if (items.length === 0) return <RecentEmpty />;

  const groups = groupByDay(items);

  return (
    <section
      className={`${cardClass} ${listPadding}`}
      aria-labelledby="history-title"
    >
      <div className="mb-2 flex items-center justify-between gap-3 px-1">
        <h2 id="history-title" className="text-xl font-bold text-slate-800">
          Listen history
        </h2>
        <ClearHistoryDialog />
      </div>

      {groups.map((group) => (
        <div key={group.label} className="mt-3 first:mt-0">
          <h3 className="px-2 py-1 text-xs font-semibold text-slate-500">
            {group.label}
          </h3>
          <ul className="flex flex-col gap-1">
            {group.entries.map(({ item, index }) => (
              <HistoryRow
                key={item.id}
                item={item}
                nextItem={items[index + 1] ?? null}
                showDate={group.label === "Earlier"}
              />
            ))}
          </ul>
        </div>
      ))}

      {hasNextPage ? (
        <div className="mt-4 flex justify-center">
          <Button
            type="button"
            variant="outline"
            onClick={() => void fetchNextPage()}
            disabled={isFetchingNextPage}
            className="h-10 px-6"
          >
            {isFetchingNextPage ? "Loading..." : "Show more"}
          </Button>
        </div>
      ) : null}
    </section>
  );
}

function HistoryRow({
  item,
  nextItem,
  showDate,
}: {
  item: PlayHistoryItem;
  nextItem: PlayHistoryItem | null;
  showDate: boolean;
}) {
  const { track } = item;
  const artistName = joinArtists(track.artists);
  const {
    isCurrent,
    isPlaying,
    togglePlay: handlePlay,
  } = usePlayHistoryTrack(item, nextItem);

  return (
    <li
      className={`group/track grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-1.5 transition sm:grid-cols-[2.75rem_minmax(0,1fr)_auto_3rem] ${
        isCurrent ? "bg-sky-100/80" : "hover:bg-slate-50"
      }`}
    >
      <button
        type="button"
        onClick={handlePlay}
        aria-label={`${isPlaying ? "Pause" : "Play"} ${track.title}`}
        className="relative size-11 cursor-pointer overflow-hidden rounded-lg focus-visible:ring-2 focus-visible:ring-[#08b9b2] focus-visible:outline-none"
      >
        <Avatar className="size-11 rounded-lg">
          <AvatarImage
            src={track.coverUrl || undefined}
            alt=""
            className="size-11 rounded-lg object-cover"
          />
          <AvatarFallback className="size-11 rounded-lg bg-slate-200 text-slate-400">
            <Music2 className="size-5" />
          </AvatarFallback>
        </Avatar>
        <span
          className={`absolute inset-0 flex items-center justify-center bg-black/40 transition-opacity ${
            isPlaying
              ? "opacity-100"
              : "opacity-0 group-focus-within/track:opacity-100 group-hover/track:opacity-100"
          }`}
        >
          {isPlaying ? (
            <Pause className="size-5 fill-white text-white" />
          ) : (
            <Play className="ml-0.5 size-5 fill-white text-white" />
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={handlePlay}
        tabIndex={-1}
        className="min-w-0 cursor-pointer text-left"
      >
        <span className="block truncate text-base font-bold text-slate-800">
          {track.title}
        </span>
        <span className="mt-0.5 block truncate text-sm text-slate-500">
          {artistName}
        </span>
      </button>

      <time
        dateTime={item.playedAt}
        className="text-right text-sm text-slate-500 tabular-nums"
      >
        {formatPlayedAt(item.playedAt, showDate)}
      </time>

      <span className="hidden text-right text-sm text-slate-400 tabular-nums sm:block">
        {formatDuration(track.durationMs)}
      </span>
    </li>
  );
}

function ClearHistoryDialog() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const clearMutation = useMutation({
    mutationFn: musicService.clearHistory,
    onSuccess: () => {
      // Drop every loaded page and refetch page 1 (now empty)
      void queryClient.resetQueries({ queryKey: PLAY_HISTORY_KEY });
      setOpen(false);
      toast.success("Listening history cleared");
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(error, "Unable to clear history. Please try again."),
      );
    },
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (clearMutation.isPending) return;
    setOpen(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <Button
        type="button"
        variant="ghost"
        onClick={() => setOpen(true)}
        className="h-10 gap-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
      >
        <Trash2 className="size-4" />
        Clear history
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Clear listening history?</DialogTitle>
          <DialogDescription>
            All songs in your listen history will be removed. This cannot be
            undone. Play counts of the songs are not affected.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleOpenChange(false)}
            disabled={clearMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => clearMutation.mutate()}
            disabled={clearMutation.isPending}
            aria-busy={clearMutation.isPending}
          >
            {clearMutation.isPending ? "Clearing..." : "Clear history"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function RecentEmpty() {
  return (
    <div
      className={`${cardClass} flex flex-col items-center px-6 py-12 text-center`}
    >
      <div className="grid size-12 place-items-center rounded-full bg-sky-50 text-[#01579B]">
        <History className="size-6" />
      </div>
      <h2 className="mt-4 text-lg font-bold text-slate-800">
        No listening history yet
      </h2>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        Songs you listen to for at least 30 seconds will show up here.
      </p>
      <Link
        href="/#music"
        className="mt-5 inline-flex h-10 items-center rounded-xl bg-[#09bcae] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#08a99d]"
      >
        Discover music
      </Link>
    </div>
  );
}

function RecentSkeleton() {
  return (
    <div
      className={`${cardClass} ${listPadding}`}
      aria-busy="true"
      aria-label="Loading history"
    >
      <Skeleton className="mb-4 h-7 w-44" />
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3 px-2 py-1.5">
          <Skeleton className="size-11 rounded-lg" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-4 w-12" />
        </div>
      ))}
    </div>
  );
}

type DayGroup = {
  label: "Today" | "Yesterday" | "Earlier";
  // index = position in the flat list, used to find the next track to play
  entries: Array<{ item: PlayHistoryItem; index: number }>;
};

// Groups by the viewer's local calendar day, not by "24 hours ago"
function groupByDay(items: PlayHistoryItem[]): DayGroup[] {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday);
  startOfYesterday.setDate(startOfYesterday.getDate() - 1);

  const groups: DayGroup[] = [
    { label: "Today", entries: [] },
    { label: "Yesterday", entries: [] },
    { label: "Earlier", entries: [] },
  ];

  items.forEach((item, index) => {
    const playedAt = new Date(item.playedAt);
    const group =
      playedAt >= startOfToday
        ? groups[0]
        : playedAt >= startOfYesterday
          ? groups[1]
          : groups[2];
    group.entries.push({ item, index });
  });

  return groups.filter((group) => group.entries.length > 0);
}

function formatPlayedAt(playedAt: string, showDate: boolean) {
  const date = new Date(playedAt);
  return showDate
    ? date.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
    : date.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

function formatDuration(durationMs: number) {
  const seconds = Math.floor(durationMs / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
