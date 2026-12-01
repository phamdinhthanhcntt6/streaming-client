import { musicService, PLAY_HISTORY_KEY } from "@/services/music.service";
import { useMusicPlayerStore } from "@/stores/musicplayer.store";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";

// Mốc tính một lượt nghe, giống Spotify
const MIN_LISTEN_SECONDS = 30;
// Hai lần cập nhật cách nhau > 2s nghĩa là người dùng tua, không phải đang nghe
const MAX_STICK_SECONDS = 2;

const useRecordPlay = () => {
  const trackId = useMusicPlayerStore((state) => state.currentTrackId);
  const currentTime = useMusicPlayerStore((state) => state.currentTime);
  const isPlaying = useMusicPlayerStore((state) => state.state === "playing");
  const queryClient = useQueryClient();

  const { mutate } = useMutation({
    mutationFn: async ({
      id,
      progressMs,
    }: {
      id: string;
      progressMs: number;
    }) => musicService.recordPlay(id, progressMs),
    // A new play was saved: the Recent tab must refetch instead of showing stale data
    onSuccess: (play) => {
      if (play.id) {
        void queryClient.invalidateQueries({ queryKey: PLAY_HISTORY_KEY });
      }
    },
  });

  const listenedRef = useRef(0);
  const lastTimeRef = useRef(0);
  const sendRef = useRef(false);

  useEffect(() => {
    listenedRef.current = 0;
    lastTimeRef.current = 0;
    sendRef.current = false;
  }, [trackId]);

  useEffect(() => {
    const delta = currentTime - lastTimeRef.current;
    lastTimeRef.current = currentTime;

    if (!isPlaying || delta <= 0 || delta >= MAX_STICK_SECONDS) return;
    listenedRef.current += delta;

    if (!trackId || sendRef.current || listenedRef.current < MIN_LISTEN_SECONDS)
      return;

    sendRef.current = true;
    mutate({ id: trackId, progressMs: Math.round(currentTime * 1000) });
  }, [currentTime, isPlaying, trackId, mutate]);
};

export default useRecordPlay;
