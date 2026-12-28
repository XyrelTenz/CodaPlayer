import { Text, View, appInfo, openUrl } from "nsh";
import {
  availableUpdate,
  checkForUpdatesNow,
  releasePage,
  updateCheck,
  updateDialogOpen,
} from "../../core/state";
import { Icon, type IconName } from "../../shared/components/Icons";
import { PillButton } from "../../shared/components/Page";
import { GLASS } from "../../shared/glass";

const REPOSITORY = "https://github.com/XyrelTenz/CodaPlayer";

const version = () => appInfo().version;

function status(): { title: string; text: string } {
  const update = availableUpdate();
  switch (updateCheck()) {
    case "checking":
      return { title: "Checking for updates…", text: "This takes a moment" };
    case "failed":
      return { title: "Couldn't check for updates", text: "Look at your connection and try again" };
    default:
      if (update) {
        return { title: `Version ${update.version} is ready`, text: "See what's new and install it" };
      }
      return updateCheck() === "current"
        ? { title: "You're up to date", text: "This is the newest version" }
        : { title: "Updates", text: "Checked on launch and every few hours" };
  }
}

function LinkRow(props: { icon: IconName; label: string; url: string }) {
  return (
    <View
      role="link"
      accessibilityLabel={props.label}
      onPress={() => openUrl(props.url).catch(() => {})}
      style={{
        height: 46,
        paddingHorizontal: 12,
        borderRadius: 14,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        cursor: "pointer",
        transitionProperty: "background-color, transform",
        transitionDuration: "140ms",
      }}
      hoverStyle={{ backgroundColor: GLASS.fillHover }}
      activeStyle={{ scale: 0.985 }}
    >
      <Icon name={props.icon} size={16} color={GLASS.icon} />
      <Text
        style={{ flex: 1, color: GLASS.text, fontSize: 14, lineHeight: 19, fontWeight: "600" }}
      >
        {props.label}
      </Text>
      <Icon name="chevron-right" size={13} color={GLASS.textQuiet} />
    </View>
  );
}

export function AboutPane() {
  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          paddingVertical: 24,
          borderRadius: 18,
          backgroundColor: GLASS.fill,
          alignItems: "center",
          gap: 12,
        }}
      >
        <Icon name="logo" solid size={52} color="#ffffff" />
        <View style={{ alignItems: "center", gap: 3 }}>
          <Text style={{ color: GLASS.text, fontSize: 20, lineHeight: 26, fontWeight: "700" }}>
            CodaPlayer
          </Text>
          <Text testID="about-version" style={{ color: GLASS.icon, fontSize: 13, lineHeight: 18 }}>
            {`Version ${version() ?? "unknown"}`}
          </Text>
        </View>
      </View>

      <View
        style={{
          minHeight: 68,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 18,
          backgroundColor: GLASS.fill,
          flexDirection: "row",
          alignItems: "center",
          gap: 14,
        }}
      >
        <View accessibilityLiveRegion="polite" style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            testID="about-update-status"
            style={{ color: GLASS.text, fontSize: 14, lineHeight: 19, fontWeight: "600" }}
          >
            {status().title}
          </Text>
          <Text style={{ color: GLASS.textQuiet, fontSize: 12, lineHeight: 17 }}>
            {status().text}
          </Text>
        </View>
        <If
          when={availableUpdate() && updateCheck() !== "checking"}
          else={
            <PillButton
              testID="about-check"
              label={updateCheck() === "checking" ? "Checking…" : "Check for updates"}
              onPress={checkForUpdatesNow}
            />
          }
        >
          <PillButton
            testID="about-see-update"
            primary
            label="See update"
            onPress={() => updateDialogOpen.set(true)}
          />
        </If>
      </View>

      <View style={{ padding: 4, borderRadius: 18, backgroundColor: GLASS.fill }}>
        <LinkRow
          icon="sparkle"
          label="What's new in this version"
          url={version() ? releasePage(version()!) : `${REPOSITORY}/releases`}
        />
        <LinkRow icon="folder" label="Source code" url={REPOSITORY} />
        <LinkRow icon="info" label="Report a problem" url={`${REPOSITORY}/issues`} />
      </View>
    </View>
  );
}
