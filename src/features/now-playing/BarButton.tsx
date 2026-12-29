import { View, createAnimatedValue, effect, reduceMotion } from "nsh";
import { SPRING_SNAPPY, notePress } from "../../core/motion";
import { activeMatugen, closePlayerMenus, playerBarOpen } from "../../core/state";
import { BAR_WIDTH } from "./PlayerControls";

const DOT = 4;
const STROKE = 2.6;
const ARM = 19;
const APART = 7;

/** Three dots that bring the player's bar, and draw together into the X that puts it away. */
export function BarButton() {
  const crossed = createAnimatedValue(playerBarOpen() ? 1 : 0);
  effect(() => {
    const to = playerBarOpen() ? 1 : 0;
    if (reduceMotion()) crossed.set(to);
    else crossed.spring(to, SPRING_SNAPPY);
  });
  const ink = () => activeMatugen().onSurface;
  const between = <V extends number | string>(dots: V, cross: V) =>
    crossed.interpolate({ inputRange: [0, 1], outputRange: [dots, cross] as number[] });

  // An outer dot, which stretches into one arm of the X on its way to the middle
  const arm = (side: -1 | 1) => (
    <View
      style={{
        position: "absolute",
        left: (BAR_WIDTH - ARM) / 2,
        top: (BAR_WIDTH - DOT) / 2,
        width: ARM,
        height: DOT,
        borderRadius: DOT / 2,
        backgroundColor: ink(),
        transform: [
          { translateX: between(side * APART, 0) },
          { rotate: between("0deg", `${side * 45}deg`) },
          { scaleX: between(DOT / ARM, 1) },
          { scaleY: between(1, STROKE / DOT) },
        ],
      }}
    />
  );

  return (
    <View
      testID="np-bar-btn"
      role="button"
      accessibilityLabel={playerBarOpen() ? "Close" : "Lyrics, queue and more"}
      accessibilityState={{ expanded: playerBarOpen() }}
      onPress={(e) => {
        if (playerBarOpen()) {
          closePlayerMenus();
          return;
        }
        notePress(e, { width: BAR_WIDTH, height: BAR_WIDTH, radius: BAR_WIDTH / 2 });
        playerBarOpen.set(true);
      }}
      style={{
        width: BAR_WIDTH,
        height: BAR_WIDTH,
        borderRadius: BAR_WIDTH / 2,
        backgroundColor: activeMatugen().surfaceContainerHighest,
        cursor: "pointer",
        transitionProperty: "transform, background-color",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ backgroundColor: activeMatugen().secondaryContainer }}
      activeStyle={{ scale: 0.94 }}
    >
      {arm(-1)}
      <View
        style={{
          position: "absolute",
          left: (BAR_WIDTH - DOT) / 2,
          top: (BAR_WIDTH - DOT) / 2,
          width: DOT,
          height: DOT,
          borderRadius: DOT / 2,
          backgroundColor: ink(),
          opacity: between(1, 0),
        }}
      />
      {arm(1)}
    </View>
  );
}
