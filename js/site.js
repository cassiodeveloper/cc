/* Codes & Consequences — landing page behaviour.
   No dependencies. Everything degrades to a working English page without JS. */
(function () {
	"use strict";

	var STORE_KEY = "cc_lang";
	var dict = (window.CC_I18N || {});
	var nav = document.getElementById("nav");

	function track(name, params) {
		if (typeof window.gtag === "function") {
			window.gtag("event", name, params || {});
		}
	}

	/* ── language ─────────────────────────────────────────── */

	// English is authored inline in the markup, so snapshot it on load and
	// treat it as just another dictionary. Toggling back needs no special case.
	var nodes = Array.prototype.slice.call(document.querySelectorAll("[data-i18n]"));
	var baseline = {};
	nodes.forEach(function (el) {
		baseline[el.getAttribute("data-i18n")] = el.textContent;
	});

	var titleEl = document.querySelector("title");
	var descEl = document.querySelector('meta[name="description"]');
	var ogTitleEl = document.querySelector('meta[property="og:title"]');
	var ogDescEl = document.querySelector('meta[property="og:description"]');
	var baseDoc = {
		title: titleEl ? titleEl.textContent : "",
		desc: descEl ? descEl.getAttribute("content") : ""
	};

	var langButtons = Array.prototype.slice.call(document.querySelectorAll(".lang__btn"));

	function setLang(lang, opts) {
		var table = lang === "en" ? baseline : dict[lang];
		if (!table) return;

		nodes.forEach(function (el) {
			var key = el.getAttribute("data-i18n");
			var val = table[key];
			// Fall back to English for any key the dictionary is missing, so a
			// gap shows real copy rather than an empty element.
			if (val == null) val = baseline[key];
			if (val != null) el.textContent = val;
		});

		var docTitle = lang === "en" ? baseDoc.title : (table["doc.title"] || baseDoc.title);
		var docDesc = lang === "en" ? baseDoc.desc : (table["doc.desc"] || baseDoc.desc);
		if (titleEl) titleEl.textContent = docTitle;
		if (descEl) descEl.setAttribute("content", docDesc);
		if (ogTitleEl) ogTitleEl.setAttribute("content", docTitle);
		if (ogDescEl) ogDescEl.setAttribute("content", docDesc);

		document.documentElement.setAttribute("lang", lang === "pt" ? "pt-BR" : "en");

		langButtons.forEach(function (b) {
			var on = b.getAttribute("data-lang") === lang;
			b.classList.toggle("is-active", on);
			b.setAttribute("aria-pressed", on ? "true" : "false");
		});

		try { localStorage.setItem(STORE_KEY, lang); } catch (e) { /* private mode */ }

		if (!opts || !opts.silent) track("language_switch", { language: lang });
	}

	// English is the primary language: a first-time visitor always lands on it,
	// whatever their browser locale says. Only an explicit choice moves them off
	// it — the ?lang= link (which the sitemap's hreflang points at) or the
	// toggle, whose pick is remembered for return visits.
	function initialLang() {
		var q = new URLSearchParams(window.location.search).get("lang");
		if (q === "pt" || q === "pt-br" || q === "pt-BR") return "pt";
		if (q === "en") return "en";

		var stored = null;
		try { stored = localStorage.getItem(STORE_KEY); } catch (e) { /* ignore */ }
		if (stored === "pt" || stored === "en") return stored;

		return "en";
	}

	langButtons.forEach(function (b) {
		b.addEventListener("click", function () {
			setLang(b.getAttribute("data-lang"));
		});
	});

	var start = initialLang();
	if (start !== "en") setLang(start, { silent: true });

	/* ── nav ──────────────────────────────────────────────── */

	var toggle = document.querySelector(".nav__toggle");
	if (toggle) {
		toggle.addEventListener("click", function () {
			var open = nav.classList.toggle("is-open");
			toggle.setAttribute("aria-expanded", open ? "true" : "false");
		});
	}

	// Close the mobile drawer once a link is taken.
	document.querySelectorAll(".nav__links a").forEach(function (a) {
		a.addEventListener("click", function () {
			nav.classList.remove("is-open");
			if (toggle) toggle.setAttribute("aria-expanded", "false");
		});
	});

	var onScroll = function () {
		nav.classList.toggle("is-stuck", window.scrollY > 24);
	};
	window.addEventListener("scroll", onScroll, { passive: true });
	onScroll();

	/* ── scrollspy ────────────────────────────────────────── */

	var linkFor = {};
	document.querySelectorAll(".nav__links a").forEach(function (a) {
		var id = a.getAttribute("href").replace("#", "");
		if (id) linkFor[id] = a;
	});

	if ("IntersectionObserver" in window) {
		var spy = new IntersectionObserver(function (entries) {
			entries.forEach(function (e) {
				var a = linkFor[e.target.id];
				if (!a) return;
				if (e.isIntersecting) {
					Object.keys(linkFor).forEach(function (k) {
						linkFor[k].classList.remove("is-current");
					});
					a.classList.add("is-current");
				}
			});
		}, { rootMargin: "-45% 0px -50% 0px" });

		Object.keys(linkFor).forEach(function (id) {
			var el = document.getElementById(id);
			if (el) spy.observe(el);
		});

		/* ── reveal on scroll ─────────────────────────────── */
		var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		if (!reduce) {
			var targets = document.querySelectorAll(
				".sec__head, .sec__intro, .sec__body, .tile, .why li, .dilemmas li, .cta__inner > *, .partner__copy, .rb"
			);
			targets.forEach(function (el) { el.classList.add("reveal"); });

			var rev = new IntersectionObserver(function (entries) {
				entries.forEach(function (e) {
					if (!e.isIntersecting) return;
					// Nudge siblings apart so a grid lands in sequence, not as a slab.
					var sibs = Array.prototype.slice.call(e.target.parentNode.children);
					var i = Math.min(sibs.indexOf(e.target), 7);
					e.target.style.transitionDelay = (i * 60) + "ms";
					e.target.classList.add("is-in");
					rev.unobserve(e.target);
				});
			}, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });

			targets.forEach(function (el) { rev.observe(el); });
		}
	}

	/* ── analytics on CTAs ────────────────────────────────── */

	document.querySelectorAll("[data-cta]").forEach(function (el) {
		el.addEventListener("click", function () {
			var href = el.getAttribute("href") || "";
			track("cta_click", {
				cta_id: el.getAttribute("data-cta"),
				cta_text: (el.textContent || "").trim(),
				language: document.documentElement.getAttribute("lang"),
				is_mailto: href.indexOf("mailto:") === 0
			});
			// Partner interest gets its own event so it can be a GA conversion.
			if (/partner/.test(el.getAttribute("data-cta") || "")) {
				track("cta_partner", {
					cta_id: el.getAttribute("data-cta"),
					language: document.documentElement.getAttribute("lang")
				});
			}
		});
	});

	document.querySelectorAll(".faq summary").forEach(function (s) {
		s.addEventListener("click", function () {
			var d = s.parentNode;
			// Fires before the toggle applies, so invert to log the next state.
			if (!d.open) track("faq_open", { question: (s.textContent || "").trim() });
		});
	});
})();
