// A phone as a remote: scan the code in the speaker view. The page on the phone
// is reveal-dist/template/phone.html, and src/remote has its server.
module.exports = {
    name: "Phone remote",
    description:
        "Move the slides and point at them with a phone in the same network. Scan the code in the speaker view, or run “Connect phone as remote”.",

    settings: [
        {
            id: "preview",
            name: "Show the slide on the phone",
            description: "Touch it to point at something.",
            type: "toggle",
            default: true,
        },
    ],

    // Not in the audience window, where everybody could scan the code.
    speaker: "window",

    browser({ deck, speaker, live, addButton, onMessage, notify }) {
        if (!speaker || !live) return;
        const INVITATION = {
            label: "Use your phone as a remote",
            description: "Change slides and point at them from anywhere in the room",
        };
        const CONNECTED = {
            label: "Phone connected",
            description: "Click to connect another one",
        };
        const page = new DOMParser().parseFromString(
            `<div class="pr" hidden>
                <div class="pr-panel" role="dialog" aria-label="Connect your phone">
                    <div class="pr-code"></div>
                    <div class="pr-text">
                        <h2>Scan with your phone</h2>
                        <p>It has to be in the same network as this computer. The code works for one phone.</p>
                        <label>Address <select></select></label>
                        <button type="button">Close</button>
                    </div>
                </div>
            </div>`,
            "text/html",
        );
        const dialog = page.body.firstElementChild;
        const code = dialog.querySelector(".pr-code");
        const choice = dialog.querySelector("select");
        deck.getRevealElement().append(dialog);
        const close = () => {
            dialog.hidden = true;
        };

        async function open() {
            const response = await fetch(`${live}/phone`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: "{}",
            });
            const links = response.ok ? await response.json() : [];
            if (links.length === 0) {
                notify("This computer is not in a network");
                return;
            }
            const show = ({ url, qr }) => {
                const image = new DOMParser().parseFromString(
                    qr,
                    "image/svg+xml",
                ).documentElement;
                code.replaceChildren(image);
                code.title = url;
            };
            choice.replaceChildren(
                ...links.map(({ address }) => new Option(address, address)),
            );
            choice.onchange = () => show(links[choice.selectedIndex]);
            choice.parentElement.hidden = links.length === 1;
            show(links[0]);
            dialog.hidden = false;
        }

        dialog.querySelector("button").addEventListener("click", close);
        dialog.addEventListener("click", ({ target }) => {
            if (target === dialog) close();
        });
        onMessage(({ connected }) => {
            describe(connected ? CONNECTED : INVITATION);
            if (connected && !dialog.hidden) {
                close();
                notify("Phone connected");
            }
        });
        const button = addButton({
            icon: '<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
            ...INVITATION,
            onClick: () => {
                if (dialog.hidden) open().catch(() => notify("Cannot connect"));
                else close();
            },
        });
        /** The button also says whether a phone is connected. */
        function describe({ label, description }) {
            const lines = button.querySelectorAll("span > span");
            lines[0].textContent = label;
            lines[1].textContent = description;
        }
        return () => {
            dialog.remove();
            button.remove();
        };
    },

    styles: `
        .pr {
            position: absolute;
            inset: 0;
            z-index: 80;
            display: grid;
            place-items: center;
            background: rgb(15 18 22 / 0.5);
            color: #202327;
            font: 15px/1.45 system-ui, sans-serif;
            text-align: left;
        }
        .pr[hidden], .pr label[hidden] { display: none; }
        .pr-panel {
            display: flex;
            align-items: center;
            gap: 20px;
            box-sizing: border-box;
            max-width: calc(100% - 32px);
            max-height: calc(100% - 32px);
            padding: 18px;
            border-radius: 14px;
            background: #fff;
        }
        .pr-code { flex: none; width: min(46vw, 70vh, 300px); }
        .pr-code svg { display: block; width: 100%; height: auto; }
        .pr-text { max-width: 230px; }
        .pr h2 { margin: 0 0 8px; color: inherit; font: 600 19px/1.3 system-ui, sans-serif; }
        .pr p { margin: 0 0 12px; }
        .pr label { display: block; margin-bottom: 12px; }
        .pr button, .pr select {
            padding: 6px 12px;
            border: 1px solid #c9cdd2;
            border-radius: 8px;
            background: #fff;
            color: inherit;
            font: inherit;
        }
    `,
};
