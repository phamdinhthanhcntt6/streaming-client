"use client";

import { useMusicPlayerStore } from "@/stores/musicplayer.store";
import { X } from "lucide-react";

function formatDuration(durationMs?: number) {
  if (!durationMs) return "--:--";
  const total = Math.floor(durationMs / 1000);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/**
 * "Next up" list shown inside the player card, next to the big cover.
 * It fills its parent's height and scrolls; the parent decides the size.
 */
export default function QueuePanel() {
  const queue = useMusicPlayerStore((s) => s.queue);
  const queueIndex = useMusicPlayerStore((s) => s.queueIndex);
  const playAt = useMusicPlayerStore((s) => s.playAt);
  const removeFromQueue = useMusicPlayerStore((s) => s.removeFromQueue);

  const upNext = queue
    .map((track, index) => ({ track, index }))
    .filter(({ index }) => index > queueIndex);

  if (upNext.length === 0) {
    return (
      <div className="grid h-full place-items-center px-3 text-center text-sm text-slate-400">
        No more songs in the queue.
      </div>
    );
  }

  return (
    <ul
      aria-label="Next up"
      // Fade the last row out, like the design, to hint there is more to scroll
      className="h-full overflow-y-auto [mask-image:linear-gradient(to_bottom,black_80%,transparent)] pb-6"
    >
      {upNext.map(({ track, index }) => (
        <li
          // index in the key: the same song may be queued twice
          key={`${track.id}-${index}`}
          className="group/row flex items-center rounded-lg transition focus-within:bg-sky-50 hover:bg-sky-50"
        >
          <button
            type="button"
            onClick={() => playAt(index)}
            aria-label={`Play ${track.title}`}
            className="min-w-0 flex-1 px-2.5 py-1.5 text-left focus-visible:outline-none"
          >
            <span className="block truncate text-sm font-semibold text-slate-800">
              {track.title}
            </span>
            <span className="block truncate text-xs text-slate-500">
              {track.artistName}
            </span>
          </button>

          {/* Duration by default; swapped for the remove button on hover/focus */}
          <span className="w-12 shrink-0 pr-2.5 text-right text-xs text-slate-500 group-focus-within/row:hidden group-hover/row:hidden pointer-coarse:hidden">
            {formatDuration(track.durationMs)}
          </span>
          <button
            type="button"
            onClick={() => removeFromQueue(index)}
            aria-label={`Remove ${track.title} from queue`}
            className="mr-1 hidden size-8 shrink-0 place-items-center rounded-full text-slate-500 transition group-focus-within/row:grid group-hover/row:grid hover:bg-white hover:text-slate-800 pointer-coarse:grid"
          >
            <X className="size-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
