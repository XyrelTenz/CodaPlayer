import { Text, View } from "nsh";
import { SPRING_SNAPPY, createPresence } from "../../core/motion";
import { mobileFoot, isMobile, isSlimWindow, nowPlayingOpen, safeBottom, toastMessage } from "../../core/state";

export function ToastHost() {
  let cachedText = "";
  const label = () => {
    const msg = toastMessage();
    if (msg) cachedText = msg;
    return msg ?? cachedText;
  };

  const presence = createPresence(() => Boolean(toastMessage()), {
    useSpring: true,
    spring: SPRING_SNAPPY,
    exitDuration: 180,
  });

  // Over the mini player, or the controls of the open player, not on them
  const bottom = () => {
    if (!isMobile()) return isSlimWindow() && !nowPlayingOpen() ? 74 : 24;
    return nowPlayingOpen() ? 248 + safeBottom() : mobileFoot();
  };

  return (
    <If when={presence.mounted()}>
      <View
        style={{
          pointerEvents: "none",
          position: "absolute",
          bottom: bottom(),
          left: 0,
          right: 0,
          alignItems: "center",
          zIndex: 95,
          opacity: presence.progress,
          transform: [
            {
              translateY: presence.progress.interpolate({
                inputRange: [0, 1],
                outputRange: [18, 0],
              }),
            },
            {
              scale: presence.progress.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }),
            },
          ],
        }}
      >
        <View
          style={{
            paddingVertical: 9,
            paddingHorizontal: 18,
            borderRadius: 999,
            backgroundColor: "rgba(32,32,34,0.92)",
            backdropFilter: "blur(20px)",
            borderWidth: 1,
            borderColor: "rgba(255,255,255,0.12)",
            boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
          }}
        >
          <Text style={{ color: "#ffffff", fontSize: 12.5, fontWeight: "600" }}>{label()}</Text>
        </View>
      </View>
    </If>
  );
}
