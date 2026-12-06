import { useMusicPlayerStore } from "@/stores/musicplayer.store";
import { useEffect, useRef } from "react";

const SEEK_STEP = 5;

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)
  );
}

/**
 * Phím tắt player: Space phát/dừng, ←/→ tua 5 giây.
 * `seekTo` do MusicPlayer truyền vào vì chỉ nó giữ youtubeRef / audioRef.
 */
export function usePlayerShortcuts(seekTo: (time: number) => void) {
  // Luôn giữ bản seekTo mới nhất, để listener không phải gắn lại mỗi lần render
  const seekToRef = useRef(seekTo);
  useEffect(() => {
    seekToRef.current = seekTo;
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Không chặn phím của trình duyệt (Cmd+← quay lại trang…)
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;

      // Đọc state lúc bấm phím, không lấy qua hook (tránh giá trị cũ)
      const { currentTrack, currentTime, duration, togglePlay } =
        useMusicPlayerStore.getState();
      if (!currentTrack) return;

      switch (event.code) {
        case "Space": {
          // Đang focus một nút: để nút tự xử lý Space, tránh bị bấm 2 lần
          if (event.target instanceof HTMLButtonElement) return;
          event.preventDefault(); // chặn Space cuộn trang
          if (!event.repeat) togglePlay(); // giữ phím không làm phát/dừng liên tục
          break;
        }
        case "ArrowLeft":
          event.preventDefault();
          seekToRef.current(Math.max(0, currentTime - SEEK_STEP));
          break;
        case "ArrowRight":
          event.preventDefault();
          seekToRef.current(Math.min(duration, currentTime + SEEK_STEP));
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);
}
