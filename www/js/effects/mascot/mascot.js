/*
 * The Claude Code mascot living around the house: it picks what to do next and
 * one slow timer drives it, to spare the tablet.
 * Open the page with ?mascot=<name> to watch one activity again and again.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var stage = mascot.stage;
	var hat = mascot.hat;
	var room = mascot.room;
	var byId = mascot.byId;
	var weather = mascot.weather;
	var storm = mascot.storm;
	var raining = mascot.raining;
	var fine = mascot.fine;
	var night = mascot.night;
	var pick = mascot.pick;
	var frame = mascot.frame;
	var show = mascot.show;
	var play = mascot.play;

	var TICK_MS = 150;

	var recent = [];
	// Actions still to do. Each returns true when it is over.
	var queue = [];
	var forced = /[?&]mascot=([a-z]+)/.exec(window.location.search);

	// Some activities come up more often than others, depending on the time, the
	// weather and the readings.
	function choose() {
		var names;
		var name;

		if (night()) {
			names = ["sleep", "sleep", "sleep", "home", "home", "stroll", "repair", "dance"];
			// Stars only show through a fairly clear sky.
			if (/(sunny|clear-night|partlycloudy(-moon)?)\.svg$/.test(byId("weather-icon").getAttribute("src") || "")) {
				names.push("stargaze");
			}
		} else {
			names = ["stroll", "stroll", "wave", "home", "home", "sleep", "repair", "dance", "selfie", "exercise", "football"];
		}

		if (raining()) {
			names = ["home", "home", "home", "sleep", "stroll", "puddle", "puddle"];
		} else if (weather() === "snow") {
			names.push("snowman", "snowman", "snowman", "home", "home");
		} else if (!night()) {
			names.push("clean", "clean", "water", "butterfly", "balloon");
			if (parseInt(byId("solar-value").textContent, 10) > 1000) {
				names.push("sunbathe", "sunbathe", "sunbathe");
			}
		}

		if (!night() && fine()) {
			names.push("nap", "nap");
		}

		if (byId("battery-state").className === "state charging") {
			names.push("charge", "charge", "charge");
		}

		if (byId("grid-state").className === "state exporting") {
			names.push("hop", "hop");
		}

		if (storm()) {
			names = ["storm"];
		}

		// Avoid what was done lately.
		do {
			name = pick(names);
		} while (names.length > 4 && recent.indexOf(name) >= 0);

		if (forced) {
			name = mascot.ACTIVITIES[forced[1]] ? forced[1] : "home";
			// The name of a room: stay in that room.
			if (mascot.ROOMS[forced[1]]) {
				return mascot.indoors(mascot.ROOMS[forced[1]](0));
			}
		}

		recent = [name].concat(recent).slice(0, 3);
		return mascot.ACTIVITIES[name]();
	}

	// The hat of the holiday, set by holidays.js.
	var HATS = { christmas: "hat", epiphany: "hat", newyear: "party", carnival: "party", halloween: "witch", easter: "bunny" };
	var worn = HATS[stage.parentNode.getAttribute("data-holiday")];

	if (worn) {
		frame(hat, worn);
	}
	hat.style.display = worn ? "block" : "none";
	stage.style.display = "block";
	queue = forced ? [] : [play(["waveA", "waveB"], 18, 2)];
	show("stand");

	window.setInterval(function () {
		if (!queue.length) {
			queue = choose();
		}

		if (queue[0]()) {
			queue.shift();
		}

		if (++mascot.ticks % 2 === 0) {
			mascot.wave(mascot.ticks / 2);
		}
	}, TICK_MS);
}());
