"""The end of the trip in a real browser: the chest, the rewards, the recap player and the video file.
Needs `python scripts/serve.py` running on port 4173 (after `npm run build`)."""
import io, json, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:4173/'
FLAGS = ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required']
CHROME = next((p for p in ('/usr/bin/chromium', '/opt/pw-browsers/chromium') if Path(p).exists()), None)
CLOCK = "{const s=Date.parse('%s')-Date.now(),R=Date;window.Date=class extends R{constructor(...a){a.length?super(...a):super(R.now()+s)}static now(){return R.now()+s}}}"
SEED = '''async photos=>{const {MemoryStore}=await import('./memories.js');const s=new MemoryStore();await s.load();const at=[['madrid|Botín','波丁','madrid','2026-12-26'],['madrid|Museo del Prado','普拉多美術館','madrid','2026-12-26'],['barcelona|Park Güell','奎爾公園','barcelona','2026-12-31']];
 for(const [i,b] of photos.entries()){const [key,place,city,date]=at[i];await s.addFile(new File([Uint8Array.from(atob(b),c=>c.charCodeAt(0))],`p${i}.jpg`,{type:'image/jpeg',lastModified:Date.parse(date+'T12:00:00Z')}),{key,place,city,who:'33',dateOf:()=>date});}
 await s.saveNote({key:at[2][0],place:at[2][1],city:'barcelona',date:at[2][3],who:'zx',mood:'🥳',text:'從這裡看得到整個城市和海，大家都不想走。'});return s.all().length}'''
MOVIE = '''async seconds=>{const {exportVideo}=await import('./recap-video.js'),{Recap}=await import('./recap.js'),F=await import('./finale.js'),{MemoryStore}=await import('./memories.js'),{emptyWishState}=await import('./wishlist.js');
 const store=new MemoryStore();await store.load();const trip=await (await fetch('./data/share.json')).json(),base=await (await fetch('./data/wishlist.json')).json(),stats=F.tripStats({days:trip.days,now:Date.now(),base,wishState:emptyWishState(),memories:store.all()}),content=F.recapContent(stats,store.all(),{}),line=F.timeline(content);
 const data={stats,score:F.scoreTrip(stats),title:F.teamTitle(stats),awards:{holyman:'a',xun:'b',zx:'c','33':'d'},content,line};
 const f=await exportVideo({phrases:line.phrases,makeRecap:()=>{const r=new Recap({data,art:n=>`./img/recap/${n}.${/^(madrid|sevilla|granada|barcelona|night)$/.test(n)?'jpg':'png'}`,file:id=>store.file(id),thumb:id=>store.thumb(id)});r.seconds=seconds;return r;}});
 const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;a.click();return [f.type,f.size,document.querySelectorAll('.rc-clips').length]}'''
WIDE = '''async()=>{await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations<9&&a.effect.target.tagName!=='U').map(a=>a.finished.catch(()=>{})));return [...document.querySelectorAll('.fin-overlay *,.rc-player *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&!e.closest('[hidden],.fin-rays,u')&&!e.matches('u')&&(r.right>innerWidth+1||r.left<-1)}).map(e=>e.className||e.tagName).slice(0,5)}'''

def photos():
    out = []
    for i, size in enumerate([(1200, 900), (900, 1200), (1600, 900)]):
        b = io.BytesIO(); Image.new('RGB', size, [(200, 60, 60), (60, 160, 90), (70, 90, 210)][i]).save(b, 'JPEG'); import base64; out.append(base64.b64encode(b.getvalue()).decode())
    return out

