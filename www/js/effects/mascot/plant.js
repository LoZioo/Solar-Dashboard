/*
 * What the mascot does about the photovoltaic system: the battery, the house
 * consumption, the export to the grid and the sun on the panels.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var ROOF = mascot.ROOF;
	var STEP = mascot.STEP;
	var DOOR = mascot.DOOR;
	var fine = mascot.fine;
	var night = mascot.night;
	var showFriend = mascot.showFriend;
	var show = mascot.show;
	var wait = mascot.wait;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var ACTIVITIES = mascot.ACTIVITIES;
	var atWindow = mascot.atWindow;
	var leaveWindow = mascot.leaveWindow;

	// The battery is low: too tired to stand. It dozes beside the battery on a fine
	// day, otherwise it drags itself to bed.
	ACTIVITIES.yawn = function () {
		var slow = walk(345, ["yawnB", "walkA"], 2);

		if (night() || !fine()) {
			return [play(["yawnA"], 10, 1), slow].concat(ACTIVITIES.sleep());
		}

		return [slow, play(["stand", "yawnA", "yawnA", "yawnA"], 24, 4), during(60, function (part, age) {
			show("yawnB");
			emit("Z", mascot.x + 8, mascot.y - 40, age);
		}), once(tidy), play(["blink", "stand"], 10, 3)];
	};

	// The battery is full: hold up a cup.
	ACTIVITIES.trophy = function () {
		return [walk(560), during(40, function (part, age) {
			mascot.facing = 1;
			show(Math.floor(age / 4) % 2 ? "cupB" : "cupA");
			emit("\u2726", mascot.x + 16, mascot.y - 55, age);
		}), once(tidy), jump(560, GROUND), play(["cupA"], 14, 1)];
	};

	// The house uses a lot of power: run in and switch the lights off.
	ACTIVITIES.lightsoff = function () {
		var actions = [jump(mascot.x, GROUND), walk(DOOR, null, STEP * 3), once(function () {
			mascot.element.style.display = "none";
		}), wait(4)];
		var i;

		for (i = 0; i < 2; i++) {
			actions.push(atWindow(i, ["waveA", "waveB"], 10, 2), atWindow(i, null, 10, 1, "", "dark"), leaveWindow(), wait(3));
		}

		return actions.concat(once(function () {
			show("stand");
		}), play(["sweat"], 20, 1));
	};

	// Exporting: throw parcels of energy to the pole.
	ACTIVITIES.parcels = function () {
		var actions = [walk(556)];
		var i;

		for (i = 0; i < 3; i++) {
			actions.push(play(["waveA"], 4, 1), during(16, function (part) {
				show("waveB");
				showFriend("packet", 574 + 38 * part, 372 - 228 * part - 40 * Math.sin(Math.PI * part));
			}), once(tidy));
		}

		return actions.concat([play(["waveA", "waveB"], 10, 2)]);
	};

	// Plenty of sun: fry eggs on the panels.
	ACTIVITIES.eggs = function () {
		return [walk(230), jump(280, ROOF), walk(340), during(60, function (part, age) {
			mascot.facing = 1;
			showFriend(part < 0.5 ? "egg1" : "egg2", 386, ROOF);
			show(Math.floor(age / 4) % 2 ? "cookA" : "cookB");
			emit("\u00b0", 386, ROOF - 16, age);
		}), once(tidy), play(["sip", "coffee"], 16, 4), walk(470), jump(560, GROUND)];
	};
}());
