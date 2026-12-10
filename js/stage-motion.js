import { animateSpring, stagger } from "./spring.js?v=12fe04bd49";
export function mountDepth(allowed, desktop, track, signal) {
    const scene = document.querySelector(".screens");
    const layers = Array.from(document.querySelectorAll("[data-parallax]"), (panel) => ({
        panel, elements: Array.from(panel.querySelectorAll("[data-depth]"), (node) => ({ node, speed: Number(node.dataset.depth) })),
    }));
    const seen = new Set();
    let entered = false;
    let pending = 0;
    let listening = false;
    function clearOffsets() {
        scene?.style.removeProperty("--device-sway");
        layers.forEach(({ elements }) => elements.forEach(({ node }) => node.style.removeProperty("--scroll-offset")));
    }
    function paint() {
        pending = 0;
        const phones = scene && seen.has(scene) ? scene.getBoundingClientRect() : undefined;
        const amounts = layers.map(({ panel }) => seen.has(panel) ? -panel.getBoundingClientRect().top : 0);
        if (phones && scene) {
            const sway = Math.max(-1, Math.min(1, (innerHeight / 2 - phones.top - phones.height / 2) / innerHeight));
            scene.style.setProperty("--device-sway", `${(sway * 1.9).toFixed(2)}deg`);
        }
        else
            scene?.style.removeProperty("--device-sway");
        layers.forEach(({ elements }, index) => elements.forEach(({ node, speed }) => {
            const offset = Math.max(-44, Math.min(44, amounts[index] * speed));
            node.style.setProperty("--scroll-offset", `${offset.toFixed(1)}px`);
        }));
    }
    function queue() { if (!pending)
        pending = requestAnimationFrame(paint); }
    function sync() {
        const running = allowed() && desktop.matches && seen.size > 0;
        if (running && !listening)
            window.addEventListener("scroll", queue, { passive: true, signal });
        if (!running && listening)
            window.removeEventListener("scroll", queue);
        listening = running;
        if (!running) {
            cancelAnimationFrame(pending);
            pending = 0;
            clearOffsets();
            return;
        }
        if (scene && seen.has(scene) && !entered) {
            entered = true;
            scene.querySelectorAll(".device-shell").forEach((phone, index) => {
                const angle = index < 2 ? -12 : 12;
                track(animateSpring(phone, "turn", (weight) => ({
                    opacity: Math.min(1, .14 + .86 * weight), transform: `translateY(${40 * (1 - weight)}px) rotate(${angle * (1 - weight)}deg)`,
                }), "phone-entrance", index * stagger));
            });
        }
        queue();
    }
    const observer = new IntersectionObserver((entries) => {
        for (const { isIntersecting, target } of entries) {
            if (isIntersecting)
                seen.add(target);
            else
                seen.delete(target);
        }
        sync();
    }, { threshold: .2 });
    if (scene)
        observer.observe(scene);
    layers.forEach(({ panel }) => observer.observe(panel));
    desktop.addEventListener("change", sync, { signal });
    signal.addEventListener("abort", () => {
        observer.disconnect();
        cancelAnimationFrame(pending);
        clearOffsets();
    }, { once: true });
    return sync;
}
