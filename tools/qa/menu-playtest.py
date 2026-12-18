"""Test title, guide, pause, settings and save/resume with Chromium's real keyboard, mouse and touch.
CHROME_BIN is optional. To test the existing save migration, pass --previous with the earlier standalone HTML.
"""
import argparse
import os
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument("--html", type=Path, default=Path("app/dist-artifact/yasai-harvest-playtest.html"))
parser.add_argument("--previous", type=Path)
parser.add_argument("--screens", type=Path)
args = parser.parse_args()
if args.screens:
    args.screens.mkdir(parents=True, exist_ok=True)

SAVE = "yasai-standalone-playtest.save.v5"
KEY_SCRIPT = """key => {
  const save = JSON.parse(localStorage.getItem(key)); return save && [save.state, save.log];
}"""
FIXTURE_SCRIPT = """Object.defineProperty(crypto, "getRandomValues", {value: a => (a.fill(20261218),a)});
  window.testTones = 0;
  if (window.AudioContext) {
    const oscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () { ++window.testTones; return oscillator.apply(this, arguments); };
  }
"""

def capture(pg, name):
    if args.screens:
        pg.screenshot(path=args.screens / (name + ".png"), animations="disabled")

def open_page(pw, width, height, touch, reduced):
    options = dict(headless=True, args=["--disable-dev-shm-usage", "--disable-gpu"])
    if os.environ.get("CHROME_BIN"):
        options["executable_path"] = os.environ["CHROME_BIN"]
    browser = pw.chromium.launch(**options)
    cx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=1, is_mobile=touch,
                             has_touch=touch, reduced_motion="reduce" if reduced else "no-preference", offline=True)
    cx.add_init_script(FIXTURE_SCRIPT)
    page = cx.new_page()
    page.set_default_timeout(4000)
    return browser, page

