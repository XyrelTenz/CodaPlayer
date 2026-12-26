import { Text, View } from "nsh";
import {
  activeSearchFilter,
  activeView,
  addToPlaylistTrackId,
  addToQueue,
  currentTrack,
  cycleSleepTimer,
  downloadedIds,
  moreMenuOpen,
  nowPlayingOpen,
  openSettings,
  playNextInQueue,
  searchQuery,
  settings,
  shareTrack,
  showToast,
  sleepRemainingSeconds,
  songDetailsTrackId,
  toggleDownload,
  updateSettings,
} from "../../core/state";
import type { CoverQuality } from "../../core/types/settings";
import { formatTime } from "../../core/utils/format";
import { Icon, type IconName } from "../../shared/components/Icons";

function MenuRow(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  right?: any;
  testID?: string;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      onPress={props.onPress}
      style={{
        height: 33,
        borderRadius: 8,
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
        <Icon name={props.icon} size={14} color="rgba(255,255,255,0.82)" />
        <Text style={{ color: "#f4f4f5", fontSize: 12, fontWeight: "500", numberOfLines: 1 }}>
          {props.label}
        </Text>
      </View>
      {props.right}
    </View>
  );
}

export function MoreActionsMenu(props: {
  stacked: boolean;
  progress: any;
  interactive: boolean;
}) {
  const track = () => currentTrack();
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
    activeView.set("search");
  };

  return (
    <View
      testID="more-popup-menu"
      onPress={() => {}}
      style={{
        position: "absolute",
        right: props.stacked ? 16 : 60,
        bottom: props.stacked ? 64 : 68,
        width: 248,
        borderRadius: 18,
        backgroundColor: "rgba(30, 30, 32, 0.94)",
        backdropFilter: "blur(24px)",
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.10)",
        boxShadow: "0 20px 52px rgba(0,0,0,0.68)",
        padding: 10,
        gap: 8,
        zIndex: 75,
        pointerEvents: props.interactive ? "auto" : "none",
        opacity: props.progress,
        transform: [
          {
            translateY: props.progress.interpolate({
              inputRange: [0, 1],
              outputRange: [12, 0],
            }),
          },
          {
            scale: props.progress.interpolate({
              inputRange: [0, 1],
              outputRange: [0.94, 1],
            }),
          },
        ],
      }}
    >
      {/* Top 2-col quick cards (Download / Play next) */}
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
          <Icon
            name={isDownloaded() ? "check" : "download"}
            size={15}
            color="#ffffff"
          />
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
          <Text style={{ color: "#ffffff", fontSize: 11.5, fontWeight: "600" }}>
            Play next
          </Text>
        </View>
      </View>

      {/* Group 1 */}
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
        <MenuRow
          icon="disc"
          label="View album"
          onPress={() => goSearch(track().album)}
        />
        <MenuRow
          icon="artist"
          label="View artist"
          onPress={() => goSearch(track().artist)}
        />
      </View>

      {/* Group 2 */}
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

      {/* Group 3 */}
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
                backgroundColor: settings().youtubeVideoMode
                  ? "#ffffff"
                  : "rgba(255,255,255,0.12)",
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
    </View>
  );
}
