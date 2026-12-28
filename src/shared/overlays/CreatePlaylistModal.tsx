import { View, signal } from "nsh";
import { Input } from "nsh/base";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import { createPlaylist, createPlaylistOpen } from "../../core/state";
import { PillButton } from "../components/Page";
import { GLASS } from "../glass";
import { Dialog } from "./Dialog";

export function CreatePlaylistModal() {
  const name = signal("");
  const desc = signal("");
  const presence = createPresence(createPlaylistOpen, {
    useSpring: true,
    spring: SPRING_EXPRESSIVE,
    exitDuration: 160,
  });

  const submit = () => {
    if (!name().trim()) return;
    createPlaylist(name(), desc());
    name.set("");
    desc.set("");
    createPlaylistOpen.set(false);
  };

  return (
    <If when={presence.mounted()}>
      <Dialog
        presence={presence}
        title="New playlist"
        width={400}
        zIndex={85}
        onClose={() => createPlaylistOpen.set(false)}
      >
        <Input
          value={name()}
          placeholder="Playlist name"
          autoFocus={true}
          onChange={(e) => name.set(e.value)}
          onSubmit={submit}
          style={{
            height: 46,
            borderRadius: 16,
            backgroundColor: "rgba(0, 0, 0, 0.32)",
            borderWidth: 1,
            borderColor: GLASS.hairline,
            color: "#ffffff",
            placeholderColor: "rgba(255,255,255,0.5)",
            paddingHorizontal: 16,
            fontSize: 14,
          }}
        />
        <Input
          value={desc()}
          placeholder="Description (optional)"
          onChange={(e) => desc.set(e.value)}
          onSubmit={submit}
          style={{
            height: 46,
            borderRadius: 16,
            backgroundColor: "rgba(0, 0, 0, 0.32)",
            borderWidth: 1,
            borderColor: GLASS.hairline,
            color: "#ffffff",
            placeholderColor: "rgba(255,255,255,0.5)",
            paddingHorizontal: 16,
            fontSize: 14,
          }}
        />
        <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 10 }}>
          <PillButton label="Cancel" onPress={() => createPlaylistOpen.set(false)} />
          <PillButton primary label="Create" onPress={submit} />
        </View>
      </Dialog>
    </If>
  );
}
