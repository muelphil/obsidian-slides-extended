<script setup>
// A deck, and beside it the Markdown of the slide that shows.
import { withBase } from "vitepress";
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({ src: String, file: String });
const frame = ref();
const code = ref();
const sources = ref({});
const slide = ref("0/0");
const position = computed(() => Object.keys(sources.value).indexOf(slide.value) + 1);
const total = computed(() => Object.keys(sources.value).length);

/**
 * The deck is on the same website, so its position can be read. Its slides
 * work before its pictures and videos are there, so do not wait for those.
 */
let followed;
function follow() {
    const reveal = frame.value?.contentWindow?.Reveal;
    if (!reveal?.isReady?.() || reveal === followed) return;
    followed = reveal;
    const show = async () => {
        const { h, v } = reveal.getIndices();
        slide.value = `${h ?? 0}/${v ?? 0}`;
        await nextTick();
        if (code.value) code.value.scrollTop = 0;
    };
    reveal.on("slidechanged", show);
    show();
}

let timer;
onBeforeUnmount(() => clearInterval(timer));
onMounted(async () => {
    timer = setInterval(follow, 200);
    const response = await fetch(withBase(`${props.src}source.json`)).catch(() => null);
    if (response?.ok) sources.value = await response.json();
});
</script>

<template>
    <div class="deck-with-source">
        <div class="deck">
            <iframe
                ref="frame"
                :src="withBase(`${src}?controls=true&history=false`)"
                title="Example deck"
                allowfullscreen
            ></iframe>
            <section class="source" aria-label="Markdown of this slide">
                <header>
                    <span>{{ file }}</span>
                    <span v-if="position">Slide {{ position }} of {{ total }}</span>
                </header>
                <div ref="code" class="code" tabindex="0" v-html="sources[slide]"></div>
            </section>
        </div>
    </div>
</template>

<style scoped>
.deck-with-source {
    container-type: inline-size;
}

.deck {
    overflow: hidden;
    border: 1px solid var(--vp-c-divider);
    border-radius: 10px;
}

.source {
    display: flex;
    flex-direction: column;
    height: 340px;
    border-top: 1px solid var(--vp-c-divider);
    background: var(--vp-code-block-bg);
}

.source header {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    padding: 8px 16px;
    border-bottom: 1px solid var(--vp-c-divider);
    color: var(--vp-c-text-2);
    font-size: 13px;
    line-height: 20px;
}

.code {
    flex: 1;
    overflow: auto;
    padding: 12px 16px;
}

.code :deep(pre) {
    margin: 0;
    background: none !important;
    font-size: 13px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
}

.code :deep(.command) {
    color: var(--vp-c-brand-1);
}

/* As in Obsidian: the note on the left and the slides on the right. */
@container (min-width: 760px) {
    .deck {
        display: grid;
        grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
    }

    .source {
        /* The slides set the height, and long notes scroll. */
        height: 0;
        min-height: 100%;
        order: -1;
        border-top: 0;
        border-right: 1px solid var(--vp-c-divider);
    }
}
</style>
