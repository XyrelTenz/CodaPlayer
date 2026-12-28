import { Text, View } from "nsh";
import { Tooltip, type Placement } from "nsh/base";
import { activeMatugen } from "../../core/state";
import { Icon, type IconName } from "./Icons";

/** `plain`: no fill until hovered. `tonal`: a quiet fill. `filled`: the main action. */
type Tone = "plain" | "tonal" | "filled";

/**
 * A Material 3 icon button. Its shape says its state: round at rest, squarer when selected,
 * and tighter still while pressed.
 */
export function IconButton(props: {
  icon: IconName;
  label: string;
  onPress: () => void;
  testID?: string;
  tone?: Tone;
  selected?: boolean;
  /** Squarer at rest too, as a main action that floats over the others. */
  square?: boolean;
  /** The side its name shows on. */
  labelSide?: Placement;
  height?: number;
  width?: number;
  iconSize?: number;
  /** An icon color that says more than the state does, as a liked heart's. */
  iconColor?: string;
}) {
  const height = () => props.height ?? 44;
  const palette = () => activeMatugen();
  const fill = () => {
    if (props.tone === "filled") return palette().primary;
    if (props.selected) return palette().secondaryContainer;
    return props.tone === "tonal" ? palette().surfaceContainerHighest : "transparent";
  };
  const hoverFill = () => {
    if (props.tone === "filled") return palette().primaryLight;
    return props.selected || props.tone === "tonal"
      ? palette().secondaryContainer
      : "rgba(255, 255, 255, 0.10)";
  };
  const ink = () => {
    if (props.iconColor) return props.iconColor;
    if (props.tone === "filled") return palette().onPrimary;
    if (props.selected) return palette().onSecondaryContainer;
    return props.tone === "tonal" ? palette().onSurface : palette().onSurfaceVariant;
  };

  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      tooltip={
        <Tooltip
          placement={props.labelSide ?? "top"}
          style={{
            paddingHorizontal: 10,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: palette().surfaceContainerHighest,
          }}
        >
          <Text style={{ color: palette().onSurface, fontSize: 12, fontWeight: "500" }}>
            {props.label}
          </Text>
        </Tooltip>
      }
      onPress={props.onPress}
      style={{
        width: props.width ?? height(),
        height: height(),
        borderRadius: props.selected || props.square ? height() * 0.32 : height() / 2,
        backgroundColor: fill(),
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
        cursor: "pointer",
        transitionProperty: "border-radius, background-color, transform",
        transitionDuration: "180ms",
        transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
      }}
      hoverStyle={{ backgroundColor: hoverFill() }}
      activeStyle={{ borderRadius: height() * 0.24, scale: 0.95 }}
    >
      <Icon name={props.icon} size={props.iconSize ?? 20} color={ink()} />
    </View>
  );
}
