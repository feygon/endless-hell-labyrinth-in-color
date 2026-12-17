// hell_labyrinth.ash: the gCLI command for Endless Hell Labyrinth - IN COLOR. The package works without it; this is
// for checking and changing settings. Type "hell_labyrinth help" for the commands.
import <hell_labyrinth/hell_labyrinth_lib.ash>

string HL_HELLO_TO = "Altoona Brownsdottr";

void hl_help() {
	print_html("<b>" + hl_colored_title() + "</b>, version " + HL_VERSION);
	print_html("<pre>"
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
		+ "hell_labyrinth hello                     tell the author you're using it: one short kmail, once\n\n"
		+ "Features and parts:\n"
		+ "  outline   outline.ticks   outline.glow\n"
		+ "  colors    finds    links\n"
		+ "  zoomed    zoomed.reddots   zoomed.digthrough\n"
		+ "  initials  initials.farthest   initials.unusual   initials.autoopen\n\n"
		+ "Finds: gem vein, meat mound, damned elf, whiteboard, cardboard box, sober demon, accursed oven,\n"
		+ "  giant vein, giant vein mined, dig through, unusual, towers (the last four can't be hidden here:\n"
		+ "  a mined vein hides with giant vein; dig through and towers have their own switches)</pre>");
}

boolean hl_known_switch(string name) {
	foreach i, known in HL_SWITCHES if (known == name) return true;
	return false;
}

void hl_status() {
	foreach i, name in HL_SWITCHES {
		print((index_of(name, ".") > 0 ? "    " : "") + name + ": " + (hl_is_on(name) ? "on" : "off"));
	}
	string letters = hl_letters_from_name(my_name());
	print("your letters: " + (letters == "" ? "none" : letters) + "; extra: " + get_property(hl_pref("initials.extra")));
	print("Giant Vein of Gems today: " + (get_property("_hellLabyrinth.giantVeinUsed") == "true" ? "mined" : "not mined"));
	foreach i, hook in split_string("afterScript extraJs", " ") {
		if (get_property(hl_pref(hook)) != "") print(hook + ": " + get_property(hl_pref(hook)), "orange");
	}
}

void hl_letters(string text) {
	if (to_lower_case(text) == "clear") { set_property(hl_pref("initials.extra"), ""); print("Extra letters cleared."); return; }
	string bad = "";
	foreach i, word in split_string(text, " ") {
		if (word != "" && !hl_three_different_letters(to_upper_case(word))) bad += " " + word;
	}
	if (bad != "" || text == "") {
		print("Not saved: each set needs three different letters (refused:" + bad + ").", "red");
		return;
	}
	string kept = "";
	foreach i, set in hl_valid_sets(text) kept += (kept == "" ? "" : " ") + set;
	set_property(hl_pref("initials.extra"), kept);
	print("Extra letters: " + kept);
}

void hl_hello() {
	if (get_property(hl_pref("helloSent")) == "true") { print("You've already said hello. Thanks!"); return; }
	string text = "Hi from a player using Endless Hell Labyrinth - IN COLOR, version " + HL_VERSION;
	if (cli_execute("kmail to " + HL_HELLO_TO + " || " + text)) {
		set_property(hl_pref("helloSent"), "true");
		print("Sent. Thanks for letting me know!");
	} else {
		print("The kmail didn't go through; nothing was recorded, so you can try again.", "red");
	}
}

void hl_hide_show(string words, boolean hide) {
	string key = hl_kind_from_words(words);
	if (key == "") { print("Unknown find \"" + words + "\". Type hell_labyrinth help for the list.", "red"); return; }
	if (!hl_kind_hideable(key)) { print(HL_KIND[key].label + " can't be hidden here.", "red"); return; }
	hl_set_kind_hidden(key, hide);
	print(HL_KIND[key].label + (hide ? " hidden" : " shown") + " when zoomed out. Reload the labyrinth map to see it.");
}

void hl_color(string rest) {
	int space = last_index_of(rest, " ");
	string words = space > 0 ? substring(rest, 0, space) : "", color = space > 0 ? substring(rest, space + 1) : "";
	string key = hl_kind_from_words(words);
	if (key == "" || !hl_color_ok(color)) {
		print("Usage: hell_labyrinth color <find> <#rrggbb>, e.g. color gem vein #8888ff", "red");
		return;
	}
	hl_set_kind_color(key, to_lower_case(color));
	print(HL_KIND[key].label + " is now " + to_lower_case(color) + ". Reload the labyrinth map to see it.");
}

void main(string args) {
	string[int] words = split_string(args.to_lower_case(), " ");
	string command = words[0];
	string rest = length(args) > length(command) ? substring(args, length(command) + 1) : "";
	string option = to_lower_case(rest);
	if ((command == "on" || command == "off") && hl_known_switch(option)) {
		set_property(hl_pref(option), command == "on" ? "true" : "false");
		print(option + " " + command + ". Reload the labyrinth map to see it.");
	} else if (command == "status") hl_status();
	else if (command == "reset") {
		foreach i, name in HL_SWITCHES set_property(hl_pref(name), "true");
		set_property(hl_pref("initials.extra"), "");
		print("Everything on; extra letters cleared.");
	} else if (command == "letters") hl_letters(rest);
	else if (command == "vein" && (option == "used" || option == "unused")) {
		set_property("_hellLabyrinth.giantVeinUsed", option == "used" ? "true" : "false");
		print("Today's Giant Vein of Gems: " + (option == "used" ? "mined" : "not mined") + ".");
	} else if (command == "hello") hl_hello();
	else if (command == "hide" || command == "show") hl_hide_show(rest, command == "hide");
	else if (command == "color") hl_color(rest);
	else if (command == "colors" && option == "reset") { set_property(hl_pref("finds.colors"), ""); print("Every find is back to its default color."); }
	else hl_help();
}
