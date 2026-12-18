JSB.require("CardQuickButton");
JSB.require("FloatingDockButton");
JSB.require("NativeActions");
JSB.require("PanelBridge");

JSB.newAddon = function (mainPath) {
  return createPanelAddon("com.cardtogemini.addon", mainPath);
};
