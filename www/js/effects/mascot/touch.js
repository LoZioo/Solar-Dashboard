/*
 * A touch on the mascot or on the house; things.js takes the rest. The scene
 * does not take touches: the page listens and works out what was under the
 * finger, so buttons keep working.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var stage = mascot.stage;
	var element = mascot.element;
	var pick = mascot.pick;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var play = mascot.play;
	var emit = mascot.emit;
	var hidePuffs = mascot.hidePuffs;
	var indoors = mascot.indoors;
	var ACTIVITIES = mascot.ACTIVITIES;
	var atWindow = mascot.atWindow;
	var leaveWindow = mascot.leaveWindow;

	// This many touches within the time, in milliseconds, and it has had enough.
	var TOO_MANY = 5;
	var WINDOW_MS = 8000;

	var touches = [];
	var busyUntil = 0;
	var offendedUntil = 0;

	ACTIVITIES.flip = function () {
		var base = mascot.y;

		return [during(14, function (part) {
			mascot.y = Math.round(base - 46 * Math.sin(Math.PI * part));
			show("jump");
			element.style.webkitTransform += " rotate(" + Math.round(360 * (part + 1 / 14)) + "deg)";
		}), once(function () {
			mascot.y = base;
			show("stand");
		})];
	};

	ACTIVITIES.blush = function () {
		return [during(24, function (part, age) {
			show("blush");
			emit("\u2665", mascot.x + 14, mascot.y - 46, age);
		}), once(hidePuffs)];
	};

	ACTIVITIES.offended = function () {
		return [during(50, function (part, age) {
			show("back");
			emit("!", mascot.x + 14, mascot.y - 46, age);
		}), once(hidePuffs)];
	};

	ACTIVITIES.hi = function () {
		return [play(["waveA", "waveB"], 14, 2)];
	};

	// A knock at the door: it looks out of a window.
	ACTIVITIES.knock = function () {
		var hello = [atWindow(1, ["waveA", "waveB"], 24, 2), leaveWindow()];

		return element.style.display === "none" ? hello : indoors(hello);
	};

	function react(name) {
		var actions = ACTIVITIES[name]();
		var ticks = name === "offended" ? 52 : name === "knock" ? 70 : 26;

		busyUntil = new Date().getTime() + ticks * 150;
		mascot.interrupt(actions);
	}

	function onMascot(x, y) {
		return element.style.display !== "none" && Math.abs(x - mascot.x) < 34 && y > mascot.y - 52 && y < mascot.y + 12;
	}

	document.addEventListener("click", function (event) {
		var target = event.target;
		var box;
		var x;
		var y;
		var now = new Date().getTime();

		while (target && target !== document.body) {
			if (target.tagName === "BUTTON") {
				return;
			}
			target = target.parentNode;
		}

		box = stage.getBoundingClientRect();
		x = event.clientX - box.left;
		y = event.clientY - box.top;

		if (onMascot(x, y)) {
			// An offended mascot does not answer.
			if (now < offendedUntil) {
				return;
			}
			touches = touches.filter(function (moment) {
				return now - moment < WINDOW_MS;
			});
			touches.push(now);
			// Insisting interrupts even the answer to the last touch.
			if (touches.length >= TOO_MANY) {
				touches = [];
				react("offended");
				offendedUntil = busyUntil;
			} else if (now >= busyUntil) {
				react(pick(["hi", "flip", "blush"]));
			}
		} else if (mascot.touchThing(x, y)) {
			return;
		} else if (now >= busyUntil && x > 250 && x < 580 && y > 100 && y < GROUND) {
			// Busy outdoors it only waves: going in would break what it is doing.
			react(element.style.display === "none" || mascot.idle() ? "knock" : "hi");
		}
	}, false);
}());
