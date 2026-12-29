import { View, windowSize } from "nsh";
import { Input } from "nsh/base";
import {
  activeSearchFilter,
  addSearchHistory,
  isMobile,
  performOnlineSearch,
  scheduleOnlineSearch,
  searchQuery,
} from "../../core/state";
import { Icon } from "../../shared/components/Icons";
import { Page, PageTitle, RoundButton, SectionTitle } from "../../shared/components/Page";
import { GLASS, glassPane } from "../../shared/glass";
import { MoodCards } from "./MoodCards";
import { PhoneSearch } from "./PhoneSearch";
import { FilterChip, History, LinkCard, isYoutubeLink } from "./parts";
import { SearchResults } from "./SearchResults";

function WideSearch() {
  const winW = () => windowSize().width || 1280;
  const isStacked = () => winW() < 860;
  const hasRoomForHistory = () => winW() >= 1080;

  const hasFilter = () => searchQuery().trim().length > 0 || Boolean(activeSearchFilter());

  return (
    <Page testID="search-screen">
      <View
        style={{
          flexDirection: isStacked() ? "column" : "row",
          gap: isStacked() ? 28 : 34,
          alignItems: "flex-start",
        }}
      >
        <View
          style={{
            width: isStacked() ? "100%" : hasFilter() ? undefined : "36%",
            flex: !isStacked() && hasFilter() ? 1 : undefined,
            maxWidth: isStacked() ? undefined : hasFilter() ? undefined : 380,
            minWidth: 0,
            gap: 18,
          }}
        >
          <PageTitle title="Search" />

          <View
            style={[
              glassPane(25),
              {
                height: 50,
                width: "100%",
                // As wide with results as without, so that typing moves nothing
                maxWidth: isStacked() ? undefined : 380,
                paddingLeft: 18,
                paddingRight: 8,
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
              },
            ]}
            focusWithinStyle={{ borderColor: "rgba(255, 255, 255, 0.42)" }}
          >
            <Icon name="search" size={18} color={GLASS.icon} />
            <Input
              testID="search-input"
              value={searchQuery()}
              onChange={(e) => {
                searchQuery.set(e.value);
                if (e.value.trim()) activeSearchFilter.set(null);
                scheduleOnlineSearch(e.value);
              }}
              onSubmit={() => {
                const q = searchQuery();
                addSearchHistory(q);
                performOnlineSearch(q);
              }}
              placeholder="Songs, artists, albums, playlists"
              style={{
                flex: 1,
                color: "#ffffff",
                placeholderColor: "rgba(255,255,255,0.5)",
                fontSize: 14,
                height: 40,
              }}
            />
            <If when={searchQuery().length > 0 || Boolean(activeSearchFilter())}>
              <RoundButton
                icon="close"
                label="Clear search"
                size={32}
                onPress={() => {
                  searchQuery.set("");
                  activeSearchFilter.set(null);
                  scheduleOnlineSearch("");
                }}
              />
            </If>
          </View>

          <LinkCard />

          <FilterChip />

          <If when={!hasFilter()} else={<If when={!isYoutubeLink()}>{<SearchResults />}</If>}>
            <History />
          </If>
        </View>

        <If
          when={!hasFilter()}
          else={
            <If when={hasRoomForHistory()}>
              <View style={{ width: 280, flexShrink: 0, paddingTop: 64, gap: 15 }}>
                {/* As tall as the search field beside it, which puts the list beside the filters */}
                <View style={{ height: 50, justifyContent: "center" }}>
                  <SectionTitle title="Recent searches" />
                </View>
                <History />
              </View>
            </If>
          }
        >
          <View style={{ flex: 1, minWidth: 0, width: "100%" }}>
            <MoodCards />
          </View>
        </If>
      </View>
    </Page>
  );
}

export function SearchScreen() {
  return (
    <If when={isMobile()} else={<WideSearch />}>
      <PhoneSearch />
    </If>
  );
}
