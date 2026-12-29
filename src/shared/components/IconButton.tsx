import { Text, View, createAnimatedValue, effect, reduceMotion } from "nsh";
import { Tooltip } from "nsh/base";
import { SPRING_POP, notePress } from "../../core/motion";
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
  height?: number;
  width?: number;
  iconSize?: number;
  /** An icon color that says more than the state does, as a liked heart's. */
  iconColor?: string;
  /** The side its label shows on: beside a column of buttons, not over the next one. */
  hint?: "top" | "left";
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

  // The icon lands with a little bounce as its button turns on or off
  const pop = createAnimatedValue(1);
  let was = Boolean(props.selected);
  effect(() => {
    const is = Boolean(props.selected);
    if (is === was) return;
    was = is;
    if (reduceMotion()) return;
    pop.set(is ? 0.86 : 1.16);
    pop.spring(1, SPRING_POP);
  });

  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      tooltip={
        <Tooltip
          placement={props.hint ?? "top"}
          offset={props.hint === "left" ? 12 : undefined}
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
      onPress={(e) => {
        notePress(e, {
          width: props.width ?? height(),
          height: height(),
          radius: height() / 2,
          icon: props.icon,
          iconSize: props.iconSize ?? 20,
          iconColor: ink(),
        });
        props.onPress();
      }}
      style={{
        width: props.width ?? height(),
        height: height(),
        borderRadius: props.selected ? height() * 0.32 : height() / 2,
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
      <View style={{ transform: [{ scale: pop }] }}>
        <Icon name={props.icon} size={props.iconSize ?? 20} color={ink()} />
      </View>
    </View>
  );
}
