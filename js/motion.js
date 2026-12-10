import { animateSpring, springEasing, stagger } from "./spring.js?v=12fe04bd49";
import { mountDepth } from "./stage-motion.js?v=12fe04bd49";
const preference = matchMedia("(prefers-reduced-motion: reduce)");
const desktop = matchMedia("(min-width: 901px) and (hover: hover) and (pointer: fine)");
const finePointer = matchMedia("(pointer: fine)");
const root = document.documentElement;
const counted = new WeakSet();
const completedExports = new WeakSet();
const completedHeroArt = new WeakSet();
const interactionAnimations = new Set();
export const motionAllowed = () => !preference.matches && !document.hidden;
function trackAnimation(animations, animation) {
    animations.add(animation);
    const forget = () => animations.delete(animation);
    animation.addEventListener("finish", forget, { once: true });
    animation.addEventListener("cancel", forget, { once: true });
    return animation;
}
export const trackInteraction = (animation) => trackAnimation(interactionAnimations, animation);
export function mountMotion() {
    let runtime;
    function release() {
        runtime?.release();
        runtime = undefined;
        interactionAnimations.forEach((animation) => animation.cancel());
    }
    function refresh() {
        if (preference.matches) {
            release();
            return;
        }
        if (!motionAllowed())
            interactionAnimations.forEach((animation) => animation.cancel());
        runtime ??= watchMotion();
        runtime.sync();
    }
    preference.addEventListener("change", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pagehide", release);
    window.addEventListener("pageshow", refresh);
    refresh();
}
function watchMotion() {
    const controller = new AbortController();
    const { signal } = controller;
    const finite = new Set();
    const dialogs = Array.from(document.querySelectorAll("dialog"));
    const allowed = () => motionAllowed() && !dialogs.some((dialog) => dialog.open);
    const track = (animation) => trackAnimation(finite, animation);
    if (CSS.supports("transition-timing-function", "linear(0, 1)")) {
        root.style.setProperty("--spring-press", springEasing("press"));
        root.style.setProperty("--spring-turn", springEasing("turn"));
        root.style.setProperty("--spring-entrance", springEasing("entrance"));
    }
    const syncLoops = mountLoops(allowed, signal);
    const syncDepth = mountDepth(allowed, desktop, track, signal);
    mountEntrances(allowed, track, signal);
    mountCounts(allowed, signal);
    function sync() {
        syncLoops();
        syncDepth();
        if (!allowed())
            finite.forEach((animation) => animation.cancel());
    }
    const overlay = new MutationObserver(sync);
    dialogs.forEach((dialog) => overlay.observe(dialog, { attributes: true, attributeFilter: ["open"] }));
    return { sync, release() { overlay.disconnect(); controller.abort(); finite.forEach((animation) => animation.cancel()); } };
}
function mountLoops(allowed, signal) {
    const ribbons = Array.from(document.querySelectorAll("[data-marquee]"));
    const effects = new Map();
    const visible = new Set();
    const exportFill = document.querySelector("[data-export-fill]");
    const exportValue = document.querySelector("[data-export-value]");
    let exportAnimation;
    let scheduled = 0;
    function add(target, frames, timing, desktopOnly) {
        const animation = new Animation(new KeyframeEffect(target, frames, timing), document.timeline);
        effects.set(target, { animation, desktopOnly });
        observer.observe(target);
        return animation;
    }
    function paintExport() {
        scheduled = 0;
        if (!exportAnimation || !exportValue)
            return;
        const progress = exportAnimation.effect?.getComputedTiming().progress;
        const label = `${Math.round(100 * (progress ?? 1))}%`;
        if (exportValue.textContent !== label)
            exportValue.textContent = label;
        if (exportAnimation.playState === "running" && allowed())
            scheduled = requestAnimationFrame(paintExport);
    }
    function sync() {
        for (const [target, { animation, desktopOnly }] of effects) {
            if (desktopOnly && !desktop.matches) {
                if (animation.playState !== "finished")
                    animation.cancel();
            }
            else if (allowed() && visible.has(target)) {
                if (animation.playState !== "finished")
                    animation.play();
            }
            else if (animation.playState === "running")
                animation.pause();
        }
        if (exportAnimation?.playState === "running") {
            if (!scheduled)
                scheduled = requestAnimationFrame(paintExport);
        }
        else if (scheduled) {
            cancelAnimationFrame(scheduled);
            scheduled = 0;
        }
    }
    const observer = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
            if (isIntersecting)
                visible.add(target);
            else
                visible.delete(target);
        }
        sync();
    });
    for (const art of document.querySelectorAll(".hero-art img")) {
        if (completedHeroArt.has(art))
            continue;
        const settle = add(art, [{ transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 8000, easing: "ease-out", fill: "forwards" }, true);
        settle.addEventListener("finish", () => completedHeroArt.add(art), { once: true });
    }
    for (const reel of document.querySelectorAll(".hero-reel")) {
        const face = reel.querySelector(".reel-icon");
        const ring = reel.querySelector(".reel-ring");
        add(reel, [{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], { duration: 3600, iterations: Infinity, easing: "ease-in-out" }, true);
        if (face)
            add(face, [{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(1)" }], { duration: 2800, iterations: Infinity, easing: "ease-in-out" }, true);
        if (ring)
            add(ring, [{ opacity: .29, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.15)" }], { delay: -850, duration: 3000, iterations: Infinity, easing: "ease-out" }, true);
    }
    for (const card of document.querySelectorAll(".render-slot")) {
        add(card, [{ transform: "translateY(0)" }, { transform: "translateY(-8px)" }, { transform: "translateY(0)" }], { delay: 550, duration: 3900, iterations: Infinity, easing: "ease-in-out" }, true);
    }
    for (const preview of document.querySelectorAll(".render-preview img")) {
        add(preview, [{ transform: "scale(1.03)" }, { transform: "scale(1.08)" }], { duration: 9000, easing: "ease-in-out", fill: "forwards" }, false);
    }
    for (const play of document.querySelectorAll(".render-preview-play")) {
        add(play, [{ transform: "scale(1)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], { delay: -660, duration: 2800, iterations: Infinity, easing: "ease-in-out" }, false);
    }
    document.querySelectorAll(".render-wave i").forEach((bar, index) => {
        add(bar, [{ transform: "scaleY(.74)" }, { transform: "scaleY(1)" }, { transform: "scaleY(.74)" }], { delay: index * -295, duration: 2400 + index * 105, iterations: Infinity, easing: "ease-in-out" }, false);
    });
    if (exportFill && exportValue && !completedExports.has(exportFill)) {
        exportAnimation = add(exportFill, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 4400, easing: "cubic-bezier(.2,.65,.36,1)", fill: "both" }, false);
        exportAnimation.addEventListener("finish", () => {
            completedExports.add(exportFill);
            exportValue.textContent = "100%";
        }, { once: true });
        if (allowed()) {
            exportAnimation.currentTime = 0;
            paintExport();
        }
    }
    const resize = new ResizeObserver((entries) => {
        for (const { target, borderBoxSize } of entries) {
            const track = target.parentElement;
            const ribbon = track?.parentElement;
            const width = borderBoxSize?.[0]?.inlineSize ?? target.getBoundingClientRect().width;
            const speed = Number(ribbon?.dataset.marquee);
            if (!track || !width || !speed)
                continue;
            effects.get(track)?.animation.cancel();
            const frames = [{ transform: "translateX(0)" }, { transform: `translateX(-${width}px)` }];
            add(track, speed > 0 ? frames.reverse() : frames, { duration: width / Math.abs(speed) * 1000, iterations: Infinity }, false);
        }
        sync();
    });
    ribbons.forEach((ribbon) => {
        const sample = ribbon.querySelector(".ribbon-group");
        if (sample)
            resize.observe(sample);
    });
    desktop.addEventListener("change", sync, { signal });
    signal.addEventListener("abort", () => {
        resize.disconnect();
        observer.disconnect();
        cancelAnimationFrame(scheduled);
        for (const { animation } of effects.values())
            animation.cancel();
        if (exportValue)
            exportValue.textContent = "100%";
    }, { once: true });
    return sync;
}
function mountEntrances(allowed, track, signal) {
    const reveal = new IntersectionObserver((entries) => {
        if (!allowed() || !finePointer.matches)
            return;
        const order = new Map();
        for (const { isIntersecting, target } of entries) {
            if (!isIntersecting)
                continue;
            reveal.unobserve(target);
            if (target.matches("[data-journey]")) {
                target.setAttribute("data-entered", "");
                continue;
            }
            const group = target.closest("[data-stagger]");
            const index = group ? order.get(group) ?? 0 : 0;
            if (group)
                order.set(group, index + 1);
            const delay = group ? 90 + index * stagger : Number.parseFloat(getComputedStyle(target).getPropertyValue("--delay")) || 0;
            const fadeOnly = target.getAttribute("data-reveal") === "fade";
            track(animateSpring(target, "entrance", (weight) => fadeOnly
                ? { opacity: weight }
                : { opacity: weight, transform: `translateY(${24 * (1 - weight)}px)` }, "section-entrance", delay));
        }
    }, { threshold: .2 });
    for (const item of document.querySelectorAll("[data-reveal], [data-journey]")) {
        if (!item.parentElement?.closest("[data-reveal]"))
            reveal.observe(item);
    }
    signal.addEventListener("abort", () => reveal.disconnect(), { once: true });
}
function mountCounts(allowed, signal) {
    const stats = document.querySelector(".stats");
    if (!stats || counted.has(stats))
        return;
    const counts = Array.from(stats.querySelectorAll("[data-count]"), (element) => ({
        element, end: Number(element.dataset.count), label: element.textContent,
    }));
    let pending = 0;
    function finish() { counts.forEach(({ element, label }) => { element.textContent = label; }); }
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !allowed())
            return;
        observer.disconnect();
        counted.add(stats);
        const start = performance.now();
        function frame(now) {
            const progress = Math.min(1, (now - start) / 1200);
            if (!allowed() || progress === 1) {
                finish();
                return;
            }
            const eased = 1 - 2 ** (-10 * progress);
            counts.forEach(({ element, end }) => {
                const value = Math.round(end * eased);
                element.textContent = element.dataset.countFormat === "time"
                    ? `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}` : String(value).padStart(2, "0");
            });
            pending = requestAnimationFrame(frame);
        }
        pending = requestAnimationFrame(frame);
    }, { threshold: .4 });
    observer.observe(stats);
    signal.addEventListener("abort", () => { observer.disconnect(); cancelAnimationFrame(pending); finish(); }, { once: true });
}
