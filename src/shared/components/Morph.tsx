import {
  View,
  cleanup,
  computed,
  createAnimatedValue,
  effect,
  reduceMotion,
  signal,
  type JSX,
  type ViewRef,
  type ViewStyle,
} from "nsh";
import {
  EASE_IN_EXIT,
  beadOf,
  openClip,
  softBead,
  takePress,
  type Bead,
  type PresenceController,
} from "../../core/motion";
import { Icon, type IconName } from "./Icons";

/*
 * A surface that is its button at first and swells into itself, like a drop of liquid:
 *
 *    0ms  a bead, drawn over the button that was pressed, with its color and icon
 *         it lets go: sideways ahead of up and down, so that it travels on a curve,
 *         while its edges run out to the surface's; the icon melts away
 *   50ms  the content comes into focus
 *  400ms  settled, just past its size and back
 *
 * Closing takes MORPH_CLOSE_MS: it draws together into the button again. Everything runs on
 * native transitions, so changing direction halfway goes on from where it is.
 */
export const MORPH_CLOSE_MS = 210;
const LET_GO_MS = 60;
/** A frame at the button before it moves: transitions start from what was drawn. */
const FIRST_FRAME_MS = 16;
const CLOSE_EASE = "cubic-bezier(0.3, 0, 0.1, 1)";
const SPRING_ACROSS = "spring(420, 34)";
const SPRING_SWELL = "spring(300, 25)";

const FILL: ViewStyle = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 };

export function Morph(props: {
  presence: PresenceController;
  radius: number;
  /** Where the surface goes, and how large it is. */
  style: ViewStyle;
  /** The surface: its color, border and padding. */
  surface: ViewStyle;
  shadow: string;
  /** How small it starts. 1 for large surfaces: scaling one draws all of it again every frame. */
  scale?: number;
  /** Whether the content starts out of focus: not for large surfaces either. */
  melts?: boolean;
  testID?: string;
  children: JSX.Element;
}) {
  const source = takePress();
  const bead = signal<Bead | null>(null);
  const ready = signal(false);
  const opacity = createAnimatedValue(0);
  const still = reduceMotion();
  let el: ViewRef | null = null;
  let timer: number | undefined;
  let gone = false;

  const isOpen = () => props.presence.interactive();
  const spread = computed(() => ready() && isOpen());

  const place = async () => {
    const at = await el?.measure().catch(() => null);
    if (gone) return;
    if (at) {
      const { size } = at.bounds;
      bead.set(
        source && !still
          ? beadOf(at.pagePosition, size, source, props.scale ?? 1)
          : softBead(size, props.radius),
      );
    }
    timer = setTimeout(() => ready.set(true), FIRST_FRAME_MS);
  };

  effect(() => {
    if (!ready()) return;
    if (still || !source) opacity.timing(isOpen() ? 1 : 0, { duration: isOpen() ? 160 : 120 });
    else if (isOpen()) opacity.set(1);
    // Without its button to go back into, it is gone before it gets there
    else if (source.leaves) opacity.timing(0, { duration: 110, easing: EASE_IN_EXIT });
    else opacity.timing(0, { duration: LET_GO_MS, delay: MORPH_CLOSE_MS - LET_GO_MS });
  });
  cleanup(() => {
    gone = true;
    clearTimeout(timer);
  });

  const at = () => (spread() || still ? null : bead());
  const moves = (property: string, spring: string): ViewStyle => ({
    transitionProperty: ready() && !still ? property : "none",
    transitionDuration: `${MORPH_CLOSE_MS}ms`,
    transitionTimingFunction: (isOpen() ? spring : CLOSE_EASE) as ViewStyle["transitionTimingFunction"],
  });
  const origin = () => {
    const from = bead()?.origin;
    return from ? [from.x, from.y] : "center";
  };

  return (
    <View
      ref={(node) => {
        el = node;
        place();
      }}
      style={[
        props.style,
        {
          opacity,
          pointerEvents: isOpen() ? "box-none" : "none",
          transform: [{ translateX: at()?.dx ?? 0 }],
        },
        moves("transform", SPRING_ACROSS),
      ]}
    >
      <View
        style={[
          { flexGrow: 1, flexShrink: 1, minHeight: 0 },
          {
            transformOrigin: origin(),
            transform: [{ translateY: at()?.dy ?? 0 }, { scale: at()?.scale ?? 1 }],
          },
          moves("transform", SPRING_SWELL),
        ]}
      >
        <View
          style={{
            ...FILL,
            borderRadius: props.radius,
            boxShadow: props.shadow,
            pointerEvents: "none",
            opacity: spread() ? 1 : 0,
            transitionProperty: "opacity",
            transitionDuration: isOpen() ? "200ms" : "60ms",
            transitionDelay: isOpen() ? "120ms" : "0ms",
          }}
        />
        <View
          testID={props.testID}
          onPress={() => {}}
          style={[
            { flexGrow: 1, flexShrink: 1, minHeight: 0, borderRadius: props.radius },
            props.surface,
            {
              overflow: "hidden",
              backgroundColor: (at() && source?.fill) || props.surface.backgroundColor,
              clipPath: at()?.clip ?? openClip(props.radius),
            },
            moves("clip-path, background-color", SPRING_SWELL),
          ]}
        >
          <View
            style={{
              flexGrow: 1,
              flexShrink: 1,
              minHeight: 0,
              flexDirection: props.surface.flexDirection,
              gap: props.surface.gap,
              opacity: spread() ? 1 : 0,
              filter: props.melts && !spread() && !still ? "blur(8px)" : "none",
              transitionProperty: "opacity, filter",
              transitionDuration: isOpen() ? "190ms" : "90ms",
              transitionDelay: isOpen() && source ? "50ms" : "0ms",
              transitionTimingFunction: "cubic-bezier(0.2, 0, 0, 1)",
            }}
          >
            {props.children}
          </View>
        </View>
        <If when={source?.icon && !still ? bead() : null}>
          {(from) => (
            <View
              accessibilityElementsHidden
              style={{
                position: "absolute",
                left: from().origin.x - 20,
                top: from().origin.y - 20,
                width: 40,
                height: 40,
                alignItems: "center",
                justifyContent: "center",
                pointerEvents: "none",
                opacity: spread() ? 0 : 1,
                filter: spread() ? "blur(6px)" : "none",
                transitionProperty: "opacity, filter",
                transitionDuration: isOpen() ? "130ms" : "110ms",
                transitionDelay: isOpen() ? "0ms" : "80ms",
              }}
            >
              <Icon
                name={source?.icon as IconName}
                size={(source?.iconSize ?? 18) / from().scale}
                color={source?.iconColor ?? "#ffffff"}
              />
            </View>
          )}
        </If>
      </View>
    </View>
  );
}