def exercise(pw, width, height, touch, reduced=False):
    b, pg = open_page(pw, width, height, touch, reduced)
    handles = pg.locator
    failures, network = [], []
    pg.on("pageerror", lambda e: failures.append(str(e)))
    pg.on("request", lambda r: network.append(r.url) if r.url.startswith(("http:", "https:")) else None)
    pg.goto(args.html.resolve().as_uri())
    pg.evaluate("""localStorage.setItem('yasai-app.profile.v2','canary');localStorage.setItem('yasai-app.save.v5','canary')""")
    act = (lambda loc: loc.first.tap()) if touch else (lambda loc: loc.first.click())
    def click(query): act(handles(query))
    def button(name): return pg.get_by_role("button", name=name, exact=True)
    def pause(): return pg.get_by_role("dialog", name="畑のメニュー")
    def focused(loc): return loc.evaluate("(node) => document.activeElement === node")
    def snapshot(): return pg.evaluate(KEY_SCRIPT, SAVE)

    play = button("畑をはじめる初級・中級・上級からえらぶ")
    if not play.count(): play = handles(".title-play")
    expect(play).to_be_visible()
    assert play.bounding_box()["height"] >= 44
    y_max = lambda: play.bounding_box()["y"]+play.bounding_box()["height"]
    assert y_max() <= height
    capture(pg, f"menu-{width}-title")
    if not touch:
        # Real pointer-down gives immediate visual feedback without activating the button until release.
        box = play.bounding_box()
        pg.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
        pg.mouse.down()
        pg.wait_for_function("getComputedStyle(document.querySelector('.title-play')).transform === 'matrix(1, 0, 0, 1, 0, 3)'")
        expect(pg.get_by_role("dialog")).to_have_count(0)
        pg.mouse.up()
    elif not reduced:
        box = play.bounding_box()
        cdp = pg.context.new_cdp_session(pg)
        points = [{"x": box["x"]+box["width"]/2,"y": box["y"]+box["height"]/2}]
        for end in ("touchCancel", "touchEnd"):
            cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": points})
            pg.wait_for_function("getComputedStyle(document.querySelector('.title-play')).transform === 'matrix(1, 0, 0, 1, 0, 3)'")
            expect(pg.get_by_role("dialog")).to_have_count(0)
            cdp.send("Input.dispatchTouchEvent", {"type": end, "touchPoints": []})
            if end == "touchCancel":
                expect(pg.get_by_role("dialog")).to_have_count(0)
                pg.wait_for_function("!document.querySelector('.title-play').hasAttribute('data-depressed')")
    else:
        assert play.evaluate("(e) => getComputedStyle(e).transitionDuration") == "0s"
        act(play)
    levels = pg.get_by_role("dialog", name="畑のむずかしさ")
    expect(levels).to_be_visible()
    if reduced: assert handles(".level-sheet").evaluate("(e) => getComputedStyle(e).animationName") == "none"
    assert focused(handles(".level-card.lv-easy"))
    if touch: click(".level-card.lv-easy")
    else: pg.keyboard.press("Enter")
    welcome = pg.get_by_role("dialog", name="種まきの準備をしよう")
    expect(welcome).to_be_visible()
    assert "2月" in welcome.inner_text()
    act(button("遊び方を読む"))
    expect(pg.get_by_role("dialog", name="遊び方")).to_be_visible()
    act(button("次へ"))
    expect(handles(".guide-chapter")).to_have_text("手引き 2 / 8")
    if touch: click(".guide-menu-head button")
    else: pg.keyboard.press("Escape")
    expect(handles(".month-medal")).to_be_visible()
    expect(pg.get_by_role("dialog")).to_have_count(0)
    assert pg.evaluate("window.testTones") == 0, "fresh title/guide sounded without consent"
    click(".next-month")
    if pg.get_by_role("alertdialog").count():
        click(".dialog-apply")
    click(".month-overlay button")
    click(".hand-card.is-playable")
    click('.bed[data-plot-index="2"] .bed-target')
    before = snapshot()
    assert before[0]["month"] == 2 and before[0]["plots"][2]["crop"]["plant"]["crop"] == "ホウレンソウ"

    if touch: click(".menu-button")
    else: pg.keyboard.press("Escape")
    expect(pause()).to_be_visible()
    assert "2月" in pause().inner_text()
    assert focused(handles(".pause-resume"))
    if not touch:
        pg.keyboard.press("Tab")
        assert focused(pause().get_by_role("button", name="閉じる"))
        pg.keyboard.press("Shift+Tab")
        assert focused(handles(".pause-resume"))
    capture(pg, f"menu-{width}-pause")

    # Each tool goes back to the pause sheet, not to the field. Focus returns to the tool that opened it.
    for item, title in [("log", "畑の日記"), ("harvests", "収穫箱"), ("cardBook", "カード図鑑"), ("guide", "遊び方"), ("ranking", "じぶんの記録"), ("settings", "せってい")]:
        click(f'[data-pause-item="{item}"]')
        loc = pg.get_by_role("dialog", name=title, exact=False)
        expect(loc).to_be_visible()
        if item == "cardBook":
            tile = loc.locator(".book-card").first
            act(tile)
            expect(loc.get_by_role("button", name="カード一覧にもどる")).to_be_visible()
            if touch: act(loc.get_by_role("button", name="カード一覧にもどる"))
            else: pg.keyboard.press("Escape")
            expect(tile).to_be_visible()
            assert focused(tile)
        if item == "settings":
            assert all(not x.is_checked() for x in loc.get_by_role("switch").all())
            capture(pg, f"menu-{width}-settings")
            label = loc.locator(".switch-row").filter(has_text="メニュー音")
            act(label)
            expect(loc.get_by_role("switch", name="メニュー音")).to_be_checked()
            assert pg.evaluate("window.testTones") > 0
            tone_count = pg.evaluate("window.testTones")
            act(label)
            expect(loc.get_by_role("switch", name="メニュー音")).not_to_be_checked()
            click(".settings-records summary")
            act(button("この端末の記録をリセット"))
            confirm = pg.get_by_role("alertdialog", name="記録をリセットする？")
            expect(confirm).to_be_visible()
            assert focused(confirm.get_by_role("button", name="やめる"))
            if touch: act(confirm.get_by_role("button", name="やめる"))
            else:
                pg.keyboard.press("Shift+Tab")
                assert focused(confirm.get_by_role("button", name="リセット"))
                pg.keyboard.press("Escape")
            expect(loc).to_be_visible()
            expect(confirm).to_have_count(0)
            assert pg.evaluate("window.testTones") == tone_count
        # Alternate Escape and the visible Back affordance.
        if not touch and item in ("log", "guide", "settings"): pg.keyboard.press("Escape")
        else: act(loc.get_by_role("button", name="畑のメニューにもどる"))
        expect(pause()).to_be_visible()
        assert focused(handles(f'[data-pause-item="{item}"]'))
        assert snapshot() == before

    click('[data-pause-item="restart"]')
    confirm = pg.get_by_role("alertdialog", name="最初からやり直す？")
    expect(confirm).to_be_visible()
    assert focused(confirm.get_by_role("button", name="やめる"))
    if touch: act(confirm.get_by_role("button", name="やめる"))
    else: pg.keyboard.press("Escape")
    expect(pause()).to_be_visible()
    click('[data-pause-item="title"]')
    expect(handles(".title-play")).to_contain_text("つづきから")
    assert snapshot() == before
    pg.reload()  # explicit return to title stays at title; original saves without the marker still reopen the field
    expect(handles(".title-play")).to_contain_text("2月")
    click(".title-new")
    click(".level-card.lv-normal")
    confirm = pg.get_by_role("alertdialog", name="新しい畑をはじめる？")
    assert focused(confirm.get_by_role("button", name="畑を残す"))
    if touch: act(confirm.get_by_role("button", name="畑を残す"))
    else: pg.keyboard.press("Escape")
    expect(levels).to_be_visible()
    act(levels.get_by_role("button", name="閉じる"))
    click(".title-play")
    expect(handles(".game-screen")).to_be_visible()
    assert snapshot() == before
    assert pg.evaluate("""['yasai-app.profile.v2','yasai-app.save.v5'].every(k=>localStorage.getItem(k)==='canary')""")
    assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert not failures and not network, (failures, network)
    print(f"{width}x{height} {'touch' if touch else 'mouse/keyboard'}: guide, tools, 1-level back, safe park/reload, score and RNG preserved, 0 requests/errors", flush=True)
    b.close()

