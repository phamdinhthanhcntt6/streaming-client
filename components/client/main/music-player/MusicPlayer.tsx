"use client";

import ExpandIcon from "@/components/icons/ExpandIcon";
import QueueIcon from "@/components/icons/QueueIcon";
import { getYouTubeVideoId } from "@/lib/youtube";
import { useMusicPlayerStore } from "@/stores/musicplayer.store";
import {
  Heart,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useState, useEffect, useMemo, useRef } from "react";
import YouTubeAudio, { type YouTubeAudioHandle } from "./YouTubeAudio";
import useRecordPlay from "@/hooks/useRecordPlay";
import { usePlayerShortcuts } from "@/hooks/usePlayerShortcuts";
import QueuePanel from "./QueuePanel";
import Image from "next/image";
import { toast } from "sonner";
import { useMediaSession } from "@/hooks/useMediaSession";

const WAVEFORM_BAR_COUNT = 53;

function getWaveformHeights(seedText = "") {
  // Băm id thành số (FNV-1a) rồi dùng làm hạt giống cho bộ sinh số mulberry32.
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    seed = Math.imul(seed ^ seedText.charCodeAt(i), 16777619);
  }
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Mỗi bài có 3–5 đoạn "điệp khúc" to hơn, đặt ngẫu nhiên.
  const peaks = Array.from({ length: 3 + Math.floor(random() * 3) }, () => ({
    center: 0.15 + random() * 0.75,
    width: 0.04 + random() * 0.08,
  }));

  const raw = Array.from({ length: WAVEFORM_BAR_COUNT }, (_, i) => {
    const x = i / (WAVEFORM_BAR_COUNT - 1);
    // Nhỏ dần ở đầu và cuối bài (intro / outro).
    const fade = Math.min(1, x / 0.12, (1 - x) / 0.1);
    const chorus = Math.max(
      ...peaks.map((p) => Math.exp(-(((x - p.center) / p.width) ** 2))),
    );
    return fade * (0.15 + 0.4 * chorus + 0.45 * random());
  });

  // Làm mượt với hai thanh bên cạnh để sóng liền mạch hơn.
  return raw.map((value, i) => {
    const prev = raw[i - 1] ?? value;
    const next = raw[i + 1] ?? value;
    const smooth = (prev + value * 3 + next) / 5;
    return Math.round(15 + Math.min(1, smooth) * 85);
  });
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function playbackErrorReason(code?: number) {
  if (code === 101 || code === 150)
    return "the owner doesn't allow it to be played here";
  if (code === 100) return "the video was removed or is private";
  return "the audio couldn't be loaded";
}

