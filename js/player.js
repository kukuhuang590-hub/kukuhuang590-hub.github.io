const rejectedHevc = new Set();
function playbackSource(video, avc, hevc) {
    if (!hevc || rejectedHevc.has(hevc))
        return avc;
    // Some browsers need the complete profile from the MP4 hvcC box to recognize HEVC.
    const level = hevc.endsWith("/handwarmer-hevc.mp4") ? 123 : 120;
    const supported = video.canPlayType(`video/mp4; codecs="hvc1.1.6.L${level}.90"`) || video.canPlayType('video/mp4; codecs="hvc1"');
    return supported ? hevc : avc;
}
export function bindDialog(dialog, onClose) {
    dialog.querySelector("[data-close]")?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog)
        dialog.close(); });
    dialog.addEventListener("keydown", (event) => {
        if (event.key !== "Tab")
            return;
        const focusable = Array.from(dialog.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]),video[controls],[tabindex="0"]'))
            .filter((element) => element.getClientRects().length > 0);
        const first = focusable[0];
        const last = focusable.at(-1);
        if (!first || !last)
            return;
        if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
        }
        if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
    dialog.addEventListener("close", () => onClose?.());
}
export function wirePlayer(beforeOpen) {
    const dialog = document.querySelector("#film-dialog");
    const catalog = document.querySelector("#film-catalog");
    if (!dialog || !catalog || typeof dialog.showModal !== "function")
        return;
    const video = dialog.querySelector("video");
    const title = dialog.querySelector("#playing-title");
    const category = dialog.querySelector("[data-playing-category]");
    const description = dialog.querySelector("[data-playing-description]");
    const status = dialog.querySelector("[data-video-status]");
    const retry = dialog.querySelector("[data-retry]");
    const choices = Array.from(dialog.querySelectorAll("[data-quality]"));
    if (!video || !title || !category || !description || !status || !retry)
        return;
    const records = JSON.parse(catalog.textContent ?? "[]");
    const films = new Map(records.map((film) => [film.id, film]));
    let selected;
    let trigger = null;
    let quality = "hd";
    let seek = null;
    let request = 0;
    let playOnLoad = true;
    const load = (next, time, play) => {
        if (!selected)
            return;
        const current = ++request;
        quality = next;
        seek = Number.isFinite(time) ? Math.max(0, time) : 0;
        playOnLoad = play;
        status.textContent = "正在载入影片…";
        retry.hidden = true;
        choices.forEach((item) => item.setAttribute("aria-pressed", String(item.dataset.quality === quality)));
        video.preload = play ? "auto" : "metadata";
        video.src = next === "original" ? selected.original : playbackSource(video, selected.avc, selected.hevc);
        if (play)
            void video.play().catch((error) => {
                if (request !== current || !dialog.open || video.error || (error instanceof DOMException && error.name === "AbortError"))
                    return;
                status.textContent = "点击播放器开始";
            });
    };
    video.addEventListener("loadedmetadata", () => {
        if (seek === null)
            return;
        const target = Math.min(seek, Math.max(0, video.duration - .1));
        if (Math.abs(video.currentTime - target) > .02)
            video.currentTime = target;
        else
            seek = null;
    });
    video.addEventListener("seeked", () => { seek = null; });
    video.addEventListener("waiting", () => { if (selected)
        status.textContent = "正在缓冲…"; });
    for (const event of ["canplay", "playing", "seeked"]) {
        video.addEventListener(event, () => { if (selected && !video.error)
            status.textContent = ""; });
    }
    video.addEventListener("error", () => {
        if (!selected)
            return;
        if (quality === "hd" && selected.hevc && video.getAttribute("src") === selected.hevc) {
            rejectedHevc.add(selected.hevc);
            load("hd", seek ?? video.currentTime, playOnLoad && !document.hidden);
            return;
        }
        status.textContent = "视频加载失败。";
        retry.hidden = false;
    });
    retry.addEventListener("click", () => load(quality, seek ?? video.currentTime, true));
    for (const choice of choices) {
        choice.addEventListener("click", () => {
            const next = choice.dataset.quality;
            if ((next === "hd" || next === "original") && quality !== next)
                load(next, seek ?? video.currentTime, !video.paused || Boolean(video.error));
        });
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden && dialog.open)
        video.pause(); });
    bindDialog(dialog, () => {
        ++request;
        selected = undefined;
        video.pause();
        video.removeAttribute("src");
        video.removeAttribute("poster");
        video.preload = "none";
        video.load();
        trigger?.focus({ preventScroll: true });
        trigger = null;
    });
    document.addEventListener("click", (event) => {
        if (!(event.target instanceof Element) || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
            return;
        const opener = event.target.closest("a[data-film]");
        const film = opener && films.get(opener.dataset.film ?? "");
        if (!opener || !film)
            return;
        event.preventDefault();
        beforeOpen();
        selected = film;
        trigger = opener;
        title.textContent = film.title;
        category.textContent = film.category;
        description.textContent = film.description;
        choices.forEach((choice) => { choice.hidden = film.avc === film.original; });
        video.poster = film.poster;
        dialog.showModal();
        dialog.querySelector("[data-close]")?.focus({ preventScroll: true });
        load("hd", Number(opener.dataset.start ?? 0), true);
    });
}
export function wireDevices() {
    const frames = document.querySelectorAll(".screen-device");
    if (!frames.length)
        return () => { };
    let active;
    function release(restoreFocus = false) {
        const device = active;
        if (!device)
            return;
        active = undefined;
        device.resumeAt = 0;
        device.video.pause();
        device.video.removeAttribute("src");
        device.video.removeAttribute("poster");
        device.video.preload = "none";
        device.video.load();
        device.video.hidden = true;
        device.cover.hidden = false;
        device.stop.hidden = true;
        device.status.textContent = "";
        device.frame.removeAttribute("data-playing");
        if (restoreFocus)
            device.cover.focus({ preventScroll: true });
    }
    const visibility = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (active?.frame === entry.target && entry.intersectionRatio < .15)
                active.video.pause();
        }
    }, { threshold: .15 });
    function playDevice(device, source, play = true) {
        const { video, status } = device;
        status.textContent = "正在载入影片…";
        video.preload = play ? "auto" : "metadata";
        video.src = source;
        if (play)
            void video.play().catch((error) => {
                if (active === device && video.getAttribute("src") === source && !video.error
                    && !(error instanceof DOMException && error.name === "AbortError"))
                    status.textContent = "点击播放器开始";
            });
    }
    for (const frame of frames) {
        const video = frame.querySelector("video");
        const cover = frame.querySelector("[data-device-play]");
        const stop = frame.querySelector("[data-device-stop]");
        const status = frame.querySelector("[data-device-status]");
        if (!video || !cover || !stop || !status)
            continue;
        const device = { frame, video, cover, stop, status, resumeAt: 0 };
        visibility.observe(frame);
        cover.addEventListener("click", (event) => {
            if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey)
                return;
            event.preventDefault();
            release();
            active = device;
            frame.setAttribute("data-playing", "");
            const image = cover.querySelector("img");
            if (image)
                video.poster = image.currentSrc || image.src;
            video.hidden = false;
            cover.hidden = true;
            stop.hidden = false;
            playDevice(device, playbackSource(video, cover.href, cover.dataset.hevc));
            video.focus({ preventScroll: true });
        });
        video.addEventListener("loadedmetadata", () => {
            if (active === device && device.resumeAt > 0)
                video.currentTime = Math.min(device.resumeAt, video.duration);
            device.resumeAt = 0;
        });
        for (const event of ["canplay", "playing"]) {
            video.addEventListener(event, () => { if (active === device)
                status.textContent = ""; });
        }
        video.addEventListener("error", () => {
            if (active !== device)
                return;
            if (cover.dataset.hevc && video.getAttribute("src") === cover.dataset.hevc) {
                rejectedHevc.add(cover.dataset.hevc);
                device.resumeAt = video.currentTime;
                playDevice(device, cover.href, !document.hidden);
                return;
            }
            release(true);
            status.textContent = "载入失败，点按画面重试";
        });
        stop.addEventListener("click", () => { if (active === device)
            release(true); });
    }
    document.addEventListener("visibilitychange", () => { if (document.hidden)
        active?.video.pause(); });
    return () => release();
}
