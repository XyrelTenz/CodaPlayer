import { View, createAnimatedValue, effect, reduceMotion, windowSize } from "nsh";
import type { JSX } from "nsh";
import { SPRING_SNAPPY } from "../../core/motion";
import {
  mobileFoot,
  TAB_BAR_HEIGHT,
  activeMatugen,
  activeView,
  libraryTab,
  nowPlayingOpen,
  searchOpen,
  showView,
  tabBarBottom,
  tabBarWidth,
} from "../../core/state";
import type { ViewId } from "../../core/types/music";
import { openness, pillGrows, restingOpacity } from "../now-playing/playerMorph";
import { FROST_BLUR, FROST_SHADOW, frostTint } from "../../shared/glass";
import { MarkedIcon, type Destination } from "./destinations";

/** Four at most: more would crowd a phone. Folders are found in the library. */
const PAGES: (Destination & { id: ViewId })[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "search", label: "Search", icon: "search" },
  { id: "library", label: "Library", icon: "library" },
  { id: "profile", label: "Profile", icon: "user" },
];
const PAD = 6;
const MARK_HEIGHT = TAB_BAR_HEIGHT - PAD * 2;

function Tab(props: {
  testID: string;
  label: string;
  selected: boolean;
  width: number;
  onPress: () => void;
  children: JSX.Element;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: props.selected }}
      onPress={() => props.onPress()}
      style={{
        width: props.width,
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transitionProperty: "transform",
        transitionDuration: "160ms",
      }}
      activeStyle={{ scale: 0.94 }}
    >
      {props.children}
    </View>
  );
}

/** The mobile view's way around: the sidebar's glass, lying at the foot of the window. */
export function TabBar() {
  // It makes way as the player grows, and is back once that is the mini player again
  const isMounted = () => !nowPlayingOpen() || pillGrows();
  const tabWidth = () => (tabBarWidth() - PAD * 2) / PAGES.length;
  const activeSlot = () => {
    const at = activeView();
    return PAGES.findIndex((page) => page.id === (at === "folders" ? "library" : at));
  };

  const marker = createAnimatedValue(activeSlot());
  effect(() => {
    const slot = activeSlot();
    if (reduceMotion()) marker.set(slot);
    else marker.spring(slot, SPRING_SNAPPY);
  });

  const goTo = (id: ViewId) => {
    if (id === "library" && activeView() !== "library") libraryTab.set("all");
    // Pressed again, it is to look for something
    if (id === "search" && activeView() === "search") searchOpen.set(true);
    showView(id);
  };

  return (
    <>
      {/* The page dims toward the foot, but still shows through the glass of the bars */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: mobileFoot(),
          // Under the player, which grows out of the bars
          zIndex: 54,
          backgroundImage:
            "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.14) 30%, rgba(0,0,0,0.36) 64%, rgba(0,0,0,0.6) 100%)",
          pointerEvents: "none",
        }}
      />
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 73,
          pointerEvents: "none",
        }}
      >
        <If when={isMounted()}>
          <View
            testID="tab-bar"
            style={{
              position: "absolute",
              left: Math.round((windowSize().width - tabBarWidth()) / 2),
              bottom: tabBarBottom(),
              width: tabBarWidth(),
              height: TAB_BAR_HEIGHT,
              borderRadius: TAB_BAR_HEIGHT / 2,
              flexDirection: "row",
              paddingHorizontal: PAD,
              overflow: "hidden",
              // The mini player's, for the two to be one set in the song's colors
              backgroundColor: frostTint(activeMatugen().surfaceContainerHigh),
              backdropFilter: FROST_BLUR,
              boxShadow: FROST_SHADOW,
              opacity: restingOpacity,
              transform: [
                {
                  translateY: openness.interpolate({
                    inputRange: [0, 0.3],
                    outputRange: [0, 18],
                  }),
                },
              ],
              pointerEvents: !nowPlayingOpen() ? "auto" : "none",
            }}
          >
            <View
              style={{
                position: "absolute",
                top: PAD,
                left: PAD,
                width: tabWidth(),
                height: MARK_HEIGHT,
                borderRadius: MARK_HEIGHT / 2,
                backgroundColor: activeMatugen().secondaryContainer,
                transform: [
                  {
                    translateX: marker.interpolate({
                      inputRange: PAGES.map((_, slot) => slot),
                      outputRange: PAGES.map((_, slot) => slot * tabWidth()),
                    }),
                  },
                ],
              }}
            />
            {PAGES.map((page, slot) => (
              <Tab
                testID={`tab-${page.id}`}
                label={page.label}
                selected={activeSlot() === slot}
                width={tabWidth()}
                onPress={() => goTo(page.id)}
              >
                <MarkedIcon item={page} slot={slot} marker={marker} size={23} markedColor={activeMatugen().onSurface} />
              </Tab>
            ))}
          </View>
        </If>
      </View>
    </>
  );
}
