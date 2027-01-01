// hell_labyrinth_test.ash: tests for the shared library. Run with: call hell_labyrinth_test
import <hell_labyrinth/hell_labyrinth_lib.ash>

boolean hl_switch_listed(string name) {
	foreach i, n in HL_SWITCHES if (n == name) return true;
	return false;
}


int passed = 0;
int failed = 0;

void check(string label, boolean ok) {
	if (ok) passed += 1; else failed += 1;
	string line = (ok ? "PASS " : "FAIL ") + label;
	print(line, ok ? "green" : "red");
	logprint("hell_labyrinth_test: " + line);
}

string joined(string[int] parts) {
	string out = "";
	foreach i, part in parts out += (out == "" ? "" : " ") + part;
	return out;
}

void test_letters() {
	check("letters Unnoterg", hl_letters_from_name("Unnoterg") == "UNO");
	check("letters Llama Bob", hl_letters_from_name("Llama Bob") == "LAM");
	check("letters Anna Tobb", hl_letters_from_name("Anna Tobb") == "ANT");
	check("letters Aa Bb Cc", hl_letters_from_name("Aa Bb Cc") == "ABC");
	check("letters Xx9x", hl_letters_from_name("Xx9x") == "");
	check("letters Q", hl_letters_from_name("Q") == "");
}

void test_sets() {
	check("valid sets", joined(hl_valid_sets("abc AAB ABCD xyz <script>")) == "ABC XYZ");
	check("valid sets empty", count(hl_valid_sets("")) == 0);
}

void test_actions_and_rooms() {
	check("action empty", hl_action_name("") == "map");
	check("action poi", hl_action_name("poi") == "poi");
	check("action adventure", hl_action_name("adventure") == "adventure");
	check("action leave", hl_action_name("leave") == "leave");
	check("action crafted", hl_action_name("x;echo INJECTED") == "other");
	check("hook runs for map", hl_hook_runs_for("map"));
	check("hook runs for adventure", hl_hook_runs_for("adventure"));
	check("hook skips map data requests", !hl_hook_runs_for("other"));
	check("room 130,186", hl_room_ok("130,186"));
	check("room -9,0", hl_room_ok("-9,0"));
	check("room 1,2;x", !hl_room_ok("1,2;x"));
	check("room ../1,2", !hl_room_ok("../1,2"));
	check("room empty", !hl_room_ok(""));
	check("room 1, 2", !hl_room_ok("1, 2"));
}

void test_hook_names() {
	check("hook my_hook.ash", hl_hook_name_ok("my_hook.ash", "ash"));
	check("hook crimbo26.ash", !hl_hook_name_ok("crimbo26.ash", "ash"));
	check("hook Crimbo26.ash", !hl_hook_name_ok("Crimbo26.ash", "ash"));
	check("hook RELAY_x.ash", !hl_hook_name_ok("RELAY_x.ash", "ash"));
	check("hook relay_X.ash", !hl_hook_name_ok("relay_X.ash", "ash"));
	check("hook Hell_Labyrinth_lib.ash", !hl_hook_name_ok("Hell_Labyrinth_lib.ash", "ash"));
	check("hook ../x.ash", !hl_hook_name_ok("../x.ash", "ash"));
	check("hook a b.ash", !hl_hook_name_ok("a b.ash", "ash"));
	check("hook x.js as ash", !hl_hook_name_ok("x.js", "ash"));
	check("hook extra.js", hl_hook_name_ok("extra.js", "js"));
}

void test_vein_and_json() {
	check("vein offers", !hl_vein_page_used("<b>A Giant Vein of Gems</b> <input value='Take a Bunch'>"));
	check("vein used", hl_vein_page_used("<b>A Giant Vein of Gems</b> You've already mined here today."));
	check("vein unrelated", !hl_vein_page_used("<b>A Cold Tub</b>"));
	check("json escape", !contains_text(hl_json_escape("</script>"), "<"));
	check("json settings", !contains_text(hl_settings_json(false), "<"));
}

