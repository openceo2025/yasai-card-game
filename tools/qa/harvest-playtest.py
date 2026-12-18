"""Real browser inputs against the standalone build. Optional: --baseline path/to/old.html.
Install the Playwright Python package and a compatible Chromium; set CHROME_BIN if using system Chromium.
No service, credentials or real browser profile is used. Only a synthetic RNG seed and private test origin are set.
"""
import argparse
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--html", type=Path, default=Path("app/dist-artifact/yasai-harvest-playtest.html"))
parser.add_argument("--baseline", type=Path)
parser.add_argument("--screens", type=Path)
args = parser.parse_args()
if args.screens: args.screens.mkdir(parents=True, exist_ok=True)


def exercise(pw, mobile, legacy=False):
    # New process/profile per run, so storage and high scores cannot leak across versions or device sizes.
    opts = dict(headless=True, args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"])
    if os.environ.get("CHROME_BIN"): opts["executable_path"] = os.environ["CHROME_BIN"]
    browser = pw.chromium.launch(**opts)
    width, height = (390, 844) if mobile else (1366, 768)
    ctx = browser.new_context(viewport={"width": width, "height": height}, is_mobile=mobile,
                              has_touch=mobile, device_scale_factor=1, reduced_motion="reduce", offline=True)
    ctx.add_init_script("""Object.defineProperty(crypto, "getRandomValues", {value: a => (a.fill(20261218),a)});""")
    pg = ctx.new_page()
    pg.set_default_timeout(4000)
    failures, network = [], []
    pg.on("pageerror", lambda e: failures.append(str(e)))
    pg.on("request", lambda r: network.append(r.url) if r.url.startswith(("https:", "http:")) else None)
    pg.goto((args.baseline if legacy else args.html).resolve().as_uri())
    act = (lambda loc: loc.tap()) if mobile else (lambda loc: loc.click())
    S = pg.locator
    def click(selector): act(S(selector).first)
    def visible(selector): return S(selector).first.is_visible()
    def state():
        return pg.evaluate("""key => JSON.parse(localStorage.getItem(key))?.state""",
                           "yasai-app.save.v5" if legacy else "yasai-standalone-playtest.save.v5")
    if not legacy:
        # A real, isolated browser origin. Canary values stand in for production records; never touch a real installation.
        pg.evaluate("""localStorage.setItem('yasai-app.profile.v2','do-not-touch');localStorage.setItem('yasai-app.save.v5','do-not-touch')""")
    def finish_month():
        click(".next-month")
        if visible("[role=alertdialog]"): click(".dialog-actions .btn-primary")
        if visible(".discard-sheet"):
            while not S(".discard-sheet .sheet-foot button").is_enabled(): click(".discard-item:not(.is-picked)")
            click(".discard-sheet .sheet-foot button")
        for _ in range(3):
            if visible(".month-overlay"): click(".month-overlay button")
            elif visible(".wither-overlay"): click(".wither-overlay button")
            else: break
    click(".big-button.primary"); click(".lv-easy.level-card"); click(".guide-actions .btn-ghost" if legacy else ".guide-actions .guide-primary")
    assert state()["month"] == 1
    finish_month()
    assert state()["month"] == 2
    seed = S(".hand-card").filter(has_text="ホウレンソウの種").first
    seed.scroll_into_view_if_needed()
    # Both pointer paths target the same physical point near the top of bed #3.
    cdp = ctx.new_cdp_session(pg)
    def drag(action):
        seed.scroll_into_view_if_needed()
        card = seed.bounding_box()
        x, sy = int(card["x"] + card["width"]/2), int(card["y"] + card["height"]/2)
        def touch(t, xx=None, yy=None):
            cdp.send("Input.dispatchTouchEvent", {"type": t, "touchPoints":
                     [] if xx is None else [{"x": xx, "y": yy, "id": 3}]})
        if mobile:
            touch("touchStart",x,sy);touch("touchMove",x,sy-32)
        else:
            pg.mouse.move(x,sy);pg.mouse.down();pg.mouse.move(x,sy-32,steps=3)
        target = S(".bed").nth(2).bounding_box()
        tx = max(int(target["x"]+6),min(x,int(target["x"]+target["width"]-6)))
        ty = int(target["y"]+8)
        if mobile: touch("touchMove",tx,ty)
        else: pg.mouse.move(tx,ty,steps=6)
        if action == "cancel":
            if mobile: touch("touchCancel")
            else: pg.keyboard.press("Escape");pg.mouse.up()
        elif mobile: touch("touchEnd")
        else: pg.mouse.up()
        pg.wait_for_timeout(70)
    if not legacy:
        original = state()
        drag("cancel")
        assert state() == original, "Cancelled gesture changed the game"
        # Keyboard activation must still work after a cancelled gesture.
        if not mobile:
            seed.focus();pg.keyboard.press("Enter");assert visible(".bed-target")
            pg.keyboard.press("Escape");assert not visible(".bed-target")
    drag("drop")
    planted = [n+1 for n,x in enumerate(state()["plots"]) if x.get("crop")]
    if legacy:
        assert planted == [2], f"Original pointer error was not reproduced: {planted}"
        print("original",width,"drop on 3 ->",planted,flush=True);browser.close();return
    assert planted == [3], f"Wrong plot: {planted}"
    assert len(state()["hand"]) == len(original["hand"])-1
    click('[data-plot-index="2"] .take-button')
    pg.reload();assert state()["plots"][2]["crop"]["harvestCard"]["crop"]=="ホウレンソウ"
    finish_month()
    # Browse a planting placement without committing; target names carry timing, and next to spinach,
    # a turnip (when in this seeded hand) matches the companion rule.
    seedling=S(".hand-card.is-playable.type-seed,.hand-card.is-playable.type-seedling")
    if seedling.count():
        act(seedling.first);assert "収穫は" in S(".bed-preview").first.inner_text()
        assert not S(".bed-actions button:enabled").count()
        if args.screens: pg.screenshot(animations="disabled", path=args.screens / f"harvest-{width}-placement.png")
        click('button[aria-label="選択をやめる"]')
    finish_month()
    assert state()["month"]==4
    finish_month()  # intentionally skip one viable turn
    assert state()["month"]==5
    assert len(state()["hand"])>7, "Must cover the final chance before mandatory discarding."
    click(".next-month")
    dialog = S("[role=alertdialog]")
    assert "区画3のホウレンソウ" in dialog.inner_text() and "今月が最後" in dialog.inner_text()
    if not mobile: assert pg.evaluate("document.activeElement.textContent")=="畑にもどる"
    if args.screens: pg.screenshot(animations="disabled", path=args.screens / f"harvest-{width}-lastchance.png")
    click(".dialog-actions .btn-ghost");assert state()["month"]==5
    click('[data-plot-index="2"] .harvest-button'); click(".stop-button")
    click(".harvest-overlay .btn-primary")
    assert len(state()["harvests"])==1 and state()["harvests"][0]["points"]>0
    saved_score=state()["harvests"][0]["points"]
    for _ in range(8): finish_month()
    assert visible(".result-screen") and int(S(".score-value b").inner_text())==saved_score
    click(".result-actions .big-button.green")
    assert "畑をはじめる" in S(".title-play").inner_text() and state() is None
    assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"), "Horizontal page overflow"
    assert pg.evaluate("""['yasai-app.profile.v2','yasai-app.save.v5'].every(k=>localStorage.getItem(k)==='do-not-touch')""")
    assert not failures and not network, (failures,network)
    print("new",width,"cancel unchanged; drop on 3 ->",planted,"; reload, final-chance, harvest, result:",saved_score,
          "points; external requests:",len(network),flush=True)
    browser.close()


with sync_playwright() as pw:
    for mobile in (False,True):
        if args.baseline: exercise(pw,mobile,True)
        exercise(pw,mobile)
