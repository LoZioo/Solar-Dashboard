/*
 * Records and medals of the plant. A flag marks a new record of solar power, a
 * medal rewards a day without drawing from the grid. Both are remembered.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var byId = mascot.byId;
	var raining = mascot.raining;
	var night = mascot.night;
	var between = mascot.between;
	var showSprite = mascot.showSprite;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var load = mascot.load;
	var save = mascot.save;
	var today = mascot.today;
	var keep = mascot.keep;
	var ACTIVITIES = mascot.ACTIVITIES;

	var SAMPLE_MS = 30000;
	// A record must beat the previous one by this much, in watts.
	var RECORD_MARGIN_W = 100;
	// Import above this counts, and this many samples of it are forgiven.
	var IMPORT_W = 50;
	var IMPORT_SAMPLES = 4;
	// The day is judged from this hour, and must have been watched since the
	// morning, in minutes, without holes longer than GAP_MINUTES.
	var JUDGE_HOUR = 21;
	var START_MINUTES = 8 * 60;
	var GAP_MINUTES = 30;
	var FLAG_X = 510;

	var flag = keep();
	var best = load("record", { watts: 0, day: "" });
	var watched = load("day", { day: "" });

	function showRecordFlag() {
		if (load("flag", false)) {
			showSprite(flag, "recflag", FLAG_X, mascot.ROOF);
		}
	}

	function sample() {
		var now = new Date();
		var minutes = now.getHours() * 60 + now.getMinutes();
		var solar = parseInt(byId("solar-value").textContent, 10);
		var grid = parseInt(byId("grid-value").textContent, 10);

		// No readings, or old ones.
		if (byId("status").style.display === "block" || isNaN(solar) || isNaN(grid)) {
			return;
		}

		if (watched.day !== today()) {
			watched = { day: today(), first: minutes, last: minutes, imports: 0, broken: false, judged: false, medal: false };
		}
		if (minutes - watched.last > GAP_MINUTES) {
			watched.broken = true;
		}
		watched.last = minutes;
		if (byId("grid-state").className === "state importing" && grid > IMPORT_W) {
			watched.imports++;
		}
		if (!watched.judged && now.getHours() >= JUDGE_HOUR) {
			watched.judged = true;
			watched.medal = !watched.broken && watched.first <= START_MINUTES && watched.imports <= IMPORT_SAMPLES;
		}
		save("day", watched);

		if (solar > best.watts + (best.day === today() ? 0 : RECORD_MARGIN_W)) {
			// The first day only sets the mark to beat.
			if (best.watts && best.day !== today()) {
				save("celebrate", today());
			}
			best = { watts: solar, day: today() };
			save("record", best);
		}
	}

	// A record or a medal to celebrate, once.
	mascot.dueMemory = function () {
		if (watched.medal && watched.day === today()) {
			watched.medal = false;
			save("day", watched);
			return "medal";
		}

		if (load("celebrate", "") === today() && !raining() && !night()) {
			save("celebrate", "");
			return "record";
		}

		return "";
	};

	ACTIVITIES.medal = function () {
		return [walk(between(560, 640)), during(60, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 6) % 2 ? "medalB" : "medalA");
			emit("\u2605", mascot.x + 16, mascot.y - 52, age);
		}), once(tidy), jump(null, GROUND), play(["medalA"], 20, 1)];
	};

	ACTIVITIES.record = function () {
		return [walk(230), jump(280, mascot.ROOF), walk(FLAG_X - 40), play(["fixA", "fixB"], 20, 3), once(function () {
			save("flag", true);
			showRecordFlag();
		}), play(["cupA", "cupB"], 40, 4), walk(560), jump(560, GROUND)];
	};

	showRecordFlag();
	// Sample readings would set false records.
	if (!/[?&]demo=/.test(window.location.search)) {
		window.setInterval(sample, SAMPLE_MS);
	}
}());
