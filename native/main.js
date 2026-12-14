JSB.require("CardQuickButton");
JSB.require("NativeActions");
JSB.require("PanelBridge");

JSB.newAddon = function (mainPath) {
  return createPanelAddon("com.cardtogemini.addon", mainPath);
};
