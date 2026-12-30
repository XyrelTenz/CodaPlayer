import { Easing, Scroll, Text, View, appInfo } from "nsh";
import { createPresence } from "../../core/motion";
import {
  availableUpdate,
  dismissUpdate,
  downloadInBrowser,
  installUpdate,
  isMobile,
  isPhoneApp,
  openReleasePage,
  settings,
  skipUpdate,
  snoozeUpdate,
  updateDialogOpen,
  updateProgress,
  updateStep,
} from "../../core/state";
import { Icon } from "../components/Icons";
import { Morph } from "../components/Morph";
import { CARD, GLASS } from "../glass";
import { Backdrop } from "./Dialog";
import { Sheet } from "./Sheet";

const SHEET_EASE = Easing.bezier(0.57, 0.53, 0, 1);

/** Release notes as plain lines: headings and bullets lose their Markdown marks. */
function noteLines(notes: string) {
  return notes
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({
      heading: /^#+\s/.test(line),
      bullet: /^[-*]\s/.test(line),
      text: line.replace(/^(#+|[-*])\s+/, "").replace(/\*\*|`/g, ""),
    }));
}

/** As wide as the sheet; the first fills up as the update downloads. */
function SheetButton(props: {
  testID: string;
  label: string;
  progress?: number;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      accessibilityLabel={props.label}
      accessibilityState={{ disabled: props.disabled }}
      onPress={() => {
        if (!props.disabled) props.onPress();
      }}
      style={{
        height: 52,
        borderRadius: 26,
        overflow: "hidden",
        flexShrink: 0,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: CARD,
        cursor: props.disabled ? "default" : "pointer",
        transitionProperty: "background-color, transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ backgroundColor: props.disabled ? CARD : "#222226" }}
      activeStyle={{ scale: props.disabled ? 1 : 0.98 }}
    >
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          width: `${Math.round((props.progress ?? 0) * 100)}%`,
          backgroundColor: "#444448",
          transitionProperty: "width",
          transitionDuration: "120ms",
        }}
      />
      <Text
        style={{
          color: GLASS.text,
          opacity: props.disabled && props.progress === undefined ? 0.5 : 1,
          fontSize: 14,
          lineHeight: 20,
          fontWeight: "700",
          fontVariant: ["tabular-nums"],
        }}
      >
        {props.label}
      </Text>
    </View>
  );
}

export function UpdateDialog() {
  const presence = createPresence(updateDialogOpen, {
    enterDuration: 440,
    enterEasing: SHEET_EASE,
    exitDuration: 260,
  });
  const isDownloading = () => updateStep() === "downloading";
  const percent = () => Math.round(updateProgress() * 100);
  const close = () => (isDownloading() ? undefined : dismissUpdate);
  // "You" is what a profile is called until it is given a name
  const profileName = () => {
    const name = settings().profileName.trim();
    return name === "You" ? "" : name;
  };

  const head = () => (
    <View style={{ gap: 16, paddingBottom: 16 }}>
      <View
        style={{
          width: 84,
          height: 84,
          borderRadius: 42,
          backgroundColor: CARD,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="logo" solid size={44} color="#ffffff" />
      </View>
      <Text style={{ color: GLASS.text, fontSize: 17, lineHeight: 23, fontWeight: "700", numberOfLines: 2 }}>
        {profileName() ? `Update available, ${profileName()}!` : "Update available"}
      </Text>
    </View>
  );

  const content = () => (
    <If when={availableUpdate()}>
      {(update) => (
        <>
          <Scroll testID="update-notes" style={{ flexShrink: 1, borderRadius: 18 }} contentStyle={{ gap: 18 }}>
            <View style={{ padding: 16, borderRadius: 18, backgroundColor: CARD, gap: 10 }}>
              <Text style={{ color: GLASS.text, fontSize: 20, lineHeight: 26, fontWeight: "700", letterSpacing: -0.4 }}>
                {`What changed in ${update().version}`}
              </Text>
              <Each
                of={noteLines(update().notes || "Fixes and improvements.")}
                key={(_, i) => i}
              >
                {(line) => (
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <If when={line().bullet}>
                      <Text style={{ color: GLASS.textQuiet, fontSize: 13.5, lineHeight: 20 }}>•</Text>
                    </If>
                    <Text
                      style={{
                        flex: 1,
                        color: line().heading ? GLASS.text : "rgba(255, 255, 255, 0.74)",
                        fontSize: line().heading ? 15 : 13.5,
                        lineHeight: 20,
                        fontWeight: line().heading ? "700" : "400",
                      }}
                    >
                      {line().text}
                    </Text>
                  </View>
                )}
              </Each>
            </View>

            <View style={{ gap: 8 }}>
              <Text style={{ color: GLASS.textQuiet, fontSize: 12, lineHeight: 16, fontWeight: "600" }}>
                To be installed
              </Text>
              <View
                style={{
                  padding: 14,
                  borderRadius: 18,
                  backgroundColor: CARD,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    backgroundColor: "#2a2a2e",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="logo" solid size={26} color="#ffffff" />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={{ color: GLASS.text, fontSize: 14, lineHeight: 20, fontWeight: "700", numberOfLines: 1 }}>
                    {`CodaPlayer ${update().version}`}
                  </Text>
                  <Text style={{ color: GLASS.textQuiet, fontSize: 12, lineHeight: 16, numberOfLines: 1 }}>
                    {`You have ${appInfo().version ?? "an older version"}`}
                  </Text>
                </View>
              </View>
            </View>

            <If when={!update().canInstall && !isPhoneApp()}>
              <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 19 }}>
                Your package manager installed CodaPlayer, so update it there, with yay or paru.
              </Text>
            </If>
          </Scroll>

          <If when={updateStep() === "failed" || updateStep() === "blocked"}>
            <Text
              testID="update-error"
              style={{ color: "#fca5a5", fontSize: 13, lineHeight: 19, paddingTop: 12 }}
            >
              {updateStep() === "blocked"
                ? "Android has to allow CodaPlayer to install apps first. Try again and turn it on."
                : "The update could not be installed. Check your connection and try again."}
            </Text>
          </If>

          <View style={{ gap: 10, paddingTop: 18 }}>
            <If when={update().canInstall}>
              <View testID={isDownloading() ? "update-progress" : undefined}>
                <SheetButton
                  testID="update-install"
                  label={
                    !isDownloading()
                      ? updateStep() === "offered"
                        ? "Install now"
                        : "Try again"
                      : percent() < 100
                        ? `Downloading… ${percent()}%`
                        : isPhoneApp()
                          ? "Installing…"
                          : "Installing… CodaPlayer restarts by itself"
                  }
                  progress={isDownloading() ? updateProgress() : undefined}
                  disabled={isDownloading()}
                  onPress={installUpdate}
                />
              </View>
            </If>
            <If when={isPhoneApp() && (!update().canInstall || updateStep() === "failed")}>
              <SheetButton
                testID="update-download"
                label="Download in the browser"
                onPress={() => {
                  downloadInBrowser();
                  dismissUpdate();
                }}
              />
            </If>
            <SheetButton
              testID="update-web"
              label="See it on the web"
              disabled={isDownloading()}
              onPress={openReleasePage}
            />
            <SheetButton
              testID="update-later"
              label="Remind me in 24 hours"
              disabled={isDownloading()}
              onPress={snoozeUpdate}
            />
            <View
              testID="update-skip"
              role="button"
              accessibilityLabel="Skip this version"
              onPress={() => {
                if (!isDownloading()) skipUpdate();
              }}
              style={{
                height: 36,
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                opacity: isDownloading() ? 0.4 : 1,
              }}
            >
              <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 18, fontWeight: "600" }}>
                Skip this version
              </Text>
            </View>
          </View>
        </>
      )}
    </If>
  );

  return (
    <If when={presence.mounted()}>
      <If
        when={isMobile()}
        else={
          // The same sheet as a card in the middle
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              zIndex: 90,
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
              pointerEvents: presence.interactive() ? "auto" : "none",
            }}
          >
            <Backdrop presence={presence} onPress={() => close()?.()} />
            <Morph
              presence={presence}
              testID="update-card"
              radius={30}
              scale={0.8}
              shadow="0 28px 64px rgba(0, 0, 0, 0.7)"
              style={{ width: 420, maxHeight: "94%" }}
              surface={{
                backgroundColor: "#0b0b0c",
                borderWidth: 1,
                borderColor: GLASS.hairline,
                padding: 24,
                paddingBottom: 14,
              }}
            >
              {head()}
              {content()}
            </Morph>
          </View>
        }
      >
        <Sheet
          presence={presence}
          testID="update-sheet"
          zIndex={90}
          onClose={close()}
          head={head()}
        >
          {content()}
        </Sheet>
      </If>
    </If>
  );
}
