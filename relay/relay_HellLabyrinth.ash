// relay_HellLabyrinth.ash: the settings page for Endless Hell Labyrinth - IN COLOR, in the relay browser's script
// menu. Saving needs the player's password hash, so another website can't change settings through the relay.
import <hell_labyrinth/hell_labyrinth_lib.ash>

string[string] HL_LABELS = {
	"outline": "Outline", "outline.ticks": "Door ticks", "outline.glow": "Door glow", "outline.close": "Outline at zoom 40 and up",
	"grid": "Grid (lighter red lines between dug rooms; not when zoomed out far)",
	"colors": "Element colors in accessible mode",
	"finds": "Colored finds",
	"zoomed": "Finds when zoomed out", "zoomed.reddots": "Big red dots for unusual finds",
	"zoomed.digthrough": "\"Dig through\" markers",
	"towers": "Guard towers as big red dots when zoomed out (defeated ones too; hover for its room)",
	"portals": "Portals (A Tear in the World) as big blue dots when zoomed out (hover for where it leads)",
	"initials": "Initials report", "initials.farthest": "Farthest tubs",
	"initials.unusual": "Unusual finds", "initials.autoopen": "Open the report on the first map load each day",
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
		+ (((HL_OFF_BY_DEFAULT contains name) ? get_property(hl_pref(name)) == "true" : get_property(hl_pref(name)) != "false") ? " checked" : "") + ">";
	return "<div class=\"" + (part ? "part" : "feature") + "\">" + box
		+ " <label for=\"" + id + "\">" + hl_html(HL_LABELS[name]) + "</label></div>";
}

string hl_kinds_table();

string hl_settings_form(string message) {
	string letters = hl_letters_from_name(my_name());
	string out = "<form method=\"post\" action=\"relay_HellLabyrinth.ash\">"
		+ "<input type=\"hidden\" name=\"pwd\" value=\"" + my_hash() + "\">"
		+ "<h1>" + hl_colored_title() + " <button type=\"submit\" name=\"save\" value=\"1\">Save</button> " + hl_map_link() + "</h1>";
	out += "<p class=\"msg\" id=\"hl_note\" aria-live=\"polite\">" + hl_html(message) + "</p>";
	foreach i, name in HL_SWITCHES {
		out += hl_checkbox(name);
		if (name == "finds") out += hl_kinds_table();
	}
	out += "<div class=\"part\"><label for=\"hl_extra\">More letters (three different letters each, e.g. ABC XYZ):</label> "
		+ "<input type=\"text\" id=\"hl_extra\" name=\"initials.extra\" size=\"30\" value=\""
		+ hl_html(get_property(hl_pref("initials.extra"))) + "\"></div>"
		+ "<p>Your letters: " + (letters == "" ? "none (fewer than three different letters in your name)"
			: substring(letters, 0, 1) + "." + substring(letters, 1, 2) + "." + substring(letters, 2, 3) + ".") + "</p>"
		+ "</form>";
	return out;
}

// One row per kind of find: show it at wide zoom (where it can be hidden) and its color.
string hl_kinds_table() {
	string[string] colors = hl_kind_colors();
	string[int] hidden = hl_hidden_kinds();
	string out = "<input type=\"hidden\" name=\"kinds\" value=\"1\"><table class=\"kinds\">"
		+ "<tr><th>Find</th><th>Show when zoomed out</th><th>Color</th></tr>";
	foreach i, key in HL_KINDS {
		boolean shown = true;
		foreach j, h in hidden if (h == key) shown = false;
		string show = hl_kind_hideable(key)
			? "<input type=\"checkbox\" id=\"show_" + key + "\" name=\"show." + key + "\" data-feature=\"finds\" aria-label=\"Show "
				+ hl_html(HL_KIND[key].label) + " when zoomed out\"" + (shown ? " checked" : "") + ">"
			: "<span class=\"dim\">" + (key == "veinmined" ? "with the row above" : "own switch") + "</span>";
		out += "<tr><td><label for=\"color_" + key + "\">" + hl_html(HL_KIND[key].label) + "</label></td><td>" + show + "</td>"
			+ "<td><input type=\"color\" id=\"color_" + key + "\" name=\"color." + key + "\" data-feature=\"finds\" value=\"" + colors[key] + "\"></td></tr>";
	}
	return out + "</table><p class=\"dim\">Hidden kinds still show in the map's own labels when zoomed in. "
		+ "To restore the default colors: <code>hell_labyrinth colors reset</code>.</p>";
}

