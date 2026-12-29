import { Text, View, appInfo } from "nsh";
import {
  formattedListenedTime,
  likedTracks,
  openSettings,
  playlists,
  settings,
  totalPlays,
} from "../../core/state";
import { CardRow } from "../../shared/components/CardRow";
import { Icon } from "../../shared/components/Icons";
import { Page, PageTitle, PillButton } from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";

function Figure(props: { value: string; label: string }) {
  return (
    <View style={{ gap: 2 }}>
      <Text
        style={{
          color: GLASS.text,
          fontSize: 32,
          lineHeight: 38,
          fontWeight: "700",
          letterSpacing: -1,
          fontVariant: ["tabular-nums"],
        }}
      >
        {props.value}
      </Text>
      <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 18 }}>{props.label}</Text>
    </View>
  );
}

/** The mobile view's profile, and its way to the settings. */
export function ProfileScreen() {
  const count = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  return (
    <Page testID="profile-screen">
      <PageTitle title="Profile" />

      <View
        style={[
          glassPane(28),
          { padding: 20, flexDirection: "row", alignItems: "center", gap: 16 },
        ]}
      >
        <View
          style={{
            width: 64,
            height: 64,
            borderRadius: 32,
            backgroundColor: GLASS.cream,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="user" size={28} color={GLASS.ink} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text
            style={{
              color: GLASS.text,
              fontSize: 20,
              lineHeight: 26,
              fontWeight: "700",
              letterSpacing: -0.5,
              numberOfLines: 1,
            }}
          >
            {settings().profileName || "You"}
          </Text>
          <Text style={{ color: GLASS.textQuiet, fontSize: 13, lineHeight: 18, numberOfLines: 1 }}>
            {count(likedTracks().length, "liked song")} · {count(playlists().length, "playlist")}
          </Text>
        </View>
        <PillButton testID="profile-edit" label="Edit" onPress={() => openSettings("profiles")} />
      </View>

      <View style={[glassPane(28), { padding: 20, flexDirection: "row", gap: 40 }]}>
        <Figure value={String(totalPlays())} label="plays" />
        <Figure value={formattedListenedTime()} label="listened" />
      </View>

      <View style={{ gap: 10 }}>
        <CardRow
          testID="profile-settings"
          icon="settings"
          label="Settings"
          onPress={() => openSettings()}
        />
        <CardRow icon="sliders" label="Audio Lab" onPress={() => openSettings("audio-lab")} />
        <CardRow
          icon="info"
          label={appInfo().version ? `About · version ${appInfo().version}` : "About"}
          onPress={() => openSettings("about")}
        />
      </View>
    </Page>
  );
}
