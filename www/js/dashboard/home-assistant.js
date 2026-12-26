/*
 * Readings from the REST API of Home Assistant, with the token and the
 * connection status.
 */

(function () {
	"use strict";

	var dashboard = window.Dashboard;

	if (!dashboard) {
		return;
	}

	var config = dashboard.config;
	var entities = dashboard.entities;
	var byId = dashboard.byId;
	var setText = dashboard.setText;
	var twoDigits = dashboard.twoDigits;

	// The token is typed once on each device and kept by its browser, never in a file.
	var TOKEN_KEY = "ha-token";
	var POLL_INTERVAL_MS = Number(dashboard.preferences.get("poll")) * 1000;
	var REQUEST_TIMEOUT_MS = 10000;

	var token = "";
	// "" while all is well, otherwise the key of the text to show.
	var problem = "";
	var lastReading = "";

	// Called with each new set of readings.
	var receive = null;

	function showStatus() {
		var text = problem ? dashboard.text(problem) : "";

		if (problem && lastReading) {
			text += " \u00b7 " + dashboard.text("lastData") + " " + lastReading;
		}

		setText("status-text", text);
		byId("status").style.display = problem ? "block" : "none";
	}

	function readToken() {
		try {
			return window.localStorage.getItem(TOKEN_KEY) || "";
		} catch (error) {
			return "";
		}
	}

	function saveToken(value) {
		try {
			window.localStorage.setItem(TOKEN_KEY, value);
		} catch (error) {
			// The token lasts until the page is reloaded.
		}
	}

	function askToken(message) {
		token = (window.prompt(message) || "").replace(/\s+/g, "");
		saveToken(token);
		return token !== "";
	}

	// Read one address of the Home Assistant REST API. status is 0 without an answer.
	function request(path, done) {
		var xhr = new XMLHttpRequest();
		var finished = false;
		var timer;

		function finish(status, data) {
			if (!finished) {
				finished = true;
				window.clearTimeout(timer);
				done(status, data);
			}
		}

		timer = window.setTimeout(function () {
			finish(0, null);
			xhr.abort();
		}, REQUEST_TIMEOUT_MS);

		xhr.onreadystatechange = function () {
			var data = null;

			if (xhr.readyState !== 4) {
				return;
			}

			try {
				data = JSON.parse(xhr.responseText);
			} catch (error) {
				data = null;
			}

			finish(xhr.status, data);
		};

		try {
			xhr.open("GET", (config.url || "").replace(/\/+$/, "") + path, true);
			xhr.setRequestHeader("Authorization", "Bearer " + token);
			xhr.send();
		} catch (error) {
			// A wrong address or a token with characters that a header cannot hold.
			finish(0, null);
		}
	}

	// Watts of an entity, or null when it has no reading.
	function watts(state) {
		var value = state ? parseFloat(state.state) : NaN;
		var unit = state && state.attributes ? state.attributes.unit_of_measurement : "";

		if (!isFinite(value)) {
			return null;
		}

		return unit === "kW" ? value * 1000 : value;
	}

	function toReadings(states) {
		var solar = watts(states.solarPower);
		var grid = watts(states.gridPower);
		var battery = watts(states.batteryPower);
		var load = watts(states.loadPower);
		var percent = states.batteryLevel ? parseFloat(states.batteryLevel.state) : NaN;
		var weather = states.weather;

		if (grid !== null && config.gridPositive === "export") {
			grid = -grid;
		}

		if (battery !== null && config.batteryPositive === "charge") {
			battery = -battery;
		}

		if (!entities.loadPower && solar !== null && grid !== null && battery !== null) {
			load = Math.max(0, solar + grid + battery);
		}

		return {
			solarW: solar,
			loadW: load,
			gridW: grid,
			batteryW: battery,
			batteryPercent: isFinite(percent) ? percent : null,
			weather: weather ? { condition: weather.state, temperature: (weather.attributes || {}).temperature } : null
		};
	}

	// Read the entities one after the other, then wait before starting again,
	// so requests never overlap.
	function poll() {
		var names = Object.keys(entities).filter(function (name) {
			return entities[name];
		});
		var states = {};

		function fail() {
			problem = "offline";
			showStatus();
			window.setTimeout(poll, POLL_INTERVAL_MS);
		}

		function next(index) {
			if (index === names.length) {
				var now = new Date();

				problem = "";
				lastReading = twoDigits(now.getHours()) + ":" + twoDigits(now.getMinutes());
				receive(toReadings(states));
				showStatus();
				window.setTimeout(poll, POLL_INTERVAL_MS);
				return;
			}

			request("/api/states/" + encodeURIComponent(entities[names[index]]), function (status, data) {
				if (status === 401) {
					if (askToken(dashboard.text("refusedToken"))) {
						poll();
					} else {
						problem = "noToken";
						showStatus();
					}
					return;
				}

				// An entity that does not exist is a missing reading, not a lost connection.
				if (status !== 404 && (status !== 200 || !data)) {
					fail();
					return;
				}

				states[names[index]] = status === 200 ? data : null;
				next(index + 1);
			});
		}

		next(0);
	}

	function connect(listener) {
		receive = listener;
		token = readToken();

		if (!token && !askToken(dashboard.text("askToken"))) {
			problem = "noToken";
			showStatus();
			return;
		}

		poll();
	}

	dashboard.connect = connect;
	dashboard.request = request;
	// An empty value deletes the token.
	dashboard.saveToken = saveToken;
	dashboard.lastReading = function () {
		return lastReading;
	};
	dashboard.showStatus = showStatus;
}());
