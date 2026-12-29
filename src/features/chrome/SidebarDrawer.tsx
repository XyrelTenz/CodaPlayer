import {
  Easing,
  Text,
  View,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  windowSize,
} from "nsh";
import type { AnimatedNode, JSX } from "nsh";
import { Tooltip } from "nsh/base";
import { SPRING_SNAPPY, createPresence, notePress } from "../../core/motion";
import {
  SIDEBAR_MARGIN,
  SIDEBAR_WIDTH,
  activeMatugen,
  activeView,
  createPlaylistOpen,
  libraryTab,
  nowPlayingOpen,
  openSettings,
  profilePopoverOpen,
  settings,
  showView,
  sidebarExpanded,
  toggleSidebar,
} from "../../core/state";
import type { ViewId } from "../../core/types/music";
import { Icon, type IconName } from "../../shared/components/Icons";
import { MORPH_CLOSE_MS, Morph } from "../../shared/components/Morph";
import { GLASS } from "../../shared/glass";

interface Destination {
  id: ViewId | "liked";
  label: string;
  icon: IconName;
  /** How the icon looks under the marker, when it is not the solid form of the same one. */
  markedIcon?: IconName;
}

const PAGES: Destination[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "library", label: "Library", icon: "library" },
  { id: "folders", label: "Folders", icon: "folder" },
  { id: "search", label: "Search", icon: "search" },
];
const LIKED: Destination = {
  id: "liked",
  label: "Liked songs",
  icon: "heart",
  markedIcon: "heart-filled",
};
const DESTINATIONS = [...PAGES, LIKED];
const SLOTS = DESTINATIONS.map((_, i) => i);

/** The logo and the toggle stay this far in while the sidebar is closed. */
const CLOSED_ANCHOR_WIDTH = 56;
const COMPACT_MAX_HEIGHT = 580;
const UNROLL_IN_MS = 520;
const UNROLL_OUT_MS = 280;
/** Gentle at both ends, so the eye can follow the glass down. */
const UNROLL_CURVE = [0.45, 0.05, 0.2, 1] as const;

function Hint(props: { children: string }) {
  return (
    <Tooltip
      placement="right"
      offset={14}
      style={{
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderRadius: 10,
        backgroundColor: "#1c1c1f",
        borderWidth: 1,
        borderColor: GLASS.hairline,
      }}
    >
      <Text style={{ color: "#ffffff", fontSize: 12, fontWeight: "600" }}>{props.children}</Text>
    </Tooltip>
  );
}

function DockButton(props: {
  testID: string;
  label: string;
  size: number;
  selected?: boolean;
  fill?: string;
  hoverFill?: string;
  outline?: string;
  /** What a surface it opens starts as: its icon, melting away. */
  icon?: IconName;
  iconColor?: string;
  onPress: () => void;
  children: JSX.Element;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      accessibilityState={{ selected: Boolean(props.selected) }}
      tooltip={<Hint>{props.label}</Hint>}
      onPress={(e) => {
        notePress(e, {
          width: props.size,
          height: props.size,
          radius: props.size / 2,
          fill: props.fill,
          icon: props.icon,
          iconSize: 18,
          iconColor: props.iconColor ?? GLASS.icon,
        });
        props.onPress();
      }}
      style={{
        width: props.size,
        height: props.size,
        borderRadius: props.size / 2,
        backgroundColor: props.fill ?? "transparent",
        borderWidth: props.outline ? 1 : 0,
        borderColor: props.outline ?? "transparent",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transitionProperty: "background-color, transform",
        transitionDuration: "160ms",
      }}
      hoverStyle={{ backgroundColor: props.hoverFill ?? "rgba(255, 255, 255, 0.10)" }}
      activeStyle={{ scale: 0.94 }}
    >
      {props.children}
    </View>
  );
}

/** An icon that turns from light to dark exactly as the white marker slides under it. */
function MarkedIcon(props: { item: Destination; slot: number; marker: AnimatedNode; size: number }) {
  const near = [props.slot - 0.45, props.slot, props.slot + 0.45];
  const layer = (opacity: AnimatedNode, icon: () => JSX.Element) => (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        alignItems: "center",
        justifyContent: "center",
        opacity,
      }}
    >
      {icon()}
    </View>
  );
  return (
    <>
      {layer(
        props.marker.interpolate({
          inputRange: near,
          outputRange: [1, 0, 1],
          extrapolate: "clamp",
        }),
        () => (
          <Icon name={props.item.icon} size={props.size} color={GLASS.icon} />
        ),
      )}
      {layer(
        props.marker.interpolate({
          inputRange: near,
          outputRange: [0, 1, 0],
          extrapolate: "clamp",
        }),
        () => (
          <Icon
            name={props.item.markedIcon ?? props.item.icon}
            solid
            size={props.size}
            color={GLASS.ink}
          />
        ),
      )}
    </>
  );
}

