// hell_labyrinth_lib.ash: settings and input checks shared by the relay override, the settings page and the CLI.
// Every preference is "hellLabyrinth.<name>"; a switch is on unless it is "false", and a part (feature.part) is on
// only if its feature is on too. Names are prefixed hl_ because imported names share one namespace.

int HL_VERSION = 1;

// Every switch, features before their parts, in the order the settings page and status show them.
string[int] HL_SWITCHES = {
	"outline", "outline.ticks", "outline.glow",
	"colors",
	"finds",
	"zoomed", "zoomed.reddots", "zoomed.digthrough",
	"initials", "initials.farthest", "initials.unusual", "initials.autoopen",
	"links"
};

string hl_pref(string name) {
	return "hellLabyrinth." + name;
}

boolean hl_is_on(string name) {
	int dot = index_of(name, ".");
	if (dot > 0 && get_property(hl_pref(substring(name, 0, dot))) == "false") return false;
	return get_property(hl_pref(name)) != "false";
}

boolean hl_three_different_letters(string set) {
	if (!create_matcher("^[A-Z]{3}$", set).find()) return false;
	string a = substring(set, 0, 1), b = substring(set, 1, 2), c = substring(set, 2, 3);
	return a != b && a != c && b != c;
}

// The first three different letters of a name, upper case, or "" if it has fewer. A room's three words never
// share a first letter, so a set with a repeated letter could never match a room.
string hl_letters_from_name(string name) {
	string out = "";
	string upper = to_upper_case(name);
	for i from 0 to length(upper) - 1 {
		string c = substring(upper, i, i + 1);
		if (length(out) < 3 && create_matcher("[A-Z]", c).find() && !contains_text(out, c)) out += c;
	}
	return length(out) == 3 ? out : "";
}

// Space-separated letter sets, upper case, keeping only sets of exactly three different letters A-Z.
string[int] hl_valid_sets(string text) {
	string[int] out;
	foreach i, word in split_string(text, " ") {
		string set = to_upper_case(word);
		if (hl_three_different_letters(set)) out[count(out)] = set;
	}
	return out;
}

string hl_action_name(string action) {
	if (action == "") return "map";
	if (action == "poi" || action == "adventure" || action == "leave") return action;
	return "other";
}

// The after-script runs for map loads, points of interest, fights and leaving, not for the map's data requests.
boolean hl_hook_runs_for(string action) {
	return action != "other";
}

boolean hl_room_ok(string pos) {
	return create_matcher("^-?\\d+,-?\\d+$", pos).find();
}

// A hook file name: letters, digits, _ and - with the given extension, and never one of this package's own
// files or another relay script (in any case, since file systems may ignore case).
boolean hl_hook_name_ok(string name, string ext) {
	if (!create_matcher("^[A-Za-z0-9_-]+\\." + ext + "$", name).find()) return false;
	string lower = to_lower_case(name);
	return !(starts_with(lower, "crimbo26") || starts_with(lower, "relay_") || starts_with(lower, "hell_labyrinth"));
}

boolean hl_vein_page_used(string page) {
	return contains_text(page, "Giant Vein of Gems") && !contains_text(page, "Take a Bunch");
}

// A JSON string body: quotes and backslashes escaped, and every < written as < so it can't end a script tag.
string hl_json_escape(string text) {
	return text.replace_string("\\", "\\\\").replace_string("\"", "\\\"").replace_string("<", "\\u003c").to_string();
}

string hl_json_bool(string key, boolean value) {
	return "\"" + key + "\": " + (value ? "true" : "false");
}

// The settings object the map page receives: every value resolved, parts already combined with their feature.
string hl_settings_json(boolean show_now) {
	string extra = "";
	foreach i, set in hl_valid_sets(get_property(hl_pref("initials.extra"))) {
		extra += (extra == "" ? "" : ", ") + "\"" + set + "\"";
	}
	return "{\"version\": " + HL_VERSION
		+ ", \"outline\": {" + hl_json_bool("on", hl_is_on("outline")) + ", " + hl_json_bool("ticks", hl_is_on("outline.ticks"))
		+ ", " + hl_json_bool("glow", hl_is_on("outline.glow")) + "}"
		+ ", \"colors\": {" + hl_json_bool("on", hl_is_on("colors")) + "}"
		+ ", \"finds\": {" + hl_json_bool("on", hl_is_on("finds"))
		+ ", " + hl_json_bool("giantVeinUsed", get_property("_hellLabyrinth.giantVeinUsed") == "true") + "}"
		+ ", \"zoomed\": {" + hl_json_bool("on", hl_is_on("zoomed")) + ", " + hl_json_bool("reddots", hl_is_on("zoomed.reddots"))
		+ ", " + hl_json_bool("digthrough", hl_is_on("zoomed.digthrough")) + "}"
		+ ", \"initials\": {" + hl_json_bool("on", hl_is_on("initials")) + ", " + hl_json_bool("farthest", hl_is_on("initials.farthest"))
		+ ", " + hl_json_bool("unusual", hl_is_on("initials.unusual")) + ", " + hl_json_bool("showNow", show_now)
		+ ", \"letters\": \"" + hl_json_escape(hl_letters_from_name(my_name())) + "\", \"extra\": [" + extra + "]}"
		+ ", \"links\": {" + hl_json_bool("on", hl_is_on("links")) + "}}";
}

// Saves the settings form. Only known switches are read: a feature is on only when its field is exactly "on",
// and a part is saved only when its feature is ticked (a greyed-out part isn't sent and keeps its value).
// Extra letters keep only valid sets. Returns the refused sets, space-separated ("" if none).
string hl_apply_form(string[string] fields) {
	foreach i, name in HL_SWITCHES {
		int dot = index_of(name, ".");
		if (dot > 0 && fields[substring(name, 0, dot)] != "on") continue;
		set_property(hl_pref(name), fields[name] == "on" ? "true" : "false");
	}
	string kept = "", refused = "";
	foreach i, word in split_string(fields["initials.extra"], " ") {
		if (word == "") continue;
		if (hl_three_different_letters(to_upper_case(word))) kept += (kept == "" ? "" : " ") + to_upper_case(word);
		else refused += (refused == "" ? "" : " ") + word;
	}
	set_property(hl_pref("initials.extra"), kept);
	return refused;
}
