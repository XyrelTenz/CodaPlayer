import { Image, View, signal } from "nsh";
import { SPRING_SPATIAL } from "../../core/motion";
import { openPages } from "../../core/state";
import type { MediaItem, MediaKind } from "../../core/types/media";
import { Icon, type IconName } from "./Icons";

const PLACEHOLDER: Record<MediaKind, IconName> = {
  artist: "artist",
  album: "disc",
  playlist: "queue",
};

/** Corners do not change on the way between two sizes, so these fit all of them. */
const corner = (kind: MediaKind) => (kind === "artist" ? 999 : 16);

/**
 * The artwork of an artist, album or playlist. Its page and the place it was opened from share
 * one: only one of them holds it at a time, so it grows into the page and shrinks back.
 */
export function MediaArt(props: { item: MediaItem; size: number }) {
  const style = () => ({
    width: props.size,
    height: props.size,
    borderRadius: corner(props.item.kind),
    flexShrink: 0,
    backgroundColor: "#1d1d20",
  });
  return (
    <If
      when={props.item.artworkUrl}
      else={
        <View
          sharedElement={`art-${props.item.id}`}
          sharedTransition={{ type: "spring", ...SPRING_SPATIAL }}
          style={[style(), { alignItems: "center", justifyContent: "center" }]}
        >
          <Icon
            name={PLACEHOLDER[props.item.kind]}
            size={props.size * 0.4}
            color="rgba(255, 255, 255, 0.45)"
          />
        </View>
      }
    >
      {(src) => (
        <Image
          src={src()}
          sharedElement={`art-${props.item.id}`}
          sharedTransition={{ type: "spring", ...SPRING_SPATIAL }}
          style={[style(), { objectFit: "cover" }]}
        />
      )}
    </If>
  );
}

/** `MediaArt` with a sharper picture laid over it once that has loaded. */
export function MediaArtLarge(props: { item: MediaItem; size: number; url?: string | null }) {
  const loaded = signal(false);
  return (
    <View style={{ width: props.size, height: props.size, flexShrink: 0 }}>
      <MediaArt item={props.item} size={props.size} />
      <If when={props.url}>
        {(src) => (
          <Image
            src={src()}
            onLoad={() => loaded.set(true)}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: props.size,
              height: props.size,
              borderRadius: corner(props.item.kind),
              objectFit: "cover",
              opacity: loaded() ? 1 : 0,
              transitionProperty: "opacity",
              transitionDuration: "160ms",
            }}
          />
        )}
      </If>
    </View>
  );
}

/** `MediaArt` where `from` opens its page: gone, its place kept, for as long as the page is open. */
export function MediaArtSource(props: { item: MediaItem; size: number; from: string }) {
  return (
    <View style={{ width: props.size, height: props.size, flexShrink: 0 }}>
      <If when={!openPages().some((page) => page.from === props.from)}>
        <MediaArt item={props.item} size={props.size} />
      </If>
    </View>
  );
}
