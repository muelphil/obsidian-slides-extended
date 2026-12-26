// A list of all slides, by section, with a search.
module.exports = {
    name: "Slide menu",
    description: "Press M to search all slides and go to one of them.",

    /** In the speaker view, it covers the whole window. */
    speaker: "window",

    browser({ deck, slides, printing, onKey, addButton }) {
        if (printing) return;
        const rows = listRows();
        const root = deck.getRevealElement();
        const page = new DOMParser().parseFromString(
            `<div class="sm" hidden>
                <div class="sm-panel" role="dialog" aria-label="Slides">
                    <input type="search" placeholder="Search slides or type a number" aria-label="Search slides">
                    <div class="sm-list" role="listbox"></div>
                </div>
            </div>`,
            "text/html",
        );
        const menu = page.body.firstElementChild;
        root.append(menu);
        const input = menu.querySelector("input");
        const list = menu.querySelector(".sm-list");
        let shown = [];
        let selected = null;

        /** Slides with the same title are one row: { title, isSection, slides } */
        function listRows() {
            const level = sectionLevel();
            const result = [];
            let section = null;
            for (const slide of slides) {
                const own = slide.headings.findLast((h) => h.level > level);
                const above = slide.headings.findLast((h) => h.level <= level);
                if (above && above.title !== section) {
                    section = above.title;
                    result.push({ title: section, isSection: true, slides: [slide] });
                    if (!own) continue;
                }
                const title = own?.title ?? above?.title ?? "";
                const last = result.at(-1);
                if (last && last.title === title) last.slides.push(slide);
                else result.push({ title, isSection: false, slides: [slide] });
            }
            return result;
        }

        /** The highest level with more than one heading. */
        function sectionLevel() {
            for (let level = 1; level < 6; level++) {
                const titles = new Set(
                    slides.map(
                        ({ headings }) =>
                            headings.find((h) => h.level === level)?.title,
                    ),
                );
                titles.delete(undefined);
                if (titles.size > 1) return level;
            }
            return 0;
        }

        function currentIndex() {
            const { indexh, indexv = 0 } = deck.getState();
            return slides.find(({ h, v }) => h === indexh && v === indexv)
                ?.index;
        }

        function search() {
            const query = input.value.trim().toLowerCase();
            const isNumber = /^\d+$/.test(query);
            const matches = ({ title, slides }) =>
                title.toLowerCase().includes(query) ||
                (isNumber &&
                    slides.some(({ index }) => index === Number(query)));
            // A section stays above the slides that were found in it.
            let section = null;
            shown = rows.flatMap((row) => {
                if (row.isSection) section = row;
                if (query === "" || matches(row)) {
                    const heading =
                        section && !row.isSection && query ? [section] : [];
                    section = null;
                    return [...heading, row];
                }
                return [];
            });
            const now = currentIndex();
            const holds = (row, index) =>
                row.slides.some((slide) => slide.index === index);
            selected =
                shown.find((row) => holds(row, isNumber ? Number(query) : now)) ??
                shown.find((row) => query && matches(row)) ??
                shown[0];
            render(now);
        }

        function render(now) {
            list.replaceChildren(...shown.map((row) => createRow(row, now)));
            if (shown.length === 0) {
                const empty = document.createElement("p");
                empty.textContent = "No slide found";
                list.append(empty);
            }
            list.querySelector("[aria-selected=true]")?.scrollIntoView({
                block: "nearest",
            });
        }

        function createRow(row, now) {
            const element = document.createElement("div");
            element.className = row.isSection ? "sm-row sm-section" : "sm-row";
            element.setAttribute("role", "option");
            element.setAttribute("aria-selected", String(row === selected));
            const title = document.createElement("span");
            title.className = "sm-title";
            title.textContent = row.title || "Untitled";
            // One number for each slide with this title.
            const numbers = row.slides.map((slide) => {
                const number = document.createElement("button");
                number.type = "button";
                number.tabIndex = -1;
                number.textContent = slide.index;
                if (slide.index === now) {
                    number.setAttribute("aria-current", "true");
                }
                number.addEventListener("click", (event) => {
                    event.stopPropagation();
                    go(slide);
                });
                return number;
            });
            element.append(title, ...numbers);
            element.addEventListener("click", () => go(row.slides[0]));
            return element;
        }

        function go({ h, v }) {
            toggle(false);
            deck.slide(h, v);
        }

        function toggle(open = menu.hidden) {
            menu.hidden = !open;
            if (open) {
                input.value = "";
                search();
                input.focus();
                list.querySelector("[aria-selected=true]")?.scrollIntoView({
                    block: "center",
                });
            } else input.blur();
        }

        menu.addEventListener("click", ({ target }) => {
            if (target === menu) toggle(false);
        });
        menu.addEventListener("keydown", (event) => {
            // Not for the presentation.
            event.stopPropagation();
            const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
            if (event.key === "Escape") toggle(false);
            else if (event.key === "Enter" && selected) {
                const query = Number(input.value);
                go(
                    selected.slides.find(({ index }) => index === query) ??
                        selected.slides[0],
                );
            } else if (step) {
                event.preventDefault();
                const at = shown.indexOf(selected) + step;
                selected = shown[Math.min(shown.length - 1, Math.max(0, at))];
                render(currentIndex());
            }
        });
        input.addEventListener("input", search);

        addButton({
            icon: '<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
            label: "Slide menu",
            key: "M",
            onClick: () => toggle(),
        });
        onKey("M", "Slide menu", () => toggle());
        return () => menu.remove();
    },

    styles: `
        .sm {
            position: absolute;
            inset: 0;
            z-index: 70;
            display: grid;
            place-items: center;
            background: rgb(15 18 22 / 0.35);
            font: 16px/1.4 system-ui, sans-serif;
        }
        .sm[hidden] { display: none; }
        .sm-panel {
            display: flex;
            flex-direction: column;
            width: min(560px, 92%);
            max-height: min(680px, 84%);
            overflow: hidden;
            border-radius: 14px;
            background: #fff;
            box-shadow: 0 16px 60px rgb(0 0 0 / 0.3);
            color: #1f2328;
        }
        .sm input {
            padding: 16px 20px;
            border: 0;
            border-bottom: 1px solid #e3e6e9;
            outline: 0;
            background: none;
            color: inherit;
            font: inherit;
            font-size: 17px;
        }
        .sm-list { overflow: auto; padding: 8px; }
        .sm-list p { margin: 20px; color: #69717b; text-align: center; }
        .sm-row {
            display: flex;
            align-items: baseline;
            gap: 2px;
            padding: 6px 12px 6px 26px;
            border-radius: 8px;
            cursor: pointer;
        }
        .sm-row:hover { background: #f2f4f6; }
        .sm-row[aria-selected="true"] { background: #e6edfd; }
        .sm-section { padding-left: 12px; font-weight: 650; }
        .sm-section:not(:first-child) { margin-top: 10px; }
        .sm-title {
            flex: 1;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        .sm-row button {
            min-width: 28px;
            padding: 2px 5px;
            border: 0;
            border-radius: 6px;
            background: none;
            color: #69717b;
            font: 13px/1.4 system-ui, sans-serif;
            font-variant-numeric: tabular-nums;
            cursor: pointer;
        }
        .sm-row button:hover { background: rgb(0 0 0 / 0.08); }
        .sm-row button[aria-current="true"] { background: #2f7bf6; color: #fff; }
    `,
};
