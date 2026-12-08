import { useMusicPlayerStore } from "@/stores/musicplayer.store";
import { useEffect, useRef } from "react";

interface MediaSessionHandlers {
  seekTo: (time: number) => void;
  onPrev: () => void;
}

const SEEK_STEP = 10;

export function useMediaSession(handlers: MediaSessionHandlers) {
  const currentTrack = useMusicPlayerStore((s) => s.currentTrack);
  const state = useMusicPlayerStore((s) => s.state);
  const duration = useMusicPlayerStore((s) => s.duration);
  const currentTime = useMusicPlayerStore((s) => s.currentTime);

  const handlersRef = useRef(handlers);
  // Mẫu "latest ref": cập nhật sau mỗi render (không có mảng dependency)
  useEffect(() => {
    handlersRef.current = handlers;
  });

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    if (!currentTrack) {
      navigator.mediaSession.metadata = null;
      return;
    }

    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentTrack.title,
      artist: currentTrack.artistName,
      artwork: currentTrack.coverUrl
        ? [{ src: currentTrack.coverUrl, sizes: "512x512" }]
        : [],
    });
  }, [currentTrack]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.playbackState =
      state === "playing" ? "playing" : state === "paused" ? "paused" : "none";
  }, [state]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !duration) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        position: Math.min(currentTime, duration),
        playbackRate: 1,
      });
    } catch {}
  }, [currentTime, duration]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;

    const store = useMusicPlayerStore.getState;

    const actions: [MediaSessionAction, MediaSessionActionHandler][] = [
      ["play", () => store().setState("playing")],
      ["pause", () => store().setState("paused")],
      ["nexttrack", () => store().next()],
      ["previoustrack", () => handlersRef.current.onPrev()],
      [
        "seekbackward",
        (d) => {
          const { currentTime } = store();
          handlersRef.current.seekTo(
            Math.max(0, currentTime - (d.seekOffset ?? SEEK_STEP)),
          );
        },
      ],
      [
        "seekforward",
        (d) => {
          const { currentTime, duration } = store();
          handlersRef.current.seekTo(
            Math.min(duration, currentTime + (d.seekOffset ?? SEEK_STEP)),
          );
        },
      ],
      [
        "seekto",
        (d) => {
          if (d.seekTime != null) handlersRef.current.seekTo(d.seekTime);
        },
      ],
    ];

    for (const [action, handler] of actions) {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {}
    }

    return () => {
      for (const [action] of actions) {
        try {
          navigator.mediaSession.setActionHandler(action, null);
        } catch {}
      }
    };
  }, []);
}
