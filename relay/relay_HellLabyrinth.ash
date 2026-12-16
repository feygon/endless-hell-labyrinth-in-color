// relay_HellLabyrinth.ash: the settings page for Endless Hell Labyrinth - IN COLOR, in the relay browser's script
// menu. Saving needs the player's password hash, so another website can't change settings through the relay.
import <hell_labyrinth/hell_labyrinth_lib.ash>

string[string] HL_LABELS = {
	"outline": "Outline below zoom 40", "outline.ticks": "Door ticks", "outline.glow": "Door glow",
	"colors": "Element colors in accessible mode",
	"finds": "Colored finds",
	"zoomed": "Finds when zoomed out", "zoomed.reddots": "Big red dots (towers, unusual finds)",
	"zoomed.digthrough": "\"Dig through\" markers",
	"initials": "Initials report", "initials.farthest": "Farthest tubs and Meat Mound",
	"initials.unusual": "Unusual finds", "initials.autoopen": "Open by itself once a day",
	"links": "Shareable \"Copy link\""
};

string hl_html(string text) {
	return text.replace_string("&", "&amp;").replace_string("<", "&lt;").replace_string(">", "&gt;").replace_string("\"", "&quot;").to_string();
}

string hl_checkbox(string name) {
	string id = "hl_" + name.replace_string(".", "_");
	boolean part = index_of(name, ".") > 0;
	string box = "<input type=\"checkbox\" id=\"" + id + "\" name=\"" + name + "\""
		+ (part ? " data-feature=\"" + substring(name, 0, index_of(name, ".")) + "\"" : "")
		+ (get_property(hl_pref(name)) != "false" ? " checked" : "") + ">";
	return "<div class=\"" + (part ? "part" : "feature") + "\">" + box
		+ " <label for=\"" + id + "\">" + hl_html(HL_LABELS[name]) + "</label></div>";
}

string hl_settings_form(string message) {
	string letters = hl_letters_from_name(my_name());
	string out = "<form method=\"post\" action=\"relay_HellLabyrinth.ash\">"
		+ "<input type=\"hidden\" name=\"pwd\" value=\"" + my_hash() + "\">"
		+ "<h1>Endless Hell Labyrinth - IN COLOR <button type=\"submit\" name=\"save\" value=\"1\">Save</button></h1>";
	if (message != "") out += "<p class=\"msg\">" + hl_html(message) + "</p>";
	foreach i, name in HL_SWITCHES out += hl_checkbox(name);
	out += "<div class=\"part\"><label for=\"hl_extra\">More letters (three different letters each, e.g. ABC XYZ):</label> "
		+ "<input type=\"text\" id=\"hl_extra\" name=\"initials.extra\" size=\"30\" value=\""
		+ hl_html(get_property(hl_pref("initials.extra"))) + "\"></div>"
		+ "<p>Your letters: " + (letters == "" ? "none (fewer than three different letters in your name)"
			: substring(letters, 0, 1) + "." + substring(letters, 1, 2) + "." + substring(letters, 2, 3) + ".") + "</p>"
		+ "</form>";
	return out;
}

string hl_legend() {
	return "<h2>What the colors mean</h2><ul>"
		+ "<li><span style=\"color:#4d6bff\">Blue</span>: Gem Vein, Meat Mound, Damned Elf; darker blue: Dig through</li>"
		+ "<li><span style=\"color:#2e9e2e\">Green</span>: Whiteboard, Cardboard Box</li>"
		+ "<li><span style=\"color:#e07020\">Burnt orange</span>: Sober Demon, Accursed Oven, Giant Vein of Gems once mined today</li>"
		+ "<li><span style=\"color:#ff4040\">Red</span>: Giant Vein of Gems not yet mined today, and anything unusual; big red dots: towers and unusual finds</li>"
		+ "<li>Accessible mode: red Hot, blue Cold, gray Spooky, green Stench, purple Sleaze</li></ul>"
		+ "<p>Settings are per character. In the gCLI, <code>hell_labyrinth help</code> lists commands.</p>";
}

// Greys out a feature's parts as soon as its box is unticked.
string hl_page_script() {
	return "<script>document.querySelectorAll('.feature input').forEach(function (f) {"
		+ " function sync() { document.querySelectorAll('[data-feature=\"' + f.name + '\"]').forEach(function (p) {"
		+ " p.disabled = !f.checked; p.parentNode.style.opacity = f.checked ? 1 : 0.45; }); }"
		+ " f.addEventListener('change', sync); sync(); });</script>";
}

void main() {
	string[string] fields = form_fields();
	string message = "";
	if (fields contains "save") {
		if (fields["pwd"] != my_hash()) {
			message = "Not saved: the request didn't come from this page.";
		} else {
			string refused = hl_apply_form(fields);
			message = "Saved. Reload the labyrinth map to see the changes."
				+ (refused == "" ? "" : " Not kept (each set needs three different letters): " + refused + ".");
		}
	}
	write("<!DOCTYPE html><html><head><title>Endless Hell Labyrinth - IN COLOR</title><style>"
		+ "body { background: #1a1a1a; color: #dcdcdc; font: 14px sans-serif; margin: 20px; }"
		+ ".part { margin-left: 2em; } .feature { margin-top: 8px; } .msg { color: #ffd27f; }"
		+ "input[type=text] { background: #333; color: #eee; border: 1px solid #666; }"
		+ "button { background: #555; color: #eee; border: 1px solid #888; padding: 2px 10px; }"
		+ "code { color: #ffd27f; }</style></head><body>"
		+ hl_settings_form(message) + hl_legend() + hl_page_script() + "</body></html>");
}
