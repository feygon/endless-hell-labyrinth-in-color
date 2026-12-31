// hell_labyrinth_lib.ash: settings and input checks shared by the relay override, the settings page and the CLI.
// Every preference is "hellLabyrinth.<name>"; a switch is on unless it is "false", and a part (feature.part) is on
// only if its feature is on too. Names are prefixed hl_ because imported names share one namespace.

// Major.minor; every page script carries the same value as BUILT_FOR.
string HL_VERSION = "1.5.11";

// Every switch, features before their parts, in the order the settings page and status show them.
string[int] HL_SWITCHES = {
	"outline", "outline.ticks", "outline.glow", "outline.close",
	"grid",
	"colors",
	"finds",
	"zoomed", "zoomed.reddots", "zoomed.digthrough",
	"towers", "portals",
	"initials", "initials.farthest", "initials.unusual", "initials.autoopen",
	"links"
};

// The title with COLOR in green, red, gray, blue and purple (shades readable on dark and light backgrounds).
string hl_colored_title() {
	string[int] colors = { "#3cb43c", "#ff4040", "#9a9a9a", "#4d7bff", "#b040e0" };
	string word = "COLOR", out = "";
	for i from 0 to 4 out += "<span style=\"color:" + colors[i] + "\">" + substring(word, i, i + 1) + "</span>";
	return "Endless Hell Labyrinth - IN " + out;
}

// The switches the map page's "Turn this off" button may switch off (towers and portals only), each once.
string[int] hl_page_off_names(string requested) {
	string[int] out;
	boolean[string] seen;
	foreach i, word in split_string(requested, " ") {
		if ((word == "towers" || word == "portals") && !(seen contains word)) {
			seen[word] = true;
			out[count(out)] = word;
		}
	}
	return out;
}

// A button-styled link from the settings page to the labyrinth map.
string hl_map_link() {
	return "<a class=\"go\" href=\"crimbo26.php\">To The Endless Hell Labyrinth</a>";
}

string hl_pref(string name) {
	return "hellLabyrinth." + name;
}

// Switches that are off until switched on (every other switch is on unless "false").
boolean[string] HL_OFF_BY_DEFAULT = $strings[grid];

// The grid was a part of the outline (outline.grid) before 1.4.13; an old setting moves to "grid" once.
void hl_move_old_grid() {
	string old = get_property(hl_pref("outline.grid"));
	if (old == "") return;
	if (get_property(hl_pref("grid")) == "") set_property(hl_pref("grid"), old);
	remove_property(hl_pref("outline.grid"));
}

