import { addressWith, createLink } from "./link.js";
import { connectServer } from "./live.js";
import { notify } from "./notice.js";
import { receiverOptions } from "./receiver.js";
import { createStore } from "./store.js";
import { createIcon } from "./toolbar.js";

const ICONS = {
    window: '<path d="M21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/><path d="M15 3h6v6M10 14 21 3"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="m7 4 12 8-12 8z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    smaller: '<path d="M5 12h14"/>',
    larger: '<path d="M5 12h14M12 5v14"/>',
};

/** Longer names of keys that Reveal and extensions use. */
const KEYS =
    /^(Arrow(Left|Right|Up|Down)|Page(Up|Down)|Home|End|Escape|Enter|.)$/;
/** Speaker view and full screen are about the window itself. */
const OWN_KEYS = new Set(["s", "f"]);

export const isSpeakerView = () =>
    new URLSearchParams(window.location.search).has("speaker");

/** Replaces the page with the current and next slide, notes and a timer. */
export function showSpeakerView({ width, height, slidesPlus }, behaviors) {
    document.title = `Speaker view: ${document.title}`;
    document.body.className = "se-speaker-page";
    const view = document.createElement("main");
    view.className = "se-speaker";
    view.style.setProperty("--ratio", `${width} / ${height}`);
    view.innerHTML = `
        <header>
            <button data-do="window"><span>Audience window</span></button>
            <span class="se-speaker-tools"></span>
            <span class="se-speaker-number"></span>
            <span class="se-speaker-timer">
                <button data-do="pause" aria-label="Pause the timer"></button>
                <button data-do="reset" aria-label="Reset the timer"></button>
                <output class="se-speaker-elapsed">0:00</output>
                <span class="se-speaker-duration"></span>
            </span>
            <time></time>
        </header>
        <div class="se-speaker-current"></div>
        <aside>
            <div class="se-speaker-next"><p>End of the deck</p></div>
            <div class="se-speaker-actions"></div>
        </aside>
        <section>
            <h2>
                Notes
                <button data-do="smaller" aria-label="Smaller text"></button>
                <button data-do="larger" aria-label="Larger text"></button>
            </h2>
            <div class="se-speaker-notes"></div>
        </section>`;
    document.body.replaceChildren(view);
    const find = (selector) => view.querySelector(selector);

    const [current, next] = ["current", "next"].map((name) => {
        const frame = document.createElement("iframe");
        frame.title = name === "current" ? "Current slide" : "Next slide";
        frame.src = addressWith(receiverOptions(name));
        find(`.se-speaker-${name}`).prepend(frame);
        return frame;
    });
    const show = (frame, message) =>
        frame.contentWindow.postMessage({ slidesPlusShow: message }, "*");

    let state = null;
    /** The next slide can wait until the audience has the current one. */
    let timerOfNext;
    const showNext = () => {
        clearTimeout(timerOfNext);
        timerOfNext = setTimeout(() => {
            if (state) show(next, { state, isNext: true });
        }, 60);
    };
    const link = createLink("speaker", (message) => {
        if (message.state) show(current, { state: message.state });
        if (message.hello && state) link.send({ speaker: true, follow: state });
        if (message.to) pass(message);
    });
    window.addEventListener("pagehide", () => link.send({ speaker: false }));
    const pass = (message) => {
        if (message.to) behaviors.deliver(message.to, message.data);
        show(current, message);
    };
    const addButton = ({ icon, label, key, description }, onClick) => {
        const button = document.createElement("button");
        button.type = "button";
        button.append(createIcon(icon));
        if (description) {
            const text = document.createElement("span");
            for (const [name, content] of Object.entries({ label, description })) {
                const line = document.createElement("span");
                line.className = `se-speaker-${name}`;
                line.textContent = content;
                text.append(line);
            }
            button.append(text);
        } else {
            button.title = key ? `${label} (${key})` : label;
            button.setAttribute("aria-label", label);
        }
        button.addEventListener("click", onClick);
        find(description ? ".se-speaker-actions" : ".se-speaker-tools").append(
            button,
        );
        return button;
    };

    /** Keys of extensions in this window: what to do, and how to list them. */
    const keys = new Map();
    /** As much of Reveal as an extension in this window can use. */
    const deck = {
        getRevealElement: () => document.body,
        getState: () => state ?? {},
        slide: (h, v = 0) => show(current, { go: { h, v } }),
        isPrintView: () => false,
        addKeyBinding: (bind, callback) =>
            keys.set(bind.keyCode, { bind, callback }),
        removeKeyBinding: (keyCode) => keys.delete(keyCode),
        // The current slide is in its own page.
        getCurrentSlide: () => null,
        on() {},
        off() {},
    };
    behaviors.start(deck, {
        store: createStore(slidesPlus ?? {}),
        slides: slidesPlus?.slides ?? [],
        live: slidesPlus?.live,
        speaker: "window",
        addButton: (_id, { onClick, ...button }) => addButton(button, onClick),
        send: (to, data) => link.send({ to, data }),
    });
    const server = connectServer(slidesPlus, "speaker", pass);

    const fromFrame = {
        slide({ followed, ...slide }) {
            const isFirst = state === null;
            state = slide.state;
            find(".se-speaker-number").textContent =
                `${slide.number} / ${slide.total}`;
            showNotes(find(".se-speaker-notes"), slide);
            showNext();
            server.report(slide);
            // An open deck decides where to start.
            if (isFirst) link.send({ speaker: true, hello: true });
            else if (!followed) link.send({ follow: state });
        },
        button({ id, ...button }) {
            addButton(button, () => {
                // It may have a field to type in.
                current.focus();
                show(current, { button: id });
            });
        },
        ready() {
            for (const { bind } of keys.values()) show(current, { bind });
        },
        pressed: (keyCode) => keys.get(keyCode)?.callback(),
    };
    window.addEventListener("message", ({ data, source }) => {
        const message = data?.slidesPlusFrame;
        if (!message) return;
        if (source === next.contentWindow) {
            if (message.ready) showNext();
            if ("hasNext" in message) next.hidden = !message.hasNext;
        } else if (source === current.contentWindow) {
            if (message.to) link.send(message);
            for (const name of Object.keys(fromFrame)) {
                if (message[name]) fromFrame[name](message[name]);
            }
        }
    });

    const timer = createTimer(view, slidesPlus?.duration);
    const resize = (factor) => {
        const { style } = find(".se-speaker-notes");
        const size = Number.parseFloat(style.fontSize || "20") * factor;
        style.fontSize = `${Math.min(60, Math.max(12, size))}px`;
    };
    const actions = {
        async window() {
            if (!(await link.open(addressWith({})))) {
                notify("The slides are already open in another window");
            }
        },
        pause: timer.toggle,
        reset: timer.reset,
        smaller: () => resize(1 / 1.15),
        larger: () => resize(1.15),
    };
    for (const button of view.querySelectorAll("[data-do]")) {
        const name = button.dataset.do;
        button.type = "button";
        button.title = button.getAttribute("aria-label") ?? "";
        button.prepend(createIcon(ICONS[name]));
        button.addEventListener("click", () => {
            button.blur();
            actions[name]();
        });
    }
    window.addEventListener("keydown", (event) => {
        const { key, keyCode, ctrlKey, metaKey, altKey } = event;
        if (ctrlKey || metaKey || altKey || !KEYS.test(key)) return;
        if (OWN_KEYS.has(key.toLowerCase())) return;
        event.preventDefault();
        const own = keys.get(keyCode);
        if (own) return own.callback();
        current.focus();
        show(current, { key: keyCode });
    });
}

