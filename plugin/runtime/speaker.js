import { addressWith, createLink } from "./link.js";
import { createIcon } from "./toolbar.js";

const ICONS = {
    window: '<path d="M21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h5"/><path d="M15 3h6v6M10 14 21 3"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    play: '<path d="m7 4 12 8-12 8z"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    smaller: '<path d="M5 12h14"/>',
    larger: '<path d="M5 12h14M12 5v14"/>',
};

/** Keys that move through the deck, also when it does not have the focus. */
const KEYS = new Set([
    ...["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "PageUp"],
    ...["PageDown", "Home", "End", " ", "n", "p", "h", "j", "k", "l", "b", "."],
]);

export const isSpeakerView = () =>
    new URLSearchParams(window.location.search).has("speaker");

/** Replaces the page with the current and next slide, notes and a timer. */
export function showSpeakerView({ width, height, slidesPlus }) {
    document.title = `Speaker view: ${document.title}`;
    document.body.className = "se-speaker-page";
    const view = document.createElement("main");
    view.className = "se-speaker";
    view.style.setProperty("--ratio", `${width} / ${height}`);
    view.innerHTML = `
        <header>
            <button data-do="window"><span>Audience window</span></button>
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
        <div class="se-speaker-next"><p>End of the deck</p></div>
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

    const frames = ["current", "next"].map((name) => {
        const frame = document.createElement("iframe");
        frame.title = name === "current" ? "Current slide" : "Next slide";
        frame.src = addressWith({
            receiver: "",
            controls: false,
            progress: false,
            history: false,
            transition: "none",
            backgroundTransition: "none",
            autoSlide: 0,
        });
        find(`.se-speaker-${name}`).prepend(frame);
        return frame;
    });
    const [current, next] = frames;
    const show = (frame, message) =>
        frame.contentWindow.postMessage({ slidesPlusShow: message }, "*");

    let state = null;
    const link = createLink((message) => {
        if (message.state) show(current, { state: message.state });
        if (message.hello === "deck" && state) link.send({ follow: state });
    });

    window.addEventListener("message", ({ data, source }) => {
        if (source === next.contentWindow && data?.slidesPlusSlide) {
            // It has loaded.
            if (state && !data.slidesPlusSlide.followed) {
                show(next, { state, advance: true });
            }
        } else if (source === next.contentWindow && "slidesPlusEnd" in data) {
            next.hidden = data.slidesPlusEnd;
        } else if (source === current.contentWindow && data?.slidesPlusSlide) {
            const { number, total, notes, followed } = data.slidesPlusSlide;
            const isFirst = state === null;
            state = data.slidesPlusSlide.state;
            find(".se-speaker-number").textContent = `${number} / ${total}`;
            const place = find(".se-speaker-notes");
            place.innerHTML = notes || "<p>No notes on this slide.</p>";
            place.classList.toggle("is-empty", !notes);
            place.scrollTop = 0;
            show(next, { state, advance: true });
            // An open deck decides where to start.
            if (isFirst) link.send({ hello: "speaker" });
            else if (!followed) link.send({ follow: state });
        }
    });

    const timer = createTimer(view, slidesPlus?.duration);
    const resize = (factor) => {
        const { style } = find(".se-speaker-notes");
        const size = Number.parseFloat(style.fontSize || "20") * factor;
        style.fontSize = `${Math.min(60, Math.max(12, size))}px`;
    };
    const actions = {
        window: () => link.open(addressWith({}), "slides-plus-deck"),
        pause: timer.toggle,
        reset: timer.reset,
        smaller: () => resize(1 / 1.15),
        larger: () => resize(1.15),
    };
    for (const button of view.querySelectorAll("button")) {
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
        if (ctrlKey || metaKey || altKey || !KEYS.has(key)) return;
        event.preventDefault();
        show(current, { key: keyCode });
    });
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
