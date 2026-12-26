import { View } from "nsh";
import { Icon } from "../../shared/components/Icons";

export function WindowControls() {
  return (
    <View
      testID="window-controls"
      style={{
        position: "absolute",
        top: 14,
        right: 16,
        height: 30,
        borderRadius: 15,
        backgroundColor: "rgba(24, 24, 26, 0.72)",
        backdropFilter: "blur(14px)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.08)",
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 4,
        gap: 2,
        zIndex: 80,
      }}
    >
      <View
        role="button"
        accessibilityLabel="Minimize window"
        desktop={{ windowControl: "minimize" }}
        style={{
          width: 24,
          height: 22,
          borderRadius: 11,
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
        activeStyle={{ backgroundColor: "rgba(255,255,255,0.18)" }}
      >
        <Icon name="minus" size={12} color="#d4d4d8" />
      </View>
      <View
        role="button"
        accessibilityLabel="Maximize window"
        desktop={{ windowControl: "maximize" }}
        style={{
          width: 24,
          height: 22,
          borderRadius: 11,
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        hoverStyle={{ backgroundColor: "rgba(255,255,255,0.12)" }}
        activeStyle={{ backgroundColor: "rgba(255,255,255,0.18)" }}
      >
        <Icon name="square" size={10} color="#d4d4d8" />
      </View>
      <View
        role="button"
        accessibilityLabel="Close window"
        desktop={{ windowControl: "close" }}
        style={{
          width: 24,
          height: 22,
          borderRadius: 11,
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
        }}
        hoverStyle={{ backgroundColor: "rgba(239,68,68,0.75)" }}
        activeStyle={{ backgroundColor: "rgba(220,38,38,0.88)" }}
      >
        <Icon name="close" size={12} color="#d4d4d8" />
      </View>
    </View>
  );
}
