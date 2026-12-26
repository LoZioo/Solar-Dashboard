/*
 * The flag on the roof, waving in the same pixel style as the mascot.
 */

(function () {
	"use strict";

	var mascot = window.Mascot;

	if (!mascot) {
		return;
	}

	var create = mascot.create;
	var byId = mascot.byId;
	var weather = mascot.weather;

	// The flag is cut in vertical slices that bob by whole steps.
	var flag = byId("language-flag");
	var SLICE = 7;
	var slices = [];
	var drawn = "";

	function wave(phase) {
		var source = flag.getAttribute("src");
		var reach = weather() === "wind" ? 2 : 4;
		var i;

		if (source !== drawn) {
			drawn = source;
			for (i = 0; i < slices.length; i++) {
				slices[i].style.backgroundImage = "url(" + source + ")";
			}
		}

		// The side on the pole stays still, the free end moves the most.
		for (i = 1; i < slices.length; i++) {
			slices[i].style.webkitTransform = "translate3d(0, " +
				Math.round(Math.sin((phase - i) * Math.PI / 3) * Math.min(i, 4) / (reach / 2)) / (reach === 4 ? 2 : 1) + "px, 0)";
		}
	}

	function createFlag() {
		var i;
		var slice;

		for (i = 0; i < 6; i++) {
			slice = create("flag-slice", flag.parentNode);
			slice.style.left = 6 + i * SLICE + "px";
			slice.style.backgroundPosition = -i * SLICE + "px 0";
			slices.push(slice);
		}

		flag.style.visibility = "hidden";
	}

	createFlag();
	mascot.wave = wave;
}());
