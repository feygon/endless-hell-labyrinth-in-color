# Endless Hell Labyrinth - IN COLOR

A KoLmafia relay script for the Crimbo 2026 Endless Hell Labyrinth map. It makes the map easier to read at every zoom level, records what you find as you zoom out and back in, and finds rooms by your initials. It changes only what you see on `crimbo26.php` and takes no game actions.

## Install

In the KoLmafia gCLI:

```
git checkout https://github.com/feygon/endless-hell-labyrinth-in-color release
```

Then open the labyrinth in the relay browser. Requires KoLmafia r29521 or later.

To update or remove it:

```
git update
git delete feygon-endless-hell-labyrinth-in-color-release
```

or `hell_labyrinth uninstall [<reason>]`, if you want to tell me what's up.

**Before installing:** KoLmafia runs one override per page. If you already have a `relay/crimbo26.ash` from another script, back it up: this replaces it, and uninstalling deletes it, so put your backup back afterwards.

**libraryaddict's labyrinth script** is now `crimbohell` and works alongside this one; if you installed it as `crimbo26`, run `git update`.

## What it adds

| Feature | What you see |
|---|---|
| Outline | A scarlet line around the explored area and around every pocket inside it that has a "Dig through", with a gap and green door ticks wherever one leads out. Below zoom 40 a soft glow marks the doors (and replaces the "Dig through" dots); at zoom 40 and up the line stays, without the glow. A pocket with no "Dig through" is left as plain empty space |
| Element colors | In accessible mode, links under "Hellish Area to Fight" in red (Hot), blue (Cold), dark gray (Spooky), green (Stench) and purple (Sleaze); hover for the element's name. A Hide/Show button folds that list, and it stays folded when you come back |
| Colored finds | Each kind of find in its own color; a Giant Vein of Gems is red until you mine it for the day, then burnt orange |
| Finds when zoomed out | Finds and "Dig through" stay visible below the zoom where the map stops drawing labels: text, then dots, then specks; towers and unusual finds are big red dots |
| Initials report | An "Initials" link lists, first, the newest Giant Veins of Gems (5 of each element, with when each was first seen; press Refresh or F5 to catch new ones), then the rooms whose three words have your initials in any order, with each room's element, position and distance; plus the farthest tub of each type, unusual finds, and a table of the 26 kinds of room and the item each gives. In "More letters", ALT-O lists the Orphanages whose other two words start with two of A, L, T (ALO, ATO, LTO). Every section folds (closed ones stay closed), and the bottom offers three bookmarklets to drag to your bookmarks bar: Install gem words (once per browser), Sort & Color and Execute (they're also at the top of accessible mode, where Install gem words and Sort & Color can be run with a click). It opens by itself once a day |
| Shareable links | "Copy link" gives a kingdomofloathing.com address that works for other players |
| Guard towers and portals | Below zoom 120, a red dot for every guard tower (defeated ones included) and a blue dot for every portal. Hover one for its room and element, and for a portal, where it leads (all 43, from the community's spadework) |
| Lines | Click tower and portal dots to join them, and click a line to remove it. Undo, Clear and Destinations (a dashed line from each joined portal to where it leads) sit at the map's left edge; the first closed loop gets a ring and a dot at its center; the Show buttons limit the dots to the elements you pick; Turn this off switches towers and portals off and clears the lines. Saved in your browser |
| Grid | Lighter red lines between dug rooms from zoom 6 up, with or without the outline (off by default) |

**Your letters** are the first three *different* letters of your character name: Unnoterg is U.N.O., not U.N.N. A room's three words never share a first letter, so a set with a repeated letter could never match. Extra sets for alts follow the same rule.

**Dot colors:** blue Gem Vein, Meat Mound, Damned Elf (darker blue: Dig through); green Whiteboard, Cardboard Box; burnt orange Sober Demon, Accursed Oven, mined Giant Vein of Gems; red unmined Giant Vein of Gems and anything unusual.

## Portal destinations

Where each portal leads is in `relay/hell_labyrinth/portal_data.js`: one line per portal, `"x,y": [dest x, dest y, "ABC", "XYZ"]` (the start and destination rooms' initials). Add a line there for a newly found portal and raise the version so browsers load the new list. Any room on the list gets a portal dot and a hover line, even when it isn't "A Tear in the World" (the wizard set's Magical Portal, Shadow Doorway and Shining Portal).

## Settings

Every feature and its parts can be switched off, and each kind of find can be hidden when zoomed out (it still shows in the map's own labels up close) or given your own color. Pick **HellLabyrinth** from the relay browser's script menu (its **To The Endless Hell Labyrinth** button opens the map), or use the gCLI. Settings are per character.

```
hell_labyrinth help                      this list
hell_labyrinth status                    every feature and part, your letters, today's vein, hooks
hell_labyrinth on  <feature>             switch a feature (or one part) on
hell_labyrinth off <feature>             switch it off
hell_labyrinth reset                     everything back to on, extra letters cleared
hell_labyrinth letters <SET> [<SET>...]  extra initials (three different letters each), e.g. ABC XYZ
hell_labyrinth letters clear             remove the extra initials
hell_labyrinth vein used | unused        set today's Giant Vein of Gems state by hand
hell_labyrinth hello                     tell the author you're using it: one short kmail, once
hell_labyrinth uninstall [<reason>]      remove the package; with a reason, first kmails it to the author
hell_labyrinth hide <find>               don't show a kind of find when zoomed out, e.g. hide meat mound
hell_labyrinth show <find>               show it again
hell_labyrinth color <find> <#rrggbb>    its color, e.g. color gem vein #8888ff
hell_labyrinth colors reset              every find back to its default color

Features and parts:
  outline   outline.ticks   outline.glow   outline.close
  colors    finds    links    grid    towers    portals
  zoomed    zoomed.reddots   zoomed.digthrough
  initials  initials.farthest   initials.unusual   initials.autoopen
```

`hello` and `uninstall <reason>` are optional and never automatic: each sends one kmail to Altoona Brownsdottr, which shows your character name and nothing else (for `uninstall`, your reason). If you uninstall, please use `hell_labyrinth uninstall <reason>` so I can fix what went wrong.

## Hooks for your own scripts

Since there can be only one `crimbo26.ash`, two settings let you add your own code. Set them with `set` in the gCLI. **Hook scripts run with your full KoLmafia access: name only scripts you trust.**

- `hellLabyrinth.afterScript`: an ASH script, run with no arguments as the override's last step on map loads, points of interest, fights and leaving (not the map's own data requests). Its `main` must take no parameters. It can read `hellLabyrinth.lastAction` (`map`, `poi`, `adventure`, `leave` or `other`) and `hellLabyrinth.lastRoom` (`x,y`, the last room fought in). On map loads it runs before the page is sent; on actions, before KoLmafia sends the request to KoL, so it can't see a fight's result. It must not write output, visit pages or take game actions. If it fails or aborts, KoLmafia's red "aborted" status may show.
- `hellLabyrinth.extraJs`: space-separated `.js` files in `relay/`, added at the end of the map page. Once the features have started, the page fires `hellLabyrinth:ready` on `window`, with the settings as `event.detail`.

Names are letters, digits, `_` and `-` only, and can't start with `crimbo26`, `relay_` or `hell_labyrinth`.

## Problems

Run `call hell_labyrinth_test` in the gCLI and include its last line with your report in the forum thread: https://kolmafia.us/threads/crimbo-endless-hell-labyrinth-in-color.33168/

## License

BSD 3-Clause, the same as KoLmafia. See `LICENSE`.

## AI assistance

This change was written with AI assistance (Claude Opus 5.5) under the direction of the human author, a professional software developer of legacy WPF and .NET desktop applications dating back as far as 2003. This isn't vibe coding: the change was specified first, scored against a written requirements rubric, and reviewed by the author before submission.

Rubric: https://feygon.github.io/KoLMafiaDiscussion/rubric
