import { Scroll, Text, View, windowSize } from "nsh";
import { STATS_FAN_TRACK_IDS } from "../../core/data/catalog";
import { createKeyedEntrance } from "../../core/motion";
import {
  createPlaylistOpen,
  formattedListenedTime,
  getTrack,
  importLocalAudioFiles,
  isLiked,
  libraryTab,
  likedTracks,
  localTracks,
  playTrack,
  playlists,
  recentTracks,
  sidebarExpanded,
  toggleLike,
  totalPlays,
  tracks,
} from "../../core/state";
import type { LibraryTab, Track } from "../../core/types/music";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";

const TABS: { id: LibraryTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "playlists", label: "Playlists" },
  { id: "liked", label: "Liked" },
  { id: "history", label: "History" },
  { id: "devices", label: "From devices" },
];

function TrackRow(props: { track: Track }) {
  const liked = () => isLiked(props.track.id);
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingVertical: 4,
        paddingHorizontal: 6,
        borderRadius: 10,
      }}
      hoverStyle={{ backgroundColor: "rgba(255,255,255,0.06)" }}
    >
      <View
        role="button"
        onPress={() => playTrack(props.track.id)}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 3,
          paddingHorizontal: 2,
          cursor: "pointer",
        }}
        activeStyle={{ opacity: 0.8 }}
      >
        <AlbumArt
          track={props.track}
          width={42}
          height={42}
          borderRadius={8}
          showWordmark={false}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            style={{
              color: "#f4f4f5",
              fontSize: 13.5,
              fontWeight: "600",
              numberOfLines: 1,
            }}
          >
            {props.track.title}
          </Text>
          <Text
            style={{
              color: "rgba(255,255,255,0.52)",
              fontSize: 11.5,
              numberOfLines: 1,
            }}
          >
            {props.track.artist}
          </Text>
        </View>
      </View>
      <View
        role="button"
        accessibilityLabel={liked() ? "Unlike song" : "Like song"}
        onPress={() => toggleLike(props.track.id)}
        style={{
          width: 30,
          height: 30,
          borderRadius: 15,
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
      >
        <Icon
          name={liked() ? "heart-filled" : "heart"}
          size={15}
          color={liked() ? "#f43f5e" : "rgba(255,255,255,0.40)"}
        />
      </View>
    </View>
  );
}

