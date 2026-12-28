import { Canvas, type AnimatedValue } from "nsh";
import type { MatugenPalette } from "../../core/utils/matugen";
import { FLOWER_DIMPLE_RADIUS, FLOWER_PETAL_RADIUS, FLOWER_SIZE } from "./playerMorph";

const PETALS = 6;

/**
 * A circle that grows six petals as `petals` goes from 0 to 1, redrawn natively. The curve
 * runs through the dimples and bulges to a control point past each petal's tip.
 */
export function FlowerGraphic(props: {
  petals: AnimatedValue;
  depth: AnimatedValue;
  palette: () => MatugenPalette;
}) {
  return (
    <Canvas
      style={{ width: FLOWER_SIZE, height: FLOWER_SIZE, flexShrink: 0 }}
      draw={(cx) => {
        const mid = FLOWER_SIZE / 2;
        const half = Math.PI / PETALS;
        // Handles that trace a circle through the dimples, and ones that round out a petal
        const circleHandle = (4 / 3) * Math.tan(half / 2) * FLOWER_DIMPLE_RADIUS;
        const petalReach = FLOWER_PETAL_RADIUS * 1.04;

        const at = (radius: number, angle: number, along = 0) => [
          mid + Math.cos(angle) * radius - Math.sin(angle) * along,
          mid + Math.sin(angle) * radius + Math.cos(angle) * along,
        ];
        const morph = (circle: number, petal: number) =>
          props.petals.interpolate({ inputRange: [0, 1], outputRange: [circle, petal] });

        cx.beginPath();
        const [startX, startY] = at(FLOWER_DIMPLE_RADIUS, 0);
        cx.moveTo(startX, startY);
        for (let i = 0; i < PETALS; i++) {
          const a0 = i * 2 * half;
          const tip = a0 + half;
          const a1 = a0 + 2 * half;
          const segments = [
            {
              circle: [
                at(FLOWER_DIMPLE_RADIUS, a0, circleHandle),
                at(FLOWER_DIMPLE_RADIUS, tip, -circleHandle),
                at(FLOWER_DIMPLE_RADIUS, tip),
              ],
              petal: [
                at(FLOWER_DIMPLE_RADIUS * 1.14, a0, circleHandle * 0.42),
                at(petalReach, tip, -circleHandle * 1.05),
                at(petalReach, tip),
              ],
            },
            {
              circle: [
                at(FLOWER_DIMPLE_RADIUS, tip, circleHandle),
                at(FLOWER_DIMPLE_RADIUS, a1, -circleHandle),
                at(FLOWER_DIMPLE_RADIUS, a1),
              ],
              petal: [
                at(petalReach, tip, circleHandle * 1.05),
                at(FLOWER_DIMPLE_RADIUS * 1.14, a1, -circleHandle * 0.42),
                at(FLOWER_DIMPLE_RADIUS, a1),
              ],
            },
          ];
          for (const { circle, petal } of segments) {
            const [c1, c2, end] = circle.map(([x, y], p) => [
              morph(x, petal[p][0]),
              morph(y, petal[p][1]),
            ]);
            cx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], end[0], end[1]);
          }
        }
        cx.closePath();
        const { primary, primaryDeep, surfaceTint } = props.palette();
        cx.fillStyle = props.depth.interpolate({
          inputRange: [0, 0.45, 1],
          outputRange: [primary, primaryDeep, surfaceTint],
        });
        cx.fill();
      }}
    />
  );
}
