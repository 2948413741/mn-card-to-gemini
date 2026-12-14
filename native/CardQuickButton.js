/* global UIButton, UIColor, UIFont */

function parseWinRect(raw) {
  if (!raw) return null;
  if (typeof raw === "object" && typeof raw.x === "number" && typeof raw.y === "number") {
    return {
      x: raw.x,
      y: raw.y,
      width: typeof raw.width === "number" ? raw.width : 0,
      height: typeof raw.height === "number" ? raw.height : 0,
    };
  }
  var nums = String(raw).match(/-?\d+(?:\.\d+)?/g);
  if (nums && nums.length >= 4) {
    return {
      x: parseFloat(nums[0]),
      y: parseFloat(nums[1]),
      width: parseFloat(nums[2]),
      height: parseFloat(nums[3]),
    };
  }
  return null;
}

function clampVal(val, min, max) {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

function ensureQuickAskButton(ctx, hostView) {
  if (ctx.quickAskBtn) {
    if (ctx.quickAskBtn.superview !== hostView) {
      hostView.addSubview(ctx.quickAskBtn);
    }
    return ctx.quickAskBtn;
  }
  if (typeof UIButton === "undefined") return null;
  var btn = UIButton.buttonWithType(0);
  if (!btn) return null;

  btn.setTitleForState("问 Gemini", 0);
  if (typeof UIColor !== "undefined") {
    btn.backgroundColor = UIColor.colorWithHexString("#2563EB");
    btn.setTitleColorForState(UIColor.colorWithHexString("#FFFFFF"), 0);
  }
  try {
    if (btn.titleLabel && typeof UIFont !== "undefined" && typeof UIFont.boldSystemFontOfSize === "function") {
      btn.titleLabel.font = UIFont.boldSystemFontOfSize(14);
    }
  } catch (e) { /* ignore */ }
  if (btn.layer) {
    btn.layer.cornerRadius = 18;
    btn.layer.masksToBounds = true;
  }
  btn.addTargetActionForControlEvents(ctx, "onQuickAskTap:", 64);
  btn.hidden = true;
  hostView.addSubview(btn);
  ctx.quickAskBtn = btn;
  return btn;
}

function showQuickAskButton(ctx, sender) {
  try {
    if (!ctx || !ctx.window) return;
    var sc = Application.sharedInstance().studyController(ctx.window);
    var hostView = sc ? sc.view : null;
    if (!hostView) return;

    var btn = ensureQuickAskButton(ctx, hostView);
    if (!btn) return;

    var bounds = hostView.bounds || { width: 1024, height: 768 };
    var viewW = bounds.width || 1024;
    var viewH = bounds.height || 768;
    var btnW = 104;
    var btnH = 36;

    var info = sender && sender.userInfo ? sender.userInfo : null;
    var rawRect = info ? parseWinRect(info.winRect) : null;
    var rect = rawRect;
    if (rawRect && typeof hostView.convertRectFromView === "function") {
      try {
        var converted = hostView.convertRectFromView(rawRect, null);
        if (converted && typeof converted.x === "number" && typeof converted.y === "number") {
          rect = converted;
        }
      } catch (e) {
        rect = rawRect;
      }
    }

    var x = Math.round((viewW - btnW) / 2);
    var y = Math.round(viewH - 130);
    if (rect) {
      x = clampVal(Math.round(rect.x + rect.width / 2 - btnW / 2), 12, Math.max(12, viewW - btnW - 12));
      // 固定放在卡片下方，避免与卡片上方的原生弹出菜单重合
      var belowY = Math.round(rect.y + rect.height + 12);
      var maxY = Math.max(56, viewH - btnH - 16);
      y = clampVal(belowY, 56, maxY);
    }

    btn.frame = { x: x, y: y, width: btnW, height: btnH };
    btn.hidden = false;
    hostView.bringSubviewToFront(btn);
  } catch (e) {
    // 忽略界面定位异常，不影响主流程
  }
}

function hideQuickAskButton(ctx) {
  try {
    if (ctx && ctx.quickAskBtn) {
      ctx.quickAskBtn.hidden = true;
    }
  } catch (e) {
    // ignore
  }
}

function destroyQuickAskButton(ctx) {
  try {
    if (ctx && ctx.quickAskBtn) {
      ctx.quickAskBtn.hidden = true;
      ctx.quickAskBtn.removeFromSuperview();
      ctx.quickAskBtn = null;
    }
  } catch (e) {
    // ignore
  }
}
