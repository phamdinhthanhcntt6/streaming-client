import { api } from "@/lib/api";

export type ChartPeriod = "DAILY" | "WEEKLY" | "MONTHLY";

export interface ChartMovement {
  direction: "up" | "down" | "same" | "new";
  change: number | null;
}

export interface RankedArtist {
  rank: number;
  previousRank: number | null;
  peakRank: number;
  periodsOnChart: number;
  movement: ChartMovement;
  artist: {
    id: string;
    name: string;
    slug: string;
    avatarUrl: string | null;
  };
}

export interface RankedTrack {
  rank: number;
  previousRank: number | null;
  peakRank: number;
  periodsOnChart: number;
  movement: ChartMovement;
  track: {
    id: string;
    title: string;
    slug: string;
    durationMs: number;
    coverUrl: string | null;
    audioUrl: string;
    artists: Array<{ id: string; name: string }>;
    favoriteCount: number;
    isFavorite: boolean;
  };
}

export interface MusicDashboardData {
  genre: { name: string; slug: string };
  period: ChartPeriod;
  artists: RankedArtist[];
  composers: RankedArtist[];
  trending: RankedTrack[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
export interface RecordPlayResult {
  id: string | null;
  playCount: number;
}

export interface PlayHistoryItem {
  id: string;
  // JSON has no Date type: the backend Date arrives as an ISO string
  playedAt: string;
  progressMs: number;
  completed: boolean;
  track: {
    id: string;
    title: string;
    slug: string;
    durationMs: number;
    coverUrl: string | null;
    audioUrl: string;
    artists: Array<{ id: string; name: string }>;
  };
}

export interface PlayHistoryPage {
  items: PlayHistoryItem[];
  nextCursor: string | null;
}

// Shared by the Recent tab, the player (new play) and logout (clear cache)
export const PLAY_HISTORY_KEY = ["play-history"] as const;

export const musicService = {
  getDashboard: async (period: ChartPeriod, page = 1, limit = 10) => {
    const response = await api.get<MusicDashboardData>("/music/dashboard", {
      params: { period, page, limit },
    });
    return response.data;
  },

  addFavorite: async (trackId: string) => {
    const response = await api.post(`/music/tracks/${trackId}/favorite`);
    return response.data;
  },

  removeFavorite: async (trackId: string) => {
    const response = await api.delete(`/music/tracks/${trackId}/favorite`);
    return response.data;
  },

  recordPlay: async (trackId: string, progressMs: number) => {
    const response = await api.post<RecordPlayResult>(
      `/music/tracks/${trackId}/plays`,
      { progressMs },
    );
    return response.data;
  },

  // axios drops undefined params, so page 1 is sent as ?limit=20 (no cursor)
  getHistory: async (cursor?: string, limit = 20) => {
    const response = await api.get<PlayHistoryPage>("/music/me/history", {
      params: { cursor, limit },
    });
    return response.data;
  },

  // 204 No Content: nothing to return
  clearHistory: async () => {
    await api.delete("/music/me/history");
  },
};
