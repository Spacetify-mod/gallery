// No Window Buttons: a top bar without minimize, maximize and close.
//
// Spotify draws these buttons itself and can hide them; this asks it to.
// F8 shows or hides them at any time. The window still moves by dragging
// the top bar and closes with Alt + F4 (Cmd + Q on a Mac).

const t = (en, fr) => (String(document.documentElement.lang || "").toLowerCase().startsWith("fr") ? fr : en);

function apply() {
  const hidden = !!spacetify.settings.get("hidden");
  spacetify.window.setControlsVisible(!hidden).catch((error) => {
    spacetify.log.warn(t("Spotify could not hide its window buttons:", "Spotify n'a pas pu cacher ses boutons de fenêtre :"), error);
  });
}

spacetify.keyboard.add("f8", () => spacetify.settings.set("hidden", !spacetify.settings.get("hidden")));
spacetify.settings.onChange(apply);
// Spotify's services are ready a little after the page.
spacetify.player.ready().then(apply, apply);
