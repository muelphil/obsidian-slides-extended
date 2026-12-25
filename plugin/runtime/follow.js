const CHANGES = [
    "slidechanged",
    "fragmentshown",
    "fragmenthidden",
    "paused",
    "resumed",
    "overviewshown",
    "overviewhidden",
];

/** Follow another window, and notice changes that did not come from there. */
export function createFollower(deck) {
    let isFollowing = false;
    return {
        follow(state) {
            isFollowing = true;
            deck.setState(state);
            isFollowing = false;
        },
        onChange(callback) {
            for (const name of CHANGES) {
                deck.on(name, () => callback(isFollowing));
            }
        },
    };
}
