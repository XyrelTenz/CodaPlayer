import { PanResponder, Scroll, Text, View, type JSX } from "nsh";
import {
  MOBILE_EDGE,
  mobileFoot,
  mobileTop,
  SIDEBAR_INSET,
  activeMatugen,
  currentTrackId,
  isMobile,
  isPlaying,
  sidebarExpanded,
} from "../../core/state";
import { notePress } from "../../core/motion";
import type { Track } from "../../core/types/music";
import { formatTime } from "../../core/utils/format";
import { GLASS, glassPane } from "../glass";
import { AlbumArt } from "./AlbumArt";
import { Icon, type IconName } from "./Icons";

export function Page(props: { testID: string; children: JSX.Element }) {
  // Clear of the logo and toggle, where there are any
  const leftPad = () => {
    if (isMobile()) return MOBILE_EDGE;
    return sidebarExpanded() ? SIDEBAR_INSET : 60;
  };
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
      <If when={!isMobile()}>
        <View
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 440,
            backgroundImage: `radial-gradient(ellipse at 32% 0%, ${activeMatugen().primaryDeep}3d 0%, ${activeMatugen().primaryDeep}1f 34%, ${activeMatugen().primaryDeep}00 72%)`,
            pointerEvents: "none",
          }}
        />
      </If>
      <Scroll
        testID={props.testID}
        style={{ flex: 1 }}
        contentStyle={{
          paddingTop: isMobile() ? Math.max(28, mobileTop()) : 84,
          paddingLeft: leftPad(),
          paddingRight: isMobile() ? MOBILE_EDGE : 32,
          paddingBottom: isMobile() ? mobileFoot() : 52,
          gap: 24,
        }}
      >
        {props.children}
      </Scroll>
    </View>
  );
}

export function PageTitle(props: { title: string; subtitle?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text
        style={{
          color: GLASS.text,
          fontSize: isMobile() ? 34 : 42,
          lineHeight: isMobile() ? 38 : 46,
          fontWeight: "700",
          letterSpacing: isMobile() ? -1 : -1.4,
        }}
      >
        {props.title}
      </Text>
      <If when={Boolean(props.subtitle)}>
        <Text style={{ color: GLASS.textQuiet, fontSize: 14, lineHeight: 20 }}>{props.subtitle}</Text>
      </If>
    </View>
  );
}

const DRAG_STARTS_AT = 6;
/** How far a flick carries on, in seconds at the speed it was let go. */
const DRAG_COASTS = 0.22;
/** Without a move for this long before it is let go, it stays where it is. */
const DRAG_RESTS_MS = 90;

/**
 * A row that scrolls sideways: in the mobile view out to the window's edges, not cut off before.
 * A finger scrolls it by itself; the mouse drags it.
 */
export function Shelf(props: { gap?: number; children: JSX.Element }) {
  let el: { scrollTo(to: { x?: number; animated?: boolean }): void } | null = null;
  let x = 0;
  let from = 0;
  let movedAt = 0;
  const drag = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (e, { dx, dy }) =>
      e.pointerType === "mouse" && Math.abs(dx) > DRAG_STARTS_AT && Math.abs(dx) > Math.abs(dy),
    onPanResponderGrant: () => {
      from = x;
    },
    onPanResponderMove: (_, { dx }) => {
      movedAt = Date.now();
      el?.scrollTo({ x: Math.max(0, from - dx), animated: false });
    },
    onPanResponderRelease: (_, { dx, vx }) => {
      if (Date.now() - movedAt > DRAG_RESTS_MS) return;
      el?.scrollTo({ x: Math.max(0, from - dx - vx * DRAG_COASTS), animated: true });
    },
  });
  return (
    <View {...drag.panHandlers} style={{ marginHorizontal: isMobile() ? -MOBILE_EDGE : 0 }}>
      <Scroll
        ref={(node) => {
          el = node;
        }}
        onScroll={(e) => {
          x = e.offset.x;
        }}
        horizontal
        scrollbar={false}
        contentStyle={{
          flexDirection: "row",
          gap: props.gap ?? 16,
          paddingLeft: isMobile() ? MOBILE_EDGE : 0,
          paddingRight: 16,
        }}
      >
        {props.children}
      </Scroll>
    </View>
  );
}

export function SectionTitle(props: { title: string; action?: JSX.Element }) {
  return (
    <View
      style={{
        minHeight: props.action ? 38 : undefined,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
      }}
    >
      <Text
        style={{ color: GLASS.text, fontSize: 18, lineHeight: 24, fontWeight: "700", letterSpacing: -0.3 }}
      >
        {props.title}
      </Text>
      {props.action}
    </View>
  );
}

/** White for the main thing to do, glass for the others. */
export function PillButton(props: {
  label: string;
  icon?: IconName;
  primary?: boolean;
  testID?: string;
  name?: string;
  onPress: () => void;
  onMouseEnter?: () => void;
}) {
  const ink = () => (props.primary ? GLASS.ink : GLASS.text);
  let width = 0;
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.name ?? props.label}
      onLayout={(e) => {
        width = e.bounds.size.width;
      }}
      onPress={(e) => {
        notePress(e, { width, height: 38, radius: 19, fill: props.primary ? "#ffffff" : undefined });
        props.onPress();
      }}
      onMouseEnter={props.onMouseEnter}
      style={{
        height: 38,
        paddingLeft: props.icon ? 14 : 18,
        paddingRight: 18,
        borderRadius: 19,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        flexShrink: 0,
        backgroundColor: props.primary ? "#ffffff" : GLASS.fill,
        borderWidth: 1,
        borderColor: props.primary ? "#ffffff" : GLASS.hairline,
        cursor: "pointer",
        transitionProperty: "background-color, transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ backgroundColor: props.primary ? GLASS.cream : GLASS.fillHover }}
      activeStyle={{ scale: 0.97 }}
    >
      <If when={props.icon}>{(icon) => <Icon name={icon()} size={15} color={ink()} />}</If>
      <Text style={{ color: ink(), fontSize: 13, lineHeight: 18, fontWeight: "600" }}>{props.label}</Text>
    </View>
  );
}

