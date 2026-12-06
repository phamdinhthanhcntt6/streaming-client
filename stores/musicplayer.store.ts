import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type MusicPlayerState = "stopped" | "playing" | "paused";

export interface CurrentTrack {
  id: string;
  title: string;
  artistName: string;
  coverUrl?: string | null;
  audioUrl?: string;
  durationMs?: number;
  isFavorite?: boolean;
}

interface MusicPlayerStore {
  state: MusicPlayerState;
  currentTrackId: string | null;
  currentTrack: CurrentTrack | null;
  isOpen: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: "off" | "all" | "one";
  queue: CurrentTrack[];
  queueIndex: number;
  originQueue: CurrentTrack[];
  setState: (state: MusicPlayerState) => void;
  setCurrentTrackId: (trackId: string | null) => void;
  setCurrentTrack: (track: CurrentTrack | null) => void;
  playQueue: (tracks: CurrentTrack[], startIndex?: number) => void;
  next: () => void;
  prev: () => void;
  playAt: (index: number) => void;
  removeFromQueue: (index: number) => void;
  setIsOpen: (isOpen: boolean) => void;
  setCurrentTime: (currentTime: number) => void;
  setDuration: (duration: number) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  togglePlay: () => void;
  setTrackFavorite: (trackId: string, isFavorite: boolean) => void;
}

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function shuffleFrom(tracks: CurrentTrack[], index: number) {
  const first = tracks[index];
  if (!first) return shuffle(tracks);
  return [first, ...shuffle(tracks.filter((_, i) => i !== index))];
}

function trackPatch(queue: CurrentTrack[], index: number) {
  const track = queue[index] ?? null;
  return {
    queue,
    queueIndex: track ? index : -1,
    currentTrack: track,
    currentTrackId: track?.id ?? null,
    currentTime: 0,
    duration: track?.durationMs ? Math.floor(track.durationMs / 1000) : 0,
    state: (track ? "playing" : "stopped") as MusicPlayerState,
  };
}

export const useMusicPlayerStore = create<MusicPlayerStore>()(
  persist(
    (set, get) => ({
      state: "stopped",
      currentTrackId: null,
      currentTrack: null,
      isOpen: false,
      currentTime: 0,
      duration: 0,
      volume: 0.65,
      isMuted: false,
      isShuffle: false,
      repeatMode: "off",
      queue: [],
      queueIndex: -1,
      originQueue: [],
      setState: (state: MusicPlayerState) => set({ state }),
      setCurrentTrackId: (currentTrackId: string | null) =>
        set({ currentTrackId }),

      setCurrentTrack: (track) => get().playQueue(track ? [track] : []),

      playQueue: (tracks, startIndex = 0) => {
        if (!get().isShuffle) {
          set({ ...trackPatch(tracks, startIndex), originQueue: [] });
          return;
        }
        set({
          ...trackPatch(shuffleFrom(tracks, startIndex), 0),
          originQueue: tracks,
        });
      },

      next: () => {
        const { queue, queueIndex, repeatMode } = get();
        if (queueIndex < queue.length - 1) {
          set(trackPatch(queue, queueIndex + 1));
        } else if (repeatMode === "all" && queue.length > 0) {
          set(trackPatch(queue, 0)); // hết danh sách thì quay về đầu
        }
        // repeat "off" ở bài cuối: không làm gì
      },

      prev: () => {
        const { queue, queueIndex, currentTime } = get();
        // Đã nghe quá 3 giây, hoặc đang ở bài đầu: tua về 0:00 (giống Spotify)
        if (currentTime > 3 || queueIndex <= 0) {
          set({ currentTime: 0 });
          return;
        }
        set(trackPatch(queue, queueIndex - 1));
      },
      playAt: (index) => {
        const { queue } = get();
        if (index < 0 || index >= queue.length) return;
        set(trackPatch(queue, index));
      },
      removeFromQueue: (index) => {
        const { queue, queueIndex, originQueue } = get();

        if (index === queueIndex || !queue[index]) return;

        const removed = queue[index];
        const originIndex = originQueue.findIndex((t) => t.id === removed.id);

        set({
          queue: queue.filter((_, i) => i !== index),
          queueIndex: index < queueIndex ? queueIndex - 1 : queueIndex,
          originQueue:
            originIndex === -1
              ? originQueue
              : originQueue.filter((_, i) => i !== originIndex),
        });
      },
      setIsOpen: (isOpen: boolean) => set({ isOpen }),
      setCurrentTime: (currentTime: number) => set({ currentTime }),
      setDuration: (duration: number) => set({ duration }),
      setVolume: (volume: number) => set({ volume, isMuted: volume === 0 }),
      toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
      toggleShuffle: () => {
        const { isShuffle, queue, queueIndex, originQueue, currentTrackId } =
          get();
        if (!isShuffle) {
          set({
            isShuffle: true,
            originQueue: queue,
            queue: shuffleFrom(queue, queueIndex),
            queueIndex: queueIndex >= 0 ? 0 : -1,
          });
          return;
        }
        set({
          isShuffle: false,
          queue: originQueue,
          queueIndex: originQueue.findIndex((t) => t.id === currentTrackId),
          originQueue: [],
        });
      },
      toggleRepeat: () =>
        set((s) => ({
          repeatMode:
            s.repeatMode === "off"
              ? "all"
              : s.repeatMode === "all"
                ? "one"
                : "off",
        })),
      togglePlay: () =>
        set((s) => ({
          state: s.state === "playing" ? "paused" : "playing",
        })),
      setTrackFavorite: (trackId: string, isFavorite: boolean) =>
        set((s) => {
          if (s.currentTrack?.id !== trackId) return {};

          return {
            currentTrack: {
              ...s.currentTrack,
              isFavorite,
            },
          };
        }),
    }),
    {
      name: "music-player",
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({
        volume: s.volume,
        isMuted: s.isMuted,
        isShuffle: s.isShuffle,
        repeatMode: s.repeatMode,
        queue: s.queue,
        queueIndex: s.queueIndex,
        originQueue: s.originQueue,
        currentTrack: s.currentTrack,
        currentTrackId: s.currentTrackId,
        duration: s.duration,
      }),
      skipHydration: true,
    },
  ),
);
