/*
 * Reloads the page when its files change on the server. It asks only for the date
 * of each file, which any HTTP server gives, one file at a time. ES5 only.
 */

(function () {
	"use strict";

	// The first round notes the dates and is quick, the following ones are light.
	var FIRST_ROUND_MS = 500;
	var CHECK_MS = 2000;
	// Time for the other files of an update to arrive.
	var SETTLE_MS = 10000;

	// Date of each file when it was first seen.
	var seen = {};
	var files = [];
	var rounds = 0;

	if (!/^https?:$/.test(window.location.protocol)) {
		return;
	}

	function add(url) {
		if (url && files.indexOf(url) < 0 && url.indexOf(window.location.protocol + "//" + window.location.host + "/") === 0) {
			files.push(url);
		}
	}

	// The page, its scripts, styles and images, including those named by the styles.
	function collect() {
		var elements = document.querySelectorAll("script[src], link[href], img[src]");
		var i;
		var j;
		var rules;
		var found;

		add(window.location.href.split(/[?#]/)[0]);

		for (i = 0; i < elements.length; i++) {
			add(elements[i].src || elements[i].href);
		}

		for (i = 0; i < document.styleSheets.length; i++) {
			rules = document.styleSheets[i].cssRules || [];
			for (j = 0; j < rules.length; j++) {
				found = rules[j].style && /url\(["']?([^"')]+)/.exec(rules[j].style.backgroundImage);
				if (found) {
					// Some browsers give the address as written, relative to the style sheet.
					add(/^https?:/.test(found[1]) ? found[1] : resolve(document.styleSheets[i].href, found[1]));
				}
			}
		}
	}

	function resolve(sheet, path) {
		var link = document.createElement("a");

		link.href = sheet.replace(/[^\/]*$/, "") + path;
		return link.href;
	}

	// Calls back with the date of the file, or "" when the server does not answer.
	function ask(url, done) {
		var request = new XMLHttpRequest();

		request.onreadystatechange = function () {
			if (request.readyState === 4) {
				done(request.status === 200 ? request.getResponseHeader("Last-Modified") || request.getResponseHeader("ETag") || "" : "");
			}
		};
		// The query keeps the browser from answering with its own copy.
		request.open("HEAD", url + "?check=" + new Date().getTime(), true);
		request.timeout = 5000;
		request.send();
	}

	// Never reloads while the server is away: the browser would stop at an error page.
	function reload() {
		ask(files[0], function (date) {
			if (date) {
				window.location.reload(true);
			} else {
				window.setTimeout(reload, SETTLE_MS);
			}
		});
	}

	function check(index) {
		var url;

		if (index >= files.length) {
			rounds++;
			index = 0;
			collect();
		}
		url = files[index];

		ask(url, function (date) {
			if (date && seen[url] && seen[url] !== date) {
				window.setTimeout(reload, SETTLE_MS);
				return;
			}
			seen[url] = seen[url] || date;
			window.setTimeout(function () {
				check(index + 1);
			}, rounds ? CHECK_MS : FIRST_ROUND_MS);
		});
	}

	window.addEventListener("load", function () {
		collect();
		check(0);
	}, false);
}());