export function RoundButton(props: {
  icon: IconName;
  label: string;
  testID?: string;
  size?: number;
  color?: string;
  filled?: boolean;
  onPress: () => void;
}) {
  const size = () => props.size ?? 34;
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      onPress={props.onPress}
      style={{
        width: size(),
        height: size(),
        borderRadius: size() / 2,
        flexShrink: 0,
        backgroundColor: props.filled ? GLASS.fillHover : "transparent",
        alignItems: "center",
        justifyContent: "center",
        cursor: "pointer",
        transitionProperty: "background-color, transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ backgroundColor: "rgba(255, 255, 255, 0.16)" }}
      activeStyle={{ scale: 0.94 }}
    >
      <Icon name={props.icon} size={size() * 0.46} color={props.color ?? GLASS.icon} />
    </View>
  );
}

export function EmptyState(props: {
  icon: IconName;
  title: string;
  text: string;
  action?: JSX.Element;
}) {
  return (
    <View
      style={[
        glassPane(28),
        { paddingVertical: 52, paddingHorizontal: 24, alignItems: "center", gap: 8 },
      ]}
    >
      <View
        style={{
          width: 60,
          height: 60,
          marginBottom: 8,
          borderRadius: 30,
          backgroundColor: GLASS.cream,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={props.icon} solid size={25} color="#18181b" />
      </View>
      <Text
        style={{ color: GLASS.text, fontSize: 17, lineHeight: 24, fontWeight: "700", textAlign: "center" }}
      >
        {props.title}
      </Text>
      <Text
        style={{
          color: GLASS.textQuiet,
          fontSize: 14,
          lineHeight: 20,
          textAlign: "center",
          maxWidth: 380,
        }}
      >
        {props.text}
      </Text>
      <If when={Boolean(props.action)}>
        <View style={{ marginTop: 10 }}>{props.action}</View>
      </If>
    </View>
  );
}

function ExplicitBadge() {
  return (
    <View
      accessibilityLabel="Explicit"
      style={{
        width: 15,
        height: 15,
        borderRadius: 4,
        flexShrink: 0,
        backgroundColor: "rgba(255, 255, 255, 0.16)",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: GLASS.icon, fontSize: 9.5, lineHeight: 12, fontWeight: "700" }}>E</Text>
    </View>
  );
}

/** A song's length, or nothing while it is not known. */
export function TrackLength(props: { track: Track }) {
  return (
    <If when={props.track.duration > 0}>
      <RowMeta>{formatTime(props.track.duration)}</RowMeta>
    </If>
  );
}

export function TrackRow(props: {
  track: Track;
  subtitle: string;
  onPress: () => void;
  onMouseEnter?: () => void;
  /** Its place on an album, shown instead of the artwork the songs share. */
  position?: number;
  trailing?: JSX.Element;
}) {
  const isCurrent = () => currentTrackId() === props.track.id && isPlaying();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 8,
        paddingRight: 12,
        marginHorizontal: -8,
        borderRadius: 18,
        backgroundColor: isCurrent() ? GLASS.fill : "transparent",
        transitionProperty: "background-color",
        transitionDuration: "120ms",
      }}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
    >
      <View
        role="button"
        accessibilityLabel={`Play ${props.track.title} by ${props.track.artist}`}
        onMouseEnter={props.onMouseEnter}
        onPress={props.onPress}
        style={{
          flex: 1,
          minWidth: 0,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          cursor: "pointer",
          transitionProperty: "transform",
          transitionDuration: "120ms",
        }}
        activeStyle={{ scale: 0.985 }}
      >
        <If
          when={props.position}
          else={
            <AlbumArt
              track={props.track}
              width={48}
              height={48}
              borderRadius={12}
              showWordmark={false}
            />
          }
        >
          {(position) => (
            <Text
              style={{
                width: 30,
                color: GLASS.textQuiet,
                fontSize: 14,
                lineHeight: 40,
                textAlign: "center",
                fontVariant: ["tabular-nums"],
              }}
            >
              {position()}
            </Text>
          )}
        </If>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text
            style={{ color: GLASS.text, fontSize: 14.5, lineHeight: 20, fontWeight: "600", numberOfLines: 1 }}
          >
            {props.track.title}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <If when={Boolean(props.track.explicit)}>
              <ExplicitBadge />
            </If>
            <Text
              style={{
                flexShrink: 1,
                minWidth: 0,
                color: GLASS.textQuiet,
                fontSize: 12.5,
                lineHeight: 17,
                numberOfLines: 1,
              }}
            >
              {props.subtitle}
            </Text>
          </View>
        </View>
        <If when={isCurrent()}>
          <Icon name="speaker" size={16} color={activeMatugen().primary} />
        </If>
      </View>
      {props.trailing}
    </View>
  );
}

export function RowMeta(props: { children: string }) {
  return (
    <Text
      style={{
        color: GLASS.textQuiet,
        fontSize: 12.5,
        flexShrink: 0,
        fontVariant: ["tabular-nums"],
      }}
    >
      {props.children}
    </Text>
  );
}
