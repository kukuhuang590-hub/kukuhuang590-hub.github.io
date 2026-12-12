import { bindDialog, wireDevices, wirePlayer } from "./player.js?v=5060226a3c";
import { mountMotion } from "./motion.js?v=5060226a3c";
import { wireContact, wireFilters, wireGallery, wireShotBreakdown } from "./pages.js?v=5060226a3c";
import { wirePreviewVideos } from "./preview-video.js?v=5060226a3c";
import { mountPortfolio } from "./portfolio.js?v=5060226a3c";
function navigation() {
    const header = document.querySelector("#masthead");
    const progress = header?.querySelector(".progress i");
    let range = 0;
    let pending = 0;
    function paint() {
        pending = 0;
        const scroll = window.scrollY;
        if (progress)
            progress.style.transform = `scaleX(${range > 0 ? Math.min(1, Math.max(0, scroll / range)) : 0})`;
        header?.toggleAttribute("data-compact", scroll > 36);
    }
    function queue() { if (!pending)
        pending = requestAnimationFrame(paint); }
    function measure() {
        range = document.documentElement.scrollHeight - window.innerHeight;
        queue();
    }
    new ResizeObserver(measure).observe(document.body);
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    measure();
    const entry = performance.getEntriesByType("navigation")[0];
    if (entry?.type === "navigate" && !location.hash && document.referrer && new URL(document.referrer).origin === location.origin) {
        document.querySelector("[data-page-title]")?.focus({ preventScroll: true });
    }
    const opener = document.querySelector(".menu-trigger");
    const drawer = document.querySelector("#site-menu");
    if (!opener || !drawer || typeof drawer.showModal !== "function")
        return;
    opener.hidden = false;
    opener.setAttribute("aria-expanded", "false");
    opener.addEventListener("click", () => {
        drawer.showModal();
        opener.setAttribute("aria-expanded", "true");
        drawer.querySelector("nav a")?.focus();
    });
    bindDialog(drawer, () => {
        opener.setAttribute("aria-expanded", "false");
        opener.focus({ preventScroll: true });
    });
    for (const link of drawer.querySelectorAll("nav a"))
        link.addEventListener("click", () => drawer.close());
    matchMedia("(min-width: 721px)").addEventListener("change", (event) => { if (event.matches && drawer.open)
        drawer.close(); });
}
function comparison() {
    const compare = document.querySelector("[data-compare]");
    const range = compare?.querySelector("input");
    if (!compare || !range)
        return;
    range.hidden = false;
    let frame = 0;
    const render = () => {
        frame = 0;
        compare.style.setProperty("--pos", `${range.value}%`);
        range.setAttribute("aria-valuetext", `低饱和示意 ${range.value}%`);
    };
    range.addEventListener("input", () => { if (!frame)
        frame = requestAnimationFrame(render); });
    render();
}
function timeline() {
    const panel = document.querySelector("[data-timeline]");
    const range = panel?.querySelector("input");
    const time = panel?.querySelector("output");
    const navigation = panel?.querySelector(".monitor-nav");
    const position = panel?.querySelector("[data-monitor-index]");
    const image = panel?.querySelector("[data-monitor-image]");
    const title = panel?.querySelector("[data-monitor-title]");
    const copy = panel?.querySelector("[data-monitor-copy]");
    const play = panel?.querySelector("[data-monitor-play]");
    if (!panel || !range || !time || !navigation || !position || !image || !title || !copy || !play)
        return;
    const clips = Array.from(panel.querySelectorAll("[data-seek]"));
    if (!clips.length)
        return;
    const duration = Number(range.max);
    const format = (value) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${(value % 60).toFixed(1).padStart(4, "0")}`;
    let active = 0;
    range.hidden = false;
    navigation.hidden = false;
    const render = () => {
        const value = range.valueAsNumber;
        const shot = clips.reduce((previous, clip, index) => value >= Number(clip.dataset.seek) ? index : previous, 0);
        const clip = clips[shot];
        const label = clip.textContent.trim();
        panel.style.setProperty("--position", `${value / duration * 100}%`);
        time.textContent = format(value);
        range.setAttribute("aria-valuetext", `${label}，${value} 秒`);
        play.dataset.start = range.value;
        play.hash = `t=${range.value}`;
        if (shot === active)
            return;
        clips[active].removeAttribute("aria-current");
        clip.setAttribute("aria-current", "true");
        active = shot;
        const frame = clip.querySelector("img");
        if (frame)
            image.src = frame.src;
        image.alt = label;
        title.textContent = label;
        copy.textContent = clip.dataset.copy ?? "";
        position.textContent = String(shot + 1).padStart(2, "0");
    };
    const seek = (index) => {
        range.value = clips[(index + clips.length) % clips.length].dataset.seek ?? "0";
        render();
    };
    range.addEventListener("input", render);
    navigation.querySelector("[data-monitor-prev]")?.addEventListener("click", () => seek(active - 1));
    navigation.querySelector("[data-monitor-next]")?.addEventListener("click", () => seek(active + 1));
    clips.forEach((clip, index) => {
        clip.disabled = false;
        clip.addEventListener("click", () => seek(index));
    });
    render();
}
function exclusiveQuestions() {
    const questions = Array.from(document.querySelectorAll(".faq-list details"));
    for (const question of questions)
        question.addEventListener("toggle", () => {
            if (question.open)
                for (const other of questions)
                    if (other !== question)
                        other.open = false;
        });
}
navigation();
comparison();
timeline();
exclusiveQuestions();
wireFilters();
mountPortfolio();
wireContact();
wireGallery();
wireShotBreakdown();
wirePlayer(wireDevices());
wirePreviewVideos();
mountMotion();
