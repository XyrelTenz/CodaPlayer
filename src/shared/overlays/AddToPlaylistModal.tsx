import { Text, View } from "nsh";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import {
  addToPlaylistTrackId,
  addTrackToPlaylist,
  createPlaylistOpen,
  getTrack,
  playlists,
} from "../../core/state";

export function AddToPlaylistModal() {
  const track = () => {
    const id = addToPlaylistTrackId();
    return id ? getTrack(id) : undefined;
  };
  const presence = createPresence(() => Boolean(track()), {
    useSpring: true,
    spring: SPRING_EXPRESSIVE,
    exitDuration: 160,
  });

  return (
    <If when={presence.mounted()}>
      <View
        onPress={() => addToPlaylistTrackId.set(null)}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 86,
          backgroundColor: "rgba(0,0,0,0.62)",
          backdropFilter: "blur(6px)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          pointerEvents: presence.interactive() ? "auto" : "none",
          opacity: presence.progress,
        }}
      >
        <If when={track()}>
          {(t) => (
            <View
              onPress={() => {}}
              style={{
                width: 340,
                maxWidth: "92%",
                borderRadius: 20,
                backgroundColor: "#1b1b1d",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.10)",
                padding: 20,
                gap: 12,
                opacity: presence.progress,
                transform: [
                  {
                    translateY: presence.progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [14, 0],
                    }),
                  },
                  {
                    scale: presence.progress.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.94, 1],
                    }),
                  },
                ],
              }}
            >
              <Text style={{ color: "#ffffff", fontSize: 16, fontWeight: "700" }}>
                Add “{t().title}”
              </Text>
              <If
                when={playlists().length > 0}
                else={
                  <Text style={{ color: "#9a9aa0", fontSize: 13 }}>
                    No playlists yet. Create one first to save tracks inside it.
                  </Text>
                }
              >
                <View style={{ gap: 4 }}>
                  <Each of={playlists()} key={(p) => p.id}>
                    {(pl) => (
                      <View
                        role="button"
                        onPress={() => {
                          addTrackToPlaylist(pl().id, t().id);
                          addToPlaylistTrackId.set(null);
                        }}
                        style={{
                          paddingVertical: 10,
                          paddingHorizontal: 12,
                          borderRadius: 12,
                          backgroundColor: "rgba(255,255,255,0.06)",
                          flexDirection: "row",
                          justifyContent: "space-between",
                          cursor: "pointer",
                        }}
                        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                      >
                        <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "600" }}>
                          {pl().name}
                        </Text>
                        <Text style={{ color: "#9a9aa0", fontSize: 12 }}>
                          {pl().trackIds.length}
                        </Text>
                      </View>
                    )}
                  </Each>
                </View>
              </If>
              <View
                role="button"
                onPress={() => {
                  addToPlaylistTrackId.set(null);
                  createPlaylistOpen.set(true);
                }}
                style={{
                  paddingVertical: 9,
                  borderRadius: 999,
                  backgroundColor: "#ffffff",
                  alignItems: "center",
                  cursor: "pointer",
                }}
              >
                <Text style={{ color: "#0a0a0a", fontSize: 13, fontWeight: "700" }}>
                  New playlist
                </Text>
              </View>
            </View>
          )}
        </If>
      </View>
    </If>
  );
}
