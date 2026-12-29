import { Scroll, Text, View, windowSize } from "nsh";
import {
  activeMatugen,
  activeSearchFilter,
  showView,
  addToPlaylistTrackId,
  addToQueue,
  currentTrack,
  cycleSleepTimer,
  downloadedIds,
  moreMenuOpen,
  nowPlayingOpen,
  performOnlineSearch,
  openSettings,
  playNextInQueue,
  searchQuery,
  safeTop,
  settings,
  shareTrack,
  showToast,
  sleepRemainingSeconds,
  songDetailsTrackId,
  toggleDownload,
  updateSettings,
} from "../../core/state";
import { notePress, type PresenceController } from "../../core/motion";
import type { CoverQuality } from "../../core/types/settings";
import { formatTime } from "../../core/utils/format";
import { Icon, type IconName } from "../../shared/components/Icons";
import { Morph } from "../../shared/components/Morph";

function MenuRow(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  right?: any;
  testID?: string;
}) {
  // Short windows get tighter rows, to keep the menu clear of the window controls
  const height = () => (windowSize().height < 620 ? 30 : 36);
  let width = 0;
  return (
    <View
      testID={props.testID}
      role="button"
      onLayout={(e) => {
        width = e.bounds.size.width;
      }}
      onPress={(e) => {
        notePress(e, { width, height: height(), radius: 12, leaves: true });
        props.onPress();
      }}
      style={{
        height: height(),
        borderRadius: 12,
        paddingHorizontal: 10,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: "rgba(255,255,255,0.09)" }}
      activeStyle={{ backgroundColor: "rgba(255,255,255,0.14)" }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flex: 1, minWidth: 0 }}>
        <Icon name={props.icon} size={16} color={activeMatugen().onSurfaceVariant} />
        <Text style={{ color: activeMatugen().onSurface, fontSize: 13, fontWeight: "500", numberOfLines: 1 }}>
          {props.label}
        </Text>
      </View>
      {props.right}
    </View>
  );
}

const MENU_WIDTH = 264;
const MENU_HEIGHT = 430;
/** Down to below the player's buttons, which the menu must not cover. */
const TOP_ROOM = 64;

