/*
 * What lives around the house on its own: an owl at night, a snail and a frog
 * after the rain, a nest in spring, and the things that stay on the lawn, such as
 * the mailbox, the bird feeder and a pinwheel that turns with the sun.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var stage = mascot.stage;
	var byId = mascot.byId;
	var keep = mascot.keep;
	var create = mascot.create;
	var showSprite = mascot.showSprite;
	var weather = mascot.weather;

	var TICK_MS = 500;
	// An hour of snails after the last drop.
	var WET_MS = 3600000;
	var OWL = { x: 682, y: 288 };
	var FROG = { x: 556, y: 382 };
	var NEST = { x: 100, y: 278 };
	var MAILBOX = { x: 736, y: 428 };
	var FEEDER = { x: 222, y: 436 };

	var owl = keep();
	var nest = keep();
	var chick = keep();
	var mailbox = keep();
	var feeder = keep();
	var snail = keep();
	var frog = keep();
	var pinwheel = create("pinwheel", stage);
	var sails = create("sails", pinwheel);
	var hoot = create("bubble", stage);

	var ticks = 0;
	var awake = 0;
	var jumping = 0;
	var flying = 0;
	var snailX = 30;
	var speed = null;

	stage.insertBefore(pinwheel, stage.firstChild);
	hoot.style.display = "none";
	hoot.textContent = "Uh uh!";
	hoot.style.webkitTransform = "translate3d(" + (OWL.x - 34) + "px, " + (OWL.y - 62) + "px, 0)";

	function hide(sprite) {
		sprite.style.display = "none";
	}

	function theme() {
		return document.body.className;
	}

	function wet() {
		return weather() !== "snow" && (weather() === "rain" || new Date().getTime() - mascot.load("rain", 0) < WET_MS);
	}

	// Full of seeds once the mascot has filled it, until the next day.
	function showFeeder() {
		if (window.SEASON === "winter") {
			showSprite(feeder, mascot.load("fed", "") === mascot.today() ? "feederfull" : "feeder", FEEDER.x, FEEDER.y);
		}
	}

	function showMailbox(full) {
		showSprite(mailbox, full ? "mailflag" : "mailbox", MAILBOX.x, MAILBOX.y);
	}

	// The faster the panels produce, the faster it turns.
	function turn() {
		var watts = parseInt(byId("solar-value").textContent, 10);
		var now = watts > 3000 ? "0.7s" : watts > 1500 ? "1.4s" : watts > 100 ? "3s" : "";

		if (now !== speed) {
			speed = now;
			sails.style.webkitAnimation = now ? "spin " + now + " linear infinite" : "none";
		}
	}

	function live() {
		var night = /theme-(night|dusk)/.test(theme());

		ticks++;

		if (night && weather() !== "rain") {
			showSprite(owl, awake > 0 || ticks % 14 === 0 ? "owlB" : "owlA", OWL.x, OWL.y);
		} else {
			hide(owl);
		}
		if (awake > 0 && --awake === 0) {
			hoot.style.display = "none";
		}

		if (window.SEASON === "spring" && !night) {
			showSprite(nest, ticks % 4 < 2 ? "nestA" : "nestB", NEST.x, NEST.y);
			// Now and then one of the chicks tries its wings.
			if (!flying && Math.random() < 0.01) {
				flying = 1;
			}
		} else {
			hide(nest);
			flying = 0;
		}
		if (flying) {
			showSprite(chick, flying % 2 ? "chickA" : "chickB", NEST.x + flying * 22, NEST.y - 30 - flying * 7 + 10 * (flying % 2));
			if (++flying > 34) {
				flying = 0;
				hide(chick);
			}
		}

		if (wet()) {
			snailX = snailX > 210 ? 30 : snailX + 0.8;
			showSprite(snail, ticks % 6 < 3 ? "snailA" : "snailB", snailX, 343);
			if (jumping === 0 && Math.random() < 0.05) {
				jumping = 3;
			}
			showSprite(frog, jumping > 0 ? "frogB" : "frogA", FROG.x, FROG.y - (jumping === 2 ? 18 : 0));
			jumping = Math.max(0, jumping - 1);
		} else {
			hide(snail);
			hide(frog);
		}

		if (ticks % 4 === 0) {
			turn();
			showFeeder();
		}
	}

	var touchThing = mascot.touchThing;

	mascot.touchThing = function (x, y) {
		if (owl.style.display === "block" && Math.abs(x - OWL.x) < 26 && y > OWL.y - 44 && y < OWL.y + 8) {
			awake = 6;
			hoot.style.display = "block";
			showSprite(owl, "owlB", OWL.x, OWL.y);
			return true;
		}

		if (frog.style.display === "block" && Math.abs(x - FROG.x) < 24 && y > FROG.y - 32 && y < FROG.y + 10) {
			jumping = 3;
			return true;
		}

		return touchThing(x, y);
	};

	mascot.showMailbox = showMailbox;
	mascot.showFeeder = showFeeder;
	mascot.FEEDER = FEEDER;
	mascot.MAILBOX = MAILBOX;

	showMailbox(false);
	showFeeder();
	window.setInterval(live, TICK_MS);
}());
