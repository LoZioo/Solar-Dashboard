/*
 * The settings opened by the gear: tabs of choices, applied when possible at
 * once and otherwise by reloading the page when the window is closed.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var byId = dashboard.byId;
	var preferences = dashboard.preferences;
	var TABS = ["look", "motion", "connection", "info"];
	// Choices that need the page to start again.
	var RELOAD = ["animations", "mascot", "decorations", "weather", "poll"];

	var tab = TABS[0];
	var reloadNeeded = false;

	function text(key) {
		return dashboard.text(key);
	}

	function escape(value) {
		return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
	}

	function button(action, value, label, selected) {
		return '<button type="button" class="settings-choice' + (selected ? " selected" : "") + '" data-action="' +
			action + '" data-value="' + value + '">' + escape(label) + "</button>";
	}

	function row(label, content) {
		return '<div class="settings-row"><span class="settings-label">' + escape(label) +
			'</span><span class="settings-control">' + content + "</span></div>";
	}

	// One button for each choice of a preference. The labels follow the order of the
	// choices; reversed puts "more" on the right when the choices go the other way.
	function choices(key, labels, reversed) {
		var buttons = preferences.choices[key].map(function (value, index) {
			return button(key, value, labels[index], preferences.get(key) === value);
		});

		return (reversed ? buttons.reverse() : buttons).join("");
	}

	function switchRow(key) {
		return row(text(key), choices(key, [text("yes"), text("no")], true));
	}

	// A value with its name above it.
	function fact(label, value) {
		return '<div class="settings-fact"><span>' + escape(label) + "</span><strong>" + escape(value) + "</strong></div>";
	}

	function link(address) {
		return '<a class="settings-link" href="https://' + address + '" target="_blank">' + address + "</a>";
	}

	var CONTENT = {
		look: function () {
			var theme = preferences.get("theme");

			return row(text("language"), button("language", "it", "Italiano", dashboard.language() === "it") +
					button("language", "en", "English", dashboard.language() === "en")) +
				row(text("theme"), button("step", "-1", "\u2039") + '<span class="settings-value">' +
					escape(text("themes")[preferences.choices.theme.indexOf(theme)]) + "</span>" + button("step", "1", "\u203a")) +
				row(text("vehicle"), choices("vehicle", [text("random"), text("car"), text("moto")]));
		},
		motion: function () {
			return row(text("animations"), choices("animations", [text("all"), text("reduced"), text("none")], true)) +
				switchRow("mascot") + switchRow("decorations") + switchRow("weather");
		},
		connection: function () {
			return row(text("poll"), choices("poll", ["5 s", "10 s", "30 s", "60 s"])) +
				row("Token", button("token", "delete", text("remove")) + button("token", "change", text("change")));
		},
		info: function () {
			var updated = new Date(document.lastModified);
			var day = dashboard.twoDigits(updated.getDate()) + "/" + dashboard.twoDigits(updated.getMonth() + 1) + "/" +
				updated.getFullYear() + " " + dashboard.twoDigits(updated.getHours()) + ":" + dashboard.twoDigits(updated.getMinutes());

			return '<div class="settings-clawd"></div>' +
				'<p class="settings-author">' + escape(text("madeBy")) + " Davide Scalisi (LoZioo)</p>" +
				"<p>" + link("github.com/LoZioo") + link("github.com/LoZioo/Solar-Retro-Cottage") + "</p>" +
				'<div class="settings-facts">' + fact(text("lastReading"), dashboard.lastReading() || dashboard.MISSING) +
				fact(text("pageDate"), day) + "</div>" +
				'<p class="settings-notice">' + escape(text("unofficial")) + "</p>";
		}
	};

	function draw() {
		byId("settings-tabs").innerHTML = TABS.map(function (name) {
			return button("tab", name, text("tabs")[TABS.indexOf(name)], name === tab);
		}).join("");
		byId("settings-body").className = "settings-body settings-" + tab;
		byId("settings-body").innerHTML = CONTENT[tab]();
		byId("settings-note").style.display = reloadNeeded ? "block" : "none";
	}

	function choose(key, value) {
		if (preferences.get(key) !== value) {
			preferences.set(key, value);
			reloadNeeded = reloadNeeded || RELOAD.indexOf(key) >= 0;
		}
	}

	var ACTIONS = {
		tab: function (value) {
			tab = value;
		},
		language: function (value) {
			dashboard.setLanguage(value);
			dashboard.translate();
		},
		step: function (value) {
			var themes = preferences.choices.theme;
			var next = themes[(themes.indexOf(preferences.get("theme")) + Number(value) + themes.length) % themes.length];

			preferences.set("theme", next);
			dashboard.setFixedTheme(next);
		},
		token: function (value) {
			var typed = "";

			if (value === "delete") {
				if (!window.confirm(text("confirmToken"))) {
					return;
				}
			} else {
				typed = (window.prompt(text("askToken")) || "").replace(/\s+/g, "");
				if (!typed) {
					return;
				}
			}

			dashboard.saveToken(typed);
			reloadNeeded = true;
		}
	};

	function close() {
		byId("settings").className = "settings";

		if (reloadNeeded) {
			window.location.reload(true);
		}
	}

	byId("settings-button").addEventListener("click", function () {
		tab = TABS[0];
		draw();
		byId("settings").className = "settings open";
	}, false);

	// Touches on the settings stay there: the scene behind must not answer.
	byId("settings").addEventListener("click", function (event) {
		var target = event.target;
		var action = target.getAttribute("data-action");

		event.stopPropagation();

		if (target === this || target === byId("settings-close")) {
			close();
			return;
		}

		if (action) {
			if (ACTIONS[action]) {
				ACTIONS[action](target.getAttribute("data-value"));
			} else {
				choose(action, target.getAttribute("data-value"));
			}
			draw();
		}
	}, false);
}());
