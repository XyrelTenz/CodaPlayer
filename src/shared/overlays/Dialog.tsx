import { Text, View, type JSX } from "nsh";
import type { PresenceController } from "../../core/motion";
import { RoundButton } from "../components/Page";
import { GLASS } from "../glass";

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
      onPress={() => props.onClose?.()}
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: props.zIndex,
        backgroundColor: "rgba(0, 0, 0, 0.62)",
        backdropFilter: "blur(6px)",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
        pointerEvents: props.presence.interactive() ? "auto" : "none",
        opacity: props.presence.progress,
      }}
    >
      <View
        onPress={() => {}}
        style={{
          width: props.width,
          maxWidth: "92%",
          borderRadius: 28,
          backgroundColor: GLASS.panel,
          backgroundImage: GLASS.sheen,
          borderWidth: 1,
          borderColor: GLASS.hairline,
          boxShadow: "0 28px 64px rgba(0, 0, 0, 0.7)",
          padding: 22,
          gap: 16,
          transform: [
            // Moves only: scaling draws the whole dialog again every frame
            {
              translateY: props.presence.progress.interpolate({
                inputRange: [0, 1],
                outputRange: [20, 0],
              }),
            },
          ],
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
      </View>
    </View>
  );
}
