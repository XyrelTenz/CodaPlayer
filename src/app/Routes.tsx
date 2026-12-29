import {
  View,
  batch,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  untracked,
  windowSize,
  type JSX,
} from "nsh";
import { EASE_OUT_EXPO } from "../core/motion";
import { activeView, isMobile, openPages } from "../core/state";
import type { ViewId } from "../core/types/music";
import { FoldersScreen } from "../features/folders/FoldersScreen";
import { HomeScreen } from "../features/home/HomeScreen";
import { LibraryScreen } from "../features/library/LibraryScreen";
import { ProfileScreen } from "../features/profile/ProfileScreen";
import { SearchScreen } from "../features/search/SearchScreen";

/** From left to right as in the tab bar, the folders behind the library they are found in. */
const ORDER: ViewId[] = ["home", "search", "library", "folders", "profile"];
/** Without a bounce, which would show what is beside the pages. */
const SLIDE = { stiffness: 320, damping: 36, mass: 1 } as const;

/**
 * The main screens. In the mobile view they lie side by side, and the one that comes pushes
 * the other out; else it rises into place.
 */
export function Routes() {
  const progress = createAnimatedValue(1);
  // Changes together with `leaving`, for the page that leaves to be kept, not drawn again
  const current = signal(activeView());
  const leaving = signal<ViewId | null>(null);
  const direction = signal(1);

  effect(() => {
    const next = activeView();
    untracked(() => {
      const from = current();
      if (next === from) return;
      const slides = isMobile() && !reduceMotion();
      batch(() => {
        current.set(next);
        leaving.set(slides ? from : null);
        direction.set(ORDER.indexOf(next) > ORDER.indexOf(from) ? 1 : -1);
      });
      if (reduceMotion()) {
        progress.set(1);
        return;
      }
      progress.set(0);
      if (!slides) {
        progress.timing(1, { duration: 260, easing: EASE_OUT_EXPO });
        return;
      }
      progress.spring(1, SLIDE).then(({ finished }) => {
        if (finished) leaving.set(null);
      });
    });
  });

  const covered = () => openPages().length > 0;
  const isActive = (id: ViewId) => current() === id;
  const isLeaving = (id: ViewId) => leaving() === id && !isActive(id);

  const screen = (id: ViewId, content: () => JSX.Element, kept = false) => (
    <If when={kept || isActive(id) || isLeaving(id)}>
      <View
        accessibilityElementsHidden={!isActive(id)}
        style={{
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          left: 0,
          // Not `display: none`, which lets go of what was drawn
          visibility: !covered() && (isActive(id) || isLeaving(id)) ? "visible" : "hidden",
          pointerEvents: isActive(id) ? "auto" : "none",
          opacity: !isMobile() && isActive(id) ? progress : 1,
          transform: [
            {
              translateX: isMobile()
                ? progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: isActive(id)
                      ? [direction() * windowSize().width, 0]
                      : [0, -direction() * windowSize().width],
                  })
                : 0,
            },
            {
              translateY: isMobile()
                ? 0
                : progress.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }),
            },
          ],
        }}
      >
        {content()}
      </View>
    </If>
  );

  return (
    <View
      // Kept under an open page, to be as it was left
      accessibilityElementsHidden={covered()}
      style={{ flex: 1, pointerEvents: covered() ? "none" : "auto" }}
    >
      {/* Kept while other screens show: drawing its artwork again on return drops frames */}
      {screen("home", () => <HomeScreen />, true)}
      {screen("search", () => <SearchScreen />)}
      {screen("library", () => <LibraryScreen />)}
      {screen("folders", () => <FoldersScreen />)}
      {screen("profile", () => <ProfileScreen />)}
    </View>
  );
}
