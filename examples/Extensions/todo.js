// "TODO: check this" becomes a badge on the slide. T hides all of them.
module.exports = {
    name: "To-do badges",
    description: "Show “TODO: …” as a badge. Press T to hide them.",

    settings: [
        { id: "color", name: "Color", type: "color", default: "#ffd54a" },
    ],

    // Runs on the Markdown, before commands are read.
    before(markdown, { text, options }) {
        return text.replaceOutsideCode(
            markdown,
            /^TODO: (.+)$/dgm,
            ([, task]) =>
                `<div class="todo" style="background: ${options.color}">${task}</div>`,
        );
    },

    // Runs in the presentation.
    browser({ deck, onKey }) {
        onKey("T", "Show or hide to-dos", () => {
            deck.getRevealElement().classList.toggle("no-todos");
        });
    },

    styles: `
        .todo { padding: 0.2em 0.6em; border-radius: 0.2em; color: #222; }
        .no-todos .todo { display: none; }
    `,
};
