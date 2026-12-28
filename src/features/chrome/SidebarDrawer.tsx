import { Text, View, reduceMotion, windowSize } from "nsh";
import { Tooltip } from "nsh/base";
import { SPRING_DRAWER, SPRING_SNAPPY, createPresence } from "../../core/motion";
import {
  SIDEBAR_WIDTH,
  activeMatugen,
  activeView,
  createPlaylistOpen,
  libraryTab,
  nowPlayingOpen,
  openSettings,
  profilePopoverOpen,
  settings,
  settingsOpen,
  sidebarExpanded,
  toggleSidebar,
} from "../../core/state";
import type { ViewId } from "../../core/types/music";
import { IconButton } from "../../shared/components/IconButton";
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

const INDICATOR_WIDTH = 56;
const INDICATOR_HEIGHT = 32;
/** The logo and the menu button stay this far in while the sidebar is closed. */
const CLOSED_ANCHOR_WIDTH = 56;

/** Below these window heights the rail gives up its labels, then its air. */
const LABELS_MIN_HEIGHT = 660;
const ROOMY_MIN_HEIGHT = 540;

/**
 * A destination of the rail. Its indicator grows out from behind the icon, which turns solid;
 * the label is there as long as the window is tall enough, and a tooltip after that.
 */
function RailItem(props: {
  testID: string;
  icon: IconName;
  label: string;
  /** What screen readers call it, when the label is short for it. */
  name?: string;
  selected: boolean;
  labelled: boolean;
  onPress: () => void;
  solidIcon?: IconName;
}) {
  const palette = () => activeMatugen();
  const duration = () => (reduceMotion() ? "0ms" : "220ms");
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.name ?? props.label}
      accessibilityState={{ selected: props.selected }}
      tooltip={
        <Tooltip
          placement="right"
          disabled={props.labelled}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: palette().surfaceContainerHighest,
          }}
        >
          <Text style={{ color: palette().onSurface, fontSize: 12, fontWeight: "500" }}>
            {props.name ?? props.label}
          </Text>
        </Tooltip>
      }
      onPress={props.onPress}
      class="group"
      style={{
        width: SIDEBAR_WIDTH,
        alignItems: "center",
        gap: 4,
        cursor: "pointer",
        transitionProperty: "transform",
        transitionDuration: "120ms",
      }}
      activeStyle={{ scale: 0.95 }}
    >
      <View
        style={{
          width: INDICATOR_WIDTH,
          height: INDICATOR_HEIGHT,
          borderRadius: INDICATOR_HEIGHT / 2,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: INDICATOR_HEIGHT / 2,
            backgroundColor: palette().secondaryContainer,
            opacity: props.selected ? 1 : 0,
            transform: [{ scaleX: props.selected ? 1 : 0.5 }],
            transitionProperty: "opacity, transform",
            transitionDuration: duration(),
            transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
          }}
        />
        <View class="absolute inset-0 rounded-full group-hover:bg-white/10" />
        <Icon
          name={(props.selected && props.solidIcon) || props.icon}
          solid={props.selected}
          size={21}
          color={props.selected ? palette().onSecondaryContainer : palette().onSurfaceVariant}
        />
      </View>
      <If when={props.labelled}>
        <Text
          style={{
            color: props.selected ? palette().onSurface : palette().onSurfaceVariant,
            fontSize: 12,
            lineHeight: 16,
            fontWeight: props.selected ? "700" : "500",
            numberOfLines: 1,
          }}
        >
          {props.label}
        </Text>
      </If>
    </View>
  );
}

function PopoverRow(props: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <View
      role="button"
      onPress={props.onPress}
      style={{
        height: 44,
        borderRadius: 14,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: "rgba(255, 255, 255, 0.08)" }}
      activeStyle={{ backgroundColor: "rgba(255, 255, 255, 0.12)" }}
    >
      <Icon name={props.icon} size={18} color={activeMatugen().onSurfaceVariant} />
      <Text
        style={{ flex: 1, color: activeMatugen().onSurface, fontSize: 13.5, fontWeight: "500" }}
      >
        {props.label}
      </Text>
      <Icon name="chevron-right" size={14} color={activeMatugen().onSurfaceVariant} />
    </View>
  );
}

