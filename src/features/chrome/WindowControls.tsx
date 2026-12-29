import { View } from "nsh";
import { type WindowControl, currentWindow } from "nsh/desktop";
import { backendHealth } from "../../core/services/audioBackend";
import { createPresence } from "../../core/motion";
import { isMobile, nowPlayingOpen, settings } from "../../core/state";
import { Icon, type IconName } from "../../shared/components/Icons";

const BUTTONS: Array<{ control: WindowControl; icon: IconName; size: number }> = [
  { control: "minimize", icon: "minus", size: 12 },
  { control: "maximize", icon: "square", size: 10 },
  { control: "close", icon: "close", size: 12 },
];

const LABELS = {
  minimize: "Minimize window",
  maximize: "Maximize window",
  close: "Close window",
};

export function WindowControls() {
  const window = currentWindow();
  const tiled = () => backendHealth()?.tilesWindows ?? false;

  // Tiling desktops ignore the system's minimize and maximize: the tray and full screen stand in
  const standIn = (control: WindowControl) => {
    if (!tiled()) return;
    if (control === "minimize") window.hide();
    if (control === "maximize") {
      window.setMode(window.state()?.mode === "fullScreen" ? "normal" : "fullScreen");
    }
  };
  const system = (control: WindowControl) => control === "close" || !tiled();
  const useful = (control: WindowControl) =>
    control !== "minimize" || !tiled() || settings().minimizeToTray;

  // The player has buttons of its own, and its cover to itself; a phone has none at all
  const presence = createPresence(() => !nowPlayingOpen() && !isMobile(), { exitDuration: 140 });

  return (
    <If when={presence.mounted()}>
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
          opacity: presence.progress,
          pointerEvents: presence.interactive() ? "auto" : "none",
        }}
      >
        <Each of={BUTTONS} key={(b) => b.control}>
          {(button) => (
            <If when={useful(button().control)}>
              <View
                role="button"
                testID={`window-${button().control}`}
                accessibilityLabel={LABELS[button().control]}
                desktop={system(button().control) ? { windowControl: button().control } : undefined}
                onPress={() => standIn(button().control)}
                style={{
                  width: 24,
                  height: 22,
                  borderRadius: 11,
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                }}
                hoverStyle={{
                  backgroundColor:
                    button().control === "close" ? "rgba(239,68,68,0.75)" : "rgba(255,255,255,0.12)",
                }}
                activeStyle={{
                  backgroundColor:
                    button().control === "close" ? "rgba(220,38,38,0.88)" : "rgba(255,255,255,0.18)",
                }}
              >
                <Icon name={button().icon} size={button().size} color="#d4d4d8" />
              </View>
            </If>
          )}
        </Each>
      </View>
    </If>
  );
}
