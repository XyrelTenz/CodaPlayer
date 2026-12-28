import { Scroll, Text, View } from "nsh";
import {
  activeMatugen,
  currentTrack,
  cycleRepeatMode,
  playTrack,
  preloadOnHover,
  playingNextTracks,
  repeatMode,
  shuffle,
  toggleShuffle,
} from "../../core/state";
import type { Track } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { IconButton } from "../../shared/components/IconButton";

function SectionTitle(props: { children: string }) {
  return (
    <Text style={{ color: activeMatugen().onSurface, fontSize: 16, fontWeight: "600" }}>
      {props.children}
    </Text>
  );
}

function QueueRow(props: { track: Track; current?: boolean }) {
  const palette = () => activeMatugen();
  return (
    <View
      testID={props.current ? undefined : `queue-item-${props.track.id}`}
      role={props.current ? undefined : "button"}
      onMouseEnter={props.current ? undefined : () => preloadOnHover(props.track)}
      onPress={props.current ? undefined : () => playTrack(props.track.id)}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 8,
        borderRadius: 18,
        backgroundColor: props.current ? palette().secondaryContainer : "transparent",
        cursor: props.current ? "default" : "pointer",
        transitionProperty: "background-color",
        transitionDuration: "120ms",
      }}
      hoverStyle={props.current ? undefined : { backgroundColor: "rgba(255, 255, 255, 0.08)" }}
      activeStyle={props.current ? undefined : { backgroundColor: "rgba(255, 255, 255, 0.12)" }}
    >
      <AlbumArt
        track={props.track}
        width={44}
        height={44}
        borderRadius={12}
        showWordmark={false}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text
          style={{
            color: props.current ? palette().onSecondaryContainer : palette().onSurface,
            fontSize: 14,
            fontWeight: "600",
            numberOfLines: 1,
          }}
        >
          {props.track.title}
        </Text>
        <Text style={{ color: palette().onSurfaceVariant, fontSize: 12, numberOfLines: 1 }}>
          {props.track.artist}
        </Text>
      </View>
    </View>
  );
}

export function QueuePane(props: { stacked: boolean }) {
  return (
    <View
      testID="queue-pane"
      style={{
        flex: 1,
        paddingTop: props.stacked ? 6 : 96,
        paddingRight: props.stacked ? 0 : 12,
        gap: 12,
      }}
    >
      <SectionTitle>Now playing</SectionTitle>
      <QueueRow track={currentTrack()} current />

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <SectionTitle>Playing next</SectionTitle>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <IconButton
            icon="shuffle"
            label="Shuffle queue"
            height={40}
            iconSize={18}
            selected={shuffle()}
            onPress={() => toggleShuffle()}
          />
          <IconButton
            icon={repeatMode() === "one" ? "repeat-one" : "repeat"}
            label="Repeat queue"
            height={40}
            iconSize={18}
            selected={repeatMode() !== "off"}
            onPress={() => cycleRepeatMode()}
          />
        </View>
      </View>

      <Scroll style={{ flex: 1 }} contentStyle={{ gap: 2, paddingBottom: 24 }}>
        <Each of={playingNextTracks()} key={(t) => t.id}>
          {(track) => <QueueRow track={track()} />}
        </Each>
      </Scroll>
    </View>
  );
}
