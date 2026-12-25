"""Memories: add photos, a video and a journal note, reload, view, back up, wipe, restore, and tour them in 3D."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
from zipfile import ZipFile
import json
import subprocess

from PIL import Image
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
checks, errors = [], []


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


def photo(path, color, taken):
    exif = Image.Exif()
    exif.get_ifd(0x8769)[0x9003] = taken
    exif.get_ifd(0x8825)[1] = 'N'  # a GPS block that must not survive
    image = Image.new('RGB', (3000, 2000), color)
    image.save(path, exif=exif.tobytes(), quality=70)
    return str(path)


def ok(name, condition=True):
    assert condition, name
    checks.append(name)


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=str(ROOT / 'dist')))
Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/'
COUNT = "async()=>{const d=await new Promise((o,n)=>{const r=indexedDB.open('spain-memories');r.onsuccess=()=>o(r.result);r.onerror=n});const g=s=>new Promise(o=>{const r=d.transaction(s).objectStore(s).getAll();r.onsuccess=()=>o(r.result)});const items=await g('items'),files=await g('files');d.close();return {items:items.map(({id,...i})=>i).sort((a,b)=>a.at-b.at||(a.name||'').localeCompare(b.name||'')),files:files.length}}"

with TemporaryDirectory() as tmp, sync_playwright() as p:
    tmp = Path(tmp)
    files = [photo(tmp / 'IMG_1.jpg', '#e2553a', '2026:12:27 10:01:00'), photo(tmp / 'IMG_2.jpg', '#3fa7ff', '2026:12:27 10:05:00'), photo(tmp / 'IMG_3.jpg', '#5fc15a', '2025:01:01 09:00:00')]
    clip = tmp / 'clip.webm'
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=12:duration=1', '-c:v', 'libvpx', str(clip)], check=True)
    (tmp / 'broken.jpg').write_bytes(b'not a photo')
    browser = p.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
    context = browser.new_context(**{**p.devices['iPhone 13'], 'device_scale_factor': 1}, timezone_id='Europe/Madrid', accept_downloads=True)
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((URL, 'blob:', 'data:')) else r.abort())
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept())
    page.clock.set_system_time('2026-12-27T17:00:00+01:00')
    page.goto(URL + '#plan')
    page.locator('.day-chip[data-date="2026-12-27"]').click()

    row = page.locator('.timeline-event', has_text='西班牙廣場').locator('[data-mem="place"]').first
    row.click()
    expect(page.locator('.mem-head h2')).to_contain_text('西班牙廣場')
    with page.expect_file_chooser() as chooser:
        page.locator('.mem-body [data-mem="add"]').click()
    chooser.value.set_files(files + [str(clip), str(tmp / 'broken.jpg')])
    expect(page.locator('.mem-grid .mem-thumb')).to_have_count(4, timeout=30000)
    expect(page.locator('#toast')).to_contain_text('已存入 4 個檔案')
    expect(page.locator('#toast')).to_contain_text('1 個沒存成功')
    ok('several photos and a video are added at once; an unreadable file is reported')
    data = page.evaluate(COUNT)
    ok('files carry the day they were taken, others fall on the visit', [i['date'] for i in data['items']] == ['2026-12-27'] * 4)
    ok('photos are resized for the phone', all(i['w'] == 2048 for i in data['items'] if i['kind'] == 'photo'))

    with page.expect_file_chooser() as chooser:
        page.locator('.mem-body [data-mem="add"]').click()
    chooser.value.set_files(files[:1])
    expect(page.locator('#toast')).to_contain_text('已經在這裡了')
    ok('the same photo is not stored twice')

    page.locator('.mem-body [data-mem="write"]').click()
    page.locator('.mem-form textarea').fill('半圓形的廣場好美\n<b>一起划船</b>')
    page.locator('[data-mem="close"]').click()
    page.locator('.timeline-event', has_text='西班牙廣場').locator('.mem-line [data-mem="place"]').first.click()
    page.locator('.mem-body [data-mem="write"]').click()
    expect(page.locator('.mem-form textarea')).to_have_value('半圓形的廣場好美\n<b>一起划船</b>')
    ok('a half-written note survives closing the page')
    page.locator('.mem-chips [data-v="😍"]').click()
    page.locator('.mem-chips [data-v="33"]').click()
    page.locator('.mem-form .wbtn.go').click()
    expect(page.locator('.mem-note p')).to_contain_text('<b>一起划船</b>')
    ok('the journal note is saved as plain text')

    page.locator('.mem-grid .mem-thumb').first.click()
    expect(page.locator('.mem-viewer header small')).to_contain_text('1／5')
    page.keyboard.press('ArrowRight')
    expect(page.locator('.mem-viewer header small')).to_contain_text('2／5')
    page.locator('[data-mem="v-edit"]').click()
    page.locator('.mv-form input').fill('噴泉前面')
    page.locator('.mv-form .wbtn.go').click()
    expect(page.locator('.mem-viewer footer > p')).to_have_text('噴泉前面')
    for _ in range(3):
        page.keyboard.press('ArrowRight')
    expect(page.locator('.mv-slide.note.on footer')).to_contain_text('33・12/27')
    expect(page.locator('.mv-tools')).to_have_count(0)
    page.keyboard.press('Escape')
    ok('photos open full screen and take a caption')
    ok('a journal slide shows who wrote it, and no buttons of the photo before it')
    saved = page.evaluate(COUNT)

    page.reload()
    page.locator('.bottom-nav [data-tab="trip"]').click()
    expect(page.locator('.mem-entry')).to_contain_text('3 張照片・1 段影片・1 篇日誌')
    ok('everything is still there after reopening the app')

    page.locator('[data-mem="album"]').click()
    page.locator('[data-mem="backup"]').click()
    with page.expect_download() as download:
        page.locator('[data-mem="zip-save"]').click()
    archive = tmp / 'backup.zip'
    download.value.save_as(archive)
    with ZipFile(archive) as z:
        ok('the backup is a normal, intact ZIP', z.testzip() is None and len(z.namelist()) == 6)
        first = next(n for n in z.namelist() if n.endswith('001.jpg'))
        ok('files are sorted into folders per day and place', first.startswith('12-27 ') and '西班牙廣場' in first)
        ok('camera data and location are gone', not dict(Image.open(BytesIO(z.read(first))).getexif()))
        album = z.read('回憶相簿.html').decode()
        ok('the ZIP has a page that shows the album without the app', '噴泉前面' in album and '<b>一起划船' not in album)

    page.locator('[data-mem="close"]').click()
    page.evaluate("async()=>{const d=await new Promise(o=>{const r=indexedDB.open('spain-memories');r.onsuccess=()=>o(r.result)});const t=d.transaction(['items','files','thumbs'],'readwrite');for(const s of ['items','files','thumbs'])t.objectStore(s).clear();await new Promise(o=>t.oncomplete=o);d.close()}")
    page.reload()
    page.locator('.bottom-nav [data-tab="trip"]').click()
    expect(page.locator('.mem-entry')).to_contain_text('每個景點都能放')
    page.locator('[data-mem="album"]').click()
    for expected in ['新增 5', '原本就有 5']:
        with page.expect_file_chooser() as chooser:
            page.locator('[data-mem="restore"]').click()
        chooser.value.set_files(str(archive))
        expect(page.locator('#toast')).to_contain_text(expected, timeout=30000)
    back = page.evaluate(COUNT)
    ok('a wiped phone gets everything back from the backup, and restoring twice changes nothing', back == saved)
    with page.expect_file_chooser() as chooser:
        page.locator('[data-mem="restore"]').click()
    chooser.value.set_files(files[0])
    expect(page.locator('#toast')).to_contain_text('還原沒有完成')
    ok('a wrong file is refused')

    # the 3D world: the same memories at the place, then the tour from start to end
    # (with the title screen already waiting there: it must not cover the place)
    page.locator('[data-mem="close"]').click()
    page.locator('.bottom-nav [data-tab="world"]').click()
    expect(page.locator('.world-title')).to_be_visible(timeout=60000)
    page.locator('.bottom-nav [data-tab="trip"]').click()
    page.locator('[data-mem="album"]').click()
    page.locator('[data-mem="walk"]').first.click()
    expect(page.locator('.world-title')).to_be_hidden(timeout=10000)
    expect(page.locator('.world-card .mem-strip')).to_contain_text('3 張照片・1 段影片・1 篇日誌', timeout=60000)
    ok('walking to the place in 3D shows its memories')
    page.locator('.world-card [data-w="close"]').click()
    page.locator('.world-tools [data-mem="album"]').click()
    page.locator('[data-mem="tour"]').click()
    expect(page.locator('.mem-viewer')).to_be_visible(timeout=30000)
    expect(page.locator('.mem-viewer header small')).to_contain_text('1／5')
    for _ in range(5):
        page.keyboard.press('ArrowRight')
    expect(page.locator('#toast')).to_contain_text('回憶之旅走完了', timeout=10000)
    ok('the memory tour walks there, plays everything and finishes')
    page.locator('.world-tools [data-mem="album"]').click()
    page.locator('.mem-place .mem-thumb').first.click()
    page.locator('[data-mem="v-remove"]').click()
    expect(page.locator('.mem-viewer header small')).to_contain_text('4')
    ok('a photo can be deleted', page.evaluate(COUNT)['files'] == 3)
    browser.close()

assert not errors, errors
print(json.dumps({'passed': checks, 'browser_errors': errors, 'ios_safari': '未在實機驗證'}, ensure_ascii=False, indent=2))