def page(browser, when, size=(390, 844), hash='trip', init=''):
    ctx = browser.new_context(viewport={'width': size[0], 'height': size[1]}, service_workers='block', locale='zh-TW', has_touch=True); pg = ctx.new_page(); pg.errors = []
    pg.on('pageerror', lambda e: pg.errors.append(str(e))); pg.add_init_script(CLOCK % when + init); pg.goto(f'{URL}#{hash}'); return pg

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=FLAGS) if CHROME else p.chromium.launch(args=FLAGS)
    # Before the flight home: no surprise yet, results so far, rewards still locked.
    pg = page(browser, '2027-01-02T20:00:00+01:00'); pg.wait_for_selector('.fin-entry'); assert '目前戰績' in pg.inner_text('.fin-entry'); pg.click('.fin-entry [data-fin=open]'); pg.wait_for_selector('.fin-gifts.locked')
    assert pg.locator('[data-fin=chest]').count() == 0 and '1/3 10:20' in pg.inner_text('.fin-sheet'); assert pg.evaluate("localStorage['spain-coins']") is None; pg.wait_for_timeout(3200); assert pg.locator('.fin-chest').count() == 0; pg.keyboard.press('Escape'); assert pg.locator('.fin-overlay').is_hidden()
    pg.click('.nav-item[data-tab=now]'); pg.wait_for_selector('#main .fin-entry'); assert not pg.errors, pg.errors; pg.context.close()
    early = page(browser, '2026-12-27T20:00:00+01:00', hash='now'); early.wait_for_selector('#main .mem-entry'); assert early.locator('#main .fin-entry').count() == 0; early.context.close()

    # After it: the chest comes up by itself, once.
    pg = page(browser, '2027-01-03T12:00:00+01:00'); pg.wait_for_selector('.mem-entry'); assert pg.evaluate(SEED, photos()) == 4; pg.reload(); pg.wait_for_selector('.fin-chest', timeout=12000); assert pg.evaluate("document.querySelector('#app').inert") is True
    pg.click('.fin-stage .wbtn.big'); pg.wait_for_selector('.fin-hero', timeout=8000); assert not pg.evaluate(WIDE), pg.evaluate(WIDE)
    won = pg.evaluate("({c:JSON.parse(localStorage['spain-coins']),w:JSON.parse(localStorage['spain-wardrobe'])})"); assert len(won['c']) == len(set(won['c'])) >= 60 and won['w']['hat'] == 'laurel'
    grade = pg.inner_text('.fin-grade b'); assert grade in ('SS', 'S', 'A'); assert pg.locator('.fin-gifts:not(.locked) li').count() == 4
    pg.click('[data-fin=again]'); pg.click('.fin-chest'); pg.wait_for_selector('.fin-hero', timeout=8000); again = pg.evaluate("JSON.parse(localStorage['spain-coins']).length"); assert again == len(won['c']), 'opening it again pays nothing extra'
    # Choosing: a photo off, a moment off, another title.
    pg.click('[data-fin=edit]'); assert pg.locator('.fin-grid .on').count() == 3; pg.locator('.fin-grid button').first.click(); assert pg.locator('.fin-grid .on').count() == 2; pg.locator('.fin-chips .on').first.click(); pg.fill('[data-award=xun]', '拍照之神'); assert not pg.evaluate(WIDE), pg.evaluate(WIDE)
    saved = json.loads(pg.evaluate("localStorage['spain-finale']")); assert len(saved['media']) == 2 and len(saved['off']) == 1 and saved['awards']['xun'] == '拍照之神'
    # The player: moves on, pauses, steps, ends, closes.
    pg.click('.fin-foot [data-fin=play]'); pg.wait_for_function("document.querySelector('.rc-bars u')?.style.transform>'scaleX(0.1'"); bar = "[...document.querySelectorAll('.rc-bars u')].map(u=>parseFloat(u.style.transform.slice(7))||0)"
    pg.click('.rc-side.mid'); pg.wait_for_timeout(120); a = pg.evaluate(bar); pg.wait_for_timeout(300); assert pg.evaluate(bar) == a, 'paused'; pg.click('.rc-side.mid'); pg.click('.rc-side.next'); pg.wait_for_function(f"{bar}[0]===1&&{bar}[1]>0")
    n = len(a)
    for i in range(2, n): pg.click('.rc-side.next'); pg.wait_for_function(f"{bar}[{i - 1}]===1")
    pg.click('.rc-side.next'); pg.wait_for_selector('.rc-end:not([hidden])'); assert not pg.evaluate(WIDE); pg.click('[data-fin=replay]'); pg.wait_for_function(f"{bar}[0]<1"); pg.click('.rc-top [data-fin=stop]'); assert pg.locator('.rc-player').is_hidden() and pg.locator('.fin-sheet').is_visible() and pg.locator('.rc-clips').count() == 0
    # The card to share, and a film that is stopped half way.
    pg.evaluate("document.querySelector('.fin-overlay header [data-fin=back]').click()"); pg.click('.fin-cta [data-fin=poster]'); pg.wait_for_selector('.fin-poster'); pg.wait_for_function("document.querySelector('.fin-poster').naturalWidth===1080&&document.querySelector('.fin-poster').naturalHeight===1920")
    pg.click('.fin-done [data-fin=video]'); pg.wait_for_function("parseFloat(document.querySelector('.fin-bar i')?.style.width)>=1", timeout=30000); pg.keyboard.press('Escape'); pg.wait_for_selector('.fin-hero'); pg.click('.fin-sheet [data-fin=close]'); assert pg.evaluate("[document.body.className,document.querySelector('#app').inert]") == ['', False]
    pg.wait_for_timeout(200); assert pg.locator('.rc-clips').count() == 0; assert grade in pg.inner_text('.fin-entry'); pg.reload(); pg.wait_for_selector('.fin-entry'); pg.wait_for_timeout(3600); assert pg.locator('.fin-overlay').is_hidden(), 'only once'
    # The file itself.
    with pg.expect_download(timeout=90000) as d: kind, size, left = pg.evaluate(MOVIE, 7)
    assert left == 0 and size > 200000, (kind, size); out = Path(tempfile.mkdtemp()) / d.value.suggested_filename; d.value.save_as(out)
    if shutil.which('ffprobe'):
        info = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', out], capture_output=True, check=True).stdout); kinds = {s['codec_type']: s for s in info['streams']}; assert abs(float(info['format']['duration']) - 7) < .3, info['format']
        assert kinds['video']['height'] in (1920, 1280) and int(kinds['audio']['sample_rate']) == 48000; bad = subprocess.run(['ffmpeg', '-v', 'error', '-i', out, '-f', 'null', '-'], capture_output=True, text=True).stderr; assert not bad, bad
        if kind == 'video/mp4': assert int(kinds['video']['nb_frames']) == 210
    assert not pg.errors, pg.errors; pg.context.close()
    # Every screen fits small phones, a phone on its side and a tablet.
    for size in [(320, 568), (844, 390), (768, 1024)]:
        pg = page(browser, '2027-01-03T12:00:00+01:00', size); pg.wait_for_selector('.fin-chest', timeout=12000)
        box = pg.locator('.fin-stage .wbtn.big').bounding_box(); later = pg.locator('.fin-later').bounding_box(); assert box['y'] >= 0 and later['y'] + later['height'] <= size[1] + 1, (size, box, later); title = pg.locator('.fin-title').bounding_box(); assert title['y'] >= 0, size
        pg.click('.fin-stage .wbtn.big'); pg.wait_for_selector('.fin-hero', timeout=8000); assert not pg.evaluate(WIDE), (size, pg.evaluate(WIDE)); pg.click('[data-fin=edit]'); assert not pg.evaluate(WIDE), (size, pg.evaluate(WIDE)); pg.click('.fin-foot [data-fin=play]'); pg.wait_for_selector('.rc-frame'); f = pg.locator('.rc-frame').bounding_box(); assert f['x'] >= -1 and f['y'] >= -1 and f['x'] + f['width'] <= size[0] + 1 and f['y'] + f['height'] <= size[1] + 1, (size, f); assert abs(f['width'] / f['height'] - .5625) < .01
        pg.keyboard.press('Escape'); assert not pg.errors, pg.errors; pg.context.close()
    browser.close()
print('finale browser test ok')