boolean hl_is_on(string name) {
	int dot = index_of(name, ".");
	if (dot > 0 && get_property(hl_pref(substring(name, 0, dot))) == "false") return false;
	if (HL_OFF_BY_DEFAULT contains name) return get_property(hl_pref(name)) == "true";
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
	if (length(upper) == 0) return out;   // a from-to loop runs backwards when the end is below the start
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

// Defined with the kinds of find, below.
string hl_kinds_json();
void hl_apply_kinds_form(string[string] fields);

// The settings object the map page receives: every value resolved, parts already combined with their feature.
string hl_settings_json(boolean show_now) {
	hl_move_old_grid();
	string extra = "";
	foreach i, set in hl_valid_sets(get_property(hl_pref("initials.extra"))) {
		extra += (extra == "" ? "" : ", ") + "\"" + set + "\"";
	}
	return "{\"version\": \"" + HL_VERSION + "\""
		+ ", \"outline\": {" + hl_json_bool("on", hl_is_on("outline")) + ", " + hl_json_bool("ticks", hl_is_on("outline.ticks"))
		+ ", " + hl_json_bool("glow", hl_is_on("outline.glow")) + ", " + hl_json_bool("close", hl_is_on("outline.close")) + "}"
		+ ", \"grid\": {" + hl_json_bool("on", hl_is_on("grid")) + "}"
		+ ", \"colors\": {" + hl_json_bool("on", hl_is_on("colors")) + "}"
		+ ", \"finds\": {" + hl_json_bool("on", hl_is_on("finds"))
		+ ", " + hl_json_bool("giantVeinUsed", get_property("_hellLabyrinth.giantVeinUsed") == "true") + ", " + hl_kinds_json() + "}"
		+ ", \"zoomed\": {" + hl_json_bool("on", hl_is_on("zoomed")) + ", " + hl_json_bool("reddots", hl_is_on("zoomed.reddots"))
		+ ", " + hl_json_bool("digthrough", hl_is_on("zoomed.digthrough")) + "}"
		+ ", \"towers\": {" + hl_json_bool("on", hl_is_on("towers")) + "}"
		+ ", \"portals\": {" + hl_json_bool("on", hl_is_on("portals")) + "}"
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
	hl_apply_kinds_form(fields);
	return refused;
}

// Kinds of find, for per-kind colors and (at wide zoom) hiding. Columns: key, the label the map draws,
// default color, and whether it can be hidden ("Dig through" and towers have their own switches; a mined
// Giant Vein hides with the unmined one).
record hl_kind_info { string label; string color; boolean hideable; };
string[int] HL_KINDS = { "gemvein", "meatmound", "elf", "whiteboard", "cardboard", "demon", "oven", "vein",
	"veinmined", "digthrough", "unusual", "towers" };
hl_kind_info[string] HL_KIND = {
	"gemvein": new hl_kind_info("A Gem Vein", "#0000ff", true),
	"meatmound": new hl_kind_info("A Meat Mound", "#0000ff", true),
	"elf": new hl_kind_info("A Damned Elf", "#0000ff", true),
	"whiteboard": new hl_kind_info("A Whiteboard", "#008000", true),
	"cardboard": new hl_kind_info("A Cardboard Box", "#008000", true),
	"demon": new hl_kind_info("A Sober Demon", "#c45500", true),
	"oven": new hl_kind_info("An Accursed Oven", "#c45500", true),
	"vein": new hl_kind_info("A Giant Vein of Gems (not mined today)", "#ff0000", true),
	"veinmined": new hl_kind_info("A Giant Vein of Gems (mined today)", "#c45500", false),
	"digthrough": new hl_kind_info("Dig through", "#0033dd", false),
	"unusual": new hl_kind_info("Anything unusual", "#ff0000", true),
	"towers": new hl_kind_info("Towers (big red dots)", "#e00000", false)
};

boolean hl_kind_hideable(string key) {
	return (HL_KIND contains key) && HL_KIND[key].hideable;
}

boolean hl_color_ok(string color) {
	return create_matcher("^#[0-9A-Fa-f]{6}$", color).find();
}

// A kind from what a player types: its key, or its name with or without "A"/"An", "of Gems" and "mined".
string hl_kind_from_words(string words) {
	string w = to_lower_case(words).replace_string("  ", " ").to_string();
	if (HL_KIND contains w) return w;
	w = create_matcher("^an? ", w).replace_first("");
	w = w.replace_string(" of gems", "").to_string();
	string[string] names = {
		"gem vein": "gemvein", "meat mound": "meatmound", "damned elf": "elf", "elf": "elf", "whiteboard": "whiteboard",
		"cardboard box": "cardboard", "cardboard": "cardboard", "sober demon": "demon", "demon": "demon",
		"accursed oven": "oven", "oven": "oven", "giant vein": "vein", "giant vein mined": "veinmined",
		"dig through": "digthrough", "unusual": "unusual", "towers": "towers", "tower": "towers"
	};
	return (names contains w) ? names[w] : "";
}

string[int] hl_hidden_kinds() {
	string[int] out;
	foreach i, key in split_string(get_property(hl_pref("finds.hidden")), " ") {
		if (hl_kind_hideable(key)) out[count(out)] = key;
	}
	return out;
}

// Every kind's color: the player's choice where valid, else the default.
string[string] hl_kind_colors() {
	string[string] out;
	foreach i, key in HL_KINDS out[key] = HL_KIND[key].color;
	foreach i, pair in split_string(get_property(hl_pref("finds.colors")), " ") {
		string[int] kv = split_string(pair, "=");
		if (count(kv) == 2 && (HL_KIND contains kv[0]) && hl_color_ok(kv[1])) out[kv[0]] = to_lower_case(kv[1]);
	}
	return out;
}

void hl_set_kind_color(string key, string color) {
	string kept = "";
	foreach i, pair in split_string(get_property(hl_pref("finds.colors")), " ") {
		if (pair != "" && !starts_with(pair, key + "=")) kept += (kept == "" ? "" : " ") + pair;
	}
	if (color != "") kept += (kept == "" ? "" : " ") + key + "=" + to_lower_case(color);
	set_property(hl_pref("finds.colors"), kept);
}

void hl_set_kind_hidden(string key, boolean hidden) {
	string kept = "";
	foreach i, k in hl_hidden_kinds() if (k != key) kept += (kept == "" ? "" : " ") + k;
	if (hidden) kept += (kept == "" ? "" : " ") + key;
	set_property(hl_pref("finds.hidden"), kept);
}

// The kinds part of the settings object: hidden keys and the full color map.
string hl_kinds_json() {
	string hidden = "", colors = "";
	foreach i, key in hl_hidden_kinds() hidden += (hidden == "" ? "" : ", ") + "\"" + key + "\"";
	string[string] chosen = hl_kind_colors();
	foreach i, key in HL_KINDS colors += (colors == "" ? "" : ", ") + "\"" + key + "\": \"" + chosen[key] + "\"";
	return "\"hidden\": [" + hidden + "], \"colors\": {" + colors + "}";
}

// The kinds table of the settings form (sent with a "kinds" marker): show.<key> ticked or not, color.<key>.
void hl_apply_kinds_form(string[string] fields) {
	if (fields["kinds"] == "" || fields["finds"] != "on") return;
	foreach i, key in HL_KINDS {
		if (hl_kind_hideable(key)) hl_set_kind_hidden(key, fields["show." + key] != "on");
		string color = fields["color." + key];
		if (hl_color_ok(color)) hl_set_kind_color(key, to_lower_case(color) == HL_KIND[key].color ? "" : color);
	}
}

// The gCLI command list, as HTML: shown by "hell_labyrinth help" and at the bottom of the settings page.
string hl_cli_help_html() {
	return "<pre>"
		+ "hell_labyrinth help                      this list\n"
		+ "hell_labyrinth status                    every feature and part, your letters, today's vein, hooks\n"
		+ "hell_labyrinth on  &lt;feature&gt;             switch a feature (or one part) on\n"
		+ "hell_labyrinth off &lt;feature&gt;             switch it off\n"
		+ "hell_labyrinth reset                     everything back to on, extra letters cleared\n"
		+ "hell_labyrinth letters &lt;SET&gt; [&lt;SET&gt;...]  extra initials (three different letters each), e.g. ABC XYZ\n"
		+ "hell_labyrinth letters clear             remove the extra initials\n"
		+ "hell_labyrinth vein used | unused        set today's Giant Vein of Gems state by hand\n"
		+ "hell_labyrinth hide &lt;find&gt;               don't show a kind of find when zoomed out, e.g. hide meat mound\n"
		+ "hell_labyrinth show &lt;find&gt;               show it again\n"
		+ "hell_labyrinth color &lt;find&gt; &lt;#rrggbb&gt;    its color, e.g. color gem vein #8888ff\n"
		+ "hell_labyrinth colors reset              every find back to its default color\n"
		+ "hell_labyrinth hello                     tell the author you're using it: one short kmail, once\n"
		+ "hell_labyrinth uninstall [&lt;reason&gt;]      remove the package; with a reason, first kmails it to the author\n\n"
		+ "Features and parts:\n"
		+ "  outline   outline.ticks   outline.glow   outline.close   grid\n"
		+ "  colors    finds    links\n"
		+ "  zoomed    zoomed.reddots   zoomed.digthrough   towers   portals\n"
		+ "  initials  initials.farthest   initials.unusual   initials.autoopen\n\n"
		+ "Finds: gem vein, meat mound, damned elf, whiteboard, cardboard box, sober demon, accursed oven,\n"
		+ "  giant vein, giant vein mined, dig through, unusual, towers\n"
		+ "  (giant vein mined hides with giant vein; dig through and towers have their own switches above)</pre>";
}

// The kmail "hell_labyrinth uninstall <reason>" sends, or "" without a reason. The reason loses ";" and "|"
// (the gCLI would read them as a new command or the kmail separator) and line breaks, and is capped at 200.
string hl_uninstall_text(string reason) {
	string clean = reason.replace_string(";", "").replace_string("|", "").replace_string("\n", " ").replace_string("\r", " ").to_string();
	clean = create_matcher("^\\s+|\\s+$", clean).replace_all("");
	if (clean == "") return "";
	if (length(clean) > 200) clean = substring(clean, 0, 200);
	return "Uninstalled Endless Hell Labyrinth - IN COLOR " + HL_VERSION + ": " + clean;
}
