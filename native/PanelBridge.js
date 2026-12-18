/* global NSNotificationCenter, copyTextAction, copyImageAction, readClipboardAction, getSelectionAction, appendCommentAction, createChildNoteAction, openUrlAction, loadPrefsAction, savePrefsAction, probeAction, showHudAction, showQuickAskButton, hideQuickAskButton, destroyQuickAskButton, showDockLogoButton, hideDockLogoButton, handleDockLogoPan, destroyDockLogoButton */

function teardownPanelInstance(ctx) {
  if (!ctx || !ctx.panel) return;
  var p = ctx.panel;
  var wasHeadless = Boolean(ctx.headlessPanel);
  ctx.panel = null;
  ctx.headlessPanel = false;
  try { if (typeof p.clearMedia === "function") p.clearMedia(); } catch (e) { /* ignore */ }
  if (wasHeadless) {
    try { if (p.view && typeof p.view.removeFromSuperview === "function") p.view.removeFromSuperview(); } catch (e) { /* ignore */ }
  } else {
    try { if (typeof p.hideFloating === "function") p.hideFloating(); } catch (e) { /* ignore */ }
  }
  try { if (typeof p.teardown === "function") p.teardown(); } catch (e) { /* ignore */ }
}

function layoutPanelInstance(ctx) {
  try {
    if (!ctx || !ctx.panel || !ctx.window || ctx.headlessPanel) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    if (sc && typeof ctx.panel.showFloatingIn === "function") ctx.panel.showFloatingIn(sc);
  } catch (e) { /* ignore */ }
}

function refreshCommandsInstance(ctx) {
  try {
    if (!ctx || !ctx.window) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    if (sc && typeof sc.refreshAddonCommands === "function") sc.refreshAddonCommands();
  } catch (e) { /* ignore */ }
}

function dockToLogoInstance(ctx) {
  if (!ctx) return { ok: false };
  ctx.dockedToLogo = true;
  ctx.pendingReturnToDock = false;
  teardownPanelInstance(ctx);
  showDockLogoButton(ctx);
  refreshCommandsInstance(ctx);
  return { ok: true };
}

function promotePanelVisibleAction(ctx) {
  if (!ctx) return { ok: false };
  ctx.dockedToLogo = false;
  ctx.pendingReturnToDock = false;
  hideDockLogoButton(ctx);
  if (ctx.panel && ctx.headlessPanel) {
    try {
      if (ctx.panel.view) {
        if (typeof ctx.panel.view.removeFromSuperview === "function") ctx.panel.view.removeFromSuperview();
        ctx.panel.view.alpha = 1;
        ctx.panel.view.userInteractionEnabled = true;
      }
    } catch (e) { /* ignore */ }
    ctx.headlessPanel = false;
    layoutPanelInstance(ctx);
    refreshCommandsInstance(ctx);
  }
  return { ok: true };
}

function finishQuickAskAction(ctx, payload) {
  var openRes = { ok: true };
  if (payload && typeof payload.url === "string" && payload.url.trim()) {
    openRes = openUrlAction({ url: payload.url.trim() });
  }
  if (ctx && (ctx.pendingReturnToDock || ctx.headlessPanel)) dockToLogoInstance(ctx);
  return openRes;
}

function consumePendingAskAction(ctx) {
  var pending = ctx && ctx.pendingAsk ? ctx.pendingAsk : null;
  if (ctx) ctx.pendingAsk = null;
  return { ok: true, noteId: pending ? pending.noteId : null, seq: pending ? pending.seq : 0 };
}

