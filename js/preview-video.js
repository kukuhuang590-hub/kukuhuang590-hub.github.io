import { mountReel } from "./reel.js?v=5060226a3c";
export function wirePreviewVideos() {
    const previews = [];
    for (const container of document.querySelectorAll("[data-loop-preview]")) {
        const video = container.querySelector("video[data-loop-src]");
        const poster = video?.parentElement?.querySelector("img");
        const toggle = container.querySelector("[data-loop-toggle]");
        const label = toggle?.querySelector("[data-loop-label]");
        if (!video?.dataset.loopSrc || !poster || !toggle || !label)
            continue;
        previews.push({ container, video, poster, toggle, label, source: video.dataset.loopSrc, inView: false, posterPainted: false, waitingForPoster: false });
    }
    if (!previews.length)
        return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const connection = navigator.connection;
    const dialogs = Array.from(document.querySelectorAll("dialog"));
    const foreground = Array.from(document.querySelectorAll("video:not([data-loop-src])"));
    let pageVisible = true;
    function paintControl(preview) {
        const playing = !preview.video.paused && !preview.video.ended;
        preview.toggle.toggleAttribute("data-playing", playing);
        preview.label.textContent = `${playing ? "暂停" : "播放"}${preview.toggle.dataset.loopToggle}`;
    }
    function sync() {
        const blocked = !pageVisible || document.hidden || dialogs.some((dialog) => dialog.open) || foreground.some((video) => !video.paused);
        const slowConnection = connection?.saveData || /^(slow-2g|2g|3g)$/.test(connection?.effectiveType ?? "");
        for (const preview of previews) {
            const { video } = preview;
            const automatic = preview.posterPainted && !reduced.matches && !slowConnection;
            if (blocked || !preview.inView || !(preview.intent ?? automatic)) {
                if (!video.paused)
                    video.pause();
            }
            else if (video.paused) {
                if (!video.hasAttribute("src"))
                    video.src = preview.source;
                void video.play().catch((error) => {
                    if (error instanceof DOMException && error.name === "AbortError")
                        return;
                    preview.intent = false;
                    paintControl(preview);
                });
            }
            paintControl(preview);
        }
    }
    function waitForCover(preview) {
        if (!preview.inView || preview.waitingForPoster)
            return;
        preview.waitingForPoster = true;
        const source = preview.source;
        void preview.poster.decode().catch(() => { }).then(() => requestAnimationFrame(() => requestAnimationFrame(() => {
            if (preview.source !== source)
                return;
            preview.posterPainted = true;
            sync();
        })));
    }
    const observer = new IntersectionObserver((entries) => {
        for (const { target, intersectionRatio } of entries) {
            const preview = previews.find(({ video }) => video === target);
            if (!preview)
                continue;
            preview.inView = intersectionRatio >= .28;
            waitForCover(preview);
        }
        sync();
    }, { threshold: .28 });
    for (const preview of previews) {
        const { video, toggle, container } = preview;
        if (container.classList.contains("cinema"))
            mountReel(container, video, (source, poster) => {
                video.pause();
                video.removeAttribute("src");
                video.load();
                container.removeAttribute("data-loop-ready");
                video.dataset.loopSrc = preview.source = source;
                preview.waitingForPoster = preview.posterPainted = false;
                preview.poster.src = poster;
                waitForCover(preview);
                paintControl(preview);
            });
        toggle.hidden = false;
        toggle.addEventListener("click", () => { preview.intent = video.paused; sync(); });
        video.addEventListener("playing", () => { container.setAttribute("data-loop-ready", ""); paintControl(preview); });
        video.addEventListener("pause", () => paintControl(preview));
        video.addEventListener("error", () => {
            preview.intent = false;
            container.removeAttribute("data-loop-ready");
            video.removeAttribute("src");
            video.load();
            paintControl(preview);
        });
    }
    const overlay = new MutationObserver(sync);
    function observe() {
        pageVisible = true;
        for (const preview of previews)
            observer.observe(preview.video);
        for (const dialog of dialogs)
            overlay.observe(dialog, { attributes: true, attributeFilter: ["open"] });
        sync();
    }
    for (const video of foreground) {
        video.addEventListener("play", sync);
        video.addEventListener("pause", sync);
        video.addEventListener("emptied", sync);
    }
    for (const dialog of dialogs)
        dialog.addEventListener("close", sync);
    reduced.addEventListener("change", sync);
    connection?.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pagehide", () => {
        pageVisible = false;
        previews.forEach((preview) => { preview.inView = false; });
        observer.disconnect();
        overlay.disconnect();
        sync();
    });
    window.addEventListener("pageshow", observe);
    observe();
}
