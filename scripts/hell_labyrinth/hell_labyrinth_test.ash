// hell_labyrinth_test.ash: tests for the shared library. Run with: call hell_labyrinth_test
import <hell_labyrinth/hell_labyrinth_lib.ash>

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
	check("switch list", count(HL_SWITCHES) == 13);
}


// Saves and restores every package preference around a form test.
string[string] hl_saved_prefs() {
	string[string] saved;
	foreach i, name in HL_SWITCHES saved[name] = get_property(hl_pref(name));
	saved["initials.extra"] = get_property(hl_pref("initials.extra"));
	saved["afterScript"] = get_property(hl_pref("afterScript"));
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

void main() {
	test_letters();
	test_sets();
	test_actions_and_rooms();
	test_hook_names();
	test_vein_and_json();
	test_switches();
	test_form();
	string summary = passed + " passed, " + failed + " failed";
	print(summary, failed == 0 ? "green" : "red");
	logprint("hell_labyrinth_test: " + summary);
}
