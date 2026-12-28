import { Scroll, Text, View, windowSize, type JSX } from "nsh";
import {
  SIDEBAR_INSET,
  activeMatugen,
  currentTrackId,
  isPlaying,
  sidebarExpanded,
} from "../../core/state";
import type { Track } from "../../core/types/music";
import { GLASS, glassPane } from "../glass";
import { AlbumArt } from "./AlbumArt";
import { Icon, type IconName } from "./Icons";

/** A page beside the sidebar, lit from above in the color of the song. */
export function Page(props: { testID: string; children: JSX.Element }) {
  const winW = () => windowSize().width || 1280;
  const isNarrow = () => winW() < 620;
  const isDocked = () => winW() < 560;
  // Clear of the logo and toggle: under them in a phone-sized window, else beside them
  const leftPad = () => {
    if (isDocked()) return 20;
    return sidebarExpanded() && !isNarrow() ? SIDEBAR_INSET : 60;
  };
  return (
    <View style={{ flex: 1, backgroundColor: "#000000" }}>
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
      <Scroll
        testID={props.testID}
        style={{ flex: 1 }}
        contentStyle={{
          paddingTop: isDocked() ? 78 : 84,
          paddingLeft: leftPad(),
          paddingRight: isNarrow() ? 20 : 32,
          paddingBottom: isDocked() ? 96 : 52,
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
          fontSize: 42,
          lineHeight: 46,
          fontWeight: "700",
          letterSpacing: -1.4,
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

/** A heading over a part of a page, with what can be done there at its end. */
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
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.name ?? props.label}
      onPress={props.onPress}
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

/** A small round button at the end of a row or in the corner of a panel. */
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

/** What a place says while there is nothing in it, and how to change that. */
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

/** A song in a list. The one playing is lit. */
export function TrackRow(props: {
  track: Track;
  subtitle: string;
  onPress: () => void;
  onMouseEnter?: () => void;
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
        <AlbumArt
          track={props.track}
          width={48}
          height={48}
          borderRadius={12}
          showWordmark={false}
        />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text
            style={{ color: GLASS.text, fontSize: 14.5, lineHeight: 20, fontWeight: "600", numberOfLines: 1 }}
          >
            {props.track.title}
          </Text>
          <Text style={{ color: GLASS.textQuiet, fontSize: 12.5, lineHeight: 17, numberOfLines: 1 }}>
            {props.subtitle}
          </Text>
        </View>
        <If when={isCurrent()}>
          <Icon name="speaker" size={16} color={activeMatugen().primary} />
        </If>
      </View>
      {props.trailing}
    </View>
  );
}

/** A length or a size at the end of a song's row. */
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
