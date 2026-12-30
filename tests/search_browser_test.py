# The search sheet in a real browser. Needs `npm run build` and `python3 scripts/serve.py` (:4173).
import datetime
from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:4173/'
NOW = int(datetime.datetime.fromisoformat('2026-12-30T12:00:00+01:00').timestamp() * 1000)
CLOCK = "{const D=Date,o=D.now()-%d,now=()=>D.now()-o;window.Date=new Proxy(D,{construct(t,a){return a.length?new t(...a):new t(now())},get(t,k){return k==='now'?now:Reflect.get(t,k)}})}" % NOW

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    for width, height in [(320, 568), (390, 844), (844, 390), (1280, 800)]:
        ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=width < 1000, is_mobile=width < 1000, timezone_id='Europe/Madrid', service_workers='block')
        ctx.route('**/*', lambda r: r.continue_() if r.request.url.startswith(BASE) else r.abort())
        page = ctx.new_page(); errors = []; page.on('pageerror', lambda e: errors.append(str(e))); page.add_init_script(CLOCK)
        page.goto(BASE + '#now'); page.wait_for_selector('.header-find')
        # Measured in one step: the page may redraw itself at any moment while it is loading.
        right, wide = page.evaluate("[document.querySelector('.header-find').getBoundingClientRect().right, document.documentElement.scrollWidth]"); assert 0 < right <= width and wide <= width, 'the header fits'
        page.click('.header-find'); field = page.locator('.fd-field input')
        assert page.evaluate("document.activeElement === document.querySelector('.fd-field input')"), 'ready to type'
        assert page.evaluate("document.querySelector('#app').inert"), 'the page underneath is out of reach'
        # 家樂福 → the day, the time and the place; the tap lands on that very entry.
        field.fill('家樂福'); first = page.locator('.fd-day').first
        assert '12/29（二）' in first.inner_text() and '21:30' in first.inner_text() and '家樂福超市' in first.inner_text() and '昨天' in first.inner_text()
        assert page.evaluate("(b => b.scrollWidth <= b.clientWidth)(document.querySelector('.fd-body'))"), 'no sideways scrolling'
        page.locator('.fd-go').first.click(); page.wait_for_timeout(700)
        spot = page.evaluate("(e => [e.classList.contains('found'), Math.round(e.getBoundingClientRect().top), innerHeight])(document.getElementById('event-d29-carrefour'))")
        assert spot[0] and -2 <= spot[1] < spot[2] / 2, spot
        assert page.locator('.day-chip.selected').get_attribute('data-date') == '2026-12-29' and not page.evaluate("document.querySelector('#app').inert")
        # Back to the results; then a thing to buy, with an achievement stamped right there.
        page.locator('.fd-back').click(); assert field.input_value() == '家樂福' and page.locator('.fd-go').count()
        field.fill('橄欖油'); text = page.locator('.fd-body').inner_text(); assert '12/30（三）' in text and '附近的超市' in text and '1/1 元旦' in text
        stamp = page.locator('.fd-check').first; wish = stamp.get_attribute('data-id'); stamp.click(); page.wait_for_timeout(200)
        assert page.locator(f'.fd-check[data-id="{wish}"]').get_attribute('aria-pressed') == 'true' and page.locator('.fd-sheet').is_visible()
        page.reload(); page.wait_for_selector('.header-find'); page.click('.header-find')
        assert page.locator('.fd-chips button', has_text='家樂福').count() >= 1, 'recent searches are kept'
        # 注音 being composed must neither break the box nor empty the answer.
        field.fill('家樂'); cdp = ctx.new_cdp_session(page); cdp.send('Input.imeSetComposition', {'text': 'ㄈㄨˊ', 'selectionStart': 3, 'selectionEnd': 3})
        assert field.input_value() == '家樂ㄈㄨˊ' and '家樂福超市' in page.locator('.fd-body').inner_text()
        cdp.send('Input.insertText', {'text': '福'}); assert field.input_value() == '家樂福' and '家樂福超市' in page.locator('.fd-body').inner_text()
        field.fill('家樂褔'); assert '先找「家樂福」給你看' in page.locator('.fd-body').inner_text()
        field.fill('<img src=x onerror=alert(1)>'); assert page.locator('.fd-body img').count() == 0, 'typed text is never markup'
        page.locator('.fd-clear').click(); assert field.input_value() == '' and page.locator('.fd-chips').count()
        page.keyboard.press('Escape'); assert page.locator('.fd-sheet').is_hidden() and not errors, errors
        ctx.close(); print(f'{width}x{height} ok')
    browser.close()
print('Search checks passed')