void test_switches() {
	string feature = hl_pref("outline");
	string part = hl_pref("outline.ticks");
	string saved_feature = get_property(feature);
	string saved_part = get_property(part);
	set_property(feature, "");
	set_property(part, "");
	check("switch unset is on", hl_is_on("outline") && hl_is_on("outline.ticks"));
	set_property(part, "false");
	check("switch false is off", !hl_is_on("outline.ticks"));
	set_property(part, "true");
	set_property(feature, "false");
	check("part off when feature off", !hl_is_on("outline.ticks"));
	set_property(feature, saved_feature);
	set_property(part, saved_part);
	check("map page may turn off only towers and portals", joined(hl_page_off_names("towers outline portals towers <b>")) == "towers portals");
	check("map link goes to the labyrinth", contains_text(hl_map_link(), "href=\"crimbo26.php\"") && contains_text(hl_map_link(), ">To The Endless Hell Labyrinth</a>"));
	check("switch list", count(HL_SWITCHES) == 17);
	check("portals switch, on by default, in the settings", hl_switch_listed("portals") && hl_is_on("portals") && contains_text(hl_settings_json(false), "\"portals\": {\"on\": true}"));
	check("towers switch, on by default, in the settings", hl_switch_listed("towers") && hl_is_on("towers") && contains_text(hl_settings_json(false), "\"towers\": {\"on\": true}"));
	check("version 1.5.14 in settings", contains_text(hl_settings_json(false), "\"version\": \"1.5.14\""));
	check("uninstall text with a reason", hl_uninstall_text("too slow on my laptop") == "Uninstalled Endless Hell Labyrinth - IN COLOR 1.5.14: too slow on my laptop");
	check("uninstall text without a reason", hl_uninstall_text("   ") == "");
	check("uninstall reason cleaned", hl_uninstall_text("bad; git delete x || y") == "Uninstalled Endless Hell Labyrinth - IN COLOR 1.5.14: bad git delete x  y");
	string long_reason = "";
	for i from 1 to 500 long_reason += "x";
	check("uninstall reason capped", length(hl_uninstall_text(long_reason)) <= 260);
	check("command list shared", contains_text(hl_cli_help_html(), "hell_labyrinth colors reset") && contains_text(hl_cli_help_html(), "&lt;find&gt;") && !contains_text(hl_cli_help_html(), "last four"));
	check("colored title", contains_text(hl_colored_title(), ">C</span>") && contains_text(hl_colored_title(), "#b040e0\">R</span>"));
}


// Saves and restores every package preference around a form test.
string[string] hl_saved_prefs() {
	string[string] saved;
	foreach i, name in HL_SWITCHES saved[name] = get_property(hl_pref(name));
	saved["initials.extra"] = get_property(hl_pref("initials.extra"));
	saved["afterScript"] = get_property(hl_pref("afterScript"));
	saved["finds.hidden"] = get_property(hl_pref("finds.hidden"));
	saved["finds.colors"] = get_property(hl_pref("finds.colors"));
	return saved;
}

void hl_restore_prefs(string[string] saved) {
	foreach name, value in saved set_property(hl_pref(name), value);
}

void test_form() {
	string[string] saved = hl_saved_prefs();
	foreach i, name in HL_SWITCHES set_property(hl_pref(name), "");
	set_property(hl_pref("outline.glow"), "false");
	string[string] form;
	form["outline"] = "";          // unticked: its parts are not sent
	form["colors"] = "yes";        // not exactly "on"
	form["finds"] = "on";
	form["initials"] = "on";
	form["initials.farthest"] = "on";
	form["initials.extra"] = "abc AAB xyz";
	form["afterScript"] = "evil.ash";
	form["bogus"] = "on";
	string refused = hl_apply_form(form);
	check("form feature unticked is off", get_property(hl_pref("outline")) == "false");
	check("form keeps parts of an unticked feature", get_property(hl_pref("outline.glow")) == "false"
		&& get_property(hl_pref("outline.ticks")) == "");
	check("form 'yes' is off", get_property(hl_pref("colors")) == "false");
	check("form 'on' is on", get_property(hl_pref("finds")) == "true");
	check("form part of a ticked feature saved", get_property(hl_pref("initials.farthest")) == "true"
		&& get_property(hl_pref("initials.unusual")) == "false");
	check("form extra letters validated", get_property(hl_pref("initials.extra")) == "ABC XYZ");
	check("form names refused sets", contains_text(refused, "AAB"));
	check("form ignores afterScript", get_property(hl_pref("afterScript")) == saved["afterScript"]);
	hl_restore_prefs(saved);
}