export function MoreActionsMenu(props: { toolbarBottom: number; presence: PresenceController }) {
  const track = () => currentTrack();
  // Level with the toolbar, or lower where it would not fit above it
  const bottom = () =>
    Math.max(20, Math.min(props.toolbarBottom, windowSize().height - TOP_ROOM - safeTop() - MENU_HEIGHT));
  const isDownloaded = () => downloadedIds().includes(track().id);

  const cycleCoverQuality = () => {
    const order: CoverQuality[] = ["Best", "High", "Standard"];
    const next = order[(order.indexOf(settings().coverQuality) + 1) % order.length];
    updateSettings({ coverQuality: next });
    showToast(`Cover quality: ${next}`);
  };

  const goSearch = (q: string) => {
    activeSearchFilter.set(null);
    searchQuery.set(q);
    moreMenuOpen.set(false);
    nowPlayingOpen.set(false);
    showView("search");
    performOnlineSearch(q);
  };

  return (
    <Morph
      presence={props.presence}
      testID="more-popup-menu"
      radius={24}
      scale={0.6}
      melts
      shadow="0 12px 32px rgba(0, 0, 0, 0.5)"
      style={{
        position: "absolute",
        right: 84,
        bottom: bottom(),
        width: MENU_WIDTH,
        maxHeight: windowSize().height - bottom() - TOP_ROOM,
        zIndex: 75,
      }}
      surface={{
        backgroundColor: activeMatugen().surfaceContainerHigh,
        padding: 10,
      }}
    >
      <Scroll scrollbar={false} style={{ flexShrink: 1 }} contentStyle={{ gap: 8 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <View
            role="button"
            onPress={() => {
              toggleDownload(track().id);
              moreMenuOpen.set(false);
            }}
            style={{
              flex: 1,
              borderRadius: 12,
              backgroundColor: "rgba(255,255,255,0.08)",
              paddingVertical: 10,
              paddingHorizontal: 10,
              gap: 6,
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.14)" }}
            activeStyle={{ scale: 0.96 }}
          >
            <Icon name={isDownloaded() ? "check" : "download"} size={15} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 11.5, fontWeight: "600" }}>
              {isDownloaded() ? "Downloaded" : "Download"}
            </Text>
          </View>

          <View
            role="button"
            onPress={() => {
              playNextInQueue(track().id);
              moreMenuOpen.set(false);
            }}
            style={{
              flex: 1,
              borderRadius: 12,
              backgroundColor: "rgba(255,255,255,0.08)",
              paddingVertical: 10,
              paddingHorizontal: 10,
              gap: 6,
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.14)" }}
            activeStyle={{ scale: 0.96 }}
          >
            <Icon name="play-next" size={15} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 11.5, fontWeight: "600" }}>Play next</Text>
          </View>
        </View>

        <View
          style={{
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.04)",
            padding: 4,
            gap: 1,
          }}
        >
          <MenuRow
            icon="playlist-add"
            label="Add to a playlist"
            onPress={() => {
              addToPlaylistTrackId.set(track().id);
              moreMenuOpen.set(false);
            }}
          />
          <MenuRow
            icon="share"
            label="Share"
            onPress={() => {
              shareTrack(track());
              moreMenuOpen.set(false);
            }}
          />
          <MenuRow icon="disc" label="View album" onPress={() => goSearch(track().album)} />
          <MenuRow icon="artist" label="View artist" onPress={() => goSearch(track().artist)} />
        </View>

        <View
          style={{
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.04)",
            padding: 4,
            gap: 1,
          }}
        >
          <MenuRow
            icon="radio"
            label="Start radio"
            onPress={() => {
              showToast(`Started radio from ${track().title}`);
              moreMenuOpen.set(false);
            }}
          />
          <MenuRow
            icon="queue-add"
            label="Add to queue"
            onPress={() => {
              addToQueue(track().id);
              moreMenuOpen.set(false);
            }}
          />
        </View>

        <View
          style={{
            borderRadius: 12,
            backgroundColor: "rgba(255,255,255,0.04)",
            padding: 4,
            gap: 1,
          }}
        >
          <MenuRow
            icon="info"
            label="Song details"
            onPress={() => {
              songDetailsTrackId.set(track().id);
              moreMenuOpen.set(false);
            }}
          />
          <MenuRow
            testID="more-youtube-toggle"
            icon="video"
            label="YouTube video"
            onPress={() => {
              const next = !settings().youtubeVideoMode;
              updateSettings({ youtubeVideoMode: next });
              showToast(`YouTube video ${next ? "On" : "Off"}`);
            }}
            right={
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: settings().youtubeVideoMode ? "#ffffff" : "rgba(255,255,255,0.12)",
                }}
              >
                <Text
                  style={{
                    color: settings().youtubeVideoMode ? "#0a0a0a" : "#d4d4d8",
                    fontSize: 10.5,
                    fontWeight: "700",
                  }}
                >
                  {settings().youtubeVideoMode ? "On" : "Off"}
                </Text>
              </View>
            }
          />
          <MenuRow
            testID="more-cover-quality"
            icon="sparkle"
            label="High quality covers"
            onPress={cycleCoverQuality}
            right={
              <View
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 999,
                  backgroundColor: "#ffffff",
                }}
              >
                <Text style={{ color: "#0a0a0a", fontSize: 10.5, fontWeight: "700" }}>
                  {settings().coverQuality}
                </Text>
              </View>
            }
          />
          <MenuRow
            icon="moon"
            label="Sleep timer"
            onPress={() => cycleSleepTimer()}
            right={
              <If when={sleepRemainingSeconds() > 0}>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.65)",
                    fontSize: 10.5,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatTime(sleepRemainingSeconds())}
                </Text>
              </If>
            }
          />
          <MenuRow
            icon="speaker"
            label="Device output"
            onPress={() => openSettings("device-integration")}
          />
        </View>
      </Scroll>
    </Morph>
  );
}
