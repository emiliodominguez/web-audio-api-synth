import { applyDocumentStyles } from "./shared/styles";
import { setSynthControls, renderControls } from "./synth/controls";
import { setPresets } from "./synth/presets";
import { restoreSettings } from "./shared/settings";
import { setSynthKeys, setPerformanceControls } from "./synth/keys";
import { setTheme } from "./shared/theme";
import { drawScope } from "./synth/screen";
import { updateScreen } from "./shared/display";
import { getElement } from "./shared/dom";
import { setMidiAccess } from "./synth/midi";

applyDocumentStyles();

setSynthControls();
setPresets();
restoreSettings();
setSynthKeys();
setPerformanceControls();
setTheme();
renderControls();
updateScreen("note", "—");
updateScreen("midiAccess", "MIDI off");
getElement("#midi-button").addEventListener("click", setMidiAccess);
requestAnimationFrame(drawScope);