const MusicPlayer = () => {
  const {
    state,
    currentTrack,
    isOpen,
    currentTime,
    duration,
    volume,
    isMuted,
    isShuffle,
    repeatMode,
    setIsOpen,
    setCurrentTime,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    togglePlay,
    setDuration,
    setState,
    prev,
    next,
    queueIndex,
  } = useMusicPlayerStore();
  // Bài kế tiếp tính từ hàng đợi, không lưu riêng trong store nữa
  const nextTrack = useMusicPlayerStore(
    (s) => s.queue[s.queueIndex + 1] ?? null,
  );

  useRecordPlay();

  const [isQueueOpen, setIsQueueOpen] = useState<boolean>(false);
  const [isHoveredWaveform, setIsHoveredWaveform] = useState<number | null>(
    null,
  );
  const isPlaying = state === "playing";

  const audioRef = useRef<HTMLAudioElement>(null);
  const errorStreakRef = useRef(0);
  const youtubeRef = useRef<YouTubeAudioHandle>(null);
  // Audio im lặng chạy song song với bài YouTube, để trình duyệt dùng MediaSession của trang này
  // (thay vì của iframe YouTube) → phím ⏮ ⏭ gọi được handler của app
  const silentAudioRef = useRef<HTMLAudioElement>(null);
  const youtubeVideoId = getYouTubeVideoId(currentTrack?.audioUrl);
  const waveformHeights = useMemo(
    () => getWaveformHeights(currentTrack?.id),
    [currentTrack?.id],
  );

  useEffect(() => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.play().catch(console.error);
    } else {
      audioRef.current.pause();
    }
  }, [isPlaying, currentTrack?.audioUrl]);

  // Audio im lặng phát / dừng theo store (chỉ tồn tại khi đang phát bài YouTube)
  useEffect(() => {
    const el = silentAudioRef.current;
    if (!el) return;
    if (isPlaying) el.play().catch(() => {});
    else el.pause();
  }, [isPlaying, youtubeVideoId]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = volume;
    audioRef.current.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
    useMusicPlayerStore.persist.rehydrate();
  }, []);

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const seekTo = (time: number) => {
    setCurrentTime(time);
    if (youtubeVideoId) youtubeRef.current?.seekTo(time);
    else if (audioRef.current) audioRef.current.currentTime = time;
  };

  // Space phát/dừng, ←/→ tua 5s (phải gọi trước `return null` bên dưới)
  usePlayerShortcuts(seekTo);

  const handlePrev = () => {
    if (currentTime > 3 || queueIndex <= 0) return seekTo(0);
    prev();
  };

  useMediaSession({ seekTo, onPrev: handlePrev });

  const handleEnded = () => {
    if (repeatMode === "one") {
      seekTo(0);
      if (!youtubeVideoId) audioRef.current?.play().catch(console.error);
      return;
    }
    if (nextTrack || repeatMode === "all") next();
    else setState("paused");
  };

  const handlePlaybackError = (code?: number) => {
    const { queue, queueIndex, repeatMode } = useMusicPlayerStore.getState();
    errorStreakRef.current += 1;
    const hasNext = queueIndex < queue.length - 1 || repeatMode === "all";
    const allFailed = errorStreakRef.current >= queue.length;

    if (!hasNext || allFailed) {
      setState("paused");
      toast.error(
        allFailed && queue.length > 1
          ? "None of the songs in the queue can be played."
          : `Can't play "${currentTrack?.title}": ${playbackErrorReason(code)}.`,
        { id: "playback-error" },
      );
      return;
    }
    toast.error(
      `Can't play "${currentTrack?.title}": ${playbackErrorReason(code)}. Skipping…`,
      { id: "playback-error" },
    );
    next();
  };

  // Tính phần trăm tiến trình hiện tại
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;
  const activeBarCount = Math.round(
    (progressPercent / 100) * waveformHeights.length,
  );

  const handleSeek = (index: number) => {
    const targetPercent = (index + 1) / waveformHeights.length;
    const newTime = Math.round(targetPercent * duration);
    setCurrentTime(newTime);
    if (youtubeVideoId) {
      youtubeRef.current?.seekTo(newTime);
    } else if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  // Chưa chọn bài nào thì không hiện player.
  if (!currentTrack) return null;

  return (
    <>
      {youtubeVideoId ? (
        <>
          <YouTubeAudio
            ref={youtubeRef}
            videoId={youtubeVideoId}
            isPlaying={isPlaying}
            volume={volume}
            isMuted={isMuted}
            onTimeUpdate={setCurrentTime}
            onDuration={setDuration}
            onEnded={handleEnded}
            onError={handlePlaybackError}
            onPlayingChange={(playing) => {
              if (playing) errorStreakRef.current = 0;
              setState(playing ? "playing" : "paused");
            }}
          />
          {/* Không gắn onPlay/onPause/onError: chỉ đi theo store, không ghi vào store */}
          <audio
            ref={silentAudioRef}
            src="/media/silence.wav"
            loop
            preload="auto"
          />
        </>
      ) : (
        <audio
          ref={audioRef}
          src={currentTrack.audioUrl}
          onTimeUpdate={handleTimeUpdate}
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
          onPlay={() => setState("playing")}
          onPlaying={() => (errorStreakRef.current = 0)}
          onPause={() => setState("paused")}
          onError={() => handlePlaybackError()}
        />
      )}
      {/* Small Player (Minimized state) */}
      <div
        className={`cubic-bezier(0.4, 0, 0.2, 1) fixed right-6 bottom-6 z-50 transition-all duration-500 ${
          isOpen
            ? "pointer-events-none translate-y-8 opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="group flex items-center gap-3 rounded-full border border-slate-100 bg-white/95 px-4 py-2.5 shadow-[0_10px_30px_rgba(0,0,0,0.12)] backdrop-blur transition hover:scale-105 hover:shadow-[0_14px_35px_rgba(0,0,0,0.16)]"
        >
          <div className="relative flex size-8 items-center justify-center overflow-hidden rounded-full bg-[#0075FF] text-white">
            {isPlaying ? (
              <Music className="size-4 animate-bounce" />
            ) : (
              <Play className="ml-0.5 size-4 fill-white" />
            )}
          </div>
          <div className="text-left">
            <p className="line-clamp-1 max-w-32 text-xs font-bold text-slate-800">
              {currentTrack.title}
            </p>
            <p className="line-clamp-1 max-w-32 text-[10px] text-slate-400">
              {currentTrack.artistName}
            </p>
          </div>
        </button>
      </div>

      {/* Large Player (Expanded state) */}
      <div
        className={`fixed right-6 bottom-6 z-50 origin-bottom-right transition-all duration-500 ${
          isOpen
            ? "translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-4 scale-75 opacity-0"
        }`}
      >
        {/* Figma: 480 × 380, radius 12, padding 12 → w-120 / h-95 / rounded-[0.75rem] / p-3 (thang spacing 1 = 4px).
            rounded-xl của theme shadcn = 14px nên không dùng được.
            h-95 chỉ khi queue mở: lúc đóng card cao theo nội dung để không thừa khoảng trắng. */}
        <div
          className={`flex w-120 max-w-[calc(100vw-2rem)] flex-col rounded-[0.75rem] border border-slate-100 bg-white p-3 shadow-[0_20px_50px_rgba(0,0,0,0.12)] transition-all ${
            isQueueOpen ? "h-95" : ""
          }`}
        >
          {/* Queue mở (theo Figma): ảnh bìa lớn bên trái + danh sách Next up bên phải, nằm trong card */}
          {isQueueOpen && (
            // flex-1: khối này lấy phần chiều cao còn lại của card; ảnh bìa vuông cao bằng khối,
            // QueuePanel dùng h-full nên tự cuộn trong khung này
            <div className="mb-3 flex min-h-0 flex-1 gap-3">
              <div className="relative aspect-square h-full shrink-0 overflow-hidden rounded-lg bg-slate-100 shadow-sm">
                {currentTrack.coverUrl ? (
                  // Khung co giãn theo chiều cao card nên dùng fill; sizes ~ kích thước hiển thị thật
                  <Image
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="object-cover"
                    fill
                    sizes="192px"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center bg-gradient-to-br from-teal-400 to-sky-500 text-white">
                    <Music className="size-10" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <QueuePanel />
              </div>
            </div>
          )}

          {/* Hàng 1: Thumbnail + Title + Artist + Nút Tim / Đóng */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3.5">
              {/* Ảnh bìa nhỏ: ẩn khi queue mở vì đã có ảnh bìa lớn ở trên */}
              {!isQueueOpen && (
                <div className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-slate-100 shadow-sm">
                  {currentTrack?.coverUrl ? (
                    <Image
                      src={currentTrack.coverUrl}
                      alt={currentTrack.title}
                      className="size-full object-cover"
                      width={56}
                      height={56}
                    />
                  ) : (
                    <div className="flex size-full items-center justify-center bg-gradient-to-br from-teal-400 to-sky-500 text-white">
                      <Music className="size-6" />
                    </div>
                  )}
                </div>
              )}

              {/* Tên bài hát & Nghệ sĩ */}
              <div className="min-w-0">
                <h3 className="truncate text-lg font-bold tracking-tight text-slate-900">
                  {currentTrack.title}
                </h3>
                <p className="truncate text-sm font-normal text-slate-500">
                  {currentTrack.artistName}
                </p>
              </div>
            </div>

            {/* Cụm icon góc phải: Tim & Nút thu nhỏ */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  currentTrack &&
                  useMusicPlayerStore
                    .getState()
                    .setTrackFavorite(currentTrack.id, !currentTrack.isFavorite)
                }
                className="grid size-9 place-items-center rounded-full text-slate-600 transition hover:bg-slate-50 active:scale-95"
                aria-label="Thêm vào yêu thích"
              >
                <Heart
                  className={`size-6 stroke-[1.6] transition-colors ${
                    currentTrack?.isFavorite
                      ? "fill-rose-500 text-rose-500"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Hàng 2: Sóng âm thanh dạng Waveform + Thời gian */}
          <div className="mt-4 flex items-center gap-3">
            <span className="w-10 shrink-0 text-left text-xs font-medium text-slate-500">
              {formatTime(currentTime)}
            </span>

            {/* Dải sóng âm thanh */}
            <div
              className="flex h-10 flex-1 cursor-pointer items-center justify-between gap-[2px] py-1"
              onMouseLeave={() => setIsHoveredWaveform(null)}
            >
              {waveformHeights.map((heightPercent, idx) => {
                const isPlayed = idx < activeBarCount;
                const isHovered =
                  isHoveredWaveform !== null && idx <= isHoveredWaveform;

                return (
                  <button
                    type="button"
                    key={idx}
                    onClick={() => handleSeek(idx)}
                    onMouseEnter={() => setIsHoveredWaveform(idx)}
                    className="group relative flex h-full flex-1 items-center justify-center p-0 focus:outline-none"
                    aria-label={`Tua đến ${Math.round(((idx + 1) / waveformHeights.length) * 100)}%`}
                  >
                    <span
                      style={{ height: `${heightPercent}%` }}
                      className={`w-full max-w-[3px] rounded-full transition-all duration-150 ${
                        isHovered
                          ? "scale-y-110 bg-[#0075FF]/80"
                          : isPlayed
                            ? "bg-[#0075FF]"
                            : "bg-slate-200"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <span className="w-10 shrink-0 text-right text-xs font-medium text-slate-500">
              {formatTime(duration)}
            </span>
          </div>

          {/* Hàng 3: Các nút điều khiển & Âm lượng */}
          <div className="mt-3 flex items-center justify-between">
            {/* Cụm chỉnh Volume bên trái */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleMute}
                className="text-slate-600 transition hover:text-slate-900"
                aria-label={isMuted ? "Bật âm thanh" : "Tắt âm thanh"}
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="size-5" />
                ) : (
                  <Volume2 className="size-5" />
                )}
              </button>
              <div className="relative flex w-16 items-center">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="h-1 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-[#0075FF] focus:outline-none"
                />
              </div>
            </div>

            {/* Cụm điều khiển ở giữa (Shuffle, Prev, Play/Pause, Next, Repeat) */}
            <div className="flex items-center gap-3">
              {/* Nút Shuffle */}
              <button
                type="button"
                onClick={toggleShuffle}
                className={`transition hover:scale-110 ${
                  isShuffle
                    ? "text-[#0075FF]"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Phát ngẫu nhiên"
              >
                <Shuffle className="size-4" />
              </button>

              {/* Nút Previous */}
              <button
                type="button"
                onClick={handlePrev}
                className="text-slate-600 transition hover:scale-110 hover:text-slate-900 active:scale-95"
                title="Bài trước"
              >
                <SkipBack className="size-5" />
              </button>

              {/* Nút Play / Pause hình tròn màu xanh nổi bật */}
              <button
                type="button"
                onClick={togglePlay}
                className="flex size-11 items-center justify-center rounded-full bg-[#0075FF] text-white shadow-[0_4px_14px_rgba(0,117,255,0.4)] transition hover:scale-105 hover:bg-[#0066DF] active:scale-95"
                aria-label={isPlaying ? "Tạm dừng" : "Phát"}
              >
                {isPlaying ? (
                  <Pause className="size-5 fill-white text-white" />
                ) : (
                  <Play className="ml-0.5 size-5 fill-white text-white" />
                )}
              </button>

              {/* Nút Next */}
              <button
                type="button"
                onClick={next}
                className="text-slate-600 transition hover:scale-110 hover:text-slate-900 active:scale-95"
                title="Bài tiếp theo"
              >
                <SkipForward className="size-5" />
              </button>

              {/* Nút Repeat */}
              <button
                type="button"
                onClick={toggleRepeat}
                className={`transition hover:scale-110 ${
                  repeatMode !== "off"
                    ? "text-[#0075FF]"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title={`Lặp lại: ${repeatMode}`}
              >
                {repeatMode === "one" ? (
                  <Repeat1 className="size-4" />
                ) : (
                  <Repeat className="size-4" />
                )}
              </button>
            </div>

            {/* Cụm icon bên phải: Playlist & Mở rộng */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-expanded={isQueueOpen}
                className={`transition hover:scale-105 ${
                  isQueueOpen
                    ? "text-[#0075FF]"
                    : "text-slate-600 hover:text-slate-900"
                }`}
                title="Queue"
                onClick={() => setIsQueueOpen((open) => !open)}
              >
                <QueueIcon className="size-5" />
              </button>
              <button
                type="button"
                className="cursor-pointer text-slate-600 transition hover:scale-105 hover:text-slate-900"
                title="Toàn màn hình / Mở rộng"
                onClick={() => {
                  setIsOpen(false);
                  setIsQueueOpen(false);
                }}
              >
                <ExpandIcon />
              </button>
            </div>
          </div>

          {/* Hàng 4: Đường kẻ ngang & "Next up: <bài> • <nghệ sĩ>" */}
          {nextTrack && !isQueueOpen && (
            <div className="mt-4 flex items-center border-t border-slate-100 pt-3 text-sm">
              <span className="shrink-0 font-bold text-slate-700">
                Next up:
              </span>
              <span className="ml-2 truncate font-normal text-slate-500">
                {`${nextTrack.title} • ${nextTrack.artistName}`}
              </span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default MusicPlayer;
