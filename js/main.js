import { bindDialog, wireDevices, wirePlayer } from "./player.js?v=12fe04bd49";
import { motionAllowed, mountMotion } from "./motion.js?v=12fe04bd49";
import { wireContact, wireFilters, wireGallery, wireShotBreakdown } from "./pages.js?v=12fe04bd49";
import { wirePreviewVideos } from "./preview-video.js?v=12fe04bd49";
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
    const tracks = panel?.querySelector(".tracks");
    const time = panel?.querySelector("output");
    if (!panel || !range || !tracks || !time)
        return;
    const clips = Array.from(panel.querySelectorAll("[data-seek]"));
    const duration = Number(range.max);
    const format = (value) => `${String(Math.floor(value / 60)).padStart(2, "0")}:${(value % 60).toFixed(1).padStart(4, "0")}`;
    let userControl = false;
    range.hidden = false;
    function render(value) {
        tracks?.style.setProperty("--position", `${value / duration * 100}%`);
        if (time)
            time.textContent = format(value);
        const shot = clips.reduce((active, clip, index) => value >= Number(clip.dataset.seek) ? index : active, 0);
        clips.forEach((clip, index) => index === shot ? clip.setAttribute("aria-current", "true") : clip.removeAttribute("aria-current"));
    }
    range.addEventListener("input", () => { userControl = true; render(Number(range.value)); });
    for (const clip of clips) {
        clip.disabled = false;
        clip.addEventListener("click", () => {
            userControl = true;
            range.value = clip.dataset.seek ?? "0";
            render(Number(range.value));
        });
    }
    const entered = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting)
            return;
        entered.disconnect();
        if (!motionAllowed() || userControl)
            return;
        const started = performance.now();
        function sweep(now) {
            if (!motionAllowed() || userControl || !range)
                return;
            const portion = Math.min(1, (now - started) / 1400);
            const cursor = Math.round(duration * (1 - (1 - portion) ** 3) * 10) / 10;
            range.value = String(cursor);
            render(cursor);
            if (portion < 1)
                requestAnimationFrame(sweep);
        }
        requestAnimationFrame(sweep);
    }, { threshold: .45 });
    entered.observe(panel);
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
wireContact();
wireGallery();
wireShotBreakdown();
wirePlayer(wireDevices());
wirePreviewVideos();
mountMotion();
