import { Text, View, windowSize, type JSX } from "nsh";
import { createKeyedEntrance } from "../../core/motion";
import {
  activeMatugen,
  createPlaylistOpen,
  formattedListenedTime,
  importLocalAudioFiles,
  isLiked,
  isMobile,
  libraryTab,
  likedTracks,
  localTracks,
  mostPlayedTracks,
  playTrack,
  preloadOnHover,
  playlists,
  recentTracks,
  showView,
  toggleLike,
  totalPlays,
} from "../../core/state";
import type { LibraryTab, Track } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Glide } from "../../shared/components/Glide";
import { Icon, type IconName } from "../../shared/components/Icons";
import {
  EmptyState,
  Page,
  PageTitle,
  PillButton,
  RoundButton,
  RowMeta,
  SectionTitle,
  Shelf,
  TrackRow,
} from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";

const TABS: { id: LibraryTab; label: string; short?: string }[] = [
  { id: "all", label: "All" },
  { id: "playlists", label: "Playlists" },
  { id: "liked", label: "Liked" },
  { id: "history", label: "History" },
  { id: "devices", label: "From devices", short: "Devices" },
];

function OverviewCard(props: {
  icon: IconName;
  title: string;
  count: string;
  width: `${number}%`;
  onPress: () => void;
  children?: JSX.Element;
}) {
  return (
    <View
      role="button"
      accessibilityLabel={`${props.title}, ${props.count}`}
      onPress={props.onPress}
      style={[
        glassPane(24),
        {
          width: props.width,
          minHeight: 132,
          padding: 18,
          justifyContent: "space-between",
          gap: 18,
          position: "relative",
          overflow: "hidden",
          cursor: "pointer",
          transitionProperty: "background-color, transform",
          transitionDuration: "160ms",
        },
      ]}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.97 }}
    >
      {props.children}
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          backgroundColor: GLASS.fillHover,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={props.icon} size={17} color={GLASS.text} />
      </View>
      <View style={{ gap: 3 }}>
        <Text style={{ color: GLASS.text, fontSize: 15, lineHeight: 20, fontWeight: "700", numberOfLines: 1 }}>
          {props.title}
        </Text>
        <Text style={{ color: GLASS.textQuiet, fontSize: 12.5, lineHeight: 17, numberOfLines: 1 }}>
          {props.count}
        </Text>
      </View>
    </View>
  );
}

function Stat(props: { value: string; label: string }) {
  return (
    <View style={{ gap: 2, flexShrink: 0 }}>
      <Text
        style={{
          color: GLASS.text,
          fontSize: isMobile() ? 40 : 46,
          lineHeight: 50,
          numberOfLines: 1,
          fontWeight: "700",
          letterSpacing: -1.6,
          fontVariant: ["tabular-nums"],
        }}
      >
        {props.value}
      </Text>
      <Text style={{ color: GLASS.textQuiet, fontSize: 13 }}>{props.label}</Text>
    </View>
  );
}

function SongList(props: { tracks: Track[] }) {
  return (
    <View style={{ gap: 2 }}>
      <Each of={props.tracks} key={(t) => t.id}>
        {(track) => {
          const liked = () => isLiked(track().id);
          return (
            <TrackRow
              track={track()}
              subtitle={track().artist}
              onMouseEnter={() => preloadOnHover(track())}
              onPress={() => playTrack(track().id)}
              trailing={
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <RowMeta>{formatTime(track().duration)}</RowMeta>
                  <RoundButton
                    icon={liked() ? "heart-filled" : "heart"}
                    label={liked() ? "Unlike song" : "Like song"}
                    color={liked() ? "#fb7185" : undefined}
                    onPress={() => toggleLike(track().id)}
                  />
                </View>
              }
            />
          );
        }}
      </Each>
    </View>
  );
}

function PlayedLately() {
  return (
    <If
      when={recentTracks().length > 0}
      else={
        <EmptyState
          icon="clock"
          title="Nothing played yet"
          text="Songs you play show up here, the last one first."
        />
      }
    >
      <SongList tracks={recentTracks()} />
    </If>
  );
}

