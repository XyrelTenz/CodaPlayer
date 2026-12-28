import { Text, View, cleanup, signal } from "nsh";
import {
  activeMatugen,
  audioStatus,
  currentTrack,
  cycleRepeatMode,
  isLiked,
  isPlaying,
  moreMenuOpen,
  muted,
  nowPlayingPanel,
  repeatMode,
  shuffle,
  skipNext,
  skipPrev,
  toggleLike,
  togglePlayPause,
  toggleShuffle,
  volume,
  volumePopoverOpen,
} from "../../core/state";
import { Icon } from "../../shared/components/Icons";
import { IconButton } from "../../shared/components/IconButton";
import { WavyProgress } from "./WavyProgress";

function statusLabel(): string | null {
  const s = audioStatus();
  if (s === "resolving") return "Connecting…";
  if (s === "buffering") return "Buffering…";
  if (s === "preview-clock") return "Preview";
  const t = currentTrack();
  if (t.isLocal) return "Local";
  if (t.isPreview) return "30s preview";
  return null;
}

/** A start this quick needs no word about it: the label would only flash. */
const STATUS_DELAY_MS = 400;

const isWaiting = () => audioStatus() === "resolving" || audioStatus() === "buffering";

function StatusChip(props: { delayed: boolean }) {
  const palette = () => activeMatugen();
  const shown = signal(!props.delayed);
  const timer = props.delayed ? setTimeout(() => shown.set(true), STATUS_DELAY_MS) : undefined;
  cleanup(() => clearTimeout(timer));
  return (
    <View
      style={{
        flexShrink: 0,
        paddingHorizontal: 10,
        paddingVertical: 3,
        borderRadius: 8,
        backgroundColor: palette().secondaryContainer,
        opacity: shown() ? 1 : 0,
        transitionProperty: "opacity",
        transitionDuration: "160ms",
      }}
    >
      <Text style={{ color: palette().onSecondaryContainer, fontSize: 11, fontWeight: "600" }}>
        {statusLabel()}
      </Text>
    </View>
  );
}

function TrackHeading(props: { stacked: boolean }) {
  const palette = () => activeMatugen();
  return (
    <View style={{ gap: 4 }}>
      <Text
        testID="np-title"
        style={{
          color: palette().onSurface,
          fontSize: props.stacked ? 24 : 36,
          lineHeight: props.stacked ? 30 : 42,
          fontWeight: "700",
          letterSpacing: props.stacked ? -0.4 : -0.8,
          numberOfLines: 2,
        }}
      >
        {currentTrack().title}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text
          style={{
            flexShrink: 1,
            color: palette().onSurfaceVariant,
            fontSize: props.stacked ? 14 : 16,
            lineHeight: 22,
            fontWeight: "500",
            numberOfLines: 1,
          }}
        >
          {currentTrack().artist} · {currentTrack().album}
        </Text>
        <If when={statusLabel() !== null}>
          <If when={isWaiting()} else={<StatusChip delayed={false} />}>
            <StatusChip delayed />
          </If>
        </If>
      </View>
    </View>
  );
}

/** The main action: a circle that offers to play, a rounded square while it does. */
function PlayButton() {
  const HEIGHT = 72;
  const palette = () => activeMatugen();
  return (
    <View
      testID="np-play-pause"
      role="button"
      accessibilityLabel={isPlaying() ? "Pause" : "Play"}
      onPress={() => togglePlayPause()}
      style={{
        width: 84,
        height: HEIGHT,
        borderRadius: isPlaying() ? 22 : HEIGHT / 2,
        backgroundColor: palette().primary,
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transitionProperty: "border-radius, background-color, transform",
        transitionTimingFunction: "spring(420, 28)",
      }}
      hoverStyle={{ backgroundColor: palette().primaryLight }}
      activeStyle={{ borderRadius: 16, scale: 0.95 }}
    >
      <Icon name={isPlaying() ? "pause" : "play"} size={30} color={palette().onPrimary} />
    </View>
  );
}

function Transport() {
  return (
    <View
      style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 }}
    >
      <IconButton
        icon="shuffle"
        label="Shuffle"
        selected={shuffle()}
        onPress={() => toggleShuffle()}
      />
      <IconButton
        icon="skip-back"
        label="Previous track"
        tone="tonal"
        width={60}
        height={56}
        iconSize={24}
        onPress={() => skipPrev()}
      />
      <PlayButton />
      <IconButton
        icon="skip-forward"
        label="Next track"
        tone="tonal"
        width={60}
        height={56}
        iconSize={24}
        onPress={() => skipNext()}
      />
      <IconButton
        icon={repeatMode() === "one" ? "repeat-one" : "repeat"}
        label="Repeat"
        selected={repeatMode() !== "off"}
        onPress={() => cycleRepeatMode()}
      />
    </View>
  );
}

/** Title, progress and transport. */
export function PlayerControls(props: { stacked: boolean }) {
  return (
    <View style={{ gap: props.stacked ? 8 : 14 }}>
      <TrackHeading stacked={props.stacked} />
      <WavyProgress />
      <Transport />
    </View>
  );
}

/** Material's floating toolbar: what acts on the track, and what the other side shows. */
export function PlayerToolbar(props: { vertical: boolean }) {
  const liked = () => isLiked(currentTrack().id);
  return (
    <View
      onPress={() => {}}
      style={{
        flexDirection: props.vertical ? "column" : "row",
        alignItems: "center",
        gap: 4,
        padding: 6,
        borderRadius: 28,
        backgroundColor: activeMatugen().surfaceContainerHigh,
        boxShadow: "0 6px 20px rgba(0, 0, 0, 0.36)",
      }}
    >
      <IconButton
        icon={liked() ? "heart-filled" : "heart"}
        label={liked() ? "Unlike track" : "Like track"}
        iconColor={liked() ? "#fb7185" : undefined}
        onPress={() => toggleLike(currentTrack().id)}
      />
      <IconButton
        testID="np-volume-btn"
        icon={muted() || volume() === 0 ? "volume-muted" : "volume"}
        label="Volume"
        selected={volumePopoverOpen()}
        onPress={() => {
          moreMenuOpen.set(false);
          volumePopoverOpen.update((v) => !v);
        }}
      />
      <IconButton
        testID="np-lyrics-btn"
        icon="lyrics"
        label="Lyrics"
        selected={nowPlayingPanel() === "lyrics"}
        onPress={() => nowPlayingPanel.set("lyrics")}
      />
      <IconButton
        testID="np-queue-btn"
        icon="queue"
        label="Queue"
        selected={nowPlayingPanel() === "queue"}
        onPress={() => nowPlayingPanel.set("queue")}
      />
      <IconButton
        testID="np-more-btn"
        icon="more"
        label="More options"
        selected={moreMenuOpen()}
        onPress={() => {
          volumePopoverOpen.set(false);
          moreMenuOpen.update((v) => !v);
        }}
      />
    </View>
  );
}
