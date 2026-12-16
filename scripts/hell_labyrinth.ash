// hell_labyrinth.ash: the gCLI command for Endless Hell Labyrinth - IN COLOR. The package works without it; this is
// for checking and changing settings. Type "hell_labyrinth help" for the commands.
import <hell_labyrinth/hell_labyrinth_lib.ash>

string HL_HELLO_TO = "Altoona Brownsdottr";

void hl_help() {
	print("Endless Hell Labyrinth - IN COLOR, version " + HL_VERSION, "blue");
	print_html("<pre>"
		+ "hell_labyrinth help                      this list\n"
		+ "hell_labyrinth status                    every feature and part, your letters, today's vein, hooks\n"
		+ "hell_labyrinth on  &lt;feature&gt;             switch a feature (or one part) on\n"
		+ "hell_labyrinth off &lt;feature&gt;             switch it off\n"
		+ "hell_labyrinth reset                     everything back to on, extra letters cleared\n"
		+ "hell_labyrinth letters &lt;SET&gt; [&lt;SET&gt;...]  extra initials (three different letters each), e.g. ABC XYZ\n"
		+ "hell_labyrinth letters clear             remove the extra initials\n"
		+ "hell_labyrinth vein used | unused        set today's Giant Vein of Gems state by hand\n"
		+ "hell_labyrinth hello                     tell the author you're using it: one short kmail, once\n\n"
		+ "Features and parts:\n"
		+ "  outline   outline.ticks   outline.glow\n"
		+ "  colors    finds    links\n"
		+ "  zoomed    zoomed.reddots   zoomed.digthrough\n"
		+ "  initials  initials.farthest   initials.unusual   initials.autoopen</pre>");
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
	else hl_help();
}
