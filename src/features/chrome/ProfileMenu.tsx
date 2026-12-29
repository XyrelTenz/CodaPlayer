import { Text, View, type ViewStyle } from "nsh";
import { createPresence, notePress } from "../../core/motion";
import {
  isMobile,
  nowPlayingOpen,
  openSettings,
  profilePopoverOpen,
  settings,
} from "../../core/state";
import { Icon, type IconName } from "../../shared/components/Icons";
import { MORPH_CLOSE_MS, Morph } from "../../shared/components/Morph";
import { GLASS } from "../../shared/glass";

function PopoverRow(props: {
  icon: IconName;
  label: string;
  testID?: string;
  onPress: () => void;
}) {
  let width = 0;
  return (
    <View
      testID={props.testID}
      role="button"
      onLayout={(e) => {
        width = e.bounds.size.width;
      }}
      onPress={(e) => {
        notePress(e, { width, height: 40, radius: 12, leaves: true });
        props.onPress();
      }}
      style={{
        height: 40,
        borderRadius: 12,
        paddingHorizontal: 12,
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        cursor: "pointer",
      }}
      hoverStyle={{ backgroundColor: "rgba(255, 255, 255, 0.09)" }}
      activeStyle={{ backgroundColor: "rgba(255, 255, 255, 0.14)" }}
    >
      <Icon name={props.icon} size={16} color={GLASS.icon} />
      <Text style={{ flex: 1, color: "#f4f4f5", fontSize: 13, fontWeight: "500" }}>
        {props.label}
      </Text>
      <Icon name="chevron-right" size={13} color="rgba(255, 255, 255, 0.45)" />
    </View>
  );
}

/** Grows out of the profile button, wherever that is: `style` places it. */
export function ProfileMenu(props: { shown: boolean; style: ViewStyle }) {
  const popover = createPresence(
    () => profilePopoverOpen() && props.shown && !nowPlayingOpen(),
    { exitDuration: MORPH_CLOSE_MS },
  );
  return (
    <If when={popover.mounted()}>
      <Morph
        presence={popover}
        testID="profile-popover"
        radius={22}
        scale={0.6}
        melts
        shadow="0 18px 42px rgba(0, 0, 0, 0.6)"
        style={{
          ...props.style,
          position: "absolute",
          width: 240,
        }}
        surface={{
          backgroundColor: GLASS.panel,
          backgroundImage:
            "linear-gradient(to bottom, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0) 50%)",
          borderWidth: 1,
          borderColor: GLASS.hairline,
          padding: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 10 }}>
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 19,
              backgroundColor: GLASS.cream,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Icon name="user" size={18} color="#18181b" />
          </View>
          <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
            <Text
              style={{ color: "#ffffff", fontSize: 14, fontWeight: "600", numberOfLines: 1 }}
            >
              {settings().profileName || "You"}
            </Text>
            <Text style={{ color: "rgba(255,255,255,0.56)", fontSize: 11.5, numberOfLines: 1 }}>
              Local listening profile
            </Text>
          </View>
        </View>
        <View
          style={{ height: 1, marginHorizontal: 10, marginVertical: 6, backgroundColor: GLASS.hairline }}
        />
        <PopoverRow
          icon="user"
          label="Manage profile"
          onPress={() => openSettings("profiles")}
        />
        {/* The way to all settings where there is no sidebar; they start with the Audio Lab */}
        <If
          when={isMobile()}
          else={
            <PopoverRow
              icon="sliders"
              label="Audio Lab"
              onPress={() => openSettings("audio-lab")}
            />
          }
        >
          <PopoverRow
            testID="profile-settings"
            icon="settings"
            label="Settings"
            onPress={() => openSettings("audio-lab")}
          />
        </If>
      </Morph>
    </If>
  );
}
