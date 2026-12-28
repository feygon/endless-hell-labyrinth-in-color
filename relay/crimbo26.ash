// relay/crimbo26.ash: Endless Hell Labyrinth - IN COLOR. The relay override for the labyrinth page.
// On the map it adds the enabled features' scripts and the settings they read; on actions it records the last
// room, the action, and whether today's Giant Vein of Gems has been mined. Settings: relay_HellLabyrinth.ash or
// the hell_labyrinth gCLI command. Requires KoLmafia r29521 or later.
import <hell_labyrinth/hell_labyrinth_lib.ash>

string hl_script_tag(string file) {
	return "<script src=\"/hell_labyrinth/" + file + "?v=" + HL_VERSION + "\"></script>";
}

void hl_report_bad_hook(string message) {
	if (get_property("_hellLabyrinth.badHookReported") == "true") return;
	set_property("_hellLabyrinth.badHookReported", "true");
	print("hell_labyrinth: " + message, "red");
}

// The player's after-script, run last with no arguments; it reads lastAction and lastRoom.
void hl_run_after_script() {
	string name = get_property(hl_pref("afterScript"));
	if (name == "" || !hl_hook_runs_for(get_property(hl_pref("lastAction")))) return;
	if (!hl_hook_name_ok(name, "ash")) {
		hl_report_bad_hook("afterScript \"" + name + "\" is not an allowed name; ignored.");
		return;
	}
	if (!cli_execute("call " + name)) hl_report_bad_hook("afterScript " + name + " failed.");
}

// Actions (fights, points of interest, leaving one): record state; only a vein check writes a page.
void hl_handle_action(string action, string pos) {
	string name = hl_action_name(action);
	set_property(hl_pref("lastAction"), name);
	if (name == "adventure" && hl_room_ok(pos)) set_property(hl_pref("lastRoom"), pos);
	if (name == "leave" && last_choice() == 1658 && last_decision() == 1) {
		set_property("_hellLabyrinth.giantVeinUsed", "true");
	}
	if (name == "poi" && hl_is_on("finds")) {
		buffer page = visit_url();
		if (hl_vein_page_used(page)) set_property("_hellLabyrinth.giantVeinUsed", "true");
		write(page);
	}
}

// The scripts for the top of the page: settings, the shared helper, and the patches that must be in place
// before the page draws (find colors, copied links).
string hl_head_scripts(boolean show_now) {
	// hellLabyrinthPwd: the session's password hash (the page has it too), for the map's "Turn this off" request.
	string out = "<script>window.hellLabyrinthSettings = " + hl_settings_json(show_now) + "; window.hellLabyrinthPwd = \"" + my_hash() + "\";</script>"
		+ hl_script_tag("common.js");
	if (hl_is_on("finds")) out += hl_script_tag("finds.js");
	if (hl_is_on("links")) out += hl_script_tag("links.js");
	return out;
}

// The scripts for the end of the page: the other features, the player's extra scripts, then the ready event.
string hl_body_scripts() {
	string out = "";
	foreach i, feature in split_string("zoomed colors initials", " ") {
		if (hl_is_on(feature)) out += hl_script_tag(feature + ".js");
	}
	if (hl_is_on("outline") || hl_is_on("grid")) out += hl_script_tag("outline.js");
	if (hl_is_on("portals")) out += hl_script_tag("portal_data.js");
	if (hl_is_on("towers") || hl_is_on("portals")) out += hl_script_tag("markers.js");
	foreach i, name in split_string(get_property(hl_pref("extraJs")), " ") {
		if (name == "") continue;
		if (hl_hook_name_ok(name, "js")) out += "<script src=\"/" + name + "\"></script>";
		else hl_report_bad_hook("extraJs \"" + name + "\" is not an allowed name; ignored.");
	}
	return out + hl_script_tag("ready.js");
}

void hl_handle_map() {
	set_property(hl_pref("lastAction"), "map");
	boolean show_now = hl_is_on("initials.autoopen") && get_property("_hellLabyrinth.initialsShown") != "true";
	if (show_now) set_property("_hellLabyrinth.initialsShown", "true");
	buffer page = visit_url();
	int head = index_of(page, "<head>");
	if (head >= 0) insert(page, head + 6, hl_head_scripts(show_now)); else insert(page, 0, hl_head_scripts(show_now));
	int end = index_of(page, "</body>");
	if (end >= 0) insert(page, end, hl_body_scripts()); else append(page, hl_body_scripts());
	write(page);
}

void main() {
	string[string] fields = form_fields();
	if (fields contains "action") hl_handle_action(fields["action"], fields["pos"]);
	else hl_handle_map();
	hl_run_after_script();
}
