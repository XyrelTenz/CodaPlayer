import {
  Text,
  View,
  createAnimatedValue,
  effect,
  reduceMotion,
  windowSize,
} from "nsh";
import {
  SPRING_DRAWER,
  SPRING_SNAPPY,
  createPresence,
  runStaggerIn,
  runStaggerOut,
} from "../../core/motion";
import {
  activeView,
  createPlaylistOpen,
  libraryTab,
  nowPlayingOpen,
  openSettings,
  profilePopoverOpen,
  settings,
  sidebarExpanded,
  toggleSidebar,
} from "../../core/state";
import type { ViewId } from "../../core/types/music";
import { Icon, type IconName } from "../../shared/components/Icons";

interface NavItem {
  id: ViewId;
  label: string;
  icon: IconName;
}

const NAV_ITEMS: NavItem[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "library", label: "Library", icon: "library" },
  { id: "folders", label: "Folders", icon: "folder" },
  { id: "search", label: "Search", icon: "search" },
];

export function SidebarDrawer() {
  const isCompactHeight = () => (windowSize().height || 760) < 580;
  const isNarrowWidth = () => (windowSize().width || 1280) < 620;

  const railPresence = createPresence(() => sidebarExpanded() && !nowPlayingOpen(), {
    useSpring: true,
    spring: SPRING_DRAWER,
    exitDuration: 190,
  });

  const collapsedPresence = createPresence(() => !sidebarExpanded() && !nowPlayingOpen(), {
    useSpring: true,
    spring: SPRING_SNAPPY,
    exitDuration: 140,
  });

  const popoverPresence = createPresence(
    () => profilePopoverOpen() && sidebarExpanded() && !nowPlayingOpen(),
    {
      useSpring: true,
      spring: SPRING_SNAPPY,
      exitDuration: 140,
    },
  );

  const itemAnims = Array.from({ length: 8 }, () => createAnimatedValue(0));

  effect(() => {
    const show = sidebarExpanded() && !nowPlayingOpen();
    if (show) {
      runStaggerIn(itemAnims, 24, 240, 28);
    } else {
      runStaggerOut(itemAnims, 10, 110);
    }
  });

  const selectView = (id: ViewId) => {
    activeView.set(id);
    profilePopoverOpen.set(false);
    if (isNarrowWidth() && sidebarExpanded()) {
      toggleSidebar();
    }
  };

  const openLiked = () => {
    activeView.set("library");
    libraryTab.set("liked");
    profilePopoverOpen.set(false);
    if (isNarrowWidth() && sidebarExpanded()) {
      toggleSidebar();
    }
  };

  const btnSize = () => (isCompactHeight() ? 32 : 36);
  const railPaddingY = () => (isCompactHeight() ? 12 : 16);
  const railGap = () => (isCompactHeight() ? 4 : 8);

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        zIndex: 60,
        pointerEvents: "none",
      }}
    >
      {/* Tap-outside scrim on narrow viewports when sidebar rail is expanded */}
      <If when={railPresence.mounted() && isNarrowWidth()}>
        <View
          role="button"
          accessibilityLabel="Close sidebar"
          onPress={() => toggleSidebar()}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: "rgba(0,0,0,0.5)",
            opacity: railPresence.progress,
            pointerEvents: railPresence.interactive() ? "auto" : "none",
          }}
        />
      </If>

      {/* Collapsed floating logo + expand toggle (Screenshot 1) */}
      <If when={collapsedPresence.mounted()}>
        <View
          style={{
            position: "absolute",
            top: 16,
            left: 14,
            alignItems: "center",
            gap: 10,
            opacity: collapsedPresence.progress,
            transform: [
              {
                translateX: collapsedPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-12, 0],
                }),
              },
              {
                scale: collapsedPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.92, 1],
                }),
              },
            ],
            pointerEvents: collapsedPresence.interactive() ? "auto" : "none",
          }}
        >
          <View
            role="button"
            accessibilityLabel="Go to Home"
            onPress={() => selectView("home")}
            style={{
              width: 32,
              height: 32,
              borderRadius: 16,
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
            activeStyle={{ scale: 0.94 }}
          >
            <Icon name="logo" size={22} color="#ffffff" />
          </View>
          <View
            testID="sidebar-toggle"
            role="button"
            accessibilityLabel="Expand sidebar"
            onPress={() => toggleSidebar()}
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
            activeStyle={{ scale: 0.94 }}
          >
            <Icon name="sidebar" size={16} color="rgba(255,255,255,0.82)" />
          </View>
        </View>
      </If>

      {/* Expanded 56px frosted vertical rail (Screenshot 2) */}
      <If when={railPresence.mounted()}>
        <View
          testID="sidebar-rail"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            bottom: 0,
            width: 56,
            backgroundColor: "rgba(18, 18, 20, 0.84)",
            backdropFilter: "blur(10px)",
            borderRightWidth: 1,
            borderRightColor: "rgba(255, 255, 255, 0.08)",
            paddingTop: railPaddingY(),
            paddingBottom: railPaddingY(),
            alignItems: "center",
            justifyContent: "space-between",
            opacity: railPresence.progress,
            transform: [
              {
                translateX: railPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-58, 0],
                }),
              },
            ],
            pointerEvents: railPresence.interactive() ? "auto" : "none",
          }}
        >
          <View style={{ alignItems: "center", gap: railGap() }}>
            <View
              role="button"
              accessibilityLabel="Coda Home"
              onPress={() => selectView("home")}
              style={{
                width: btnSize(),
                height: btnSize(),
                borderRadius: btnSize() / 2,
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
              activeStyle={{ scale: 0.94 }}
            >
              <Icon name="logo" size={22} color="#ffffff" />
            </View>

            <View
              testID="sidebar-collapse"
              role="button"
              accessibilityLabel="Collapse sidebar"
              onPress={() => toggleSidebar()}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                alignItems: "center",
                justifyContent: "center",
                marginBottom: isCompactHeight() ? 2 : 6,
                cursor: "pointer",
              }}
              hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
              activeStyle={{ scale: 0.94 }}
            >
              <Icon name="sidebar" size={16} color="rgba(255,255,255,0.78)" />
            </View>

            <Each of={NAV_ITEMS} key={(item) => item.id}>
              {(item, idx) => {
                const anim = itemAnims[idx()];
                const active = () => activeView() === item().id;
                return (
                  <View
                    style={{
                      opacity: anim,
                      transform: [
                        {
                          translateX: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-10, 0],
                          }),
                        },
                        {
                          scale: anim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.85, 1],
                          }),
                        },
                      ],
                    }}
                  >
                    <View
                      testID={`nav-${item().id}`}
                      role="button"
                      accessibilityLabel={item().label}
                      onPress={() => selectView(item().id)}
                      style={{
                        width: btnSize(),
                        height: btnSize(),
                        borderRadius: btnSize() / 2,
                        backgroundColor: active() ? "#ffffff" : "transparent",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer",
                        transitionProperty: "background-color, transform",
                        transitionDuration: reduceMotion() ? 0 : 180,
                      }}
                      hoverStyle={{
                        backgroundColor: active() ? "#ffffff" : "rgba(255,255,255,0.12)",
                      }}
                      activeStyle={{ scale: 0.92 }}
                    >
                      <Icon
                        name={item().icon}
                        size={17}
                        color={active() ? "#000000" : "rgba(255,255,255,0.78)"}
                      />
                    </View>
                  </View>
                );
              }}
            </Each>

            <View
              style={{
                width: 24,
                height: 1,
                backgroundColor: "rgba(255,255,255,0.12)",
                marginVertical: isCompactHeight() ? 4 : 6,
              }}
            />

            <View
              style={{
                opacity: itemAnims[4],
                transform: [
                  {
                    translateX: itemAnims[4].interpolate({
                      inputRange: [0, 1],
                      outputRange: [-10, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                testID="nav-liked"
                role="button"
                accessibilityLabel="Liked songs"
                onPress={openLiked}
                style={{
                  width: btnSize() - 2,
                  height: btnSize() - 2,
                  borderRadius: (btnSize() - 2) / 2,
                  backgroundColor: "rgba(255,255,255,0.10)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.18)" }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon
                  name="heart-filled"
                  size={14}
                  color={
                    activeView() === "library" && libraryTab() === "liked"
                      ? "#f43f5e"
                      : "#ffffff"
                  }
                />
              </View>
            </View>

            <View
              style={{
                opacity: itemAnims[5],
                transform: [
                  {
                    translateX: itemAnims[5].interpolate({
                      inputRange: [0, 1],
                      outputRange: [-10, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                testID="nav-new-playlist"
                role="button"
                accessibilityLabel="Create playlist"
                onPress={() => {
                  profilePopoverOpen.set(false);
                  createPlaylistOpen.set(true);
                }}
                style={{
                  width: btnSize() - 2,
                  height: btnSize() - 2,
                  borderRadius: (btnSize() - 2) / 2,
                  backgroundColor: "rgba(255,255,255,0.04)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.15)",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.14)" }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon name="plus" size={14} color="rgba(255,255,255,0.85)" />
              </View>
            </View>
          </View>

          <View style={{ alignItems: "center", gap: railGap() }}>
            <View
              style={{
                opacity: itemAnims[6],
                transform: [
                  {
                    translateX: itemAnims[6].interpolate({
                      inputRange: [0, 1],
                      outputRange: [-10, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                testID="nav-settings"
                role="button"
                accessibilityLabel="Settings"
                onPress={() => openSettings("audio-lab")}
                style={{
                  width: btnSize() - 2,
                  height: btnSize() - 2,
                  borderRadius: (btnSize() - 2) / 2,
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon name="settings" size={17} color="rgba(255,255,255,0.80)" />
              </View>
            </View>

            <View
              style={{
                opacity: itemAnims[7],
                transform: [
                  {
                    translateX: itemAnims[7].interpolate({
                      inputRange: [0, 1],
                      outputRange: [-10, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                testID="nav-profile"
                role="button"
                accessibilityLabel="Profile"
                onPress={() => profilePopoverOpen.update((v) => !v)}
                style={{
                  width: btnSize() - 4,
                  height: btnSize() - 4,
                  borderRadius: (btnSize() - 4) / 2,
                  backgroundColor: "#e6e2da",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{ opacity: 0.9 }}
                activeStyle={{ scale: 0.92 }}
              >
                <Icon name="user" size={16} color="#18181b" />
              </View>
            </View>
          </View>
        </View>
      </If>

      {/* Profile popover */}
      <If when={popoverPresence.mounted()}>
        <View
          style={{
            position: "absolute",
            left: 66,
            bottom: 16,
            width: 224,
            borderRadius: 16,
            backgroundColor: "#1b1b1d",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.10)",
            boxShadow: "0 18px 42px rgba(0,0,0,0.65)",
            padding: 14,
            gap: 10,
            opacity: popoverPresence.progress,
            transform: [
              {
                translateX: popoverPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-10, 0],
                }),
              },
              {
                scale: popoverPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.94, 1],
                }),
              },
            ],
            pointerEvents: popoverPresence.interactive() ? "auto" : "none",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                backgroundColor: "#e6e2da",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="user" size={16} color="#18181b" />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600", numberOfLines: 1 }}>
                {settings().profileName || "You"}
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11, numberOfLines: 1 }}>
                Local listening profile
              </Text>
            </View>
          </View>
          <View style={{ height: 1, backgroundColor: "rgba(255,255,255,0.08)" }} />
          <View
            role="button"
            onPress={() => openSettings("profiles")}
            style={{
              height: 32,
              borderRadius: 8,
              paddingHorizontal: 10,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
          >
            <Text style={{ color: "#e4e4e7", fontSize: 12 }}>Manage profile</Text>
            <Icon name="chevron-right" size={13} color="rgba(255,255,255,0.5)" />
          </View>
          <View
            role="button"
            onPress={() => openSettings("audio-lab")}
            style={{
              height: 32,
              borderRadius: 8,
              paddingHorizontal: 10,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              cursor: "pointer",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
          >
            <Text style={{ color: "#e4e4e7", fontSize: 12 }}>Audio Lab</Text>
            <Icon name="chevron-right" size={13} color="rgba(255,255,255,0.5)" />
          </View>
        </View>
      </If>
    </View>
  );
}
