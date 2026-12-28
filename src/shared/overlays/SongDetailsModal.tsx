import { Text, View } from "nsh";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import { getTrack, songDetailsTrackId } from "../../core/state";
import { formatTime } from "../../core/utils/format";
import { Icon } from "../components/Icons";

function DetailRow(props: { label: string; value: string }) {
  return (
    <View
      style={{
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 4,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255,255,255,0.06)",
        gap: 12,
      }}
    >
      <Text style={{ color: "#8e8e93", fontSize: 12.5 }}>{props.label}</Text>
      <Text
        style={{
          color: "#f5f5f5",
          fontSize: 12.5,
          fontWeight: "600",
          flexShrink: 1,
          numberOfLines: 1,
        }}
      >
        {props.value}
      </Text>
    </View>
  );
}

export function SongDetailsModal() {
  const track = () => {
    const id = songDetailsTrackId();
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
        onPress={() => songDetailsTrackId.set(null)}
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
                width: 360,
                maxWidth: "92%",
                borderRadius: 20,
                backgroundColor: "#1b1b1d",
                borderWidth: 1,
                borderColor: "rgba(255,255,255,0.10)",
                padding: 22,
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
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <Text style={{ color: "#ffffff", fontSize: 17, fontWeight: "700" }}>
                  Song details
                </Text>
                <View
                  role="button"
                  onPress={() => songDetailsTrackId.set(null)}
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
              <View style={{ gap: 8 }}>
                <DetailRow label="Title" value={t().title} />
                <DetailRow label="Artist" value={t().artist} />
                <DetailRow label="Album" value={t().album} />
                <DetailRow label="Genre" value={t().genre} />
                <DetailRow label="Duration" value={formatTime(t().duration)} />
                <DetailRow label="Year" value={t().year ? String(t().year) : "—"} />
                <DetailRow label="Plays" value={String(t().plays)} />
              </View>
            </View>
          )}
        </If>
      </View>
    </If>
  );
}
