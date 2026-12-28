import { Text, View } from "nsh";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import {
  addToPlaylistTrackId,
  addTrackToPlaylist,
  createPlaylistOpen,
  getTrack,
  playlists,
} from "../../core/state";
import { PillButton } from "../components/Page";
import { GLASS } from "../glass";
import { Dialog } from "./Dialog";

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
      <If when={track()}>
        {(t) => (
          <Dialog
            presence={presence}
            title={`Add “${t().title}”`}
            width={380}
            zIndex={86}
            onClose={() => addToPlaylistTrackId.set(null)}
          >
            <If
              when={playlists().length > 0}
              else={
                <Text style={{ color: GLASS.textQuiet, fontSize: 13 }}>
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
                        borderRadius: 16,
                        backgroundColor: GLASS.fill,
                        flexDirection: "row",
                        justifyContent: "space-between",
                        cursor: "pointer",
                      }}
                      hoverStyle={{ backgroundColor: GLASS.fillHover }}
                    >
                      <Text style={{ color: "#ffffff", fontSize: 13.5, fontWeight: "600" }}>
                        {pl().name}
                      </Text>
                      <Text style={{ color: GLASS.textQuiet, fontSize: 12 }}>
                        {pl().trackIds.length}
                      </Text>
                    </View>
                  )}
                </Each>
              </View>
            </If>
            <PillButton
              primary
              icon="plus"
              label="New playlist"
              onPress={() => {
                addToPlaylistTrackId.set(null);
                createPlaylistOpen.set(true);
              }}
            />
          </Dialog>
        )}
      </If>
    </If>
  );
}
