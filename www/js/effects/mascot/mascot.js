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
	// Minutes before an activity can happen again. The others are always possible.
	var COOLDOWN_MINUTES = {
		yawn: 10, trophy: 20, lightsoff: 10, parcels: 10, eggs: 20,
		mow: 30, visit: 45, sweetheart: 40, gang: 90, snowfight: 20, angel: 20, sneeze: 15, bubbles: 15, juggle: 15, magic: 30, airplane: 15, garden: 240, workshop: 25, carwash: 90, carfix: 120, carcharge: 30, trip: 60, build: 60, treehouse: 45, party: 45, flower: 30, fish: 15, paint: 15, skate: 10, bike: 10, yoga: 15, guitar: 10, dog: 15, cat: 30, kite: 10,
		pedal: 20, dinner: 180, feed: 120, sled: 20, icerink: 30, bench: 30, lemonade: 90, letter: 180, drone: 90, airballoon: 45, hedgehog: 30, laundry: 120, rake: 30, parasol: 30, icecream: 15, pool: 15, barbecue: 30, campfire: 15, picnic: 45, rainbow: 20, mail: 90, friend: 60, ufo: 120
	};
	var lastDone = mascot.load("done", {});
	// When it last rained, for the rainbow.
	var lastRain = mascot.load("rain", 0);
	var forced = /[?&]mascot=([a-z]+)/.exec(window.location.search);

	// Activities that depend on the plant, the weather and the hour.
	function addMore(names) {
		var hour = new Date().getHours();
		var degrees = parseInt(byId("weather-temperature").textContent, 10);
		var level = parseInt(byId("battery-level").textContent, 10);
		var dry = !raining() && weather() !== "snow";

		if (raining()) {
			lastRain = new Date().getTime();
			mascot.save("rain", lastRain);
		}

		if (/battery-(low|empty)/.test(byId("battery-label").className)) {
			names.push("yawn", "yawn", "yawn");
		} else if (level >= 98) {
			names.push("trophy", "trophy");
		}

		if (parseInt(byId("load-value").textContent, 10) > 2000) {
			names.push("lightsoff", "lightsoff", "lightsoff");
		}

		// Friends come also with rain or snow, but not late at night.
		if (hour >= 9 && hour < 23) {
			names.push("visit", "visit");
		}

		if (degrees <= 5) {
			names.push("sneeze");
		}

		if (weather() === "snow" && !night()) {
			names.push("snowfight", "snowfight", "angel", "angel", "sweetheart");
		}

		// Snow is for the sled and the ice, winter for feeding the birds.
		if (!night()) {
			if (weather() === "snow") {
				names.push("sled", "sled", "icerink", "icerink");
			}
			if (window.SEASON === "winter" && !raining()) {
				names.push("feed");
			}
		}

		if (!dry) {
			return;
		}

		if (/battery-(low|empty)/.test(byId("battery-label").className)) {
			names.push("pedal", "pedal", "pedal");
		}
		if (hour >= 19 && hour < 23 && byId("grid-state").className !== "state importing") {
			names.push("dinner", "dinner");
		}
		if (/theme-(sunset|dusk|night)/.test(document.body.className)) {
			names.push("bench", "bench");
		}
		if (hour >= 8 && hour < 20) {
			names.push("letter");
		}
		if (window.SEASON === "summer" && fine() && hour >= 11 && hour < 19) {
			names.push("lemonade", "lemonade");
		}

		if (hour >= 9 && hour < 23) {
			names.push("sweetheart", "sweetheart");
		}

		names.push("guitar", "ufo");

		// Hedgehogs sleep through the winter.
		if (hour >= 18 && window.SEASON !== "winter") {
			names.push("hedgehog", "hedgehog");
		}

		if (new Date().getDay() === 5 && hour >= 19) {
			names.push("party", "party", "party");
		}

		if (hour >= 18 && hour < 22) {
			names.push("barbecue", "barbecue");
		}

		if (night()) {
			names.push("campfire", "campfire");
			return;
		}

		names.push("mail", "mow", "flower", "fish", "paint", "skate", "bike", "yoga", "dog", "dog", "cat", "friend", "garden", "garden",
			"gang", "bubbles", "juggle", "magic", "airplane",
			"workshop", "carwash", "carfix", "trip", "drone", "airballoon");

		if (fine()) {
			names.push("laundry", "laundry");
			if (window.SEASON === "summer") {
				names.push("parasol", "parasol");
			}
		}
		if (window.SEASON === "autumn") {
			names.push("rake", "rake", "rake");
		}

		// Spare power goes into the car.
		if (byId("grid-state").className === "state exporting" || parseInt(byId("solar-value").textContent, 10) > 1500) {
			names.push("carcharge", "carcharge");
		}

		if (mascot.canBuild()) {
			names.push("build", "build", "build");
		} else if (mascot.hasTreehouse()) {
			names.push("treehouse");
		}

		if (parseInt(byId("solar-value").textContent, 10) > 1500) {
			names.push("eggs", "eggs");
		}

		if (weather() === "wind") {
			names.push("kite", "kite", "kite");
		} else if (fine()) {
			names.push("kite");
		}

		if (degrees >= 27) {
			names.push("icecream", "icecream", "pool", "pool");
		}

		if (hour >= 12 && hour < 14) {
			names.push("picnic", "picnic", "picnic");
		}

		if (new Date().getTime() - lastRain < 3600000) {
			names.push("rainbow", "rainbow", "rainbow");
		}
	}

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
			names.push("hop", "hop", "parcels", "parcels");
		}

		addMore(names);

		names = names.filter(function (candidate) {
			return !lastDone[candidate] || new Date().getTime() - lastDone[candidate] >= COOLDOWN_MINUTES[candidate] * 60000;
		});

		// What cannot wait: the hour, a record, a medal.
		var due = mascot.dueByClock() || mascot.dueMemory();

		if (storm()) {
			names = ["storm"];
		} else if (due) {
			names = [due];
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
		if (COOLDOWN_MINUTES[name]) {
			lastDone[name] = new Date().getTime();
			mascot.save("done", lastDone);
		}
		if (forced) {
			return mascot.ACTIVITIES[name]();
		}

		// A breather between one thing and the next: 5 to 30 seconds.
		var rest = play(["stand", "stand", "stand", "blink"], mascot.between(30, 200), 3);

		rest.idle = true;
		return mascot.ACTIVITIES[name]().concat(rest);
	}

	// Do something at once, then carry on with what it was doing.
	mascot.interrupt = function (actions) {
		queue = actions.concat(queue);
	};

	// Whether it is only resting.
	mascot.idle = function () {
		return !queue.length || queue[0].idle === true;
	};

	// The hat of the holiday, set by holidays.js.
	var HATS = { christmas: "hat", epiphany: "hat", newyear: "party", carnival: "party", halloween: "witch", easter: "bunny" };
	var worn = HATS[stage.parentNode.getAttribute("data-holiday")];

	if (worn) {
		frame(hat, worn);
	}
	hat.style.display = worn ? "block" : "none";
	// Sunday is for pyjamas.
	function dress() {
		frame(mascot.pajamas, "pajamas");
		mascot.pajamas.style.display = new Date().getDay() === 0 ? "block" : "none";
	}

	dress();
	window.setInterval(dress, 600000);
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
