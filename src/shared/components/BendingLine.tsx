import { View, type AnimatedNode } from "nsh";

const HALF_WIDTH = 24;
const THICKNESS = 5;
const OVERLAP = 4;
const WIDTH = HALF_WIDTH * 2 - OVERLAP;
const MOST_BENT = 24;

/** What a sheet is held by. `bend` is -1: pointing up, 0: a line, 1: pointing down. */
export function BendingLine(props: { bend: AnimatedNode; color?: string }) {
  const between = (up: number | string, down: number | string) =>
    props.bend.interpolate({
      inputRange: [-1, 1],
      outputRange: [up, down] as number[],
      extrapolate: "clamp",
    });
  const half = (side: "left" | "right") => (
    <View
      style={{
        position: "absolute",
        left: side === "left" ? 0 : WIDTH - HALF_WIDTH,
        top: 0,
        width: HALF_WIDTH,
        height: THICKNESS,
        borderRadius: THICKNESS / 2,
        backgroundColor: props.color ?? "#ffffff",
        // The two halves turn about the end they share
        transformOrigin: [side === "left" ? HALF_WIDTH - THICKNESS / 2 : THICKNESS / 2, THICKNESS / 2],
        transform: [
          {
            rotate:
              side === "left"
                ? between(`${-MOST_BENT}deg`, `${MOST_BENT}deg`)
                : between(`${MOST_BENT}deg`, `${-MOST_BENT}deg`),
          },
        ],
      }}
    />
  );
  return (
    <View
      style={{
        width: WIDTH,
        height: THICKNESS,
        // Bent, it stays in the middle of its height
        transform: [{ translateY: between(-4, 4) }],
      }}
    >
      {half("left")}
      {half("right")}
    </View>
  );
}
