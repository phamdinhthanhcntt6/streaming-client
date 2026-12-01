"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import usePlayHistoryTrack, { joinArtists } from "@/hooks/usePlayHistoryTrack";
import {
  musicService,
  PLAY_HISTORY_KEY,
  type PlayHistoryItem,
} from "@/services/music.service";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, History, Music2, Pause, Play } from "lucide-react";
import Link from "next/link";

const PREVIEW_FETCH = 20;
const PREVIEW_SIZE = 12;

const sectionClass =
  "rounded-2xl bg-white p-3 shadow-[0_8px_30px_rgba(15,23,42,0.04)] sm:p-4";
const itemClass = "basis-[42%] pl-3 sm:basis-1/4 lg:basis-1/6";

// Playlists and Following sections from the design are added
// when those features exist (P1.5, P4.2), not as empty placeholders
export default function OverviewTab() {
  return (
    <div className="flex flex-col gap-4">
      <ListenHistorySection />
    </div>
  );
}

function ListenHistorySection() {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: [...PLAY_HISTORY_KEY, "preview"],
    queryFn: () => musicService.getHistory(undefined, PREVIEW_FETCH),
    // The API only merges *consecutive* repeats, so a song can appear twice.
    // A "recently played" shelf shows each song once.
    select: (page) => uniqueByTrack(page.items).slice(0, PREVIEW_SIZE),
  });

  return (
    <section className={sectionClass} aria-labelledby="listen-history-title">
      <Link
        href="/library?tab=history"
        className="group mb-3 inline-flex items-center gap-2 rounded-lg px-1 focus-visible:ring-2 focus-visible:ring-[#09bcae] focus-visible:outline-none"
      >
        <span className="grid size-6 place-items-center rounded-full bg-[#09bcae] text-white">
          <History className="size-4" />
        </span>
        <h2
          id="listen-history-title"
          className="text-xl font-bold text-slate-800"
        >
          Listen history
        </h2>
        <ChevronRight className="size-5 text-slate-500 transition-transform group-hover:translate-x-0.5" />
      </Link>

      {isPending ? (
        <div className="flex gap-3 overflow-hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="w-[42%] shrink-0 sm:w-1/4 lg:w-1/6">
              <Skeleton className="aspect-square w-full rounded-lg" />
              <Skeleton className="mt-2 h-4 w-3/4" />
              <Skeleton className="mt-1.5 h-3 w-1/2" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <p className="px-1 py-6 text-sm text-slate-500">
          Unable to load your listen history.{" "}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold text-[#01579B] underline-offset-2 hover:underline"
          >
            Try again
          </button>
        </p>
      ) : data.length === 0 ? (
        <p className="px-1 py-6 text-sm text-slate-500">
          Songs you listen to for at least 30 seconds will show up here.{" "}
          <Link
            href="/#music"
            className="font-semibold text-[#01579B] underline-offset-2 hover:underline"
          >
            Discover music
          </Link>
        </p>
      ) : (
        <Carousel opts={{ align: "start", dragFree: true }}>
          <CarouselContent className="-ml-3">
            {data.map((item, index) => (
              <CarouselItem key={item.id} className={itemClass}>
                <HistoryCard item={item} nextItem={data[index + 1] ?? null} />
              </CarouselItem>
            ))}
          </CarouselContent>
          {/* Arrows sit over the row like the design; hidden at either end */}
          <CarouselPrevious className="top-[calc(50%-1.5rem)] left-2 size-9 border-0 bg-white text-[#1A75FF] shadow-md disabled:hidden" />
          <CarouselNext className="top-[calc(50%-1.5rem)] right-2 size-9 border-0 bg-white text-[#1A75FF] shadow-md disabled:hidden" />
        </Carousel>
      )}
    </section>
  );
}

function HistoryCard({
  item,
  nextItem,
}: {
  item: PlayHistoryItem;
  nextItem: PlayHistoryItem | null;
}) {
  const { track } = item;
  const artistName = joinArtists(track.artists);
  const { isCurrent, isPlaying, togglePlay } = usePlayHistoryTrack(
    item,
    nextItem,
  );

  return (
    <button
      type="button"
      onClick={togglePlay}
      aria-label={`${isPlaying ? "Pause" : "Play"} ${track.title}`}
      className="group/card w-full cursor-pointer rounded-lg text-left focus-visible:ring-2 focus-visible:ring-[#09bcae] focus-visible:outline-none"
    >
      <span className="relative block aspect-square overflow-hidden rounded-lg">
        <Avatar className="size-full rounded-lg after:hidden">
          <AvatarImage
            src={track.coverUrl || undefined}
            alt=""
            className="size-full rounded-lg object-cover transition-transform duration-300 group-hover/card:scale-105"
          />
          <AvatarFallback className="size-full rounded-lg bg-slate-200 text-slate-400">
            <Music2 className="size-8" />
          </AvatarFallback>
        </Avatar>
        <span
          className={`absolute inset-0 grid place-items-center bg-black/30 transition-opacity ${
            isPlaying
              ? "opacity-100"
              : "opacity-0 group-hover/card:opacity-100 group-focus-visible/card:opacity-100"
          }`}
        >
          <span className="grid size-11 place-items-center rounded-full bg-white/90 text-[#01579B] shadow">
            {isPlaying ? (
              <Pause className="size-5 fill-current" />
            ) : (
              <Play className="ml-0.5 size-5 fill-current" />
            )}
          </span>
        </span>
      </span>
      <span
        className={`mt-2 block truncate text-sm font-bold ${
          isCurrent ? "text-[#01579B]" : "text-slate-800"
        }`}
      >
        {track.title}
      </span>
      <span className="mt-0.5 block truncate text-xs text-slate-500">
        {artistName}
      </span>
    </button>
  );
}

function uniqueByTrack(items: PlayHistoryItem[]) {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.track.id)) return false;
    seen.add(item.track.id);
    return true;
  });
}
