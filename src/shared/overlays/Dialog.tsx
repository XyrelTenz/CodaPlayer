import { Text, View, type JSX } from "nsh";
import type { PresenceController } from "../../core/motion";
import { isMobile } from "../../core/state";
import { Morph } from "../components/Morph";
import { RoundButton } from "../components/Page";
import { GLASS } from "../glass";

/** What dims and blurs the app behind a dialog. */
export function Backdrop(props: {
  presence: PresenceController;
  testID?: string;
  onPress: () => void;
}) {
  return (
    <View
      testID={props.testID}
      onPress={props.onPress}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        backgroundColor: "rgba(0, 0, 0, 0.62)",
        backdropFilter: "blur(6px)",
        opacity: props.presence.progress,
      }}
    />
  );
}

export function Dialog(props: {
  presence: PresenceController;
  title: string;
  width: number;
  zIndex: number;
  /** None while it cannot be closed. */
  onClose?: () => void;
  children: JSX.Element;
}) {
  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: props.zIndex,
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        pointerEvents: props.presence.interactive() ? "auto" : "none",
      }}
    >
      <Backdrop presence={props.presence} onPress={() => props.onClose?.()} />
      <Morph
        presence={props.presence}
        radius={28}
        scale={0.8}
        shadow="0 28px 64px rgba(0, 0, 0, 0.7)"
        style={{ width: props.width, maxWidth: "92%" }}
        surface={{
          backgroundColor: GLASS.panel,
          backgroundImage: isMobile() ? undefined : GLASS.sheen,
          borderWidth: 1,
          borderColor: GLASS.hairline,
          padding: 22,
          gap: 16,
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <Text
            style={{
              flex: 1,
              color: GLASS.text,
              fontSize: 20,
              lineHeight: 26,
              fontWeight: "700",
              letterSpacing: -0.4,
              numberOfLines: 2,
            }}
          >
            {props.title}
          </Text>
          <If when={props.onClose}>
            <RoundButton
              icon="close"
              label="Close"
              filled
              size={32}
              onPress={() => props.onClose?.()}
            />
          </If>
        </View>
        {props.children}
      </Morph>
    </View>
  );
}
