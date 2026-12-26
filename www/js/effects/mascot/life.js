/*
 * The hours and the days: waking up, midnight and Friday night.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var STEP = mascot.STEP;
	var between = mascot.between;
	var showFriend = mascot.showFriend;
	var showFront = mascot.showFront;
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
	var indoors = mascot.indoors;
	var ACTIVITIES = mascot.ACTIVITIES;
	var atWindow = mascot.atWindow;
	var leaveWindow = mascot.leaveWindow;

	// Once a day: wake up in the morning, run to bed after midnight.
	mascot.dueByClock = function () {
		var hour = new Date().getHours();
		var minute = new Date().getMinutes();
		var name = "";

		if (hour >= 6 && hour < 10) {
			name = "wake";
		} else if (hour === 0 && minute < 20) {
			name = "midnight";
		}

		if (!name || load(name, "") === today()) {
			return "";
		}
		save(name, today());
		return name;
	};

	ACTIVITIES.wake = function () {
		return indoors([atWindow(0, null, 14, 1, "Z", "dark"), leaveWindow(), atWindow(0, ["yawnA", "stand"], 24, 6),
			atWindow(0, ["coffee", "coffee", "sip"], 42, 6, "\u00b0")]).concat(play(["yawnA"], 14, 1), play(["stand", "blink"], 10, 3));
	};

	ACTIVITIES.midnight = function () {
		return [walk(between(300, 560)), play(["clockA"], 14, 1), play(["clockB"], 10, 1), jump(mascot.DOOR, GROUND),
			walk(mascot.DOOR, null, STEP * 3)].concat(ACTIVITIES.sleep());
	};

	ACTIVITIES.party = function () {
		var spot = between(560, 620);

		return [walk(spot), during(110, function (part, age) {
			var lamps = Math.floor(age / 4) % 2 ? "lampsA" : "lampsB";

			// Two strings of lamps, one on each side.
			showFriend(lamps, spot - 36, GROUND - 34);
			showFront(lamps, spot + 36, GROUND - 34);
			mascot.facing = Math.floor(age / 16) % 2 ? -1 : 1;
			show(Math.floor(age / 3) % 2 ? "danceA" : "danceB");
			emit("\u266a", spot + 14, GROUND - 56, age);
		}), once(tidy)];
	};
}());
