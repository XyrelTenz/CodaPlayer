import { mount } from "nsh";
import { Window } from "nsh/desktop";
import { AppShell } from "./src/app/AppShell";

function App() {
  return (
    <Window
      id="main"
      title="CodaPlayer"
      defaultSize={{ width: 1280, height: 760 }}
      minSize={{ width: 420, height: 520 }}
      titleBar={{ style: "hidden", controls: "app", height: 48 }}
    >
      <AppShell />
    </Window>
  );
}

mount(App);
