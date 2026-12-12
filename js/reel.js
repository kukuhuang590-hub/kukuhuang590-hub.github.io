export function mountReel(root, video, change) {
    const takes = Array.from(root.querySelectorAll("[data-take]"));
    const play = root.querySelector(".reel-play");
    const label = play?.querySelector("span");
    const position = root.querySelector("[data-sequence]");
    const length = root.querySelector("[data-length]");
    const now = root.querySelector("[data-now]");
    if (!takes.length || !play || !label || !length || !position || !now)
        return;
    let selected = 0;
    const select = (index) => {
        const next = (index + takes.length) % takes.length;
        if (next === selected)
            return;
        const take = takes[next];
        const data = take.dataset;
        if (!data.take || !data.loop || !data.label || !data.duration || !data.poster)
            return;
        takes[selected].removeAttribute("aria-current");
        takes[selected].style.removeProperty("--elapsed");
        selected = next;
        take.setAttribute("aria-current", "true");
        play.href = take.href;
        play.dataset.film = data.take;
        label.textContent = selected ? "播放成片" : "播放短片";
        play.setAttribute("aria-label", `播放 ${data.label}`);
        position.textContent = String(next + 1).padStart(2, "0");
        length.textContent = data.duration;
        now.textContent = data.label;
        change(data.loop, data.poster);
    };
    for (const [i, take] of takes.entries()) {
        take.addEventListener("click", (event) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
                return;
            event.preventDefault();
            select(i);
        });
        take.addEventListener("keydown", (event) => {
            if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(event.key))
                return;
            event.preventDefault();
            const target = event.key === "Home" ? 0 : event.key === "End" ? takes.length - 1 : i + (event.key === "ArrowRight" ? 1 : -1);
            select(target);
            takes[selected].focus({ preventScroll: true });
        });
    }
    let start;
    root.addEventListener("touchstart", (event) => {
        start = event.touches.length === 1 ? event.touches[0] : undefined;
    }, { passive: true });
    root.addEventListener("touchend", (event) => {
        if (!start || event.touches.length)
            return;
        const end = event.changedTouches[0];
        const distance = start.clientX - end.clientX;
        if (Math.abs(distance) > Math.max(42, Math.abs(start.clientY - end.clientY) * 1.6))
            select(selected + Math.sign(distance));
        start = undefined;
    }, { passive: true });
    video.addEventListener("timeupdate", () => {
        const fill = video.duration > 0 ? video.currentTime / video.duration : 1;
        takes[selected].style.setProperty("--elapsed", String(fill));
    });
}
