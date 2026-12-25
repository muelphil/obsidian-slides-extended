import { type App, Modal } from "obsidian";
import type { Invitation } from "./phoneRemote";

/** Shows the code that connects a phone. */
export class PhoneDialog extends Modal {
    constructor(
        app: App,
        private readonly links: Invitation[],
    ) {
        super(app);
    }

    override onOpen(): void {
        this.setTitle("Connect phone as remote");
        const { contentEl, links } = this;
        contentEl.addClass("slides-plus-phone");
        const code = contentEl.createDiv({ cls: "slides-plus-phone-code" });
        const show = ({ url, qr }: Invitation) => {
            const { documentElement } = new DOMParser().parseFromString(
                qr,
                "image/svg+xml",
            );
            code.replaceChildren(documentElement);
            code.setAttribute("aria-label", url);
        };
        contentEl.createEl("p", {
            text: "Scan this with your phone. It has to be in the same network as this computer. The code works for one phone, so do not show it to the audience.",
        });
        show(links[0]);
        if (links.length === 1) return;
        const label = contentEl.createEl("label", {
            text: "Address of this computer ",
        });
        const choice = label.createEl("select", { cls: "dropdown" });
        for (const { address } of links) {
            choice.createEl("option", { text: address });
        }
        choice.addEventListener("change", () =>
            show(links[choice.selectedIndex]),
        );
    }
}
