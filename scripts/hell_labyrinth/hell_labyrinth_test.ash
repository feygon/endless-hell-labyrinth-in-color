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

void main() {
	test_letters();
	test_sets();
	test_actions_and_rooms();
	test_hook_names();
	test_vein_and_json();
	test_switches();
	string summary = passed + " passed, " + failed + " failed";
	print(summary, failed == 0 ? "green" : "red");
	logprint("hell_labyrinth_test: " + summary);
}