export function LibraryScreen() {
  const winW = () => windowSize().width || 1280;
  const isTwoByTwo = () => winW() < 920;
  const isStackedStats = () => winW() < 640;
  const showFanCovers = () => fanTracks().length > 0 && (winW() >= 760 || winW() < 640);

  const tabMotion = createKeyedEntrance(libraryTab, 240);

  const fanTracks = () => mostPlayedTracks().slice(0, 4);
  const topArtists = () =>
    [...new Set(mostPlayedTracks().map((t) => t.artist))].slice(0, 3).join(" · ");

  const cardWidth = () => (isTwoByTwo() ? "47%" : "23.4%");
  const songs = (n: number) => `${n} ${n === 1 ? "song" : "songs"}`;

  return (
    <Page testID="library-screen">
      <View
        style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}
      >
        <View style={{ flexShrink: 1, minWidth: 0 }}>
          <PageTitle title="Library" subtitle="Your playlists and liked songs" />
        </View>
        {/* The tab bar has no room for them */}
        <If when={isMobile()}>
          <PillButton
            testID="library-folders"
            icon="folder"
            label="Folders"
            onPress={() => showView("folders")}
          />
        </If>
      </View>

      <Shelf>
        <View style={[glassPane(23), { overflow: "hidden" }]}>
          <Glide
            items={TABS}
            value={libraryTab()}
            onChange={(id) => libraryTab.set(id)}
            radius={18}
            testID={(tab) => `lib-tab-${tab.id}`}
            label={(tab) => `Show ${tab.label}`}
            style={{ flexDirection: "row", padding: 4, gap: 2 }}
            itemStyle={{
              height: 36,
              paddingHorizontal: isMobile() ? 12 : 18,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {(tab, marked) => (
              <Text
                style={{
                  color: marked ? GLASS.ink : GLASS.text,
                  fontSize: 13,
                  lineHeight: 18,
                  fontWeight: "600",
                }}
              >
                {isMobile() ? (tab.short ?? tab.label) : tab.label}
              </Text>
            )}
          </Glide>
        </View>
      </Shelf>

      <View
        style={{
          gap: 24,
          opacity: tabMotion,
          transform: [
            { translateY: tabMotion.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) },
          ],
        }}
      >
        <If when={libraryTab() === "all"}>
          <View
            testID="library-stats-card"
            style={[
              glassPane(28),
              {
                ...(isMobile()
                  ? { backgroundColor: activeMatugen().surfaceContainerHigh }
                  : {
                      backgroundImage: `radial-gradient(ellipse at 92% 20%, ${activeMatugen().primaryDeep}80 0%, ${activeMatugen().primaryDeep}24 42%, ${activeMatugen().primaryDeep}00 78%), ${GLASS.sheen}`,
                    }),
                paddingHorizontal: 28,
                paddingVertical: 26,
                flexDirection: isStackedStats() ? "column" : "row",
                alignItems: isStackedStats() ? "flex-start" : "center",
                justifyContent: "space-between",
                gap: 20,
                overflow: "hidden",
              },
            ]}
          >
            <View style={{ gap: 16, flex: isStackedStats() ? undefined : 1, minWidth: 0 }}>
              <Text style={{ color: GLASS.cream, fontSize: 13, fontWeight: "600" }}>
                Your listening so far
              </Text>
              <View style={{ flexDirection: "row", alignItems: "flex-end", gap: isMobile() ? 26 : 32 }}>
                <Stat value={String(totalPlays())} label="plays" />
                <Stat value={formattedListenedTime()} label="listened" />
              </View>
              <Text style={{ color: GLASS.textQuiet, fontSize: 13, numberOfLines: 1 }}>
                {topArtists() ? `Most played: ${topArtists()}` : "Songs you play are counted here."}
              </Text>
            </View>

            <If when={showFanCovers()}>
              <View style={{ width: 268, height: 112, position: "relative", flexShrink: 0 }}>
                <Each of={fanTracks()} key={(t) => t.id}>
                  {(track, idx) => {
                    const angles = ["-8deg", "-3deg", "3deg", "8deg"];
                    const zOrders = [2, 3, 4, 1];
                    return (
                      <View
                        style={{
                          position: "absolute",
                          left: idx() * 57,
                          top: 9,
                          zIndex: zOrders[idx()] ?? 1,
                          transform: [{ rotate: angles[idx()] ?? "0deg" }],
                          borderRadius: 16,
                          boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
                        }}
                      >
                        <AlbumArt track={track()} width={92} height={92} borderRadius={16} />
                      </View>
                    );
                  }}
                </Each>
              </View>
            </If>
          </View>

          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <OverviewCard
              icon="heart"
              title="Liked songs"
              count={likedTracks().length === 0 ? "No songs yet" : songs(likedTracks().length)}
              width={cardWidth()}
              onPress={() => libraryTab.set("liked")}
            />
            <OverviewCard
              icon="library"
              title="Playlists"
              count={`${playlists().length} playlists`}
              width={cardWidth()}
              onPress={() => libraryTab.set("playlists")}
            />
            <OverviewCard
              icon="clock"
              title="Played lately"
              count={recentTracks().length === 0 ? "No songs yet" : songs(recentTracks().length)}
              width={cardWidth()}
              onPress={() => libraryTab.set("history")}
            >
              <Each of={recentTracks().slice(0, 1)} key={(t) => t.id}>
                {(track) => (
                  <View
                    style={{
                      position: "absolute",
                      right: -10,
                      top: -10,
                      transform: [{ rotate: "9deg" }],
                      borderRadius: 16,
                      boxShadow: "0 10px 24px rgba(0, 0, 0, 0.45)",
                      pointerEvents: "none",
                    }}
                  >
                    <AlbumArt track={track()} width={84} height={84} borderRadius={16} />
                  </View>
                )}
              </Each>
            </OverviewCard>
            <OverviewCard
              icon="folder"
              title="From devices"
              count={
                localTracks().length === 0 ? "No files yet" : songs(localTracks().length)
              }
              width={cardWidth()}
              onPress={() => libraryTab.set("devices")}
            />
          </View>

          <View style={{ gap: 10 }}>
            <SectionTitle title="Played lately" />
            <PlayedLately />
          </View>
        </If>

        <If when={libraryTab() === "playlists"}>
          <View style={{ gap: 14 }}>
            <SectionTitle
              title="Playlists"
              action={
                <PillButton
                  primary
                  icon="plus"
                  label="New playlist"
                  onPress={() => createPlaylistOpen.set(true)}
                />
              }
            />
            <If
              when={playlists().length > 0}
              else={
                <EmptyState
                  icon="library"
                  title="No playlists yet"
                  text="Create your first playlist to organize favorite tracks."
                />
              }
            >
              <View style={{ gap: 10 }}>
                <Each of={playlists()} key={(p) => p.id}>
                  {(pl) => (
                    <View
                      style={[
                        glassPane(22),
                        { padding: 14, flexDirection: "row", alignItems: "center", gap: 14 },
                      ]}
                    >
                      <View
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 14,
                          backgroundColor: GLASS.fillHover,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Icon name="library" size={20} color={GLASS.text} />
                      </View>
                      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                        <Text
                          style={{
                            color: GLASS.text,
                            fontSize: 15,
                            fontWeight: "600",
                            numberOfLines: 1,
                          }}
                        >
                          {pl().name}
                        </Text>
                        <Text
                          style={{ color: GLASS.textQuiet, fontSize: 12.5, numberOfLines: 1 }}
                        >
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
          <View style={{ gap: 12 }}>
            <SectionTitle title="Liked songs" />
            <If
              when={likedTracks().length > 0}
              else={
                <EmptyState
                  icon="heart-filled"
                  title="No liked songs yet"
                  text="Tap the heart icon on any song to save it here."
                />
              }
            >
              <SongList tracks={likedTracks()} />
            </If>
          </View>
        </If>

        <If when={libraryTab() === "history"}>
          <View style={{ gap: 12 }}>
            <SectionTitle title="History" />
            <PlayedLately />
          </View>
        </If>

        <If when={libraryTab() === "devices"}>
          <View style={{ gap: 14 }}>
            <SectionTitle
              title="From devices"
              action={
                <PillButton
                  primary
                  icon="plus"
                  label="Import audio"
                  onPress={() => importLocalAudioFiles("files")}
                />
              }
            />
            <If
              when={localTracks().length > 0}
              else={
                <EmptyState
                  icon="folder"
                  title="No local audio files imported"
                  text="Add MP3, M4A, WAV, FLAC, or OGG files from your device."
                />
              }
            >
              <SongList tracks={localTracks()} />
            </If>
          </View>
        </If>
      </View>
    </Page>
  );
}
