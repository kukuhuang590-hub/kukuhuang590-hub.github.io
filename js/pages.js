import { motionAllowed, trackInteraction } from "./motion.js?v=03cbe208d0";
import { bindDialog } from "./player.js?v=03cbe208d0";
import { animateSpring } from "./spring.js?v=03cbe208d0";
export function wireFilters() {
    const toolbar = document.querySelector("[data-filters]");
    const status = toolbar?.querySelector("[data-filter-count]");
    if (!toolbar || !status)
        return;
    const label = status;
    const buttons = Array.from(toolbar.querySelectorAll("[data-category-filter]"));
    const tiles = Array.from(document.querySelectorAll("[data-project-list] .filter-tile"));
    const categories = new Set(buttons.map((button) => button.dataset.categoryFilter));
    let movement = [];
    let selectedCategory;
    function apply(category, animate = false) {
        const selected = categories.has(category) ? category : "all";
        if (selectedCategory === selected)
            return;
        selectedCategory = selected;
        const before = new Map();
        const withMotion = animate && motionAllowed();
        if (withMotion)
            for (const tile of tiles) {
                if (!tile.hidden)
                    before.set(tile, tile.getBoundingClientRect());
            }
        movement.forEach((animation) => animation.cancel());
        movement = [];
        for (const tile of tiles) {
            tile.hidden = selected !== "all" && tile.dataset.category !== selected;
        }
        const visible = tiles.filter((tile) => !tile.hidden);
        buttons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.categoryFilter === selected)));
        label.textContent = `${visible.length} 部作品`;
        if (!withMotion)
            return;
        const changes = visible.map((tile) => {
            const previous = before.get(tile);
            const next = tile.getBoundingClientRect();
            return { tile, x: previous ? previous.left - next.left : 0, y: previous ? previous.top - next.top : 12, appearing: !previous };
        });
        for (const { tile, x, y, appearing } of changes) {
            if (!appearing && Math.abs(x) < .5 && Math.abs(y) < .5)
                continue;
            movement.push(trackInteraction(animateSpring(tile, "press", (weight) => ({
                transform: `translate(${x * (1 - weight)}px, ${y * (1 - weight)}px)`, opacity: appearing ? .3 + .7 * weight : 1,
            }), "filter-reorder")));
        }
    }
    const readCategory = () => apply(new URL(location.href).searchParams.get("cat") ?? "all");
    for (const button of buttons)
        button.addEventListener("click", () => {
            const category = button.dataset.categoryFilter ?? "all";
            const url = new URL(location.href);
            if (category === "all")
                url.searchParams.delete("cat");
            else
                url.searchParams.set("cat", category);
            history.replaceState(history.state, "", url);
            apply(category, true);
        });
    window.addEventListener("popstate", readCategory);
    readCategory();
    toolbar.hidden = false;
}
export function wireGallery() {
    const dialog = document.querySelector("#frame-gallery");
    const image = dialog?.querySelector("img");
    const caption = dialog?.querySelector("[data-gallery-caption]");
    const frames = Array.from(document.querySelectorAll("[data-gallery-frame]"));
    if (!dialog || !image || !caption || !frames.length || typeof dialog.showModal !== "function")
        return;
    let index = 0;
    let trigger;
    let entrance;
    function show(frameIndex) {
        index = (frameIndex + frames.length) % frames.length;
        const frame = frames[index];
        const label = frame.querySelector("img")?.alt ?? "";
        if (image) {
            image.src = frame.href;
            image.alt = label;
            entrance?.cancel();
            if (motionAllowed())
                entrance = trackInteraction(animateSpring(image, "press", (weight) => ({
                    opacity: .35 + .65 * weight, transform: `scale(${.97 + .03 * weight})`,
                }), "gallery-frame"));
        }
        if (caption)
            caption.textContent = `${index + 1} / ${frames.length} · ${label}`;
    }
    frames.forEach((frame, frameIndex) => frame.addEventListener("click", (event) => {
        if (event.button !== 0 || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
            return;
        event.preventDefault();
        trigger = frame;
        dialog.showModal();
        show(frameIndex);
    }));
    dialog.querySelector("[data-gallery-prev]")?.addEventListener("click", () => show(index - 1));
    dialog.querySelector("[data-gallery-next]")?.addEventListener("click", () => show(index + 1));
    dialog.addEventListener("keydown", (event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            show(index + (event.key === "ArrowLeft" ? -1 : 1));
        }
    });
    bindDialog(dialog, () => {
        entrance?.cancel();
        image.removeAttribute("src");
        trigger?.focus({ preventScroll: true });
        trigger = undefined;
    });
}
export function wireShotBreakdown() {
    const dialog = document.querySelector("#shot-dialog");
    const title = dialog?.querySelector("#shot-dialog-title");
    const count = dialog?.querySelector("#shot-dialog-count");
    const content = dialog?.querySelector("[data-shot-dialog-scroll]");
    if (!dialog || !title || !count || !content || typeof dialog.showModal !== "function")
        return;
    let trigger;
    for (const link of document.querySelectorAll("[data-shot-open]")) {
        const template = document.getElementById(link.dataset.shotOpen ?? "");
        if (!(template instanceof HTMLTemplateElement))
            continue;
        link.setAttribute("aria-haspopup", "dialog");
        link.setAttribute("aria-controls", dialog.id);
        link.addEventListener("click", (event) => {
            if (event.defaultPrevented || event.button !== 0 || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey)
                return;
            event.preventDefault();
            trigger = link;
            title.textContent = template.dataset.title ?? "逐镜讲解";
            count.textContent = `逐镜讲解 · ${template.dataset.count} 段镜头`;
            content.replaceChildren(template.content.cloneNode(true));
            dialog.showModal();
            content.scrollTop = 0;
        });
    }
    bindDialog(dialog, () => {
        if (dialog.open)
            return;
        content.replaceChildren();
        const focus = document.activeElement;
        if (focus === document.body || dialog.contains(focus))
            trigger?.focus({ preventScroll: true });
        trigger = undefined;
    });
}
function wireWeChatCopy() {
    const copy = document.querySelector("[data-copy]");
    const status = document.querySelector("#copy-status");
    const label = copy?.querySelector("[data-copy-label]");
    const code = document.querySelector("[data-wechat-id]");
    const id = code?.textContent?.trim();
    if (!copy || !status || !label || !code || !id)
        return;
    let timeout = 0;
    let attempt = 0;
    let feedback;
    const reset = () => {
        copy.removeAttribute("data-copied");
        label.textContent = "复制";
        status.removeAttribute("data-manual");
        status.textContent = "";
    };
    copy.hidden = false;
    copy.addEventListener("click", async () => {
        const current = ++attempt;
        window.clearTimeout(timeout);
        feedback?.cancel();
        try {
            await navigator.clipboard.writeText(id);
            if (current !== attempt)
                return;
            copy.setAttribute("data-copied", "");
            label.textContent = "已复制";
            status.removeAttribute("data-manual");
            status.textContent = "微信号已复制";
            if (motionAllowed())
                feedback = animateSpring(copy, "press", (weight) => ({ transform: `scale(${.96 + weight * .04})` }), "copy-feedback");
            timeout = window.setTimeout(reset, 1500);
        }
        catch {
            if (current !== attempt)
                return;
            reset();
            const selection = window.getSelection();
            if (selection) {
                const range = document.createRange();
                range.selectNodeContents(code);
                selection.removeAllRanges();
                selection.addRange(range);
            }
            status.setAttribute("data-manual", "");
            status.textContent = selection?.toString() === id ? "微信号已选中，可手动复制。" : "请手动选择微信号复制。";
        }
    });
}
export function wireContact() {
    wireWeChatCopy();
    const form = document.querySelector("[data-brief]");
    const draftStatus = form?.querySelector("[data-brief-status]");
    const submit = form?.querySelector('button[type="submit"]');
    const submitLabel = submit?.querySelector("[data-submit-label]");
    const projectType = form?.querySelector('select[name="type"]');
    if (!form || !draftStatus || !submit || !submitLabel || !projectType)
        return;
    const submitText = submitLabel.textContent;
    const address = form.dataset.email;
    const params = new URLSearchParams(location.search);
    const type = params.get("type");
    if (type && Array.from(projectType.options).some((option) => option.value === type))
        projectType.value = type;
    const titles = JSON.parse(form.dataset.projectTitles ?? "{}");
    const id = params.get("ref") ?? "";
    const context = Object.hasOwn(titles, id) ? `参考案例 · ${titles[id]}` : "";
    const reference = form.querySelector("[data-brief-ref]");
    if (reference && context) {
        reference.textContent = context;
        reference.hidden = false;
    }
    const messages = { name: "请填写称呼。", email: "请填写有效的邮箱地址。", message: "请简单描述项目需求。" };
    const required = Array.from(form.querySelectorAll("[required]"));
    function validate(field) {
        const valid = Boolean(field.value.trim()) && field.validity.valid;
        const error = document.getElementById(`${field.name}-error`);
        field.toggleAttribute("aria-invalid", !valid);
        if (!valid)
            field.setAttribute("aria-invalid", "true");
        if (error) {
            error.textContent = valid ? "" : messages[field.name];
            error.hidden = valid;
        }
        return valid;
    }
    form.noValidate = true;
    form.hidden = false;
    form.addEventListener("input", (event) => {
        const field = event.target;
        if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.hasAttribute("aria-invalid"))
            validate(field);
        if (!submit.disabled) {
            draftStatus.removeAttribute("data-error");
            draftStatus.replaceChildren();
        }
    });
    form.addEventListener("submit", (event) => {
        event.preventDefault();
        if (submit.disabled)
            return;
        draftStatus.removeAttribute("data-error");
        const invalid = required.filter((field) => !validate(field));
        if (invalid.length) {
            draftStatus.replaceChildren();
            invalid[0].focus();
            return;
        }
        const fields = new FormData(form);
        const get = (key) => String(fields.get(key) ?? "").trim();
        const selectedType = projectType.selectedOptions[0].textContent ?? "待沟通";
        const details = [`称呼 ${get("name")}`, `回复邮箱 ${get("email")}`, `项目方向 ${selectedType}`];
        if (context)
            details.push(context);
        if (get("timeline"))
            details.push(`希望交付 ${get("timeline")}`);
        if (get("budget"))
            details.push(`预算 ${get("budget")}`);
        const query = new URLSearchParams({ subject: `项目沟通 · ${selectedType}`, body: [...details, "", get("message")].join("\r\n") });
        submit.disabled = true;
        submitLabel.textContent = "正在生成…";
        form.setAttribute("aria-busy", "true");
        draftStatus.textContent = "正在生成草稿…";
        requestAnimationFrame(() => requestAnimationFrame(() => {
            submit.disabled = false;
            submitLabel.textContent = submitText;
            form.removeAttribute("aria-busy");
            if (!address) {
                draftStatus.setAttribute("data-error", "");
                draftStatus.textContent = "无法生成草稿，请通过联系卡片里的邮箱写信。";
                submit.focus({ preventScroll: true });
                return;
            }
            const link = document.createElement("a");
            link.href = `mailto:${address}?${query.toString().replaceAll("+", "%20")}`;
            link.textContent = "打开邮件草稿 ↗";
            draftStatus.replaceChildren("草稿已准备好。", link);
            link.focus({ preventScroll: true });
        }));
    });
}
