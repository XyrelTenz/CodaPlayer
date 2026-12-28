import { Scroll, Text, View, appInfo } from "nsh";
import { SPRING_EXPRESSIVE, createPresence } from "../../core/motion";
import {
  availableUpdate,
  dismissUpdate,
  installUpdate,
  openReleasePage,
  skipUpdate,
  updateDialogOpen,
  updateProgress,
  updateStep,
} from "../../core/state";
import { PillButton } from "../components/Page";
import { GLASS } from "../glass";
import { Dialog } from "./Dialog";

/** Release notes as plain lines: headings and bullets lose their Markdown marks. */
function noteLines(notes: string) {
  return notes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({
      bullet: /^[-*]\s/.test(line),
      text: line.replace(/^(#+|[-*])\s+/, "").replace(/\*\*|`/g, ""),
    }));
}

export function UpdateDialog() {
  const presence = createPresence(updateDialogOpen, {
    useSpring: true,
    spring: SPRING_EXPRESSIVE,
    exitDuration: 160,
  });
  const downloading = () => updateStep() === "downloading";
  const percent = () => Math.round(updateProgress() * 100);

  return (
    <If when={presence.mounted() ? availableUpdate() : null}>
      {(update) => (
        <Dialog
          presence={presence}
          title="A new version is ready"
          width={420}
          zIndex={90}
          onClose={downloading() ? undefined : dismissUpdate}
        >
          <Text style={{ color: GLASS.textQuiet, fontSize: 14, lineHeight: 20 }}>
            {`CodaPlayer ${update().version} is out. You have ${appInfo().version ?? "an older version"}.`}
          </Text>

          <If when={update().notes}>
            {(notes) => (
              <Scroll
                testID="update-notes"
                style={{
                  maxHeight: 180,
                  borderRadius: 18,
                  backgroundColor: GLASS.fill,
                }}
                contentStyle={{ padding: 16, gap: 6 }}
              >
                <Each of={noteLines(notes())} key={(_, i) => i}>
                  {(line) => (
                    <View style={{ flexDirection: "row", gap: 8 }}>
                      <If when={line().bullet}>
                        <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 19 }}>
                          •
                        </Text>
                      </If>
                      <Text style={{ flex: 1, color: GLASS.text, fontSize: 13, lineHeight: 19 }}>
                        {line().text}
                      </Text>
                    </View>
                  )}
                </Each>
              </Scroll>
            )}
          </If>

          <If when={!update().canInstall}>
            <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 19 }}>
              Your package manager installed CodaPlayer, so update it there, with yay or paru.
            </Text>
          </If>

          <If when={updateStep() === "failed"}>
            <Text
              testID="update-error"
              style={{ color: "#fca5a5", fontSize: 13, lineHeight: 19 }}
            >
              The update could not be installed. Check your connection and try again.
            </Text>
          </If>

          <If
            when={downloading()}
            else={
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "flex-end",
                  gap: 10,
                }}
              >
                <PillButton testID="update-skip" label="Skip this version" onPress={skipUpdate} />
                <PillButton testID="update-later" label="Later" onPress={dismissUpdate} />
                <PillButton
                  testID="update-install"
                  primary
                  label={
                    !update().canInstall
                      ? "What's new"
                      : updateStep() === "failed"
                        ? "Try again"
                        : "Update"
                  }
                  onPress={() => (update().canInstall ? installUpdate() : openReleasePage())}
                />
              </View>
            }
          >
            <View testID="update-progress" style={{ gap: 10 }}>
              <View
                style={{
                  height: 6,
                  borderRadius: 3,
                  overflow: "hidden",
                  backgroundColor: GLASS.fillHover,
                }}
              >
                <View
                  style={{
                    height: 6,
                    width: `${percent()}%`,
                    borderRadius: 3,
                    backgroundColor: "#ffffff",
                  }}
                />
              </View>
              <Text
                style={{
                  color: GLASS.textQuiet,
                  fontSize: 13,
                  lineHeight: 18,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {percent() < 100
                  ? `Downloading… ${percent()}%`
                  : "Installing… CodaPlayer restarts by itself"}
              </Text>
            </View>
          </If>
        </Dialog>
      )}
    </If>
  );
}
