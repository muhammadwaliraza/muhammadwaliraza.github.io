const menu = document.querySelector(".menu");
const nav = document.querySelector("nav");
menu.addEventListener("click", () => {
	const open = menu.getAttribute("aria-expanded") !== "true";
	menu.setAttribute("aria-expanded", String(open));
	menu.textContent = open ? "Close ×" : "Menu ☰";
	nav.classList.toggle("open", open);
});
document.addEventListener("keydown", (event) => {
	if (event.key === "Escape" && nav.classList.contains("open")) {
		menu.click();
		menu.focus();
	}
});
for (const figure of document.querySelectorAll(".routing")) {
	const buttons = figure.querySelectorAll("button");
	for (const [index, button] of buttons.entries()) {
		button.addEventListener("click", () => {
			figure.classList.toggle("fast", index === 1);
			for (const b of buttons)
				b.setAttribute("aria-pressed", String(b === button));
			figure.querySelector("output").textContent = index
				? "14.70 km · 15.4 min"
				: "13.31 km · 18.0 min";
		});
	}
}
const copy = document.querySelector("#copy");
copy?.addEventListener("click", async () => {
	const address = document.querySelector('[href^="mailto:"]').textContent;
	try {
		await navigator.clipboard.writeText(address);
		copy.textContent = "Copied ✓";
	} catch {
		copy.textContent = "Select the address to copy";
	}
});
if ("IntersectionObserver" in window) {
	const observer = new IntersectionObserver(
		(entries) => {
			for (const entry of entries)
				if (entry.isIntersecting) {
					entry.target.classList.add("seen");
					observer.unobserve(entry.target);
				}
		},
		{ threshold: 0.16 },
	);
	for (const el of document.querySelectorAll(".diagram,.feature"))
		observer.observe(el);
}
const scanner = document.querySelector(".scanner");
for (const token of document.querySelectorAll(".code button")) {
	token.addEventListener("click", () => {
		for (const b of scanner.querySelectorAll("button"))
			b.setAttribute("aria-pressed", String(b === token));
		scanner.querySelector("output").textContent =
			`Byte ${token.dataset.pos} · ${token.dataset.kind} · ${token.textContent}`;
	});
}

