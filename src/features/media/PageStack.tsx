import { View } from "nsh";
import { openPages } from "../../core/state";
import { ArtistPage } from "./ArtistPage";
import { CollectionPage } from "./CollectionPage";

/** The pages opened over the main screens. Those under the last one wait as they were left. */
export function PageStack() {
  return (
    <Each of={openPages()} key={(page) => `${page.from}>${page.item.id}`}>
      {(page, index) => {
        const showing = () => index() === openPages().length - 1;
        return (
          <View
            accessibilityElementsHidden={!showing()}
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              visibility: showing() ? "visible" : "hidden",
              pointerEvents: showing() ? "auto" : "none",
            }}
          >
            <If when={page().item.kind === "artist"} else={<CollectionPage item={page().item} />}>
              <ArtistPage item={page().item} />
            </If>
          </View>
        );
      }}
    </Each>
  );
}
