"""Run from repository root after building. All requests are intercepted."""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright


def test_calendar(browser):
    page = browser.new_page(viewport={"width": 390, "height": 844}, locale="zh-CN")
    page.set_default_timeout(5000)
    errors, writes = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    items = json.loads(Path("data/items.json").read_text())
    state = dict(uid=1, username="sample", revision=1, reset=True,
                 garments={x["i"]: dict(item=x, deleted=False) for x in items}, sections={})

    def route(r):
        if r.request.resource_type == "document":
            r.fulfill(content_type="text/html; charset=utf-8", path="backend/cloud.html")
        elif r.request.method == "PATCH":
            writes.append(r.request.post_data)
            if len(writes) == 1:
                r.fulfill(json=dict(revision=2, behind=False))
            else:
                r.fulfill(status=409, json={})
        elif "/api/wardrobe/" in r.request.url:
            r.fulfill(json=state)
        else:
            r.abort()

    def click(action):
        page.locator(f"[data-act={action}]:visible").first.click()

    page.route("**/*", route)
    page.goto("https://wardrobe.invalid/")
    def check(selector):
        page.locator(selector).first.click()
        page.wait_for_function("""() => {
          const sheet = document.querySelector('#sheet')
          return sheet.classList.contains('on') && !sheet.getAnimations().length
        }""")
        result = page.evaluate("""async () => {
          const s = document.querySelector('#sheet')
          const start = s.getBoundingClientRect().top
          const text = s.innerText
          document.querySelector('#mask').click()
          await Promise.resolve()
          const slide = s.getAnimations()[0]
          if (!slide) return [false]
          await slide.ready
          while (slide.playState === 'running' && s.getBoundingClientRect().top <= start)
            await new Promise(requestAnimationFrame)
          const frame = s.getBoundingClientRect()
          return [s.innerText === text, frame.top > start && frame.top < innerHeight,
                  s.getAnimations().length > 0]
        }""")
        assert all(result), result
        page.wait_for_function("() => !document.querySelector('#sheet .sh-body')")
    for width in (320, 360, 375, 390, 402, 430):
        page.set_viewport_size({"width": width, "height": 844})
        button = page.locator("[data-act=additem]")
        box = button.bounding_box()
        assert box["x"] + box["width"] <= width - 14
        assert not page.locator("#account").is_visible()
        page.locator("[data-act=tab][data-k=me]").click()
        assert page.locator("#who").is_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        page.locator("[data-act=tab][data-k=wardrobe]").click()
    check('[data-act=additem]')
    click("additem")
    page.wait_for_function("() => !document.querySelector('#sheet').getAnimations().length")
    page.evaluate("""async () => {
      document.querySelector('#sheet [data-act=close]').click()
      await new Promise(requestAnimationFrame)
      document.querySelector('[data-act=additem]').click()
    }""")
    page.wait_for_selector("#sheet.on #addPhFile", state="attached")
    assert page.locator("#addPhFile").count() == 1
    page.emulate_media(reduced_motion="reduce")
    page.locator("#mask").click(position={"x": 5, "y": 5})
    page.wait_for_selector("#addPhFile", state="detached")
    page.emulate_media(reduced_motion="no-preference")
    page.locator("[data-act=tab][data-k=cal]").click()
    check('#dayDetail [data-act=rec]')
    click("planopen")
    click("planpick")
    click("ptoggle")
    click("pdone")
    with page.expect_response(lambda res: res.request.method == "PATCH"):
        click("plansave")
    page.locator("#sync", has_text="已同步").wait_for(state="attached")
    assert "wardrobe_plan_v1" in writes[0]
    page.locator("#dayDetail [data-act=rec]").first.click()
    page.fill("#feel", "test-record")
    click("picker")
    click("ptoggle")
    click("pdone")
    assert page.input_value("#feel") == "test-record"
    click("save")
    page.locator(".sync-alert", has_text="版本冲突 · 查看").wait_for()
    assert "test-record" in page.inner_text("#dayDetail")
    assert "test-record" in writes[1]
    assert not errors, errors
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        test_calendar(playwright.chromium.launch(channel="chrome"))