/** All notes, with the part for this click in front. */
function showNotes(place, { notes, step, clicks }) {
    if (place.dataset.notes !== notes) {
        place.dataset.notes = notes;
        place.innerHTML = notes || "<p>No notes on this slide.</p>";
        place.scrollTop = 0;
    }
    place.classList.toggle("is-empty", !notes);
    place.classList.toggle("has-steps", clicks > 0);
    const now = String(Math.min(step, clicks));
    const parts = [...place.querySelectorAll("[data-se-step]")];
    for (const part of parts) {
        part.classList.toggle("is-current", part.dataset.seStep === now);
    }
    if (clicks > 0) {
        const shown = parts.filter((part) => part.matches(".is-current"));
        shown.at(-1)?.scrollIntoView({ block: "nearest" });
        shown[0]?.scrollIntoView({ block: "nearest" });
    }
}

function createTimer(view, duration) {
    const elapsed = view.querySelector(".se-speaker-elapsed");
    const clock = view.querySelector("time");
    const button = view.querySelector("[data-do=pause]");
    let seconds = 0;
    let running = true;
    let last = Date.now();
    if (duration) {
        view.querySelector(".se-speaker-duration").textContent =
            `of ${format(duration)}`;
    }
    const update = () => {
        const now = Date.now();
        if (running) seconds += (now - last) / 1000;
        last = now;
        elapsed.textContent = format(seconds);
        const share = duration ? seconds / duration : 0;
        elapsed.dataset.state = share >= 1 ? "over" : share >= 0.9 ? "late" : "";
        clock.textContent = new Date(now).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });
    };
    update();
    setInterval(update, 500);
    return {
        toggle() {
            update();
            running = !running;
            const label = running ? "Pause the timer" : "Start the timer";
            button.setAttribute("aria-label", label);
            button.title = label;
            button.replaceChildren(
                createIcon(running ? ICONS.pause : ICONS.play),
            );
        },
        reset() {
            seconds = 0;
            last = Date.now();
            update();
        },
    };
}

function format(seconds) {
    const total = Math.floor(seconds);
    const pad = (n) => String(n).padStart(2, "0");
    const [h, m, s] = [
        Math.floor(total / 3600),
        Math.floor(total / 60) % 60,
        total % 60,
    ];
    return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}
