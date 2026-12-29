import { Text, View, createAnimatedValue, effect, reduceMotion, windowSize } from "nsh";
import type { JSX } from "nsh";
import { SPRING_SNAPPY, createPresence, notePress } from "../../core/motion";
import {
  MOBILE_FOOT,
  TAB_BAR_HEIGHT,
  TAB_BAR_MARGIN,
  activeMatugen,
  activeView,
  libraryTab,
  nowPlayingOpen,
  profilePopoverOpen,
  showView,
  tabBarWidth,
} from "../../core/state";
import type { ViewId } from "../../core/types/music";
import { Icon } from "../../shared/components/Icons";
import { GLASS } from "../../shared/glass";
import { ProfileMenu } from "./ProfileMenu";
import { MarkedIcon, type Destination } from "./destinations";

/** With the profile, four in all: more would crowd a phone. Folders are found in the library. */
const PAGES: (Destination & { id: ViewId })[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "search", label: "Search", icon: "search" },
  { id: "library", label: "Library", icon: "library" },
];
const PAD = 6;
const MARK_WIDTH = 52;
const MARK_HEIGHT = 30;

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
      onPress={(e) => {
        notePress(e, { width: props.width, height: TAB_BAR_HEIGHT - 2, radius: 24, icon: "user" });
        props.onPress();
      }}
      style={{
        width: props.width,
        height: "100%",
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        cursor: "pointer",
        transitionProperty: "transform",
        transitionDuration: "160ms",
      }}
      activeStyle={{ scale: 0.94 }}
    >
      <View
        style={{
          width: MARK_WIDTH,
          height: MARK_HEIGHT,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {props.children}
      </View>
      <Text
        style={{
          color: props.selected ? GLASS.text : GLASS.textQuiet,
          fontSize: 10.5,
          lineHeight: 13,
          fontWeight: "600",
          numberOfLines: 1,
        }}
      >
        {props.label}
      </Text>
    </View>
  );
}

/** The mobile view's way around: the sidebar's glass, lying at the foot of the window. */
export function TabBar() {
  const presence = createPresence(() => !nowPlayingOpen(), { exitDuration: 140 });
  const tabWidth = () => (tabBarWidth() - 2 - PAD * 2) / (PAGES.length + 1);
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
    profilePopoverOpen.set(false);
    showView(id);
  };

  return (
    <>
      {/* The page fades out under the bars, the mini player included */}
      <View
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: MOBILE_FOOT,
          zIndex: 71,
          backgroundImage:
            "linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(0,0,0,0.36) 30%, rgba(0,0,0,0.78) 64%, rgba(0,0,0,0.94) 100%)",
          pointerEvents: "none",
          visibility: nowPlayingOpen() ? "hidden" : "visible",
        }}
      />
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          // Over the mini player, for the profile menu to cover it
          zIndex: 73,
          pointerEvents: "none",
        }}
      >
        <If when={profilePopoverOpen() && !nowPlayingOpen()}>
          <View
            accessibilityElementsHidden
            onPress={() => profilePopoverOpen.set(false)}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              pointerEvents: "auto",
            }}
          />
        </If>

        <If when={presence.mounted()}>
          <View
            testID="tab-bar"
            style={{
              position: "absolute",
              left: Math.round((windowSize().width - tabBarWidth()) / 2),
              bottom: TAB_BAR_MARGIN,
              width: tabBarWidth(),
              height: TAB_BAR_HEIGHT,
              borderRadius: TAB_BAR_HEIGHT / 2,
              flexDirection: "row",
              paddingHorizontal: PAD,
              overflow: "hidden",
              // Over the page: much has to be held back for the labels to read
              backgroundColor: "rgba(16, 16, 18, 0.95)",
              backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.02) 60%, ${activeMatugen().primaryDeep}3d 100%)`,
              backdropFilter: "blur(18px)",
              borderWidth: 1,
              borderColor: GLASS.hairline,
              opacity: presence.progress,
              transform: [
                {
                  translateY: presence.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
              ],
              pointerEvents: presence.interactive() ? "auto" : "none",
            }}
          >
            <View
              style={{
                position: "absolute",
                // As a tab lays its icon and label out
                top: (TAB_BAR_HEIGHT - 2 - MARK_HEIGHT - 3 - 13) / 2,
                left: PAD + (tabWidth() - MARK_WIDTH) / 2,
                width: MARK_WIDTH,
                height: MARK_HEIGHT,
                borderRadius: MARK_HEIGHT / 2,
                backgroundColor: "#ffffff",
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
                <MarkedIcon item={page} slot={slot} marker={marker} size={19} />
              </Tab>
            ))}
            <Tab
              testID="tab-profile"
              label="Profile"
              selected={profilePopoverOpen()}
              width={tabWidth()}
              onPress={() => profilePopoverOpen.update((v) => !v)}
            >
              <View
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: GLASS.cream,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="user" size={15} color="#18181b" />
              </View>
            </Tab>
          </View>
        </If>

        <ProfileMenu
          shown
          style={{
            right: Math.round((windowSize().width - tabBarWidth()) / 2),
            bottom: TAB_BAR_MARGIN + TAB_BAR_HEIGHT + 8,
          }}
        />
      </View>
    </>
  );
}