void test_kinds() {
	string[string] saved = hl_saved_prefs();
	check("kind meat mound", hl_kind_from_words("meat mound") == "meatmound");
	check("kind A Gem Vein", hl_kind_from_words("A Gem Vein") == "gemvein");
	check("kind giant vein mined", hl_kind_from_words("giant vein mined") == "veinmined");
	check("kind giant vein", hl_kind_from_words("Giant Vein of Gems") == "vein");
	check("kind dig through", hl_kind_from_words("dig through") == "digthrough");
	check("kind unknown", hl_kind_from_words("banana") == "");
	check("color ok", hl_color_ok("#8888ff") && hl_color_ok("#ABCDEF"));
	check("color bad", !hl_color_ok("red") && !hl_color_ok("#12345") && !hl_color_ok("#1234567") && !hl_color_ok("#12345g"));
	check("towers can't be hidden", !hl_kind_hideable("towers") && !hl_kind_hideable("digthrough") && hl_kind_hideable("meatmound"));
	string saved_hidden = get_property(hl_pref("finds.hidden"));
	string saved_colors = get_property(hl_pref("finds.colors"));
	set_property(hl_pref("finds.hidden"), "meatmound gemvein banana towers");
	set_property(hl_pref("finds.colors"), "meatmound=#112233 oven=red gemvein=#ABCDEF bad=#000000");
	string[int] hidden = hl_hidden_kinds();
	check("hidden kinds validated", count(hidden) == 2 && hidden[0] == "meatmound" && hidden[1] == "gemvein");
	string[string] colors = hl_kind_colors();
	check("colors validated", colors["meatmound"] == "#112233" && colors["gemvein"] == "#abcdef"
		&& colors["oven"] == "#c45500" && colors["vein"] == "#ff0000" && !(colors contains "bad"));
	string json = hl_settings_json(false);
	check("json has hidden and colors", contains_text(json, "\"hidden\": [\"meatmound\", \"gemvein\"]")
		&& contains_text(json, "\"meatmound\": \"#112233\""));
	string[string] form;
	form["finds"] = "on";
	form["kinds"] = "1";
	form["show.gemvein"] = "on";
	form["color.meatmound"] = "#445566";
	form["color.oven"] = "javascript:x";
	hl_apply_form(form);
	string[int] hidden_after = hl_hidden_kinds();
	boolean meat_hidden = false, gem_hidden = false;
	foreach i, k in hidden_after { if (k == "meatmound") meat_hidden = true; if (k == "gemvein") gem_hidden = true; }
	check("form unticked show hides", meat_hidden && !gem_hidden);
	check("form saves good colors only", hl_kind_colors()["meatmound"] == "#445566" && hl_kind_colors()["oven"] == "#c45500");
	set_property(hl_pref("finds.hidden"), saved_hidden);
	set_property(hl_pref("finds.colors"), saved_colors);
	hl_restore_prefs(saved);
}

void test_grid_default() {
	string[string] saved = hl_saved_prefs();
	string old_grid = get_property(hl_pref("outline.grid"));
	foreach i, name in HL_SWITCHES set_property(hl_pref(name), "");
	set_property(hl_pref("outline.grid"), "");
	check("grid is off until switched on", !hl_is_on("grid") && hl_is_on("outline.glow"));
	check("grid off in the settings object", contains_text(hl_settings_json(false), "\"grid\": {\"on\": false}"));
	set_property(hl_pref("grid"), "true");
	check("grid on when switched on", hl_is_on("grid") && contains_text(hl_settings_json(false), "\"grid\": {\"on\": true}"));
	set_property(hl_pref("outline"), "false");
	check("grid stays on with the outline off", hl_is_on("grid") && contains_text(hl_settings_json(false), "\"outline\": {\"on\": false"));
	set_property(hl_pref("grid"), "");
	set_property(hl_pref("outline.grid"), "true");
	hl_settings_json(false);
	check("an old outline.grid setting moves to grid", hl_is_on("grid") && get_property(hl_pref("outline.grid")) == "");
	hl_restore_prefs(saved);
	set_property(hl_pref("outline.grid"), old_grid);
}

void main() {
	test_letters();
	test_sets();
	test_actions_and_rooms();
	test_hook_names();
	test_vein_and_json();
	test_switches();
	test_form();
	test_grid_default();
	test_kinds();
	string summary = passed + " passed, " + failed + " failed";
	print(summary, failed == 0 ? "green" : "red");
	logprint("hell_labyrinth_test: " + summary);
}
