import { Scroll, Text, View, windowSize } from "nsh";
import {
  SIDEBAR_INSET,
  importLocalAudioFiles,
  localTracks,
  playTrack,
  sidebarExpanded,
} from "../../core/state";
import { formatFileSize, formatTime } from "../../core/utils/format";
import { AlbumArt } from "../../shared/components/AlbumArt";
import { Icon } from "../../shared/components/Icons";

export function FoldersScreen() {
  const winW = () => windowSize().width || 1280;
  const isStackedHeader = () => winW() < 700;
  const isCompactBottom = () => winW() < 560;

  const leftPad = () => {
    if (winW() < 620) return 20;
    return sidebarExpanded() ? SIDEBAR_INSET : 56;
  };
  const rightPad = () => (winW() < 620 ? 20 : 32);

  return (
    <Scroll
      testID="folders-screen"
      style={{ flex: 1, backgroundColor: "#000000" }}
      contentStyle={{
        paddingTop: isCompactBottom() ? 58 : 74,
        paddingLeft: leftPad(),
        paddingRight: rightPad(),
        paddingBottom: isCompactBottom() ? 92 : 48,
        gap: 22,
      }}
    >
      <View
        style={{
          flexDirection: isStackedHeader() ? "column" : "row",
          alignItems: isStackedHeader() ? "flex-start" : "flex-end",
          justifyContent: "space-between",
          gap: 14,
        }}
      >
        <View style={{ gap: 4 }}>
          <Text style={{ color: "#ffffff", fontSize: 34, fontWeight: "700", letterSpacing: -0.6 }}>
            Folders
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.58)", fontSize: 13 }}>
            Browse and play local audio files directly from your device
          </Text>
        </View>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View
            testID="import-files-btn"
            role="button"
            onPress={() => importLocalAudioFiles("files")}
            style={{
              height: 34,
              paddingHorizontal: 14,
              borderRadius: 17,
              backgroundColor: "rgba(255,255,255,0.10)",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.12)",
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.16)" }}
            activeStyle={{ scale: 0.95 }}
          >
            <Icon name="plus" size={14} color="#ffffff" />
            <Text style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "600" }}>
              Import files
            </Text>
          </View>

          <View
            testID="add-folder-btn"
            role="button"
            onPress={() => importLocalAudioFiles("folder")}
            style={{
              height: 34,
              paddingHorizontal: 14,
              borderRadius: 17,
              backgroundColor: "#ffffff",
              flexDirection: "row",
              alignItems: "center",
              gap: 7,
              cursor: "pointer",
            }}
            hoverStyle={{ opacity: 0.9 }}
            activeStyle={{ scale: 0.95 }}
          >
            <Icon name="folder" size={14} color="#000000" />
            <Text style={{ color: "#000000", fontSize: 12.5, fontWeight: "600" }}>Add folder</Text>
          </View>
        </View>
      </View>

      <If
        when={localTracks().length > 0}
        else={
          <View
            style={{
              borderRadius: 18,
              backgroundColor: "#141416",
              borderWidth: 1,
              borderColor: "rgba(255,255,255,0.06)",
              paddingVertical: 48,
              paddingHorizontal: 24,
              alignItems: "center",
              gap: 10,
            }}
          >
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 24,
                backgroundColor: "rgba(255,255,255,0.08)",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="folder" size={22} color="rgba(255,255,255,0.65)" />
            </View>
            <Text style={{ color: "#ffffff", fontSize: 15, fontWeight: "600" }}>
              No local folders added yet
            </Text>
            <Text
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 12.5,
                textAlign: "center",
                maxWidth: 360,
              }}
            >
              Import MP3, M4A, WAV, FLAC, AAC, or OGG files to listen offline alongside your
              library.
            </Text>
          </View>
        }
      >
        <View
          style={{
            borderRadius: 16,
            backgroundColor: "#141416",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.06)",
            padding: 8,
            gap: 2,
          }}
        >
          <Each of={localTracks()} key={(t) => t.id}>
            {(track) => (
              <View
                role="button"
                onPress={() => playTrack(track().id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  padding: 8,
                  borderRadius: 10,
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.06)" }}
              >
                <AlbumArt
                  track={track()}
                  width={40}
                  height={40}
                  borderRadius={8}
                  showWordmark={false}
                />
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text
                    style={{
                      color: "#ffffff",
                      fontSize: 13.5,
                      fontWeight: "600",
                      numberOfLines: 1,
                    }}
                  >
                    {track().title}
                  </Text>
                  <Text
                    style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5, numberOfLines: 1 }}
                  >
                    {track().artist} · {track().sourceLabel ?? track().album}
                  </Text>
                </View>
                <Text
                  style={{
                    color: "rgba(255,255,255,0.45)",
                    fontSize: 11.5,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {track().fileSizeBytes
                    ? formatFileSize(track().fileSizeBytes!)
                    : formatTime(track().duration)}
                </Text>
              </View>
            )}
          </Each>
        </View>
      </If>
    </Scroll>
  );
}
