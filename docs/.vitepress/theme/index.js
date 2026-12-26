import DefaultTheme from "vitepress/theme";
import DeckWithSource from "./DeckWithSource.vue";
import "./style.css";

export default {
    extends: DefaultTheme,
    enhanceApp: ({ app }) => app.component("DeckWithSource", DeckWithSource),
};
