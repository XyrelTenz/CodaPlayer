import { View, reduceMotion, signal, type JSX, type ViewStyle } from "nsh";
import { GLASS } from "../glass";

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * A list with one white marker that glides to the chosen item. What it passes over turns dark
 * exactly under it: the list is drawn twice, and the dark copy shows only inside the marker.
 */
export function Glide<Id extends string, T extends { id: Id }>(props: {
  items: readonly T[];
  value: Id;
  onChange: (id: Id) => void;
  /** Lays the items out, padding included. */
  style: ViewStyle;
  itemStyle: ViewStyle;
  radius: number;
  testID: (item: T) => string;
  label: (item: T) => string;
  /** Set apart from the ones before by a line. */
  startsGroup?: (item: T) => boolean;
  children: (item: T, marked: boolean) => JSX.Element;
}) {
  const size = signal({ width: 0, height: 0 });
  const frames = signal<Partial<Record<Id, Frame>>>({});
  const frame = () =>
    props.items.some((item) => item.id === props.value) ? frames()[props.value] : undefined;

  const marker = () => {
    const at = frame();
    if (!at) return "none";
    const right = size().width - at.x - at.width;
    const bottom = size().height - at.y - at.height;
    return `inset(${at.y}px ${right}px ${bottom}px ${at.x}px round ${props.radius}px)`;
  };

  const divider = () => (
    <View
      style={{ height: 1, marginVertical: 8, marginHorizontal: 10, backgroundColor: GLASS.hairline }}
    />
  );

  return (
    <View
      style={{ position: "relative", flexShrink: 0 }}
      onLayout={(e) => size.set({ width: e.bounds.size.width, height: e.bounds.size.height })}
    >
      <View style={props.style}>
        <Each of={props.items} key={(item) => item.id}>
          {(item) => (
            <>
              <If when={Boolean(props.startsGroup?.(item()))}>{divider()}</If>
              <View
                testID={props.testID(item())}
                role="button"
                accessibilityLabel={props.label(item())}
                accessibilityState={{ selected: item().id === props.value }}
                onPress={() => props.onChange(item().id)}
                onLayout={(e) => {
                  const { origin, size: s } = e.bounds;
                  frames.update((all) => ({
                    ...all,
                    [item().id]: { x: origin.x, y: origin.y, width: s.width, height: s.height },
                  }));
                }}
                style={[
                  props.itemStyle,
                  {
                    borderRadius: props.radius,
                    cursor: "pointer",
                    transitionProperty: "background-color",
                    transitionDuration: "140ms",
                  },
                ]}
                hoverStyle={{ backgroundColor: GLASS.fill }}
              >
                {props.children(item(), false)}
              </View>
            </>
          )}
        </Each>
      </View>
      <View
        accessibilityElementsHidden
        style={[
          props.style,
          {
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "#ffffff",
            opacity: frame() ? 1 : 0,
            clipPath: marker(),
            pointerEvents: "none",
            transitionProperty: "clip-path",
            transitionDuration: reduceMotion() ? "0ms" : "300ms",
            transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
          },
        ]}
      >
        <Each of={props.items} key={(item) => item.id}>
          {(item) => (
            <>
              <If when={Boolean(props.startsGroup?.(item()))}>{divider()}</If>
              <View style={props.itemStyle}>{props.children(item(), true)}</View>
            </>
          )}
        </Each>
      </View>
    </View>
  );
}
