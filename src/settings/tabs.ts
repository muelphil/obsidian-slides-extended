import type {
    SettingDefinition,
    SettingDefinitionGroup,
    SettingDefinitionItem,
} from "obsidian";

/** Also the names in the styles that hide all but one of them. */
export type TabId =
    | "authoring"
    | "themes"
    | "diagrams"
    | "extensions"
    | "preview"
    | "export";

export interface Tab {
    id: TabId;
    name: string;
    items: (SettingDefinition | SettingDefinitionGroup)[];
}

/** Class that Obsidian gives to the row that a search result leads to. */
const FOUND = "is-flashing";

/**
 * Tabs above the settings. The rows of all tabs exist all the time and styles
 * hide the others, so Obsidian's search finds every setting.
 */
export class Tabs {
    private active: TabId = "authoring";

    constructor(private readonly container: HTMLElement) {
        container.addClass("se-settings");
        this.select(this.active);
        new MutationObserver((changes) => {
            const row = changes
                .map(({ target }) => target as HTMLElement)
                .find((target) => target.hasClass(FOUND));
            const id = row?.closest<HTMLElement>("[class*='se-tab-']");
            const tab = /se-tab-(\w+)/.exec(id?.className ?? "")?.[1];
            if (!row || !tab || tab === this.active) return;
            this.select(tab as TabId);
            row.scrollIntoView({ block: "center" });
        }).observe(container, {
            attributes: true,
            attributeFilter: ["class"],
            subtree: true,
        });
    }

    arrange(tabs: Tab[]): SettingDefinitionItem[] {
        return [this.bar(tabs), ...tabs.flatMap(groupsOf)];
    }

    private select(id: TabId): void {
        this.active = id;
        this.container.dataset.seTab = id;
        for (const button of this.container.findAll("[role=tab]")) {
            button.setAttr("aria-selected", String(button.dataset.id === id));
        }
    }

    private bar(tabs: Tab[]): SettingDefinition {
        return {
            name: "Sections",
            searchable: false,
            render: ({ settingEl }) => {
                settingEl.empty();
                settingEl.addClass("se-settings-tabs");
                settingEl.setAttr("role", "tablist");
                for (const { id, name } of tabs) {
                    const button = settingEl.createEl("button", {
                        text: name,
                        attr: { role: "tab", "data-id": id },
                    });
                    button.addEventListener("click", () => this.select(id));
                }
                this.select(this.active);
            },
        };
    }
}

/** Rows outside of a group get one, because only groups can have a class. */
function groupsOf({ id, items }: Tab): SettingDefinitionGroup[] {
    const cls = `se-tab-${id}`;
    const groups: SettingDefinitionGroup[] = [];
    let loose: SettingDefinition[] | null = null;
    for (const item of items) {
        if ("type" in item) {
            loose = null;
            groups.push({ ...item, cls });
        } else if (loose) loose.push(item);
        else {
            loose = [item];
            groups.push({ type: "group", cls, items: loose });
        }
    }
    return groups;
}
