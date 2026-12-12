import { motionAllowed, trackInteraction } from "./motion.js?v=5060226a3c";
function layouts() {
    const list = document.querySelector("[data-project-list]");
    if (!list)
        return;
    const controls = Array.from(document.querySelectorAll("[data-layout]"));
    for (const button of controls) {
        button.addEventListener("click", () => {
            if (button.getAttribute("aria-pressed") === "true")
                return;
            for (const item of controls)
                item.setAttribute("aria-pressed", String(item === button));
            list.classList.toggle("is-list", button.dataset.layout === "list");
            if (motionAllowed())
                trackInteraction(list.animate([
                    { opacity: .3, transform: "translateY(8px)" }, { opacity: 1, transform: "translateY(0)" },
                ], { duration: 310, easing: "ease-out" }));
        });
    }
}
// The gallery opens on tap. On desktop, the three areas of a cover reveal its keyframes.
function previewStills() {
    const precise = matchMedia("(hover:hover) and (pointer:fine)");
    for (const strip of document.querySelectorAll("[data-stills]")) {
        const cover = strip.parentElement;
        const paths = strip.dataset.stills?.split(" ");
        if (!cover || !paths)
            continue;
        let active = -1;
        let pending = 0;
        const reset = () => {
            window.clearTimeout(pending);
            strip.removeAttribute("data-show");
            active = -1;
        };
        cover.addEventListener("pointermove", (event) => {
            if (!precise.matches || !motionAllowed() || cover.closest(".is-list") ||
                navigator.connection?.saveData)
                return;
            const { left, width } = cover.getBoundingClientRect();
            const index = Math.floor((event.clientX - left) / width * paths.length);
            if (!paths[index] || index === active)
                return;
            window.clearTimeout(pending);
            active = index;
            pending = window.setTimeout(async () => {
                const image = new Image();
                image.src = paths[index];
                try {
                    await image.decode();
                }
                catch {
                    return;
                }
                if (index !== active || !motionAllowed())
                    return;
                strip.style.backgroundImage = `url("${paths[index]}")`;
                strip.setAttribute("data-show", String(index));
            }, strip.hasAttribute("data-show") ? 32 : 145);
        }, { passive: true });
        cover.addEventListener("pointerleave", reset);
        cover.addEventListener("pointercancel", reset);
    }
}
export function mountPortfolio() {
    layouts();
    previewStills();
}
