/*
 * What the mascot does, indoors seen through the windows and outdoors.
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
	var LEFT = mascot.LEFT;
	var RIGHT = mascot.RIGHT;
	var DOOR = mascot.DOOR;
	var WINDOWS = mascot.WINDOWS;
	var element = mascot.element;
	var room = mascot.room;
	var inside = mascot.inside;
	var fine = mascot.fine;
	var night = mascot.night;
	var between = mascot.between;
	var pick = mascot.pick;
	var frame = mascot.frame;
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

	// Indoors

	// Something seen through a window. look is the light in the room.
	function atWindow(number, names, duration, speed, text, look) {
		return during(duration, function (part, age) {
			var spot = WINDOWS[number];

			room.style.left = spot.left + "px";
			room.style.height = spot.height + "px";
			room.style.display = "block";
			room.className = "mascot-window" + (look === "tv" ? (Math.floor(age / 3) % 2 ? " tv" : " tv low") : "") +
				(look === "dark" ? " dark" : "");
			inside.style.display = look === "dark" ? "none" : "block";
			if (names) {
				frame(inside, names[Math.floor(age / speed) % names.length]);
			}
			if (text) {
				emit(text, spot.left + 8, 180, age);
			}
		});
	}

	function leaveWindow() {
		return once(function () {
			room.style.display = "none";
			tidy();
		});
	}

	// What can be done in a room. Each gets the number of the window.
	var ROOMS = {
		hello: function (n) {
			return [atWindow(n, ["waveA", "waveB"], 20, 2)];
		},
		read: function (n) {
			return [atWindow(n, ["readA", "readA", "readA", "readB"], 72, 4)];
		},
		coffee: function (n) {
			return [atWindow(n, ["coffee", "coffee", "sip"], 54, 6, "\u00b0")];
		},
		cook: function (n) {
			return [atWindow(n, ["cookA", "cookB"], 56, 4, "\u00b0")];
		},
		dance: function (n) {
			return [atWindow(n, ["danceA", "danceB"], 56, 3, "\u266a")];
		},
		gym: function (n) {
			return [atWindow(n, ["liftA", "liftB"], 56, 5)];
		},
		tv: function (n) {
			return [atWindow(n, ["stand", "stand", "blink"], 70, 6, "", "tv")];
		},
		phone: function (n) {
			return [atWindow(n, ["phone", "phone", "phone", "blink"], 48, 5, "\u2665")];
		},
		spy: function (n) {
			return [atWindow(n, ["telescope"], 48, 4)];
		}
	};

	// Walk in through the door, do some things at the windows and come out again.
	function indoors(actions) {
		return [walk(DOOR), once(function () {
			element.style.display = "none";
		}), wait(6)].concat(actions, leaveWindow(), wait(8), once(function () {
			show("stand");
		}), play(["waveA", "waveB"], 8, 2));
	}

	function sleep() {
		var long = night() ? 400 : 100;

		return indoors([atWindow(0, ["stand", "blink"], 16, 4), atWindow(0, ["blink"], 10, 1),
			atWindow(0, null, long, 1, "Z", "dark"), atWindow(0, ["blink", "stand"], 14, 3)]);
	}

	// Two or three things in one or both rooms.
	function home() {
		var names = Object.keys(ROOMS);
		var actions = [];
		var count = between(2, 3);
		var i;

		for (i = 0; i < count; i++) {
			actions = actions.concat(ROOMS[pick(names)](between(0, 1)), leaveWindow(), wait(5));
		}

		return indoors(actions);
	}

	// Outdoors

	var ACTIVITIES = {
		stroll: function () {
			return [walk(between(LEFT, RIGHT)), play(["stand", "stand", "stand", "blink"], between(8, 24), 2)];
		},
		wave: function () {
			return [play(["waveA", "waveB"], 18, 2), play(["stand"], 6, 1)];
		},
		hop: function () {
			return [jump(mascot.x, GROUND), jump(mascot.x, GROUND), play(["waveA", "waveB"], 8, 2)];
		},
		home: home,
		sleep: sleep,
		// Look after the inverter with a wrench.
		// A doze in the open air, only on a fine day.
		nap: function () {
			return [walk(between(560, RIGHT)), during(night() ? 40 : 90, function (part, age) {
				mascot.facing = 1;
				show(Math.floor(age / 8) % 2 ? "sleepB" : "sleepA");
			}), play(["blink", "stand"], 10, 3)];
		},
		repair: function () {
			return [walk(268), play(["fixA", "fixB"], 30, 3), play(["waveA", "waveB"], 8, 2)];
		},
		// Up on the roof to wipe the panels.
		clean: function () {
			var actions = [walk(230), jump(280, ROOF)];
			var spot;

			for (spot = 320; spot <= 480; spot += 80) {
				actions.push(play(["wipeA", "wipeB"], 16, 2), walk(spot));
			}

			actions.push(play(["wipeA", "wipeB"], 16, 2), jump(560, GROUND));
			return actions;
		},
		// Carry a spark to the battery.
		charge: function () {
			return [walk(560), walk(302, ["boltA", "boltB"]), jump(302, GROUND), play(["waveA", "waveB"], 10, 2)];
		},
		sunbathe: function () {
			return [walk(between(560, RIGHT)), play(["shades"], 60, 1)];
		},
		water: function () {
			return [walk(556), play(["waterA", "waterB", "waterB", "waterB"], 40, 3), play(["stand", "blink"], 8, 4)];
		},
		exercise: function () {
			return [walk(between(560, RIGHT)), play(["liftA", "liftB"], 48, 5), play(["stand", "blink"], 8, 4)];
		},
		dance: function () {
			return [walk(between(150, RIGHT)), during(60, function (part, age) {
				mascot.facing = Math.floor(age / 12) % 2 ? -1 : 1;
				show(Math.floor(age / 3) % 2 ? "danceA" : "danceB");
				emit("\u266a", mascot.x + 14, mascot.y - 50, age);
			}), once(tidy)];
		},
		selfie: function () {
			return [walk(between(150, RIGHT)), play(["phone"], 14, 1), jump(null, GROUND), play(["phone"], 10, 1),
				during(24, function (part, age) {
					show("phone");
					emit("\u2665", mascot.x + 14, mascot.y - 50, age);
				}), once(tidy)];
		},
		// Run after a ball and kick it away.
		football: function () {
			var ball = 0;
			var actions = [once(function () {
				ball = mascot.x < 400 ? mascot.x + 90 : mascot.x - 90;
				showFriend("ball", ball, GROUND);
			})];

			function kick(target) {
				var start;

				actions.push(function () {
					var side = ball > mascot.x ? -1 : 1;

					mascot.x += STEP * 2 * -side;
					mascot.facing = -side;
					show(Math.floor(mascot.ticks / 2) % 2 ? "walkA" : "walkB");
					if (Math.abs(ball - mascot.x) > 34) {
						return false;
					}
					start = ball;
					return true;
				}, during(12, function (part) {
					ball = start + (target - start) * (part + 1 / 12);
					showFriend("ball", ball, GROUND - 46 * Math.abs(Math.sin(Math.PI * 2 * part)) * (1 - part));
					show("jump");
				}), play(["stand"], 3, 1));
			}

			kick(560);
			kick(200);
			kick(480);
			actions.push(once(tidy));
			return actions;
		},
		butterfly: function () {
			var from = mascot.x < 400 ? LEFT : RIGHT;
			var to = mascot.x < 400 ? RIGHT : LEFT;

			return [walk(from), during(130, function (part, age) {
				var ahead = from + (to - from) * part;

				showFriend(age % 2 ? "flyA" : "flyB", ahead + (to > from ? 50 : -50), 336 + 24 * Math.sin(age / 4));
				mascot.facing = to > from ? 1 : -1;
				mascot.x = Math.round(ahead);
				show(Math.floor(age / 2) % 2 ? "walkA" : "walkB");
			}), once(tidy), jump(to, GROUND)];
		},
		// A trip over the house.
		balloon: function () {
			var startX;

			return [walk(between(160, 240)), during(160, function (part) {
				startX = startX === undefined ? mascot.x : startX;
				mascot.x = Math.round(startX + 400 * part);
				mascot.y = Math.round(GROUND - 290 * Math.sin(Math.PI * part));
				mascot.facing = 1;
				show("balloon");
			}), once(function () {
				mascot.y = GROUND;
				show("stand");
			})];
		},
		stargaze: function () {
			return [walk(between(150, 220)), play(["telescope"], 30, 1), during(12, function (part) {
				showFriend("star", 96 + 200 * part, 52 + 90 * part);
				show("telescope");
			}), once(tidy), play(["telescope"], 16, 1), play(["waveA", "waveB"], 12, 2)];
		},
		// Only with snow.
		snowman: function () {
			var spot = between(150, 200);

			return [walk(spot + 56), once(function () {
				mascot.facing = -1;
			}), during(90, function (part, age) {
				showFriend("snow" + (1 + Math.floor(part * 3)), spot, GROUND);
				mascot.facing = -1;
				show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
			}), during(40, function (part, age) {
				mascot.facing = 1;
				show(Math.floor(age / 3) % 2 ? "waveA" : "waveB");
			}), walk(between(560, RIGHT)), once(tidy)];
		},
		// Only with rain.
		puddle: function () {
			var spot = between(160, 640);
			var actions = [walk(spot)];
			var i;

			for (i = 0; i < 4; i++) {
				actions.push(jump(spot, GROUND), once(function () {
					showFriend("splash", mascot.x, GROUND);
				}), wait(3), once(tidy));
			}

			return actions;
		},
		// Only in a storm: run home.
		storm: function () {
			return [jump(mascot.x, GROUND), walk(DOOR, null, STEP * 3), once(function () {
				element.style.display = "none";
			}), atWindow(1, ["blink", "stand"], 60, 2), leaveWindow(), once(function () {
				show("stand");
			})];
		}
	};

	mascot.ROOMS = ROOMS;
	mascot.ACTIVITIES = ACTIVITIES;
	mascot.indoors = indoors;
	mascot.atWindow = atWindow;
	mascot.leaveWindow = leaveWindow;
}());
