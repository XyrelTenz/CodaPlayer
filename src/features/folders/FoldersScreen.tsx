import { View, windowSize } from "nsh";
import { importLocalAudioFiles, localTracks, playTrack } from "../../core/state";
import { formatFileSize, formatTime } from "../../core/utils/format";
import {
  EmptyState,
  Page,
  PageTitle,
  PillButton,
  RowMeta,
  TrackRow,
} from "../../shared/components/Page";

export function FoldersScreen() {
  const isStackedHeader = () => (windowSize().width || 1280) < 760;

  return (
    <Page testID="folders-screen">
      <View
        style={{
          flexDirection: isStackedHeader() ? "column" : "row",
          alignItems: isStackedHeader() ? "flex-start" : "flex-end",
          justifyContent: "space-between",
          gap: 18,
        }}
      >
        <PageTitle
          title="Folders"
          subtitle="Browse and play local audio files directly from your device"
        />
        <View
          style={{
            width: isStackedHeader() ? "100%" : undefined,
            flexDirection: "row",
            flexWrap: isStackedHeader() ? "wrap" : "nowrap",
            alignItems: "center",
            gap: 10,
          }}
        >
          <PillButton
            testID="import-files-btn"
            icon="plus"
            label="Import files"
            onPress={() => importLocalAudioFiles("files")}
          />
          <PillButton
            testID="add-folder-btn"
            primary
            icon="folder"
            label="Add folder"
            onPress={() => importLocalAudioFiles("folder")}
          />
        </View>
      </View>

      <If
        when={localTracks().length > 0}
        else={
          <EmptyState
            icon="folder"
            title="No local folders added yet"
            text="Import MP3, M4A, WAV, FLAC, AAC, or OGG files to listen offline alongside your library."
          />
        }
      >
        <View style={{ gap: 2 }}>
          <Each of={localTracks()} key={(t) => t.id}>
            {(track) => (
              <TrackRow
                track={track()}
                subtitle={`${track().artist} · ${track().sourceLabel ?? track().album}`}
                onPress={() => playTrack(track().id)}
                trailing={
                  <RowMeta>
                    {track().fileSizeBytes
                      ? formatFileSize(track().fileSizeBytes!)
                      : formatTime(track().duration)}
                  </RowMeta>
                }
              />
            )}
          </Each>
        </View>
      </If>
    </Page>
  );
}
