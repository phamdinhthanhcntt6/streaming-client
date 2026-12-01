import type { PlayHistoryItem } from "@/services/music.service";
import { useMusicPlayerStore } from "@/stores/musicplayer.store";

export const joinArtists = (artists: Array<{ name: string }>) =>
  artists.map((artist) => artist.name).join(" & ");

// Play / pause logic shared by the Overview cards and the History list
const usePlayHistoryTrack = (
  item: PlayHistoryItem,
  nextItem: PlayHistoryItem | null,
) => {
  // One selector per field: re-render only when these change,
  // not on every currentTime tick of the player
  const playerState = useMusicPlayerStore((s) => s.state);
  const currentTrackId = useMusicPlayerStore((s) => s.currentTrackId);
  const setPlayerState = useMusicPlayerStore((s) => s.setState);
  const setCurrentTrack = useMusicPlayerStore((s) => s.setCurrentTrack);
  const setIsOpen = useMusicPlayerStore((s) => s.setIsOpen);

  const { track } = item;
  const isCurrent = currentTrackId === track.id;
  const isPlaying = isCurrent && playerState === "playing";

  const togglePlay = () => {
    if (isPlaying) return setPlayerState("paused");
    // Same track but paused: resume instead of restarting from 0:00
    if (isCurrent) return setPlayerState("playing");

    setCurrentTrack(
      {
        id: track.id,
        title: track.title,
        artistName: joinArtists(track.artists),
        coverUrl: track.coverUrl,
        audioUrl: track.audioUrl,
        durationMs: track.durationMs,
      },
      nextItem
        ? {
            id: nextItem.track.id,
            title: nextItem.track.title,
            artistName: joinArtists(nextItem.track.artists),
          }
        : null,
    );
    setPlayerState("playing");
    setIsOpen(true);
  };

  return { isCurrent, isPlaying, togglePlay };
};

export default usePlayHistoryTrack;