export function LibraryScreen() {
  const winW = () => windowSize().width || 1280;
  const isCompactBottom = () => winW() < 560;
  const isTwoByTwo = () => winW() < 920;
  const isStackedStats = () => winW() < 640;
  const showFanCovers = () => winW() >= 760 || winW() < 640;

  const leftPad = () => {
    if (winW() < 620) return 20;
    return sidebarExpanded() ? 76 : 56;
  };
  const rightPad = () => (winW() < 620 ? 20 : 32);

  const tabMotion = createKeyedEntrance(libraryTab, 240);

  const fanTracks = () =>
    STATS_FAN_TRACK_IDS.map((id) => getTrack(id)).filter((t): t is Track => Boolean(t));

  const peekTrack = () => getTrack("waste-of-time") ?? tracks()[0];

  const bentoCardWidth = () => (isTwoByTwo() ? "48.2%" : "23.8%");

  return (
    <Scroll
      testID="library-screen"
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentStyle={{
        paddingTop: isCompactBottom() ? 58 : 74,
        paddingLeft: leftPad(),
        paddingRight: rightPad(),
        paddingBottom: isCompactBottom() ? 92 : 48,
        gap: 20,
      }}
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: "#ffffff", fontSize: 34, fontWeight: "700", letterSpacing: -0.6 }}>
          Library
        </Text>
        <Text style={{ color: "rgba(255,255,255,0.58)", fontSize: 13 }}>
          Your playlists and liked songs
        </Text>
      </View>

      <Scroll
        horizontal
        scrollbar={false}
        contentStyle={{ flexDirection: "row", gap: 8, paddingVertical: 2 }}
      >
        <Each of={TABS} key={(t) => t.id}>
          {(tab) => {
            const active = () => libraryTab() === tab().id;
            return (
              <View
                testID={`lib-tab-${tab().id}`}
                role="button"
                accessibilityLabel={`Show ${tab().label}`}
                onPress={() => libraryTab.set(tab().id)}
                style={{
                  height: 32,
                  paddingHorizontal: 16,
                  borderRadius: 16,
                  backgroundColor: active() ? "#ffffff" : "rgba(255,255,255,0.09)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  transitionProperty: "background-color, transform",
                  transitionDuration: 160,
                }}
                hoverStyle={{
                  backgroundColor: active() ? "#ffffff" : "rgba(255,255,255,0.16)",
                }}
                activeStyle={{ scale: 0.95 }}
              >
                <Text
                  style={{
                    color: active() ? "#000000" : "#e4e4e7",
                    fontSize: 12.5,
                    fontWeight: "600",
                  }}
                >
                  {tab().label}
                </Text>
              </View>
            );
          }}
        </Each>
      </Scroll>

      <View
        style={{
          gap: 20,
          opacity: tabMotion,
          transform: [
            {
              translateY: tabMotion.interpolate({
                inputRange: [0, 1],
                outputRange: [8, 0],
              }),
            },
          ],
        }}
      >
        <If when={libraryTab() === "all"}>
          {/* DECEMBER 2026 so far banner (Screenshot 6) */}
          <View
            testID="library-stats-card"
            style={{
              borderRadius: 18,
              backgroundColor: "#141416",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.06)",
              paddingHorizontal: 22,
              paddingVertical: 18,
              flexDirection: isStackedStats() ? "column" : "row",
              alignItems: isStackedStats() ? "flex-start" : "center",
              justifyContent: "space-between",
              gap: 18,
              overflow: "hidden",
            }}
          >
            <View style={{ gap: 10, flex: 1, minWidth: 0 }}>
              <Text style={{ color: "rgba(255,255,255,0.82)", fontSize: 12, fontWeight: "700" }}>
                DECEMBER 2026 so far
              </Text>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 24 }}>
                <View>
                  <Text
                    style={{
                      color: "#ffffff",
                      fontSize: 30,
                      fontWeight: "700",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {totalPlays()}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5 }}>
                    plays
                  </Text>
                </View>
                <View>
                  <Text
                    style={{
                      color: "#ffffff",
                      fontSize: 30,
                      fontWeight: "700",
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formattedListenedTime()}
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5 }}>
                    listened
                  </Text>
                </View>
              </View>
              <Text style={{ color: "rgba(255,255,255,0.58)", fontSize: 12, numberOfLines: 1 }}>
                Most played: FM Static · Alan Walker · Au/Ra
              </Text>
            </View>

            <If when={showFanCovers()}>
              <View
                style={{
                  width: 210,
                  height: 78,
                  position: "relative",
                  flexShrink: 0,
                  justifyContent: "center",
                }}
              >
                <Each of={fanTracks()} key={(t) => t.id}>
                  {(track, idx) => {
                    const offsets = [0, 44, 88, 132];
                    const angles = ["-7deg", "-2deg", "3deg", "8deg"];
                    const zOrders = [2, 3, 4, 1];
                    return (
                      <View
                        style={{
                          position: "absolute",
                          left: offsets[idx()] ?? 0,
                          top: 8,
                          zIndex: zOrders[idx()] ?? 1,
                          transform: [{ rotate: angles[idx()] ?? "0deg" }],
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: "rgba(255,255,255,0.14)",
                        }}
                      >
                        <AlbumArt
                          track={track()}
                          width={64}
                          height={64}
                          borderRadius={7}
                        />
                      </View>
                    );
                  }}
                </Each>
              </View>
            </If>
          </View>

          {/* 4 Bento cards */}
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <View
              role="button"
              onPress={() => libraryTab.set("liked")}
              style={{
                width: bentoCardWidth(),
                minHeight: 98,
                borderRadius: 16,
                backgroundColor: "#1a1a1c",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
                padding: 16,
                gap: 4,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "#232326" }}
              activeStyle={{ scale: 0.98 }}
            >
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                Liked songs
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 11.5 }}>
                {likedTracks().length === 0
                  ? "No songs yet"
                  : `${likedTracks().length} ${likedTracks().length === 1 ? "song" : "songs"}`}
              </Text>
            </View>

            <View
              role="button"
              onPress={() => libraryTab.set("playlists")}
              style={{
                width: bentoCardWidth(),
                minHeight: 98,
                borderRadius: 16,
                backgroundColor: "#1a1a1c",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
                padding: 16,
                gap: 4,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "#232326" }}
              activeStyle={{ scale: 0.98 }}
            >
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                Playlists
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 11.5 }}>
                {playlists().length} playlists
              </Text>
            </View>

            <View
              role="button"
              onPress={() => libraryTab.set("history")}
              style={{
                width: bentoCardWidth(),
                minHeight: 98,
                borderRadius: 16,
                backgroundColor: "#1a1a1c",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
                padding: 16,
                gap: 4,
                overflow: "hidden",
                position: "relative",
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "#232326" }}
              activeStyle={{ scale: 0.98 }}
            >
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                Played lately
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 11.5 }}>
                {tracks().length + 36} songs
              </Text>
              <View
                style={{
                  position: "absolute",
                  right: 8,
                  bottom: -6,
                  transform: [{ rotate: "-6deg" }],
                  borderRadius: 8,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.12)",
                  pointerEvents: "none",
                }}
              >
                <AlbumArt track={peekTrack()} width={54} height={54} borderRadius={7} />
              </View>
            </View>

            <View
              role="button"
              onPress={() => libraryTab.set("devices")}
              style={{
                width: bentoCardWidth(),
                minHeight: 98,
                borderRadius: 16,
                backgroundColor: "#1a1a1c",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.06)",
                padding: 16,
                gap: 4,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "#232326" }}
              activeStyle={{ scale: 0.98 }}
            >
              <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "700" }}>
                From devices
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 11.5 }}>
                {localTracks().length === 0 ? "0 playlists" : `${localTracks().length} local tracks`}
              </Text>
            </View>
          </View>

          <View style={{ gap: 8, marginTop: 6 }}>
            <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "700" }}>
              Played lately
            </Text>
            <View style={{ gap: 2 }}>
              <Each of={recentTracks()} key={(t) => t.id}>
                {(track) => <TrackRow track={track()} />}
              </Each>
            </View>
          </View>
        </If>

        <If when={libraryTab() === "playlists"}>
          <View style={{ gap: 14 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
                Playlists
              </Text>
              <View
                role="button"
                onPress={() => createPlaylistOpen.set(true)}
                style={{
                  height: 32,
                  paddingHorizontal: 14,
                  borderRadius: 16,
                  backgroundColor: "#ffffff",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
                activeStyle={{ scale: 0.95 }}
              >
                <Icon name="plus" size={14} color="#000000" />
                <Text style={{ color: "#000000", fontSize: 12.5, fontWeight: "600" }}>
                  New playlist
                </Text>
              </View>
            </View>
            <If
              when={playlists().length > 0}
              else={
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: "#141416",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.06)",
                    padding: 28,
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Icon name="library" size={26} color="rgba(255,255,255,0.4)" />
                  <Text style={{ color: "#e4e4e7", fontSize: 14, fontWeight: "600" }}>
                    No playlists yet
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 12.5 }}>
                    Create your first playlist to organize favorite tracks.
                  </Text>
                </View>
              }
            >
              <View style={{ gap: 10 }}>
                <Each of={playlists()} key={(p) => p.id}>
                  {(pl) => (
                    <View
                      style={{
                        borderRadius: 14,
                        backgroundColor: "#161618",
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.06)",
                        padding: 14,
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                      }}
                    >
                      <View style={{ gap: 2 }}>
                        <Text style={{ color: "#ffffff", fontSize: 14, fontWeight: "600" }}>
                          {pl().name}
                        </Text>
                        <Text style={{ color: "rgba(255,255,255,0.5)", fontSize: 12 }}>
                          {pl().description} · {pl().trackIds.length} songs
                        </Text>
                      </View>
                    </View>
                  )}
                </Each>
              </View>
            </If>
          </View>
        </If>

        <If when={libraryTab() === "liked"}>
          <View style={{ gap: 10 }}>
            <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
              Liked songs
            </Text>
            <If
              when={likedTracks().length > 0}
              else={
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: "#141416",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.06)",
                    padding: 28,
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Icon name="heart" size={24} color="rgba(255,255,255,0.4)" />
                  <Text style={{ color: "#e4e4e7", fontSize: 14, fontWeight: "600" }}>
                    No liked songs yet
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 12.5 }}>
                    Tap the heart icon on any song to save it here.
                  </Text>
                </View>
              }
            >
              <View style={{ gap: 2 }}>
                <Each of={likedTracks()} key={(t) => t.id}>
                  {(track) => <TrackRow track={track()} />}
                </Each>
              </View>
            </If>
          </View>
        </If>

        <If when={libraryTab() === "history"}>
          <View style={{ gap: 10 }}>
            <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
              History
            </Text>
            <View style={{ gap: 2 }}>
              <Each of={recentTracks()} key={(t) => t.id}>
                {(track) => <TrackRow track={track()} />}
              </Each>
            </View>
          </View>
        </If>

        <If when={libraryTab() === "devices"}>
          <View style={{ gap: 12 }}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: 10,
              }}
            >
              <Text style={{ color: "#f4f4f5", fontSize: 16, fontWeight: "700" }}>
                From devices
              </Text>
              <View
                role="button"
                onPress={() => importLocalAudioFiles("files")}
                style={{
                  height: 32,
                  paddingHorizontal: 14,
                  borderRadius: 16,
                  backgroundColor: "#ffffff",
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  cursor: "pointer",
                }}
                activeStyle={{ scale: 0.95 }}
              >
                <Icon name="plus" size={14} color="#000000" />
                <Text style={{ color: "#000000", fontSize: 12.5, fontWeight: "600" }}>
                  Import audio
                </Text>
              </View>
            </View>
            <If
              when={localTracks().length > 0}
              else={
                <View
                  style={{
                    borderRadius: 16,
                    backgroundColor: "#141416",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.06)",
                    padding: 28,
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Icon name="folder" size={24} color="rgba(255,255,255,0.4)" />
                  <Text style={{ color: "#e4e4e7", fontSize: 14, fontWeight: "600" }}>
                    No local audio files imported
                  </Text>
                  <Text style={{ color: "rgba(255,255,255,0.48)", fontSize: 12.5 }}>
                    Add MP3, M4A, WAV, FLAC, or OGG files from your device.
                  </Text>
                </View>
              }
            >
              <View style={{ gap: 2 }}>
                <Each of={localTracks()} key={(t) => t.id}>
                  {(track) => <TrackRow track={track()} />}
                </Each>
              </View>
            </If>
          </View>
        </If>
      </View>
    </Scroll>
  );
}