def upgrade(pw):
    if not args.previous: return
    with TemporaryDirectory() as isolated:
        same_file = Path(isolated) / "yasai-harvest-playtest.html"
        shutil.copyfile(args.previous, same_file)
        b, pg = open_page(pw, 390, 844, True, True)
        pg.goto(same_file.as_uri())
        for sel in (".big-button.primary", ".level-card.lv-easy", ".guide-actions .btn-ghost", ".next-month"):
            pg.locator(sel).first.tap()
        if pg.get_by_role("alertdialog").count():
            pg.locator(".dialog-actions .btn-primary").tap()
        pg.locator(".month-overlay button").tap()
        pg.locator(".hand-card.is-playable").first.tap()
        pg.locator('.bed[data-plot-index="2"] .bed-target').tap()
        snapshot = pg.evaluate(KEY_SCRIPT, SAVE)
        old = pg.evaluate("JSON.parse(localStorage.getItem('yasai-standalone-playtest.profile.v2')).settings")
        assert snapshot[0]["plots"][2]["crop"]
        shutil.copyfile(args.html, same_file)
        pg.reload()
        expect(pg.locator(".game-screen")).to_be_visible()
        assert pg.evaluate(KEY_SCRIPT, SAVE) == snapshot
        pg.locator(".menu-button").tap()
        pg.locator('[data-pause-item="settings"]').tap()
        for key, text in dict(sound="畑の効果音", music="BGM", haptics="振動").items():
            assert pg.get_by_role("switch", name=text, exact=True).is_checked() == old[key]
        assert not pg.get_by_role("switch", name="メニュー音", exact=True).is_checked()
        print("same-file upgrade: reproduced earlier release's real 2月 save and retained legacy sound settings", flush=True)
        b.close()

with sync_playwright() as pw:
    exercise(pw, 1366, 768, False)
    exercise(pw, 390, 844, True)
    exercise(pw, 320, 568, True, True)
    upgrade(pw)
