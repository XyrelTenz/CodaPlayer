import { Text, View } from "nsh";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import { getTrack, songDetailsTrackId } from "../../core/state";
import { formatTime } from "../../core/utils/format";
import { Dialog } from "./Dialog";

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
      <If when={track()}>
        {(t) => (
          <Dialog
            presence={presence}
            title="Song details"
            width={380}
            zIndex={86}
            onClose={() => songDetailsTrackId.set(null)}
          >
            <View style={{ gap: 8 }}>
              <DetailRow label="Title" value={t().title} />
              <DetailRow label="Artist" value={t().artist} />
              <DetailRow label="Album" value={t().album} />
              <DetailRow label="Genre" value={t().genre} />
              <DetailRow label="Duration" value={formatTime(t().duration)} />
              <DetailRow label="Year" value={t().year ? String(t().year) : "—"} />
              <DetailRow label="Plays" value={String(t().plays)} />
            </View>
          </Dialog>
        )}
      </If>
    </If>
  );
}
