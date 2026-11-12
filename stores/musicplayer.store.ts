import { create } from "zustand";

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

export interface NextTrack {
  id: string;
  title: string;
  artistName: string;
}

interface MusicPlayerStore {
  state: MusicPlayerState;
  currentTrackId: string | null;
  currentTrack: CurrentTrack | null;
  nextTrack: NextTrack | null;
  isOpen: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  isShuffle: boolean;
  repeatMode: "off" | "all" | "one";

  setState: (state: MusicPlayerState) => void;
  setCurrentTrackId: (trackId: string | null) => void;
  setCurrentTrack: (
    track: CurrentTrack | null,
    nextTrack?: NextTrack | null,
  ) => void;
  setNextTrack: (nextTrack: NextTrack | null) => void;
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

export const useMusicPlayerStore = create<MusicPlayerStore>((set, get) => ({
  state: "stopped",
  currentTrackId: null,
  currentTrack: null,
  nextTrack: null,
  isOpen: false,
  currentTime: 0,
  duration: 0,
  volume: 0.65,
  isMuted: false,
  isShuffle: false,
  repeatMode: "off",

  setState: (state: MusicPlayerState) => set({ state }),
  setCurrentTrackId: (currentTrackId: string | null) => set({ currentTrackId }),
  setCurrentTrack: (
    currentTrack: CurrentTrack | null,
    nextTrack: NextTrack | null = null,
  ) =>
    set({
      currentTrack,
      currentTrackId: currentTrack?.id ?? null,
      nextTrack: nextTrack ?? get().nextTrack,
      currentTime: 0,
      duration: currentTrack?.durationMs
        ? Math.floor(currentTrack.durationMs / 1000)
        : 0,
    }),
  setNextTrack: (nextTrack: NextTrack | null) => set({ nextTrack }),
  setIsOpen: (isOpen: boolean) => set({ isOpen }),
  setCurrentTime: (currentTime: number) => set({ currentTime }),
  setDuration: (duration: number) => set({ duration }),
  setVolume: (volume: number) => set({ volume, isMuted: volume === 0 }),
  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  toggleShuffle: () => set((s) => ({ isShuffle: !s.isShuffle })),
  toggleRepeat: () =>
    set((s) => ({
      repeatMode:
        s.repeatMode === "off" ? "all" : s.repeatMode === "all" ? "one" : "off",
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
}));
