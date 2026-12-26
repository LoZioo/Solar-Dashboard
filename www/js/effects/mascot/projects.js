/*
 * What takes days: the vegetable garden, the puppy and the tree house. It all
 * stays in the scene and is remembered.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var GROUND = mascot.GROUND;
	var pick = mascot.pick;
	var showSprite = mascot.showSprite;
	var showFriend = mascot.showFriend;
	var show = mascot.show;
	var once = mascot.once;
	var during = mascot.during;
	var walk = mascot.walk;
	var play = mascot.play;
	var jump = mascot.jump;
	var emit = mascot.emit;
	var tidy = mascot.tidy;
	var hidePuffs = mascot.hidePuffs;
	var load = mascot.load;
	var save = mascot.save;
	var today = mascot.today;
	var keep = mascot.keep;
	var ACTIVITIES = mascot.ACTIVITIES;

	var GARDEN_X = 165;
	var KENNEL_X = 744;
	// The tree with a round crown on the left.
	var TREE_X = 100;
	var TREE_FEET = 322;
	var DAY_MS = 86400000;

	var treehouse = keep();
	var garden = keep();
	var kennel = keep();
	// sown: when the seeds went in. puppy: whether it has come. tree: pieces built, and the day of the last one.
	var sown = load("garden", 0);
	var puppy = load("puppy", false);
	var tree = load("tree", { pieces: 0, day: "" });

	function gardenDays() {
		return Math.floor((new Date().getTime() - sown) / DAY_MS);
	}

	function showGarden() {
		var days = gardenDays();

		if (sown) {
			showSprite(garden, days < 1 ? "soil" : days < 3 ? "sprouts" : days < 7 ? "plants" : "tomatoes", GARDEN_X, GROUND + 10);
		} else {
			garden.style.display = "none";
		}
	}

	function showKennel(empty) {
		if (puppy) {
			showSprite(kennel, empty ? "kennel" : "kenneldog", KENNEL_X, GROUND + 4);
		}
	}

	function showTree() {
		if (tree.pieces) {
			showSprite(treehouse, "tree" + Math.min(4, tree.pieces), TREE_X, TREE_FEET);
		}
	}

	// dog.js lets the dog out of the kennel and back in.
	mascot.showKennel = showKennel;
	mascot.KENNEL_X = KENNEL_X;

	showGarden();
	showKennel();
	showTree();
	// The plants grow also while nobody looks after them.
	window.setInterval(showGarden, 600000);

	// Sow, water, and after a week pick the tomatoes.
	ACTIVITIES.garden = function () {
		var actions = [walk(GARDEN_X + 44)];
		var water = play(["waterA", "waterB", "waterB", "waterB"], 32, 3);

		function face() {
			return once(function () {
				mascot.facing = -1;
			});
		}

		if (sown && gardenDays() >= 7) {
			return actions.concat(play(["fixA", "fixB"], 20, 3), once(function () {
				sown = 0;
				save("garden", sown);
				showGarden();
			}), play(["harvest"], 30, 1), walk(560, ["harvest", "harvest"]));
		}

		if (!sown) {
			return actions.concat(face(), play(["fixA", "fixB"], 30, 3), once(function () {
				sown = new Date().getTime();
				save("garden", sown);
				showGarden();
			}), water);
		}

		return actions.concat(face(), water);
	};

	// The first time the puppy arrives and stays, then they go for walks.
	ACTIVITIES.dog = function () {
		// Where the dog is: it runs behind, also round to the other side.
		var dog = KENNEL_X;

		function trot(target) {
			var move = walk(target, null, 3);

			return function () {
				var done = move();
				var way = mascot.x - 52 * mascot.facing - dog;
				var step = Math.max(-9, Math.min(9, way));

				dog += step;
				showFriend(Math.floor(mascot.ticks / 2) % 2 ? "dogA" : "dogB", dog, GROUND, (Math.abs(way) > 9 ? step : mascot.facing) < 0);
				return done;
			};
		}

		function cuddle() {
			return during(30, function (part, age) {
				mascot.facing = -1;
				show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
				emit("\u2665", mascot.x - 56, GROUND - 40, age);
			});
		}

		if (!puppy) {
			// Where the puppy stops to be met, coming from the right edge.
			var meet = KENNEL_X - 62;

			return [walk(meet - 52), once(function () {
				mascot.facing = 1;
			}), during(60, function (part, age) {
				showFriend(age % 4 < 2 ? "dogA" : "dogB", 840 - (840 - meet) * part, GROUND, true);
				show("stand");
			}), during(30, function (part, age) {
				showFriend("dogA", meet, GROUND, true);
				show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
				emit("\u2665", meet, GROUND - 40, age);
			}), once(function () {
				tidy();
				puppy = true;
				save("puppy", puppy);
				showKennel();
			}), play(["waveA", "waveB"], 16, 2)];
		}

		return [walk(KENNEL_X - 56), once(function () {
			showKennel(true);
		}), trot(240), trot(KENNEL_X - 56), cuddle(), once(function () {
			tidy();
			showKennel();
		})];
	};

	// One piece a day.
	mascot.canBuild = function () {
		return tree.pieces < 4 && tree.day !== today();
	};

	mascot.hasTreehouse = function () {
		return tree.pieces >= 4;
	};

	ACTIVITIES.build = function () {
		return [walk(TREE_X + 40), once(function () {
			mascot.facing = -1;
		}), during(50, function (part, age) {
			mascot.facing = -1;
			show(Math.floor(age / 3) % 2 ? "fixA" : "fixB");
			emit("\u2022", TREE_X + 10, GROUND - 40, age);
		}), once(function () {
			hidePuffs();
			tree = { pieces: Math.min(4, tree.pieces + 1), day: today() };
			save("tree", tree);
			showTree();
		}), play(["waveA", "waveB"], 12, 2)];
	};

	ACTIVITIES.treehouse = function () {
		return [walk(TREE_X + 50), jump(TREE_X, TREE_FEET - 6), play(["sitA"], 40, 1), play(["sitB"], 20, 1),
			play(["sitA"], 30, 1), jump(TREE_X + 50, GROUND)];
	};
}());
