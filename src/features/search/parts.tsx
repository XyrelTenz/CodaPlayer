import { Text, View } from "nsh";
import {
  activeSearchFilter,
  performOnlineSearch,
  removeSearchHistory,
  scheduleOnlineSearch,
  searchHistory,
  searchQuery,
  showToast,
} from "../../core/state";
import { Icon } from "../../shared/components/Icons";
import { RoundButton } from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";

export function isYoutubeLink() {
  const q = searchQuery().trim().toLowerCase();
  return q.includes("youtube.com/") || q.includes("youtu.be/");
}

/** What was looked for before. */
export function History() {
  return (
    <View style={{ gap: 4 }}>
      <Each of={searchHistory()} key={(term) => term}>
        {(term) => (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              padding: 6,
              // Puts the remove button under the one that clears the search field
              paddingRight: 16,
              marginHorizontal: -6,
              borderRadius: 22,
            }}
            hoverStyle={{ backgroundColor: GLASS.fillHover }}
          >
            <View
              role="button"
              onPress={() => {
                searchQuery.set(term());
                activeSearchFilter.set(null);
                performOnlineSearch(term());
              }}
              style={{
                flex: 1,
                minWidth: 0,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                cursor: "pointer",
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 18,
                  backgroundColor: GLASS.fill,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="clock" size={16} color={GLASS.icon} />
              </View>
              <Text
                style={{
                  flex: 1,
                  color: GLASS.text,
                  fontSize: 14.5,
                  lineHeight: 20,
                  fontWeight: "600",
                  numberOfLines: 1,
                }}
              >
                {term()}
              </Text>
            </View>
            <RoundButton
              icon="close"
              label={`Remove ${term()}`}
              size={30}
              onPress={() => removeSearchHistory(term())}
            />
          </View>
        )}
      </Each>
    </View>
  );
}

export function LinkCard() {
  return (
    <If when={isYoutubeLink()}>
      <View
        role="button"
        onPress={() => showToast("YouTube link queued for stream preview")}
        style={[
          glassPane(20),
          {
            padding: 16,
            flexDirection: "row",
            alignItems: "center",
            gap: 14,
            cursor: "pointer",
          },
        ]}
        hoverStyle={{ backgroundColor: GLASS.fillHover }}
      >
        <Icon name="video" size={20} color="#f87171" />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ color: "#ffffff", fontSize: 13, fontWeight: "600" }}>
            YouTube link detected
          </Text>
          <Text style={{ color: "rgba(255,255,255,0.52)", fontSize: 11.5, numberOfLines: 1 }}>
            Tap to queue audio preview
          </Text>
        </View>
      </View>
    </If>
  );
}

/** The mood or genre that is shown, and the way out of it. */
export function FilterChip() {
  return (
    <If when={Boolean(activeSearchFilter())}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View
          role="button"
          onPress={() => {
            activeSearchFilter.set(null);
            scheduleOnlineSearch(searchQuery());
          }}
          style={{
            height: 34,
            paddingHorizontal: 16,
            borderRadius: 17,
            backgroundColor: "#ffffff",
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            cursor: "pointer",
          }}
        >
          <Text style={{ color: "#000000", fontSize: 12, fontWeight: "600" }}>
            {activeSearchFilter()}
          </Text>
          <Icon name="close" size={11} color="#000000" />
        </View>
      </View>
    </If>
  );
}
