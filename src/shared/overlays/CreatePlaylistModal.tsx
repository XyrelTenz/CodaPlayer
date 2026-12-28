import { Text, View, signal } from "nsh";
import { Input } from "nsh/base";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import { createPlaylist, createPlaylistOpen } from "../../core/state";
import { Icon } from "../components/Icons";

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
      <View
        onPress={() => createPlaylistOpen.set(false)}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          zIndex: 85,
          backgroundColor: "rgba(0,0,0,0.62)",
          backdropFilter: "blur(6px)",
          alignItems: "center",
          justifyContent: "center",
          padding: 20,
          pointerEvents: presence.interactive() ? "auto" : "none",
          opacity: presence.progress,
        }}
      >
        <View
          onPress={() => {}}
          style={{
            width: 380,
            maxWidth: "92%",
            borderRadius: 20,
            backgroundColor: "#1b1b1d",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.10)",
            padding: 22,
            gap: 14,
            boxShadow: "0 20px 56px rgba(0,0,0,0.7)",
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
          <View
            style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}
          >
            <Text style={{ color: "#ffffff", fontSize: 18, fontWeight: "700" }}>New playlist</Text>
            <View
              role="button"
              onPress={() => createPlaylistOpen.set(false)}
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: "rgba(255,255,255,0.10)",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <Icon name="close" size={13} color="#e5e5e5" />
            </View>
          </View>
          <Input
            value={name()}
            placeholder="Playlist name"
            autoFocus={true}
            onChange={(e) => name.set(e.value)}
            onSubmit={submit}
            style={{
              height: 40,
              borderRadius: 12,
              backgroundColor: "#121213",
              color: "#ffffff",
              placeholderColor: "#71717a",
              paddingHorizontal: 14,
              fontSize: 13.5,
            }}
          />
          <Input
            value={desc()}
            placeholder="Description (optional)"
            onChange={(e) => desc.set(e.value)}
            onSubmit={submit}
            style={{
              height: 40,
              borderRadius: 12,
              backgroundColor: "#121213",
              color: "#ffffff",
              placeholderColor: "#71717a",
              paddingHorizontal: 14,
              fontSize: 13.5,
            }}
          />
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
            <View
              role="button"
              onPress={() => createPlaylistOpen.set(false)}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 16,
                borderRadius: 999,
                backgroundColor: "rgba(255,255,255,0.08)",
                cursor: "pointer",
              }}
            >
              <Text style={{ color: "#d4d4d8", fontSize: 13, fontWeight: "600" }}>Cancel</Text>
            </View>
            <View
              role="button"
              onPress={submit}
              style={{
                paddingVertical: 8,
                paddingHorizontal: 18,
                borderRadius: 999,
                backgroundColor: "#ffffff",
                cursor: "pointer",
              }}
            >
              <Text style={{ color: "#0a0a0a", fontSize: 13, fontWeight: "700" }}>Create</Text>
            </View>
          </View>
        </View>
      </View>
    </If>
  );
}
