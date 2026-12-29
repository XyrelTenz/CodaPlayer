import { Animated, PanResponder, View, type AnimatedNode, type JSX } from "nsh";
import { BendingLine } from "../../shared/components/BendingLine";
import { closePlayerMenus, isMobile, nowPlayingOpen } from "../../core/state";
import { dragY, gripBend, letGo, pickUp, pullTo, release, take } from "./playerMorph";

/** How far a drag goes before the line is bent all the way. */
const FULL_BEND_AT = 90;

/** -1: pointing up, 0: a line, 1: pointing down, the way the player goes. */
const bend: AnimatedNode = Animated.add(
  gripBend,
  dragY.interpolate({
    inputRange: [-FULL_BEND_AT, 0, FULL_BEND_AT],
    outputRange: [-1, 0, 1],
    extrapolate: "clamp",
  }),
);
const PULL_STARTS_AT = 6;

/** Dragged down, takes the player with it: in the mobile view, into the pill it came out of. */
export function PullArea(props: { testID: string; active: boolean; children?: JSX.Element }) {
  const pull = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      props.active && isMobile() && nowPlayingOpen() && dy > PULL_STARTS_AT && dy > Math.abs(dx),
    onPanResponderGrant: () => take(),
    onPanResponderMove: (_, { dy }) => pullTo(dy),
    onPanResponderRelease: (_, { dy, vy }) => release(dy, vy, false),
    onPanResponderTerminate: (_, { dy, vy }) => release(dy, vy, true),
  });
  return (
    <View
      {...pull.panHandlers}
      testID={props.testID}
      pan={props.active && !isMobile() ? { y: dragY } : undefined}
      onPanStart={() => pickUp()}
      onPanEnd={(e) => letGo(e.translation.y, e.velocity.y, e.cancelled)}
      style={{ flex: 1 }}
    >
      {props.children}
    </View>
  );
}

/** Closes the player: dragged down or pressed. It bends the way it is pulled. */
export function GrabLine() {
  return (
    <View
      testID="np-close"
      role="button"
      accessibilityLabel="Close Now Playing"
      onPress={() => {
        closePlayerMenus();
        nowPlayingOpen.set(false);
      }}
      style={{
        width: 120,
        height: 40,
        alignItems: "center",
        justifyContent: "center",
        opacity: 0.72,
        cursor: "pointer",
        transitionProperty: "opacity",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ opacity: 1 }}
      activeStyle={{ opacity: 1 }}
    >
      <BendingLine bend={bend} />
    </View>
  );
}