function handlePanelMessage(ctx, panel, name, payload) {
  if (name === "copyTextToClipboard") return copyTextAction(payload);
  if (name === "copyImageToClipboard") return copyImageAction(payload);
  if (name === "readClipboard") return readClipboardAction();
  if (name === "getNativeSelection") return getSelectionAction(ctx);
  if (name === "appendCommentNative") return appendCommentAction(payload, ctx.currentTopicId);
  if (name === "createChildNoteNative") return createChildNoteAction(payload, ctx.currentTopicId);
  if (name === "openExternalUrl") return openUrlAction(payload);
  if (name === "loadPrefs") return loadPrefsAction(ctx);
  if (name === "savePrefs") return savePrefsAction(ctx, payload);
  if (name === "consumePendingAsk") return consumePendingAskAction(ctx);
  if (name === "dockToLogo") return dockToLogoInstance(ctx);
  if (name === "finishQuickAsk") return finishQuickAskAction(ctx, payload);
  if (name === "promotePanelVisible") return promotePanelVisibleAction(ctx);
  if (name === "probeCapabilities") return probeAction(panel);
  if (name === "showHud") return showHudAction(ctx, payload);
  if (name === "__closed__") {
    try { if (typeof panel.clearMedia === "function") panel.clearMedia(); } catch (e) { /* ignore */ }
    ctx.panel = null;
    ctx.headlessPanel = false;
    ctx.pendingReturnToDock = false;
    if (!ctx.manuallyClosed) {
      ctx.dockedToLogo = true;
      showDockLogoButton(ctx);
    }
    ctx.manuallyClosed = false;
    refreshCommandsInstance(ctx);
    return { ok: true };
  }
  return { ok: false, error: "未知命令：" + String(name) };
}

function createConfiguredPanel(ctx, silent) {
  var panel = AddonWebPanel.panel();
  if (!panel) {
    if (!silent && ctx.window) Application.sharedInstance().showHUD("请先切换到 CardToGemini 场景模板", ctx.window, 2);
    return null;
  }
  panel.panelWidth = 220;
  panel.maxContentHeight = 640;
  panel.onMessage = function (name, payload) { return handlePanelMessage(ctx, panel, name, payload); };
  return panel.loadPanel() ? panel : null;
}

function openPanelInstance(ctx, silent) {
  if (ctx.headlessPanel) teardownPanelInstance(ctx);
  ctx.dockedToLogo = false;
  hideDockLogoButton(ctx);
  if (!ctx.panel) {
    var panel = createConfiguredPanel(ctx, silent);
    if (!panel) return;
    ctx.panel = panel;
  }
  layoutPanelInstance(ctx);
}

function openHeadlessPanelInstance(ctx) {
  if (ctx.panel && ctx.headlessPanel) return;
  if (ctx.panel) teardownPanelInstance(ctx);
  var panel = createConfiguredPanel(ctx, true);
  if (!panel) return;
  var sc = ctx.window ? Application.sharedInstance().studyController(ctx.window) : null;
  var hostView = sc ? sc.view : null;
  if (hostView && panel.view) {
    try {
      panel.view.frame = { x: -2000, y: -2000, width: 220, height: 86 };
      panel.view.alpha = 0.01;
      panel.view.userInteractionEnabled = false;
      hostView.addSubview(panel.view);
      ctx.panel = panel;
      ctx.headlessPanel = true;
      return;
    } catch (e) { /* fallback */ }
  }
  ctx.panel = panel;
  ctx.headlessPanel = false;
  layoutPanelInstance(ctx);
}

