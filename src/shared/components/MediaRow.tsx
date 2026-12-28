import { Text, View } from "nsh";
import { openPage } from "../../core/state";
import type { MediaItem } from "../../core/types/media";
import { GLASS } from "../glass";
import { Icon } from "./Icons";
import { MediaArtSource } from "./MediaArt";

const PRESS = {
  cursor: "pointer",
  transitionProperty: "background-color, transform",
  transitionDuration: "140ms",
} as const;

const line = (item: MediaItem) => [item.label, item.subtitle].filter(Boolean).join(" · ");

/** An artist, album or playlist in a list; `place` tells its lists apart. */
export function MediaRow(props: { item: MediaItem; place: string; onOpen?: () => void }) {
  const from = () => `${props.place}/${props.item.id}`;
  return (
    <View
      testID={`media-${from()}`}
      role="button"
      accessibilityLabel={`Open ${props.item.title}, ${line(props.item)}`}
      onPress={() => {
        props.onOpen?.();
        openPage(props.item, from());
      }}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 8,
        paddingRight: 14,
        marginHorizontal: -8,
        borderRadius: 18,
        ...PRESS,
      }}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.985 }}
    >
      <MediaArtSource item={props.item} size={48} from={from()} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text
          style={{ color: GLASS.text, fontSize: 14.5, lineHeight: 20, fontWeight: "600", numberOfLines: 1 }}
        >
          {props.item.title}
        </Text>
        <Text style={{ color: GLASS.textQuiet, fontSize: 12.5, lineHeight: 17, numberOfLines: 1 }}>
          {line(props.item)}
        </Text>
      </View>
      <Icon name="chevron-right" size={14} color={GLASS.textQuiet} />
    </View>
  );
}

/** The same on a shelf. */
export function MediaCard(props: { item: MediaItem; place: string; size: number }) {
  const from = () => `${props.place}/${props.item.id}`;
  const round = () => props.item.kind === "artist";
  return (
    <View
      testID={`media-${from()}`}
      role="button"
      accessibilityLabel={`Open ${props.item.title}, ${line(props.item)}`}
      onPress={() => openPage(props.item, from())}
      style={{ width: props.size, gap: 10, alignItems: round() ? "center" : "flex-start", ...PRESS }}
      activeStyle={{ scale: 0.97 }}
    >
      <MediaArtSource item={props.item} size={props.size} from={from()} />
      <View style={{ width: "100%", gap: 2 }}>
        <Text
          style={{
            color: GLASS.text,
            fontSize: 14,
            lineHeight: 19,
            fontWeight: "600",
            numberOfLines: 1,
            textAlign: round() ? "center" : "left",
          }}
        >
          {props.item.title}
        </Text>
        <Text
          style={{
            color: GLASS.textQuiet,
            fontSize: 12.5,
            lineHeight: 17,
            numberOfLines: 1,
            textAlign: round() ? "center" : "left",
          }}
        >
          {round() ? props.item.subtitle : line(props.item)}
        </Text>
      </View>
    </View>
  );
}
