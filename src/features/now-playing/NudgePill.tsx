import { Text, View, createAnimatedValue, effect, reduceMotion } from "nsh";
import { SPRING_POP, createPresence } from "../../core/motion";
import { activeMatugen, nudged } from "../../core/state";

/** As wide as the longest text gets; the pill itself is only as wide as its own. */
const ROOM = 80;

/**
 * How far the arrow keys moved the song ("+20"), on the seek bar: the handle swells into it,
 * and takes it back in once they rest.
 */
export function NudgePill(props: { x: number; y: number; height: number }) {
  // Kept while it goes, when there is nothing left to say
  let last = "";
  const label = () => {
    const secs = nudged();
    if (secs) last = `${secs > 0 ? "+" : "\u2212"}${Math.abs(secs)}`;
    return last;
  };
  const presence = createPresence(() => nudged() !== 0, {
    useSpring: true,
    spring: SPRING_POP,
    exitDuration: 140,
  });
  const beat = createAnimatedValue(1);
  effect(() => {
    if (!nudged() || reduceMotion()) return;
    beat.set(1.14);
    beat.spring(1, SPRING_POP);
  });

  return (
    <If when={presence.mounted()}>
      <View
        style={{
          position: "absolute",
          left: props.x - ROOM / 2,
          top: props.y - props.height / 2,
          width: ROOM,
          height: props.height,
          alignItems: "center",
          pointerEvents: "none",
        }}
      >
        <View
          testID="nudge-pill"
          style={{
            height: props.height,
            minWidth: props.height * 1.5,
            paddingHorizontal: props.height * 0.38,
            borderRadius: props.height / 2,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: activeMatugen().primary,
            opacity: presence.progress.interpolate({
              inputRange: [0, 0.3],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            transform: [
              {
                scaleX: presence.progress.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }),
              },
              { scale: beat },
            ],
          }}
        >
          <Text
            style={{
              color: activeMatugen().onPrimary,
              fontSize: Math.round(props.height * 0.52),
              lineHeight: props.height,
              fontWeight: "700",
              fontVariant: ["tabular-nums"],
              numberOfLines: 1,
              opacity: presence.progress.interpolate({
                inputRange: [0.4, 0.9],
                outputRange: [0, 1],
                extrapolate: "clamp",
              }),
            }}
          >
            {label()}
          </Text>
        </View>
      </View>
    </If>
  );
}
