/**
 * Keeps what extensions save. With a server it goes into a file next to the
 * deck. Exported decks remember it in the browser, on top of what was exported.
 */
export function createStore({ data: address, path }) {
    const waiting = new Map();
    const keyOf = (id) => `slides-plus:${window.location.pathname}:${id}`;
    const areaOf = (stores) =>
        stores ? window.localStorage : window.sessionStorage;

    const write = ({ id, stores, value }, closing) => {
        waiting.delete(id);
        if (stores && address) {
            const link = path.split("/").filter(Boolean);
            const target = [id, ...link].map(encodeURIComponent).join("/");
            fetch(`${address}/${target}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(value ?? null),
                keepalive: closing,
            }).catch((error) => console.error("Cannot save", id, error));
            return;
        }
        try {
            if (value === null) areaOf(stores).removeItem(keyOf(id));
            else areaOf(stores).setItem(keyOf(id), JSON.stringify(value));
        } catch (error) {
            console.error("Cannot save", id, error);
        }
    };
    window.addEventListener("pagehide", () => {
        for (const { timer, ...entry } of waiting.values()) {
            clearTimeout(timer);
            write(entry, true);
        }
    });

    return {
        load({ id, stores, data }) {
            if (stores && address) return data ?? null;
            try {
                const saved = areaOf(stores).getItem(keyOf(id));
                return saved === null ? (data ?? null) : JSON.parse(saved);
            } catch {
                return data ?? null;
            }
        },
        save({ id, stores }, value) {
            clearTimeout(waiting.get(id)?.timer);
            const entry = { id, stores, value };
            const timer = setTimeout(() => write(entry), 300);
            waiting.set(id, { ...entry, timer });
        },
    };
}