export function SidebarDrawer() {
  const winH = () => windowSize().height || 760;
  const labelled = () => winH() >= LABELS_MIN_HEIGHT;
  const roomy = () => winH() >= ROOMY_MIN_HEIGHT;
  const isNarrowWidth = () => (windowSize().width || 1280) < 620;
  const palette = () => activeMatugen();

  const railPresence = createPresence(() => sidebarExpanded() && !nowPlayingOpen(), {
    useSpring: true,
    spring: SPRING_DRAWER,
    exitDuration: 190,
  });

  const popoverPresence = createPresence(
    () => profilePopoverOpen() && sidebarExpanded() && !nowPlayingOpen(),
    {
      useSpring: true,
      spring: SPRING_SNAPPY,
      exitDuration: 140,
    },
  );

  const showsLiked = () => activeView() === "library" && libraryTab() === "liked";
  const isSelected = (id: ViewId) => activeView() === id && !(id === "library" && showsLiked());

  const goTo = (id: ViewId) => {
    activeView.set(id);
    profilePopoverOpen.set(false);
    if (isNarrowWidth() && sidebarExpanded()) toggleSidebar();
  };

  const selectView = (id: ViewId) => {
    // Liked songs are a destination of their own here, so Library leads out of them
    if (id === "library" && showsLiked()) libraryTab.set("all");
    goTo(id);
  };

  const openLiked = () => {
    libraryTab.set("liked");
    goTo("library");
  };

  const padY = () => (roomy() ? 16 : 10);
  const logoSize = () => (roomy() ? 40 : 32);
  const menuSize = () => (roomy() ? 40 : 32);
  const createSize = () => (roomy() ? 52 : 40);
  const itemGap = () => (labelled() ? 10 : roomy() ? 8 : 4);

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        // In a narrow window the open rail is modal: over the player docked at the bottom too
        zIndex: railPresence.mounted() && isNarrowWidth() ? 73 : 60,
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

      <If when={railPresence.mounted()}>
        <View
          testID="sidebar-rail"
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            bottom: 0,
            width: SIDEBAR_WIDTH,
            borderTopRightRadius: 28,
            borderBottomRightRadius: 28,
            backgroundColor: palette().surfaceContainer,
            paddingVertical: padY(),
            alignItems: "center",
            justifyContent: "space-between",
            opacity: railPresence.progress,
            transform: [
              {
                translateX: railPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-SIDEBAR_WIDTH, 0],
                }),
              },
            ],
            pointerEvents: railPresence.interactive() ? "auto" : "none",
          }}
        >
          <View style={{ alignItems: "center", gap: itemGap() }}>
            {/* Room for the logo and menu button, which stay when the rail goes */}
            <View style={{ height: logoSize() + 4 + menuSize() }} />

            <View style={{ marginBottom: roomy() ? 8 : 2 }}>
              <IconButton
                testID="nav-new-playlist"
                icon="plus"
                label="Create playlist"
                labelSide="right"
                tone="filled"
                square
                height={createSize()}
                iconSize={roomy() ? 24 : 20}
                onPress={() => {
                  profilePopoverOpen.set(false);
                  createPlaylistOpen.set(true);
                }}
              />
            </View>

            <Each of={NAV_ITEMS} key={(item) => item.id}>
              {(item) => (
                <RailItem
                  testID={`nav-${item().id}`}
                  icon={item().icon}
                  label={item().label}
                  selected={isSelected(item().id)}
                  labelled={labelled()}
                  onPress={() => selectView(item().id)}
                />
              )}
            </Each>
            <RailItem
              testID="nav-liked"
              icon="heart"
              solidIcon="heart-filled"
              label="Liked"
              name="Liked songs"
              selected={showsLiked()}
              labelled={labelled()}
              onPress={openLiked}
            />
          </View>

          <View style={{ alignItems: "center", gap: itemGap() }}>
            <RailItem
              testID="nav-settings"
              icon="settings"
              label="Settings"
              selected={settingsOpen()}
              labelled={labelled()}
              onPress={() => openSettings("audio-lab")}
            />
            <IconButton
              testID="nav-profile"
              icon="user"
              label="Profile"
              labelSide="right"
              tone="tonal"
              selected={profilePopoverOpen()}
              height={roomy() ? 40 : 34}
              iconSize={roomy() ? 19 : 17}
              onPress={() => profilePopoverOpen.update((v) => !v)}
            />
          </View>
        </View>
      </If>

      {/* The logo and menu button never go; they move over to the middle of the open rail */}
      <If when={!nowPlayingOpen()}>
        <View
          style={{
            position: "absolute",
            top: padY(),
            left: 0,
            width: CLOSED_ANCHOR_WIDTH,
            alignItems: "center",
            gap: 4,
            pointerEvents: "none",
            transform: [
              {
                translateX: railPresence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, (SIDEBAR_WIDTH - CLOSED_ANCHOR_WIDTH) / 2],
                }),
              },
            ],
          }}
        >
          <View
            role="button"
            accessibilityLabel="Coda Home"
            onPress={() => selectView("home")}
            style={{
              width: logoSize(),
              height: logoSize(),
              borderRadius: logoSize() / 2,
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              pointerEvents: "auto",
            }}
            hoverStyle={{ backgroundColor: "rgba(255,255,255,0.10)" }}
            activeStyle={{ scale: 0.95 }}
          >
            <Icon name="logo" size={24} color="#ffffff" />
          </View>
          <View style={{ pointerEvents: "auto" }}>
            <IconButton
              testID={sidebarExpanded() ? "sidebar-collapse" : "sidebar-toggle"}
              icon="sidebar"
              label={sidebarExpanded() ? "Collapse sidebar" : "Expand sidebar"}
              labelSide="right"
              height={menuSize()}
              iconSize={18}
              iconColor={palette().onSurface}
              onPress={() => toggleSidebar()}
            />
          </View>
        </View>
      </If>

      {/* Profile popover */}
      <If when={popoverPresence.mounted()}>
        <View
          testID="profile-popover"
          style={{
            position: "absolute",
            left: SIDEBAR_WIDTH + 12,
            bottom: padY(),
            width: 256,
            borderRadius: 24,
            backgroundColor: palette().surfaceContainerHigh,
            boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
            padding: 10,
            gap: 6,
            opacity: popoverPresence.progress,
            transformOrigin: "left bottom",
            transform: [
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
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: 16,
              backgroundColor: palette().surfaceContainerHighest,
            }}
          >
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                backgroundColor: palette().primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="user" size={19} color={palette().onPrimary} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={{
                  color: palette().onSurface,
                  fontSize: 15,
                  fontWeight: "600",
                  numberOfLines: 1,
                }}
              >
                {settings().profileName || "You"}
              </Text>
              <Text
                style={{ color: palette().onSurfaceVariant, fontSize: 12, numberOfLines: 1 }}
              >
                Local listening profile
              </Text>
            </View>
          </View>
          <PopoverRow
            icon="user"
            label="Manage profile"
            onPress={() => openSettings("profiles")}
          />
          <PopoverRow
            icon="sliders"
            label="Audio Lab"
            onPress={() => openSettings("audio-lab")}
          />
        </View>
      </If>
    </View>
  );
}
