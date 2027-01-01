// PORTAL LIST: to add a portal, add one line below, inside the braces:
//   "start x,start y": [destination x, destination y, "START INITIALS", "DESTINATION INITIALS"],
// then raise the version (scripts/hell_labyrinth/hell_labyrinth_lib.ash HL_VERSION and every BUILT_FOR) so browsers
// fetch the new list. Rooms on this list get a portal dot and a hover line to their destination, whatever their picture.
// Endless Hell Labyrinth - IN COLOR: where each portal ("A Tear in the World") leads: the list players put together
// on the community spreadsheet (2026-12-27), plus the Pernicious Wasting Museum and Unclean Effluent Orphanage
// portals, with the Deep-Frozen Winter Library portal corrected from 498, 264 to 498, -267, where the map has it.
// The Feculent Effluent Prison portal (118, -381) was added 2026-12-28: 44 portals known as of then. On 2026-12-30, 11
// more (55): three onto the braille island, the wizard picture's set (a Magical Portal into a hub of a Shadow Doorway,
// a Shining Portal and a Tear, then three hat portals, one landing on the staff) and IVD to a two-room island; then the Voodoo Undead Edifice's hat portal (56); 2026-12-31 the Snowy Avalanche Theater onto the braille island (57), then the Detestable Zealot's Fortress onto it too (58), and the Zero-Fun Ligament Nursery (59). Key "x,y" = the
// portal's room; value = [the destination's x, y, the start room's initials, the destination room's initials].
var BUILT_FOR = '1.5.14';
window.hl = window.hl || {};
window.hl.PORTALS = {
  "-505,93": [545, 450, "BCO", "SAJ"],
  "179,-288": [614, 394, "BKN", "JSH"],
  "-634,277": [390, 606, "CFI", "ADC"],
  "-109,-231": [347, 650, "CQA", "CTS"],
  "-62,60": [374, 645, "DAQ", "GZV"],
  "498,-267": [375, 592, "DWL", "GUL"],
  "-423,-288": [588, 305, "EGY", "HSP"],
  "-223,208": [558, 482, "EZF", "UXE"],
  "-259,267": [627, 331, "FCK", "IDF"],
  "-350,252": [264, 602, "FTB", "PGY"],
  "-518,306": [631, 441, "FVT", "CJK"],
  "-219,-267": [524, 487, "FYP", "QUI"],
  "5,43": [398, 582, "HLE", "UNE"],
  "-87,536": [319, 643, "IQT", "AQX"],
  "-151,221": [318, 601, "JAP", "DTV"],
  "428,571": [605, 353, "JMP", "QIK"],
  "-445,423": [584, 477, "KQJ", "AMT"],
  "303,-643": [450, 553, "KVD", "VIW"],
  "277,-501": [308, 631, "LEO", "LKB"],
  "-633,-635": [608, 317, "LNV", "HSA"],
  "193,-38": [459, 567, "MTI", "AUM"],
  "-428,-379": [653, 372, "NVS", "KZG"],
  "168,117": [284, 649, "ONR", "QKD"],
  "-536,483": [597, 385, "POL", "MEP"],
  "-342,470": [415, 590, "QKF", "NAV"],
  "241,398": [569, 503, "RBE", "VYT"],
  "556,-638": [630, 360, "REI", "FSN"],
  "578,288": [363, 628, "RPE", "APX"],
  "503,508": [305, 616, "SFW", "XJM"],
  "556,427": [538, 543, "TIM", "CGZ"],
  "607,-285": [505, 540, "TYL", "JQF"],
  "578,337": [600, 492, "UCS", "JUW"],
  "-105,-238": [-109, -231, "VOF", "CQA"],
  "222,547": [649, 341, "WAS", "SMB"],
  "-316,-341": [467, 617, "WYM", "WCR"],
  "-39,-631": [424, 608, "YKE", "JIN"],
  "545,66": [410, 634, "YLM", "JGK"],
  "-71,626": [595, 413, "ZDP", "GKR"],
  "-6,-7": [573, 542, "ZKX", "CGP"],
  "140,-75": [272, 619, "ZLM", "HZU"],
  "300,599": [438, 623, "ZNT", "MZV"],
  "-596,-372": [357, 607, "PWM", "UOJ"],
  "-471,-350": [484, 561, "UEO", "YIE"],
  "118,-381": [494, 575, "FEP", "BHK"],
  "-75,292": [591, 520, "CJI", "FAE"],
  "599,-431": [530, 469, "PTN", "ASF"],
  "-325,347": [344, 632, "ZPJ", "APO"],
  "539,-125": [536, -119, "EGJ", "CFL"],
  "537,-119": [489, -128, "QEA", "BLZ"],
  "537,-120": [486, -152, "VKP", "JWL"],
  "537,-118": [489, -91, "DAE", "JVK"],
  "477,-148": [532, -119, "KVC", "XJS"],
  "478,-149": [491, -159, "CJQ", "LXM"],
  "491,-158": [477, -148, "HGX", "KVC"],
  "-94,-578": [-228, -557, "IVD", "KYU"],
  "532,-118": [530, -65, "VUE", "EXF"],
  "480,-63": [478, 591, "SAT", "QVN"],
  "-225,-5": [523, 553, "DZF", "RJN"],
  "-81,-26": [397, 625, "ZLN", "XQD"]
};
