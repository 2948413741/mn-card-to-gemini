/* global UIButton, UIColor, UIImage, NSData, UIFont, UIPanGestureRecognizer, NSUserDefaults */

var DOCK_POS_KEY = "com.cardtogemini.dockpos.v1";
var DOCK_BTN_SIZE = 44;

function clampDockVal(val, min, max) {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

function loadDockPos() {
  try {
    if (typeof NSUserDefaults !== "undefined" && typeof NSUserDefaults.standardUserDefaults === "function") {
      var raw = NSUserDefaults.standardUserDefaults().objectForKey(DOCK_POS_KEY);
      if (raw) {
        var parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        if (parsed && typeof parsed.x === "number" && typeof parsed.y === "number") {
          return { x: parsed.x, y: parsed.y };
        }
      }
    }
  } catch (e) { /* ignore */ }
  return null;
}

function saveDockPos(x, y) {
  try {
    if (typeof NSUserDefaults !== "undefined" && typeof NSUserDefaults.standardUserDefaults === "function") {
      var ud = NSUserDefaults.standardUserDefaults();
      if (ud && typeof ud.setObjectForKey === "function") {
        ud.setObjectForKey(JSON.stringify({ x: Math.round(x), y: Math.round(y) }), DOCK_POS_KEY);
        if (typeof ud.synchronize === "function") ud.synchronize();
      }
    }
  } catch (e) { /* ignore */ }
}

function ensureDockLogoButton(ctx, hostView) {
  if (ctx.dockLogoBtn) {
    if (ctx.dockLogoBtn.superview !== hostView) {
      hostView.addSubview(ctx.dockLogoBtn);
    }
    return ctx.dockLogoBtn;
  }
  if (typeof UIButton === "undefined") return null;
  var btn = UIButton.buttonWithType(0);
  if (!btn) return null;

  var isDark = false;
  try {
    var theme = Application.sharedInstance().currentTheme;
    isDark = theme === "Dark" || theme === "Black" || theme === "Gray";
  } catch (e) { /* ignore */ }

  if (typeof UIColor !== "undefined") {
    btn.backgroundColor = UIColor.colorWithHexString(isDark ? "#1E2330" : "#FFFFFF");
  }
  if (btn.layer) {
    btn.layer.cornerRadius = DOCK_BTN_SIZE / 2;
    btn.layer.borderWidth = 0;
    try {
      btn.layer.shadowOpacity = isDark ? 0.32 : 0.16;
      btn.layer.shadowRadius = 8;
      btn.layer.shadowOffset = { width: 0, height: 2 };
      btn.layer.masksToBounds = false;
    } catch (e) { /* ignore */ }
  }

  var iconLoaded = false;
  try {
    var imgPath = (ctx.mainPath || "") + "/icon.png";
    var img = null;
    if (
      typeof NSData !== "undefined" &&
      typeof NSData.dataWithContentsOfFile === "function" &&
      typeof UIImage !== "undefined" &&
      typeof UIImage.imageWithDataScale === "function"
    ) {
      var data = NSData.dataWithContentsOfFile(imgPath);
      if (data) {
        // 128px / 4.6 ≈ 27.8pt，高清居中显示在 44x44 圆形按钮内，与工具栏及迷你栏完全一致
        img = UIImage.imageWithDataScale(data, 4.6);
      }
    }
    if (!img && typeof UIImage !== "undefined" && typeof UIImage.imageWithContentsOfFile === "function") {
      img = UIImage.imageWithContentsOfFile(imgPath);
    }
    if (img && typeof btn.setImageForState === "function") {
      btn.setImageForState(img, 0);
      iconLoaded = true;
    }
  } catch (e) { /* ignore */ }

  if (!iconLoaded) {
    btn.setTitleForState("✦", 0);
    if (typeof UIColor !== "undefined") {
      btn.setTitleColorForState(UIColor.colorWithHexString("#2563EB"), 0);
    }
    try {
      if (btn.titleLabel && typeof UIFont !== "undefined" && typeof UIFont.boldSystemFontOfSize === "function") {
        btn.titleLabel.font = UIFont.boldSystemFontOfSize(20);
      }
    } catch (e) { /* ignore */ }
  }

  btn.addTargetActionForControlEvents(ctx, "onDockLogoTap:", 64);
  try {
    if (typeof UIPanGestureRecognizer !== "undefined") {
      var pan = new UIPanGestureRecognizer(ctx, "onDockLogoPan:");
      btn.addGestureRecognizer(pan);
    }
  } catch (e) { /* ignore */ }

  btn.hidden = true;
  hostView.addSubview(btn);
  ctx.dockLogoBtn = btn;
  return btn;
}

function showDockLogoButton(ctx) {
  try {
    if (!ctx || !ctx.window) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    var hostView = sc ? sc.view : null;
    if (!hostView) return;

    var btn = ensureDockLogoButton(ctx, hostView);
    if (!btn) return;

    var bounds = hostView.bounds || { width: 1024, height: 768 };
    var viewW = bounds.width || 1024;
    var viewH = bounds.height || 768;
    var saved = ctx.dockLogoPos || loadDockPos();
    var x = saved ? saved.x : 14;
    var y = saved ? saved.y : 72;
    x = clampDockVal(x, 8, Math.max(8, viewW - DOCK_BTN_SIZE - 8));
    y = clampDockVal(y, 52, Math.max(52, viewH - DOCK_BTN_SIZE - 56));
    ctx.dockLogoPos = { x: x, y: y };

    btn.frame = { x: x, y: y, width: DOCK_BTN_SIZE, height: DOCK_BTN_SIZE };
    btn.hidden = false;
    hostView.bringSubviewToFront(btn);
  } catch (e) { /* ignore */ }
}

function hideDockLogoButton(ctx) {
  try {
    if (ctx && ctx.dockLogoBtn) {
      ctx.dockLogoBtn.hidden = true;
    }
  } catch (e) { /* ignore */ }
}

function handleDockLogoPan(ctx, gesture) {
  try {
    if (!ctx || !ctx.dockLogoBtn || !ctx.window || !gesture) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    var hostView = sc ? sc.view : null;
    if (!hostView) return;

    var state = gesture.state;
    if (state === 1) {
      var f = ctx.dockLogoBtn.frame;
      ctx.dockDragOrigin = { x: f.x, y: f.y };
      return;
    }
    var origin = ctx.dockDragOrigin || ctx.dockLogoPos || { x: 14, y: 72 };
    var tr = gesture.translationInView(hostView);
    var bounds = hostView.bounds || { width: 1024, height: 768 };
    var maxX = Math.max(8, (bounds.width || 1024) - DOCK_BTN_SIZE - 8);
    var maxY = Math.max(52, (bounds.height || 768) - DOCK_BTN_SIZE - 56);
    var nx = clampDockVal(Math.round(origin.x + (tr ? tr.x : 0)), 8, maxX);
    var ny = clampDockVal(Math.round(origin.y + (tr ? tr.y : 0)), 52, maxY);

    ctx.dockLogoBtn.frame = { x: nx, y: ny, width: DOCK_BTN_SIZE, height: DOCK_BTN_SIZE };
    ctx.dockLogoPos = { x: nx, y: ny };
    if (state === 3 || state === 4 || state === 5) {
      saveDockPos(nx, ny);
    }
  } catch (e) { /* ignore */ }
}

function destroyDockLogoButton(ctx) {
  try {
    if (ctx && ctx.dockLogoBtn) {
      ctx.dockLogoBtn.hidden = true;
      ctx.dockLogoBtn.removeFromSuperview();
      ctx.dockLogoBtn = null;
    }
  } catch (e) { /* ignore */ }
}
