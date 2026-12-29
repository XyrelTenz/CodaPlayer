import {
  Animated,
  PanResponder,
  View,
  createAnimatedValue,
  effect,
  signal,
  windowSize,
  type JSX,
} from "nsh";
import { SPRING_SPATIAL, type PresenceController } from "../../core/motion";
import { safeBottom, safeTop } from "../../core/state";
import { BendingLine } from "../components/BendingLine";
import { Backdrop } from "./Dialog";

const RADIUS = 30;
const PULL_STARTS_AT = 4;
/** Pulled down this far, or flicked, it closes. */
const CLOSE_AT = 90;
const FLICK = 900;
/** How little a sheet that cannot be closed gives way. */
const LOCKED_GIVES = 0.18;
const BENT_AT = 60;

/** A sheet from the foot of the window, for the mobile view. Its head pulls it down to close it. */
export function Sheet(props: {
  presence: PresenceController;
  testID?: string;
  zIndex: number;
  /** None while it cannot be closed. */
  onClose?: () => void;
  head: JSX.Element;
  children: JSX.Element;
}) {
  const height = signal(0);
  const pulled = createAnimatedValue(0);
  effect(() => {
    if (props.presence.interactive()) pulled.set(0);
  });

  const giveWay = (dy: number) => Math.max(0, dy) * (props.onClose ? 1 : LOCKED_GIVES);
  const goBack = () => {
    pulled.spring(0, SPRING_SPATIAL);
  };
  const pull = PanResponder.create({
    onMoveShouldSetPanResponderCapture: (_, { dx, dy }) =>
      dy > PULL_STARTS_AT && dy > Math.abs(dx),
    onPanResponderMove: (_, { dy }) => pulled.set(giveWay(dy)),
    onPanResponderRelease: (_, { dy, vy }) => {
      if (props.onClose && (dy > CLOSE_AT || (dy > 0 && vy > FLICK))) props.onClose();
      else goBack();
    },
    onPanResponderTerminate: goBack,
  });

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: props.zIndex,
        justifyContent: "flex-end",
        pointerEvents: props.presence.interactive() ? "auto" : "none",
      }}
    >
      <Backdrop presence={props.presence} onPress={() => props.onClose?.()} />
      <View
        testID={props.testID}
        onLayout={(e) => {
          height.set(e.bounds.size.height);
        }}
        style={{
          maxHeight: windowSize().height - safeTop() - 6,
          borderTopLeftRadius: RADIUS,
          borderTopRightRadius: RADIUS,
          overflow: "hidden",
          backgroundColor: "#0b0b0c",
          paddingHorizontal: 24,
          paddingBottom: 20 + safeBottom(),
          transform: [
            {
              translateY: Animated.add(
                props.presence.progress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [height() || windowSize().height, 0],
                }),
                pulled,
              ),
            },
          ],
        }}
      >
        <View {...pull.panHandlers} testID="sheet-head">
          <View style={{ height: 38, alignItems: "center", justifyContent: "center", opacity: 0.45 }}>
            <BendingLine
              bend={pulled.interpolate({
                inputRange: [0, BENT_AT],
                outputRange: [0, 1],
                extrapolate: "clamp",
              })}
            />
          </View>
          {props.head}
        </View>
        {props.children}
      </View>
    </View>
  );
}