function createPanelAddon(addonid, mainPath) {
  return JSB.defineClass("CardToGeminiAddon : JSExtension", {
    sceneWillConnect: function () {
      self.addonid = addonid;
      self.mainPath = mainPath;
      self.panel = null;
      self.headlessPanel = false;
      self.quickAskBtn = null;
      self.dockLogoBtn = null;
      self.dockLogoPos = null;
      self.dockDragOrigin = null;
      self.dockedToLogo = false;
      self.pendingReturnToDock = false;
      self.manuallyClosed = false;
      self.currentTopicId = null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.quickAskNoteId = null;
      self.quickAskOpenedAt = 0;
      self.askSeq = 0;
      self.pendingAsk = null;
      self.cachedPrefs = null;
      try {
        var c = typeof NSNotificationCenter !== "undefined" ? NSNotificationCenter.defaultCenter() : null;
        if (c) {
          c.addObserverSelectorName(self, "onPopupMenuOnNote:", "PopupMenuOnNote");
          c.addObserverSelectorName(self, "onClosePopupMenuOnNote:", "ClosePopupMenuOnNote");
          c.addObserverSelectorName(self, "onProcessNewExcerpt:", "ProcessNewExcerpt");
        }
      } catch (e) { /* ignore */ }
    },
    sceneDidDisconnect: function () {
      try { if (typeof NSNotificationCenter !== "undefined") NSNotificationCenter.defaultCenter().removeObserver(self); } catch (e) { /* ignore */ }
      destroyQuickAskButton(self);
      destroyDockLogoButton(self);
      teardownPanelInstance(self);
    },
    onPopupMenuOnNote: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var note = sender && sender.userInfo ? sender.userInfo.note : null;
        if (note && note.noteId) {
          var id = String(note.noteId);
          self.lastTappedNoteId = id;
          self.lastTappedNoteTitle = String(note.noteTitle || note.excerptText || "").slice(0, 40);
          self.quickAskNoteId = id;
          self.quickAskOpenedAt = Date.now();
          showQuickAskButton(self, sender);
        }
      } catch (e) { /* ignore */ }
    },
    onClosePopupMenuOnNote: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var closeNote = sender && sender.userInfo ? sender.userInfo.note : null;
        var closeId = closeNote && closeNote.noteId ? String(closeNote.noteId) : "";
        if (closeId && self.quickAskNoteId && closeId !== self.quickAskNoteId) return;
        if (self.quickAskOpenedAt && Date.now() - self.quickAskOpenedAt < 450) return;
        self.quickAskNoteId = null;
        hideQuickAskButton(self);
      } catch (e) { /* ignore */ }
    },
    onQuickAskTap: function (_sender) {
      self.quickAskNoteId = null;
      self.quickAskOpenedAt = 0;
      hideQuickAskButton(self);
      if (!self.lastTappedNoteId) return;
      var visiblePanel = Boolean(self.panel && self.panel.floatingVisible && !self.headlessPanel);
      var runHeadless = Boolean(self.dockedToLogo && !visiblePanel);
      self.pendingReturnToDock = runHeadless;
      self.askSeq = (self.askSeq || 0) + 1;
      var req = { noteId: self.lastTappedNoteId, seq: self.askSeq };
      self.pendingAsk = req;
      if (runHeadless) openHeadlessPanelInstance(self);
      else openPanelInstance(self, false);
      if (self.panel && typeof self.panel.post === "function") self.panel.post("askGemini", req);
    },
    onDockLogoTap: function (_sender) {
      self.pendingReturnToDock = false;
      openPanelInstance(self, false);
      refreshCommandsInstance(self);
    },
    onDockLogoPan: function (gesture) {
      handleDockLogoPan(self, gesture);
    },
    onProcessNewExcerpt: function (sender) {
      try {
        if (!Application.sharedInstance().checkNotifySenderInWindow(sender, self.window)) return;
        var noteid = sender && sender.userInfo ? sender.userInfo.noteid : null;
        if (noteid) self.lastTappedNoteId = String(noteid);
      } catch (e) { /* ignore */ }
    },
    notebookWillOpen: function (topicid) {
      self.currentTopicId = topicid || null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.pendingAsk = null;
      self.manuallyClosed = false;
      self.dockedToLogo = true;
      showDockLogoButton(self);
      refreshCommandsInstance(self);
    },
    notebookWillClose: function () {
      hideQuickAskButton(self);
      hideDockLogoButton(self);
      teardownPanelInstance(self);
      self.currentTopicId = null;
      self.lastTappedNoteId = null;
      self.lastTappedNoteTitle = "";
      self.pendingAsk = null;
      self.dockedToLogo = false;
      self.pendingReturnToDock = false;
      refreshCommandsInstance(self);
    },
    controllerWillLayoutSubviews: function (controller) {
      if (controller !== Application.sharedInstance().studyController(self.window)) return;
      if (self.panel && self.panel.floatingVisible && !self.headlessPanel) layoutPanelInstance(self);
      else if (self.dockedToLogo) showDockLogoButton(self);
    },
    queryAddonCommandStatus: function () {
      return {
        image: "icon.png",
        object: self,
        selector: "togglePanel:",
        checked: Boolean((self.panel && self.panel.floatingVisible && !self.headlessPanel) || self.dockedToLogo),
      };
    },
    togglePanel: function (_sender) {
      if (self.panel && self.panel.floatingVisible && !self.headlessPanel) {
        dockToLogoInstance(self);
        return;
      }
      if (self.dockedToLogo) {
        openPanelInstance(self, false);
        refreshCommandsInstance(self);
        return;
      }
      dockToLogoInstance(self);
    },
  });
}
