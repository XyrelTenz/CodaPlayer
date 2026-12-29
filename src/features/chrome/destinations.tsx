import { View } from "nsh";
import type { AnimatedNode, JSX } from "nsh";
import type { ViewId } from "../../core/types/music";
import { Icon, type IconName } from "../../shared/components/Icons";
import { GLASS } from "../../shared/glass";

export interface Destination {
  id: ViewId | "liked";
  label: string;
  icon: IconName;
  /** How the icon looks under the marker, when it is not the solid form of the same one. */
  markedIcon?: IconName;
}

/** An icon that turns from light to dark exactly as the white marker slides under it. */
export function MarkedIcon(props: {
  item: Pick<Destination, "icon" | "markedIcon">;
  slot: number;
  marker: AnimatedNode;
  size: number;
  /** On the marker: dark by default, for a white one. */
  markedColor?: string;
}) {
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
            color={props.markedColor ?? GLASS.ink}
          />
        ),
      )}
    </>
  );
}
