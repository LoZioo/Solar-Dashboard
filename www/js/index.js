/*
 * The readings, the clock and the buttons, and the start of the page.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var byId = dashboard.byId;
	var setText = dashboard.setText;
	var setAttribute = dashboard.setAttribute;
	var hasValue = dashboard.hasValue;
	var twoDigits = dashboard.twoDigits;
	var MISSING = dashboard.MISSING;
	var setFlow = dashboard.setFlow;
	var layoutLinks = dashboard.layoutLinks;
	var MIN_FLOW_W = dashboard.MIN_FLOW_W;

	// Charge percentages at which the battery turns yellow and red.
	var BATTERY_LOW = 20;
	var BATTERY_EMPTY = 10;
	// The grid is idle only when it shows 0 W.
	var GRID_MIN_W = 0.5;

	var readings = {};
	var shownMinute = -1;

	function formatPower(watts) {
		return hasValue(watts) ? Math.abs(Math.round(watts)) + " W" : MISSING;
	}

	function describeFlow(watts, positive, negative, minimum) {
		if (!hasValue(watts)) {
			return "noData";
		}

		if (Math.abs(watts) < (minimum || MIN_FLOW_W)) {
			return "idle";
		}

		return watts > 0 ? positive : negative;
	}

	function showState(id, key) {
		var element = byId(id);
		// Badges keep their arrow: the text goes in a child element.
		var label = byId(id + "-text") ? id + "-text" : id;

		setText(label, dashboard.text(key));
		element.className = "state " + key;
	}

	// Class of the battery title, which gives the gauge its colour.
	function batteryClass(percent) {
		var shown = hasValue(percent) ? Math.round(percent) : null;

		if (shown === null || shown > BATTERY_LOW) {
			return "label";
		}

		return shown > BATTERY_EMPTY ? "label battery-low" : "label battery-empty";
	}

	// The arrows beside the pole follow the direction of the grid power.
	function showGridArrows(watts) {
		var way = !hasValue(watts) || Math.abs(watts) < GRID_MIN_W ? "" : watts > 0 ? " import" : " export";

		var arrows = byId("grid-arrows");

		if (arrows.className === "scene grid-arrows" + way) {
			return;
		}

		// New arrows start their animations together. Kept ones would stay out of step
		// after the direction changes, because the middle one keeps the same animation.
		arrows.className = "scene grid-arrows" + way;
		arrows.innerHTML = "<span></span><span></span><span></span>";
	}

	function render() {
		var percent = readings.batteryPercent;

		setText("solar-value", formatPower(readings.solarW));
		setText("load-value", formatPower(readings.loadW));
		setText("grid-value", formatPower(readings.gridW));
		setText("battery-value", formatPower(readings.batteryW));

		showState("grid-state", describeFlow(readings.gridW, "importing", "exporting", GRID_MIN_W));
		showState("battery-state", describeFlow(readings.batteryW, "discharging", "charging"));

		setText("battery-level", hasValue(percent) ? Math.round(percent) : MISSING);
		setAttribute(byId("battery-label"), "class", batteryClass(percent));
		byId("battery-fill").style.width = (hasValue(percent) ? Math.max(0, Math.min(100, percent)) : 0) + "%";
		// A nearly full fill reaches the rounded right side too.
		byId("battery-fill").style.borderRadius = percent >= 95 ? "5px" : "5px 0 0 5px";

		setFlow("solar-flow", readings.solarW);
		setFlow("load-flow", readings.loadW, readings.solarW < readings.loadW);
		// The grid path goes from the inverter to the pole, which is exporting.
		setFlow("grid-flow", -readings.gridW, readings.gridW > 0, GRID_MIN_W);
		setFlow("battery-flow", readings.batteryW, readings.batteryW > 0);
		showGridArrows(readings.gridW);
		layoutLinks();
	}

	function showClock() {
		var now = new Date();
		var time = twoDigits(now.getHours()) + ":" + twoDigits(now.getMinutes());
		var date = dashboard.text("days")[now.getDay()] + " " + now.getDate() + " " + dashboard.text("months")[now.getMonth()];

		setText("clock-time", time);
		setText("clock-date", date);
	}

	// Clock, theme and weather icon can only change when the minute does.
	function tick() {
		var minute = new Date().getMinutes();

		if (minute !== shownMinute) {
			shownMinute = minute;
			showClock();
			dashboard.applyTheme();
			dashboard.showWeather();
		}
	}

	function translate() {
		var language = dashboard.language();
		var elements = document.querySelectorAll("[data-text]");
		var i;

		for (i = 0; i < elements.length; i++) {
			elements[i].textContent = dashboard.text(elements[i].getAttribute("data-text"));
		}

		// The flag shows the current language; the label names the one it switches to.
		byId("language-flag").src = language === "it" ? "images/flags/it.svg" : "images/flags/gb.svg";
		byId("language-button").setAttribute("aria-label", language === "it" ? "English" : "Italiano");

		byId("navbar-button").setAttribute("aria-label", dashboard.text("systemBar"));
		byId("refresh-button").setAttribute("aria-label", dashboard.text("refresh"));
		byId("settings-button").setAttribute("aria-label", dashboard.text("settings"));
		byId("settings-close").setAttribute("aria-label", dashboard.text("close"));
		document.documentElement.lang = language;
		showClock();
		render();
		dashboard.showStatus();
	}

	dashboard.translate = translate;

	byId("language-button").addEventListener("click", function () {
		dashboard.switchLanguage();
		translate();
	}, false);

	// The browser cannot control the system bar: tools/navbar-hider/navbar-hider.sh reads this
	// message on the tablet and hides or shows the bar.
	byId("navbar-button").addEventListener("click", function () {
		console.log("NAVBAR_HIDE");
	}, false);

	byId("previous-theme").addEventListener("click", function () {
		dashboard.changeTheme(-1);
	}, false);

	byId("next-theme").addEventListener("click", function () {
		dashboard.changeTheme(1);
	}, false);

	byId("refresh-button").addEventListener("click", function () {
		window.location.reload(true);
	}, false);

	tick();
	translate();
	// The page height changes when the system bar is shown or hidden.
	window.addEventListener("resize", dashboard.layoutLinks, false);

	window.setInterval(tick, 1000);
	// The images of the theme, requested above, are loaded by now.
	window.addEventListener("load", function () {
		document.documentElement.className = "";

		// Ask for the token after the page is on screen.
		window.setTimeout(function () {
			dashboard.connect(function (latest) {
				readings = latest;
				render();
				dashboard.setWeather(readings.weather);
			});
		}, 500);
	}, false);
}());