const stage = document.querySelector(".stage");
if (stage) {
	const slides = [...stage.querySelectorAll(".slide")];
	const tools = document.querySelector(".gallery-tools");
	const link = tools.querySelector("a");
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	const canvas = stage.querySelector("canvas");
	const ctx = canvas.getContext("2d");
	const portrait = stage.querySelector(".portrait");
	const size = canvas.width;
	const cyan = getComputedStyle(stage).getPropertyValue("--accent");
	let index = 0;
	let frame;
	let dots;
	let outgoing;

	// Sample the original silhouette once at the dot grid resolution.
	function sample() {
		if (!portrait.naturalWidth) return [];
		const grid = 80;
		ctx.drawImage(portrait, 0, 0, grid, grid);
		const pixels = ctx.getImageData(0, 0, grid, grid).data;
		const points = [];
		for (let i = 0; i < grid * grid; i++) {
			const light = (pixels[i * 4 + 1] * pixels[i * 4 + 3]) / 65025;
			if (light > 0.05)
				points.push({
					x: (i % grid) * 6,
					y: Math.floor(i / grid) * 6,
					r: Math.sqrt(light) * 2.4,
					drift: Math.random() - 0.5,
				});
		}
		return points;
	}
	function stop() {
		cancelAnimationFrame(frame);
		ctx?.clearRect(0, 0, size, size);
		outgoing?.remove();
		stage
			.querySelector(".slide:not([hidden])")
			.getAnimations()
			.forEach((a) => {
				a.cancel();
			});
	}
	function processImage(scan, fromPortrait = true) {
		cancelAnimationFrame(frame);
		if (!ctx || reduced.matches) return;
		if (!dots?.length) dots = sample();
		const start = performance.now();
		function paint(now) {
			const t = Math.min(1, Math.max(0, now - start) / (scan ? 760 : 520));
			ctx.clearRect(0, 0, size, size);
			if (t >= 1) return;
			const wave = t * size;
			const amount = Math.sin(t * Math.PI);
			if (scan && portrait.naturalWidth) {
				// Offset a few horizontal samples immediately behind the scan.
				for (let i = 0; i < 10; i++) {
					const y = wave - i * 3;
					const ratio = portrait.naturalWidth / size;
					ctx.drawImage(
						portrait,
						0,
						y * ratio,
						portrait.naturalWidth,
						3 * ratio,
						Math.sin(i + t * 12) * 4 * amount,
						y,
						size,
						3,
					);
				}
				const line = ctx.createLinearGradient(0, 0, size, 0);
				line.addColorStop(0, "transparent");
				line.addColorStop(0.5, cyan);
				line.addColorStop(1, "transparent");
				ctx.fillStyle = line;
				ctx.fillRect(0, wave, size, 1);
			}
			ctx.fillStyle = cyan;
			ctx.beginPath();
			for (const { x, y, r, drift } of dots) {
				const strength = scan
					? Math.max(0, 1 - Math.abs(y - wave) / 42)
					: amount;
				if (!strength) continue;
				// Spread the portrait grid across the project illustration, above the caption.
				const spread = scan ? 0 : fromPortrait ? t : index ? 1 : 1 - t;
				const dx =
					x +
					(x - size / 2) * 0.45 * spread +
					drift * strength * (scan ? 20 : 135);
				const dy =
					y +
					(size * 0.08 - y * 0.46) * spread +
					Math.sin(x * 0.05 + y) * strength * (scan ? 5 : 34);
				const radius = r * strength;
				ctx.moveTo(dx + radius, dy);
				ctx.arc(dx, dy, radius, 0, Math.PI * 2);
			}
			ctx.fill();
			frame = requestAnimationFrame(paint);
		}
		frame = requestAnimationFrame(paint);
	}
	function show(next) {
		stop();
		const previous = slides[index];
		index = (next + slides.length) % slides.length;
		const current = slides[index];
		previous.hidden = true;
		current.hidden = false;
		const upcoming = slides[index + 1]?.querySelector("img");
		if (upcoming) upcoming.loading = "eager";
		link.href = current.dataset.url;
		tools.hidden = !index;
		const title = current.querySelector("strong")?.textContent || "Portrait";
		stage.setAttribute("aria-label", `${title}. Explore next project`);
		stage.setAttribute(
			"aria-description",
			current.querySelector("img")?.alt || "",
		);
		if (previous === current || reduced.matches) return;
		outgoing = previous.cloneNode(true);
		outgoing.hidden = false;
		outgoing.setAttribute("aria-hidden", "true");
		stage.insertBefore(outgoing, canvas);
		const old = outgoing;
		old.animate([{ opacity: 1 }, { opacity: 0, scale: 1.04 }], {
			duration: 230,
			fill: "forwards",
		}).onfinish = () => old.remove();
		current.animate(
			[
				{ opacity: 0, scale: 0.96 },
				{ opacity: 0, offset: 0.24 },
				{ opacity: 1, scale: 1 },
			],
			{ duration: 520, easing: "ease-out" },
		);
		processImage(false, previous === slides[0]);
	}
	show(0);
	stage.addEventListener("click", (e) => {
		if (e.ctrlKey || e.metaKey) link.click();
		else show(index + 1);
	});
	stage.addEventListener("keydown", (e) => {
		if (e.key === "ArrowRight") show(index + 1);
		else if (e.key === "ArrowLeft") show(index - 1);
		else if (e.key === "Home" || e.key === "Escape") show(0);
		else return;
		e.preventDefault();
	});
	stage.addEventListener("pointerenter", (e) => {
		if (!index && e.pointerType === "mouse" && !outgoing?.isConnected)
			processImage(true);
	});
	stage.addEventListener("pointermove", (e) => {
		if (e.pointerType !== "mouse" || reduced.matches) return;
		const rect = stage.getBoundingClientRect();
		stage.style.setProperty(
			"--ry",
			`${((e.clientX - rect.left) / rect.width - 0.5) * 9}deg`,
		);
		stage.style.setProperty(
			"--rx",
			`${(0.5 - (e.clientY - rect.top) / rect.height) * 7}deg`,
		);
	});
	reduced.addEventListener("change", stop);
}
