/*
 * Friends who come to see the mascot, outdoors or at home. The pink one is its
 * sweetheart.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var WINDOWS = mascot.WINDOWS;
	var stage = mascot.stage;
	var create = mascot.create;
	var raining = mascot.raining;
	var weather = mascot.weather;
	var between = mascot.between;
	var pick = mascot.pick;
	var frame = mascot.frame;
	var showFriend = mascot.showFriend;
	var showFront = mascot.showFront;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var hidePuffs = mascot.hidePuffs;
	var indoors = mascot.indoors;
	var ACTIVITIES = mascot.ACTIVITIES;
	var atWindow = mascot.atWindow;

	// A second window, for whoever is visiting.
	var guestRoom = create("mascot-window", stage);
	var guest = create("sprite", guestRoom);
	var PALS = ["pal", "green", "pink"];

	// Walking and waving frames of a friend.
	function steps(pal) {
		return [pal + "A", pal + "B"];
	}

	// A friend walking from one place to another, drawn by one of the two sprites.
	function arrive(showOther, pal, from, to, ticks) {
		return during(ticks, function (part, age) {
			showOther(steps(pal)[Math.floor(age / 2) % 2], from + (to - from) * (part + 1 / ticks), GROUND, to < from);
		});
	}

	// Run a step of the mascot while the guest does something in the other window.
	function together(step, names, speed, look) {
		var age = 0;

		return function () {
			guestRoom.style.left = WINDOWS[1].left + "px";
			guestRoom.style.height = WINDOWS[1].height + "px";
			guestRoom.style.display = "block";
			guest.style.display = "block";
			guestRoom.className = "mascot-window" + (look ? (Math.floor(age / 3) % 2 ? " tv" : " tv low") : "");
			frame(guest, names[Math.floor(age++ / speed) % names.length]);
			return step();
		};
	}

	// Both go in through the door, spend some time at the windows and come out again.
	function atHome(pal) {
		var wave = [pal + "W", pal + "A"];
		var evening = pick([
			// Television.
			[together(atWindow(0, ["stand", "stand", "blink"], 90, 6, "", "tv"), [pal + "A", pal + "A", pal + "W"], 9, "tv")],
			// Coffee and a chat.
			[together(atWindow(0, ["coffee", "coffee", "sip"], 80, 6, "\u2026"), wave, 7)],
			// Music and dancing.
			[together(atWindow(0, ["danceA", "danceB"], 90, 3, "\u266a"), wave, 3)],
			// Cooking for two.
			[together(atWindow(0, ["cookA", "cookB"], 60, 4, "\u00b0"), [pal + "A"], 4),
				together(atWindow(0, ["coffee", "sip"], 40, 6, pal === "pink" ? "\u2665" : "\u00b0"), wave, 6)]
		]);

		return [walk(360), arrive(showFriend, pal, 840, 448, 70), play(["waveA", "waveB"], 14, 2)].concat(indoors(
			[once(tidy)].concat(evening, once(function () {
				guestRoom.style.display = "none";
			}))
		), arrive(showFriend, pal, 448, 840, 60), once(tidy));
	}

	ACTIVITIES.visit = function () {
		return atHome(pick(PALS.slice(0, 2)));
	};

	// The sweetheart: a rose, a dance, a picnic, a sit together or an evening at home.
	ACTIVITIES.sweetheart = function () {
		var spot = between(540, 600);
		var beside = spot + 64;
		var dry = !raining() && weather() !== "snow";
		var come = [walk(spot), once(function () {
			mascot.facing = 1;
			show("stand");
		}), arrive(showFriend, "pink", 840, beside, 56)];
		var bye = [play(["waveA", "waveB"], 8, 2), arrive(showFriend, "pink", beside, 840, 50), once(tidy),
			play(["blink", "stand"], 12, 3)];
		var plans = ["rose", "home"];
		var plan;

		if (dry) {
			plans.push("dance", "sit", "picnic");
		}
		plan = pick(plans);

		if (plan === "home") {
			return atHome("pink");
		}

		if (plan === "rose") {
			return come.concat(during(36, function (part, age) {
				mascot.facing = 1;
				showFriend(part < 0.4 ? "pinkA" : "pinkW", beside, GROUND, true);
				show(part < 0.6 ? "giveA" : "giveB");
				emit("\u2665", spot + 30, GROUND - 52, age);
			}), once(hidePuffs), bye);
		}

		if (plan === "dance") {
			return come.concat(during(80, function (part, age) {
				mascot.facing = Math.floor(age / 12) % 2 ? -1 : 1;
				showFriend(Math.floor(age / 4) % 2 ? "pinkW" : "pinkB", beside, GROUND, Math.floor(age / 12) % 2);
				show(Math.floor(age / 3) % 2 ? "danceA" : "danceB");
				emit("\u266a", spot + 30, GROUND - 56, age);
			}), once(hidePuffs), bye);
		}

		if (plan === "picnic") {
			return come.concat(during(90, function (part, age) {
				mascot.facing = 1;
				showFriend("pinkSit", beside, GROUND - 4);
				showFront("blanket", spot + 30, GROUND + 3);
				show(Math.floor(age / 6) % 2 ? "eatA" : "eatB");
				emit("\u2665", spot + 30, GROUND - 46, age);
			}), once(tidy), arrive(showFriend, "pink", beside, 840, 50), once(tidy));
		}

		return come.concat(during(110, function (part, age) {
			mascot.facing = 1;
			showFriend("pinkSit", spot + 44, GROUND);
			show("sitA");
			if (part > 0.3) {
				emit("\u2665", spot + 22, GROUND - 40, age);
			}
		}), once(hidePuffs), bye);
	};

	// Two friends at once, for a little party on the lawn.
	ACTIVITIES.gang = function () {
		var spot = between(330, 480);

		return [walk(spot), during(60, function (part, age) {
			var walking = Math.floor(age / 2) % 2;

			showFriend(walking ? "palA" : "palB", -40 + (spot - 24) * (part + 1 / 60), GROUND);
			showFront(walking ? "greenA" : "greenB", 840 - (776 - spot) * (part + 1 / 60), GROUND, true);
			show("waveA");
		}), during(80, function (part, age) {
			var beat = Math.floor(age / 3) % 2;

			showFriend(beat ? "palW" : "palA", spot - 64, GROUND, Math.floor(age / 12) % 2);
			showFront(beat ? "greenA" : "greenW", spot + 64, GROUND, true);
			show(beat ? "danceA" : "danceB");
			emit("\u266a", spot + 14, GROUND - 56, age);
		}), once(hidePuffs), during(56, function (part, age) {
			var walking = Math.floor(age / 2) % 2;

			showFriend(walking ? "palA" : "palB", spot - 64 - (spot - 24) * part, GROUND, true);
			showFront(walking ? "greenA" : "greenB", spot + 64 + (776 - spot) * part, GROUND);
			show(walking ? "waveA" : "waveB");
		}), once(tidy)];
	};

	ACTIVITIES.snowfight = function () {
		var spot = between(200, 300);
		var other = spot + 220;
		var actions = [walk(spot), arrive(showFriend, "green", 840, other, 56)];

		function ball(from, to, thrower) {
			return during(14, function (part) {
				showFront("snowball", from + (to - from) * part, GROUND + 6 - 50 * Math.sin(Math.PI * part));
				mascot.facing = 1;
				show(thrower ? "waveB" : "stand");
				showFriend(thrower ? "greenA" : "greenW", other, GROUND, true);
			});
		}

		actions.push(ball(spot + 24, other - 8, true), ball(other - 24, spot + 8), play(["dizzy"], 8, 1),
			ball(spot + 24, other - 8, true), ball(other - 24, spot + 8), ball(spot + 24, other - 8, true));
		return actions.concat([once(tidy), arrive(showFriend, "green", other, 840, 44), once(tidy)]);
	};
}());