function PopoverRow(props: { icon: IconName; label: string; onPress: () => void }) {
  let width = 0;
  return (
    <View
      role="button"
      onLayout={(e) => {
        width = e.bounds.size.width;
      }}
      onPress={(e) => {
        notePress(e, { width, height: 40, radius: 12, leaves: true });
        props.onPress();
      }}
      style={{
        height: 40,
        borderRadius: 12,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: "rgba(255, 255, 255, 0.09)" }}
      activeStyle={{ backgroundColor: "rgba(255, 255, 255, 0.14)" }}
    >
      <Icon name={props.icon} size={16} color={GLASS.icon} />
      <Text style={{ flex: 1, color: "#f4f4f5", fontSize: 13, fontWeight: "500" }}>
        {props.label}
      </Text>
      <Icon name="chevron-right" size={13} color="rgba(255, 255, 255, 0.45)" />
    </View>
  );
}

export function SidebarDrawer() {
  const isCompactHeight = () => (windowSize().height || 760) < COMPACT_MAX_HEIGHT;
  const isNarrowWidth = () => (windowSize().width || 1280) < 620;
  const isPhoneWidth = () => (windowSize().width || 1280) < 560;

  const dock = createPresence(() => sidebarExpanded() && !nowPlayingOpen(), {
    enterDuration: UNROLL_IN_MS,
    enterEasing: Easing.bezier(...UNROLL_CURVE),
    exitDuration: UNROLL_OUT_MS,
    exitEasing: Easing.bezier(...UNROLL_CURVE),
  });
  /** Whether the glass is down to its full length; a moment after it is there, so that it moves. */
  const unrolled = signal(sidebarExpanded());
  effect(() => {
    if (!dock.mounted() || !dock.interactive()) {
      unrolled.set(false);
      return;
    }
    const timer = setTimeout(() => unrolled.set(true), 16);
    return () => clearTimeout(timer);
  });
  const popover = createPresence(
    () => profilePopoverOpen() && sidebarExpanded() && !nowPlayingOpen(),
    { exitDuration: MORPH_CLOSE_MS },
  );

  const margin = () => (isCompactHeight() ? 8 : SIDEBAR_MARGIN);
  const padY = () => (isCompactHeight() ? 7 : 10);
  const size = () => (isCompactHeight() ? 34 : 40);
  const gap = () => (isCompactHeight() ? 3 : 6);
  const dividerSpace = () => (isCompactHeight() ? 7 : 13);
  const headerHeight = () => size() * 2 + 2;
  const length = () => (windowSize().height || 760) - margin() * 2;
  /** Rolled up, the glass is just around the logo and the toggle. */
  const rolledUp = () => Math.max(0, length() - headerHeight() - padY() * 2);
  /** Appears as the edge of the glass passes `at`, a part of the way down. */
  const passed = (at: number) => ({
    opacity: dock.progress.interpolate({
      inputRange: [Math.max(0, at - 0.12), Math.min(1, at + 0.2)],
      outputRange: [0, 1],
      extrapolate: "clamp" as const,
    }),
    transform: [
      {
        translateY: dock.progress.interpolate({
          inputRange: [Math.max(0, at - 0.12), Math.min(1, at + 0.2)],
          outputRange: [-10, 0],
          extrapolate: "clamp" as const,
        }),
      },
    ],
  });

  const activeSlot = () => {
    const at = activeView();
    const id = at === "library" && libraryTab() === "liked" ? "liked" : at;
    return DESTINATIONS.findIndex((item) => item.id === id);
  };
  const slotY = (slot: number) =>
    slot * (size() + gap()) + (slot >= PAGES.length ? dividerSpace() : 0);

  /** Where the marker is, counted in destinations. */
  const marker = createAnimatedValue(activeSlot());
  effect(() => {
    const slot = activeSlot();
    // Nothing to follow while the dock is away: it opens with the marker in place
    if (reduceMotion() || !sidebarExpanded()) marker.set(slot);
    else marker.spring(slot, SPRING_SNAPPY);
  });

  const goTo = (id: Destination["id"]) => {
    if (id === "liked") libraryTab.set("liked");
    // Liked songs are a place of their own here, so Library leads out of them
    else if (id === "library" && libraryTab() === "liked") libraryTab.set("all");
    showView(id === "liked" ? "library" : id);
    profilePopoverOpen.set(false);
    if (isNarrowWidth() && sidebarExpanded()) toggleSidebar();
  };

  const destination = (item: Destination, slot: number) => (
    <DockButton
      testID={`nav-${item.id}`}
      label={item.label}
      size={size()}
      selected={activeSlot() === slot}
      hoverFill={activeSlot() === slot ? "transparent" : undefined}
      onPress={() => goTo(item.id)}
    >
      <MarkedIcon item={item} slot={slot} marker={marker} size={isCompactHeight() ? 17 : 19} />
    </DockButton>
  );

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        // In a narrow window the open dock is modal: over the player docked at the bottom too
        zIndex: dock.mounted() && isNarrowWidth() ? 73 : 60,
        pointerEvents: "none",
      }}
    >
      <If when={dock.mounted() && isNarrowWidth()}>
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
            opacity: dock.progress,
            pointerEvents: dock.interactive() ? "auto" : "none",
          }}
        />
      </If>

      <If when={dock.mounted()}>
        <View
          testID="sidebar-rail"
          style={{
            position: "absolute",
            top: margin(),
            left: margin(),
            bottom: margin(),
            width: SIDEBAR_WIDTH,
            borderRadius: SIDEBAR_WIDTH / 2,
            overflow: "hidden",
            // Over the page, not beside it, in a narrow window: more has to be held back
            backgroundColor: isNarrowWidth() ? "rgba(16, 16, 18, 0.94)" : "rgba(16, 16, 18, 0.78)",
            backgroundImage: `linear-gradient(to bottom, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0.03) 22%, rgba(255,255,255,0) 60%, ${activeMatugen().primaryDeep}3d 100%)`,
            backdropFilter: "blur(18px)",
            borderWidth: 1,
            borderColor: GLASS.hairline,
            paddingVertical: padY() - 1,
            alignItems: "center",
            justifyContent: "space-between",
            opacity: dock.progress.interpolate({
              inputRange: [0, 0.18],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            // Unrolls from the logo and toggle down to the foot of the window
            clipPath: `inset(0px 0px ${unrolled() ? 0 : rolledUp()}px 0px round ${SIDEBAR_WIDTH / 2}px)`,
            transitionProperty: "clip-path",
            transitionDuration: reduceMotion()
              ? "0ms"
              : `${dock.interactive() ? UNROLL_IN_MS : UNROLL_OUT_MS}ms`,
            // The curve `dock.progress` runs on, so what is on the glass keeps up with its edge
            transitionTimingFunction: `cubic-bezier(${UNROLL_CURVE.join(", ")})`,
            pointerEvents: dock.interactive() ? "auto" : "none",
          }}
        >
          <View style={{ alignItems: "center" }}>
            {/* Room for the logo and toggle, which stay when the dock goes */}
            <View style={{ height: headerHeight() + (isCompactHeight() ? 6 : 14) }} />

            <View style={[{ alignItems: "center", gap: gap() }, passed(0.12)]}>
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: size(),
                  height: size(),
                  borderRadius: size() / 2,
                  backgroundColor: "#ffffff",
                  boxShadow: "0 4px 14px rgba(255, 255, 255, 0.22)",
                  transform: [
                    {
                      translateY: marker.interpolate({
                        inputRange: SLOTS,
                        outputRange: SLOTS.map(slotY),
                      }),
                    },
                  ],
                }}
              />
              {PAGES.map((item, i) => destination(item, i))}
              <View
                style={{
                  width: 22,
                  height: 1,
                  marginVertical: (dividerSpace() - gap() - 1) / 2,
                  backgroundColor: "rgba(255, 255, 255, 0.14)",
                }}
              />
              {destination(LIKED, PAGES.length)}
              <DockButton
                testID="nav-new-playlist"
                label="Create playlist"
                icon="plus"
                size={size()}
                onPress={() => {
                  profilePopoverOpen.set(false);
                  createPlaylistOpen.set(true);
                }}
              >
                <Icon name="plus" size={isCompactHeight() ? 17 : 19} color={GLASS.icon} />
              </DockButton>
            </View>
          </View>

          <View style={[{ alignItems: "center", gap: gap() }, passed(0.72)]}>
            <DockButton
              testID="nav-settings"
              label="Settings"
              icon="settings"
              size={size()}
              onPress={() => openSettings("audio-lab")}
            >
              <Icon name="settings" size={isCompactHeight() ? 17 : 19} color={GLASS.icon} />
            </DockButton>
            <DockButton
              testID="nav-profile"
              label="Profile"
              icon="user"
              iconColor="#18181b"
              size={size()}
              fill={GLASS.cream}
              hoverFill="#ffffff"
              onPress={() => profilePopoverOpen.update((v) => !v)}
            >
              <Icon name="user" size={isCompactHeight() ? 16 : 18} color="#18181b" />
            </DockButton>
          </View>
        </View>
      </If>

      {/* The logo and toggle never go; they move over to the middle of the open dock */}
      <If when={!nowPlayingOpen()}>
        <View
          style={{
            position: "absolute",
            top: margin() + padY(),
            left: 0,
            // Room beside the logo for the toggle of a phone-sized window: presses stop at the edge
            width: CLOSED_ANCHOR_WIDTH + size() + 2,
            paddingLeft: (CLOSED_ANCHOR_WIDTH - size()) / 2,
            alignItems: "flex-start",
            gap: 2,
            pointerEvents: "none",
            transform: [
              {
                translateX: dock.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, margin() + (SIDEBAR_WIDTH - CLOSED_ANCHOR_WIDTH) / 2],
                }),
              },
            ],
          }}
        >
          <View style={{ pointerEvents: "auto" }}>
            <DockButton
              testID="nav-logo"
              label="Coda Home"
              size={size()}
              onPress={() => goTo("home")}
            >
              <Icon name="logo" solid size={isCompactHeight() ? 21 : 23} color="#ffffff" />
            </DockButton>
          </View>
          <View
            style={{
              pointerEvents: "auto",
              // In a phone-sized window it waits beside the logo, out of the title's way
              transform: [
                {
                  translateX: dock.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [isPhoneWidth() ? size() + 2 : 0, 0],
                  }),
                },
                {
                  translateY: dock.progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [isPhoneWidth() ? -(size() + 2) : 0, 0],
                  }),
                },
              ],
            }}
          >
            <DockButton
              testID={sidebarExpanded() ? "sidebar-collapse" : "sidebar-toggle"}
              label={sidebarExpanded() ? "Collapse sidebar" : "Expand sidebar"}
              size={size()}
              onPress={() => toggleSidebar()}
            >
              <Icon name="sidebar" size={17} color="rgba(255, 255, 255, 0.86)" />
            </DockButton>
          </View>
        </View>
      </If>

      <If when={popover.mounted()}>
        <Morph
          presence={popover}
          testID="profile-popover"
          radius={22}
          scale={0.6}
          melts
          shadow="0 18px 42px rgba(0, 0, 0, 0.6)"
          style={{
            position: "absolute",
            left: margin() + SIDEBAR_WIDTH + 10,
            bottom: margin(),
            width: 240,
          }}
          surface={{
            backgroundColor: GLASS.panel,
            backgroundImage:
              "linear-gradient(to bottom, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 50%)",
            borderWidth: 1,
            borderColor: GLASS.hairline,
            padding: 8,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10 }}>
            <View
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: GLASS.cream,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="user" size={18} color="#18181b" />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
              <Text
                style={{ color: "#ffffff", fontSize: 14, fontWeight: "600", numberOfLines: 1 }}
              >
                {settings().profileName || "You"}
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.56)", fontSize: 11.5, numberOfLines: 1 }}>
                Local listening profile
              </Text>
            </View>
          </View>
          <View
            style={{ height: 1, marginHorizontal: 10, marginVertical: 6, backgroundColor: GLASS.hairline }}
          />
          <PopoverRow
            icon="user"
            label="Manage profile"
            onPress={() => openSettings("profiles")}
          />
          <PopoverRow icon="sliders" label="Audio Lab" onPress={() => openSettings("audio-lab")} />
        </Morph>
      </If>
    </View>
  );
}
