import { Scroll, Text, View, createAnimatedValue, reduceMotion, windowSize, type JSX } from "nsh";
import { EASE_OUT_EXPO } from "../../core/motion";
import {
  SIDEBAR_INSET,
  closePage,
  loadPage,
  pageContents,
  playAll,
  sidebarExpanded,
} from "../../core/state";
import type { MediaPage, MediaShelf } from "../../core/types/media";
import type { Track } from "../../core/types/music";
import { MediaCard } from "../../shared/components/MediaRow";
import { EmptyState, PillButton, SectionTitle } from "../../shared/components/Page";
import { GLASS } from "../../shared/glass";

export const isNarrow = () => (windowSize().width || 1280) < 700;
const isDocked = () => (windowSize().width || 1280) < 560;

/** Where a page's content starts: clear of the logo, or of the open sidebar. */
export const leftInset = () => {
  if (isDocked()) return 20;
  return sidebarExpanded() && !isNarrow() ? SIDEBAR_INSET : 60;
};
export const rightInset = () => (isNarrow() ? 20 : 32);
export const bottomInset = () => (isDocked() ? 96 : 52);

export const contentOf = (id: string): MediaPage | undefined => {
  const found = pageContents()[id];
  return typeof found === "object" ? found : undefined;
};

export function BackButton() {
  return (
    <View
      style={{
        position: "absolute",
        // Beside the logo and the sidebar button where those share the title bar
        top: isDocked() ? 23 : 12,
        left: isDocked() ? 96 : leftInset(),
        zIndex: 5,
        borderRadius: 19,
        overflow: "hidden",
        // Stays readable over what scrolls under it
        backgroundColor: "rgba(16, 16, 18, 0.66)",
        backdropFilter: "blur(18px)",
      }}
    >
      <PillButton testID="page-back" icon="chevron-left" label="Back" onPress={closePage} />
    </View>
  );
}

/** Rises into place around the artwork, which makes its own way there. */
export function Arrive(props: { children: JSX.Element; delay?: number; grow?: boolean }) {
  const progress = createAnimatedValue(reduceMotion() ? 1 : 0);
  if (!reduceMotion()) {
    progress.timing(1, { duration: 300, delay: props.delay ?? 0, easing: EASE_OUT_EXPO });
  }
  return (
    <View
      style={{
        flex: props.grow ? 1 : undefined,
        minWidth: 0,
        opacity: progress,
        transform: [
          { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
        ],
      }}
    >
      {props.children}
    </View>
  );
}

/** There from the start, so that nothing moves when the songs arrive. */
export function PlayButtons(props: { tracks?: Track[] }) {
  const songs = () => props.tracks ?? [];
  const isReady = () => songs().length > 0;
  return (
    <View
      accessibilityElementsHidden={!isReady()}
      style={{
        flexDirection: "row",
        gap: 10,
        opacity: isReady() ? 1 : 0.4,
        pointerEvents: isReady() ? "auto" : "none",
        transitionProperty: "opacity",
        transitionDuration: "160ms",
      }}
    >
      <PillButton
        testID="page-play"
        primary
        icon="play"
        label="Play"
        onPress={() => playAll(songs(), "inOrder")}
      />
      <PillButton
        testID="page-shuffle"
        icon="shuffle"
        label="Shuffle"
        onPress={() => playAll(songs(), "shuffled")}
      />
    </View>
  );
}

/** Grey bars where the songs will be. */
function Placeholder() {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 18 }}>
      <Each of={[0.9, 0.7, 0.5, 0.35, 0.2]} key={(strength) => strength}>
        {(strength) => (
          <View
            style={{ flexDirection: "row", alignItems: "center", gap: 14, opacity: strength() }}
          >
            <View
              style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: GLASS.fill }}
            />
            <View style={{ gap: 8 }}>
              <View
                style={{ width: 190, height: 12, borderRadius: 6, backgroundColor: GLASS.fill }}
              />
              <View
                style={{ width: 120, height: 10, borderRadius: 5, backgroundColor: GLASS.fill }}
              />
            </View>
          </View>
        )}
      </Each>
    </View>
  );
}

/** What stands in for a page's content until it is there. */
export function Waiting(props: { id: string }) {
  return (
    <If when={pageContents()[props.id] === "missing"} else={<Placeholder />}>
      <EmptyState
        icon="disc"
        title="This page didn't load"
        text="Check your connection, or try again in a bit."
        action={<PillButton primary label="Try again" onPress={() => loadPage(props.id)} />}
      />
    </If>
  );
}

export function Shelves(props: { shelves: MediaShelf[]; pageId: string }) {
  return (
    <Each of={props.shelves} key={(shelf) => shelf.title}>
      {(shelf) => (
        <View style={{ gap: 14 }}>
          <SectionTitle title={shelf().title} />
          <Scroll
            horizontal
            scrollbar={false}
            contentStyle={{ flexDirection: "row", gap: 18, paddingRight: 16 }}
          >
            <Each of={shelf().items} key={(item) => item.id}>
              {(item) => (
                <MediaCard item={item()} place={`${props.pageId}/${shelf().title}`} size={156} />
              )}
            </Each>
          </Scroll>
        </View>
      )}
    </Each>
  );
}

export function Facts(props: { children: string }) {
  return (
    <Text style={{ color: GLASS.icon, fontSize: 14, lineHeight: 20, fontWeight: "500" }}>
      {props.children}
    </Text>
  );
}
