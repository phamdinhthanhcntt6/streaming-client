"use client";

import { loadYouTubeApi, type YouTubePlayer } from "@/lib/youtube";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";

export interface YouTubeAudioHandle {
  seekTo: (seconds: number) => void;
}

interface YouTubeAudioProps {
  ref?: Ref<YouTubeAudioHandle>;
  videoId: string;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  onTimeUpdate: (seconds: number) => void;
  onDuration: (seconds: number) => void;
  onEnded: () => void;
  onError: (code: number) => void;
  /** YouTube tự phát / tự dừng (bị chặn autoplay, phím media...) để store khớp. */
  onPlayingChange: (isPlaying: boolean) => void;
}

/**
 * Phát âm thanh từ video YouTube bằng IFrame Player API — trình phát nhúng
 * chính thức, vì thẻ <audio> không phát được link trang YouTube.
 */
const YouTubeAudio = ({
  ref,
  videoId,
  isPlaying,
  volume,
  isMuted,
  onTimeUpdate,
  onDuration,
  onEnded,
  onError,
  onPlayingChange,
}: YouTubeAudioProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YouTubePlayer | null>(null);
  const readyRef = useRef(false);
  const loadedVideoIdRef = useRef(videoId);
  // true từ lúc đổi bài tới khi bài mới PLAYING / CUED.
  const switchingRef = useRef(false);

  // Giữ giá trị mới nhất để các callback của YouTube không đọc state cũ.
  const latest = useRef({
    isPlaying,
    volume,
    isMuted,
    onTimeUpdate,
    onDuration,
    onEnded,
    onError,
    onPlayingChange,
  });

  useEffect(() => {
    latest.current = {
      isPlaying,
      volume,
      isMuted,
      onTimeUpdate,
      onDuration,
      onEnded,
      onError,
      onPlayingChange,
    };
  });

  useImperativeHandle(ref, () => ({
    seekTo: (seconds) => playerRef.current?.seekTo(seconds, true),
  }));

  const applyVolume = (player: YouTubePlayer) => {
    player.setVolume(Math.round(latest.current.volume * 100));
    if (latest.current.isMuted) player.mute();
    else player.unMute();
  };

  useEffect(() => {
    let cancelled = false;
    // YouTube thay thế phần tử được truyền vào bằng iframe, nên tạo phần tử
    // riêng thay vì đưa node do React quản lý.
    const mountPoint = document.createElement("div");
    containerRef.current?.appendChild(mountPoint);

    loadYouTubeApi().then((YT) => {
      if (cancelled) return;

      playerRef.current = new YT.Player(mountPoint, {
        videoId: loadedVideoIdRef.current,
        width: 200,
        height: 200,
        playerVars: { playsinline: 1, controls: 0, disablekb: 1 },
        events: {
          onReady: () => {
            readyRef.current = true;
            const player = playerRef.current!;
            applyVolume(player);
            if (latest.current.isPlaying) player.playVideo();
          },
          onStateChange: ({ data }) => {
            const player = playerRef.current;
            if (!player) return;
            // loadVideoById bắn PAUSED ngay lập tức (trước UNSTARTED →
            // BUFFERING → PLAYING). Không bỏ qua thì store tưởng người dùng
            // bấm dừng và bài mới bị pause.
            if (switchingRef.current) {
              if (
                data !== YT.PlayerState.PLAYING &&
                data !== YT.PlayerState.CUED
              )
                return;
              switchingRef.current = false;
            }
            if (data === YT.PlayerState.PLAYING) {
              latest.current.onDuration(player.getDuration());
              if (!latest.current.isPlaying)
                latest.current.onPlayingChange(true);
            } else if (data === YT.PlayerState.PAUSED) {
              if (latest.current.isPlaying)
                latest.current.onPlayingChange(false);
            } else if (data === YT.PlayerState.ENDED) {
              latest.current.onEnded();
            }
          },
          onError: ({ data }) => {
            // 101/150: chủ video không cho phép nhúng.
            console.error(`YouTube player error ${data}`);
            latest.current.onError(data);
          },
        },
      });
    });

    return () => {
      cancelled = true;
      readyRef.current = false;
      playerRef.current?.destroy();
      playerRef.current = null;
      mountPoint.remove();
    };
  }, []);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current || loadedVideoIdRef.current === videoId)
      return;

    loadedVideoIdRef.current = videoId;
    switchingRef.current = true;
    if (latest.current.isPlaying) player.loadVideoById(videoId);
    else player.cueVideoById(videoId);
  }, [videoId]);

  useEffect(() => {
    const player = playerRef.current;
    if (!player || !readyRef.current) return;

    if (!isPlaying) {
      player.pauseVideo();
      return;
    }

    player.playVideo();
    // Trình duyệt chặn tự phát thì YouTube đứng yên mà không báo PAUSED,
    // nên kiểm tra lại sau một lúc và trả nút về trạng thái dừng.
    const check = window.setTimeout(() => {
      const state = player.getPlayerState();
      if (
        state === window.YT.PlayerState.UNSTARTED ||
        state === window.YT.PlayerState.CUED
      ) {
        latest.current.onPlayingChange(false);
      }
    }, 3000);

    return () => window.clearTimeout(check);
  }, [isPlaying]);

  useEffect(() => {
    if (playerRef.current && readyRef.current) applyVolume(playerRef.current);
  }, [volume, isMuted]);

  // IFrame API không có sự kiện timeupdate nên phải tự đọc tiến trình.
  // Lúc đang đổi bài, getCurrentTime() có thể còn trả thời gian của bài cũ.
  useEffect(() => {
    if (!isPlaying) return;

    const interval = window.setInterval(() => {
      if (playerRef.current && readyRef.current && !switchingRef.current) {
        latest.current.onTimeUpdate(playerRef.current.getCurrentTime());
      }
    }, 500);

    return () => window.clearInterval(interval);
  }, [isPlaying]);

  return (
    <div
      ref={containerRef}
      aria-hidden
      className="pointer-events-none fixed -bottom-[200px] -left-[200px] size-[200px] opacity-0"
    />
  );
};

export default YouTubeAudio;