string hl_legend() {
	return "<h2>What the colors mean</h2><ul>"
		+ "<li><span style=\"color:#4d6bff\">Blue</span>: Gem Vein, Meat Mound, Damned Elf; darker blue: Dig through</li>"
		+ "<li><span style=\"color:#2e9e2e\">Green</span>: Whiteboard, Cardboard Box</li>"
		+ "<li><span style=\"color:#e07020\">Burnt orange</span>: Sober Demon, Accursed Oven, Giant Vein of Gems once mined today</li>"
		+ "<li><span style=\"color:#ff4040\">Red</span>: Giant Vein of Gems not yet mined today, and anything unusual; big red dots: towers and unusual finds</li>"
		+ "<li>Accessible mode: red Hot, blue Cold, gray Spooky, green Stench, purple Sleaze</li></ul>"
		+ "<p>Settings are per character.</p>"
		+ "<h2>gCLI commands</h2><p>Type these in KoLmafia's gCLI; they change the same settings as this page.</p>"
		+ hl_cli_help_html();
}

// Greys out a feature's parts as soon as its box is unticked.
string hl_page_script() {
	return "<script>document.querySelectorAll('.feature input').forEach(function (f) {"
		+ " function sync() { document.querySelectorAll('[data-feature=\"' + f.name + '\"]').forEach(function (p) {"
		+ " p.disabled = !f.checked; p.parentNode.style.opacity = f.checked ? 1 : 0.45; }); }"
		+ " f.addEventListener('change', sync); sync(); });"
		// Saves every change at once (the Save button stays for typed letters and as a fallback).
		+ " var form = document.querySelector('form'), note = document.getElementById('hl_note'), timer = null;"
		+ " function save() { var data = new FormData(form); data.append('save', '1');"
		+ " fetch('relay_HellLabyrinth.ash', { method: 'POST', body: new URLSearchParams(data) })"
		+ ".then(function (r) { note.textContent = r.ok ? 'Saved. Reload the labyrinth map to see it.' : 'Not saved; press Save.'; })"
		+ ".catch(function () { note.textContent = 'Not saved; press Save.'; }); }"
		+ " form.addEventListener('change', function (e) { if (e.target.type === 'text') return;"
		+ " clearTimeout(timer); note.textContent = 'Saving...'; timer = setTimeout(save, 300); });</script>";
}

void main() {
	string[string] fields = form_fields();
	string message = "";
	// The map's "Turn this off" button: switches off towers and portals, nothing else.
	if (fields contains "off") {
		if (fields["pwd"] != my_hash()) { write("Not changed: the request didn't come from the map."); return; }
		foreach i, name in hl_page_off_names(fields["off"]) set_property(hl_pref(name), "false");
		write("OK");
		return;
	}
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
		+ ".part { margin-left: 2em; } .feature { margin-top: 8px; } .msg { color: #ffd27f; } .dim { color: #999; }"
		+ ".kinds { margin-left: 2em; border-collapse: collapse; } .kinds td, .kinds th { padding: 2px 10px; text-align: left; }"
		+ "input[type=text] { background: #333; color: #eee; border: 1px solid #666; }"
		+ "button { background: #555; color: #eee; border: 1px solid #888; padding: 2px 10px; }"
		+ "a.go { font-size: 14px; font-weight: normal; background: #2a4a7a; color: #eee; border: 1px solid #888; padding: 3px 10px; text-decoration: none; }"
		+ "a.go:hover, a.go:focus { background: #3a5f99; }"
		+ "code { color: #ffd27f; } pre { background: #262626; border: 1px solid #555; padding: 8px; overflow-x: auto; }</style></head><body>"
		+ hl_settings_form(message) + hl_legend() + hl_page_script() + "</body></html>");
}
