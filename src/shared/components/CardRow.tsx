import { Text, View } from "nsh";
import { GLASS, glassPane } from "../glass";
import { Icon, type IconName } from "./Icons";

/** A way to another screen, as a card as wide as the page. */
export function CardRow(props: {
  icon: IconName;
  label: string;
  testID?: string;
  onPress: () => void;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      onPress={() => props.onPress()}
      style={[
        glassPane(22),
        {
          height: 62,
          paddingHorizontal: 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
          cursor: "pointer",
          transitionProperty: "transform",
          transitionDuration: "140ms",
        },
      ]}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.98 }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          backgroundColor: GLASS.fillHover,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={props.icon} size={17} color={GLASS.text} />
      </View>
      <Text
        style={{
          flex: 1,
          color: GLASS.text,
          fontSize: 16,
          lineHeight: 22,
          fontWeight: "600",
          letterSpacing: -0.3,
          numberOfLines: 1,
        }}
      >
        {props.label}
      </Text>
      <Icon name="chevron-right" size={14} color={GLASS.icon} />
    </View>
  );
}
