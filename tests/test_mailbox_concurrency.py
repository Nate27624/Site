"""Two genuine pages share one browser context and execute the real mailbox."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import unittest
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
HARNESS = """<!doctype html><meta charset=utf-8><button id=trigger>Open mailbox</button>
<script type=module>
import {initializeMailbox} from '/src/ui/mailbox.js';
const stage=document.querySelector('#trigger');
initializeMailbox({stage,world:true});
stage.onclick=()=>stage.dispatchEvent(new Event('open-mailbox'));
document.documentElement.dataset.ready='true';
</script>"""


class MailboxConcurrency(unittest.TestCase):
    def test_real_cross_tab_drafts(self):
        server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(ROOT)))
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        url = f'http://127.0.0.1:{server.server_port}/mailbox-test'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(channel='chrome')
                context = browser.new_context()
                context.route(url, lambda route: route.fulfill(content_type='text/html', body=HARNESS))
                try:
                    a, b = context.new_page(), context.new_page()
                    for page in (a,b):
                        page.goto(url)
                        page.wait_for_selector('html[data-ready=true]')
                        page.locator('#trigger').click()
                        page.locator('#write').click()
                    a.get_by_label('Letter').fill('\n  ')
                    expect(a.get_by_label('Letter')).to_have_value('\n  ')
                    a.get_by_label('Letter').fill('')
                    a.get_by_label('Subject').fill('A')
                    b.get_by_label('Subject').fill('B')
                    expect(a.locator('#list button')).to_have_count(2)
                    expect(b.locator('#list button')).to_have_count(2)
                    b.locator('#list button').filter(has_text='A').click()
                    a.get_by_label('Letter').fill('Edited in A')
                    b.get_by_label('Recipient').fill('Edited in B')
                    expect(a.get_by_label('Recipient')).to_have_value('Edited in B')
                    expect(b.get_by_label('Letter')).to_have_value('Edited in A')
                    a.get_by_label('Letter').fill('')
                    a.get_by_label('Recipient').fill('')
                    a.get_by_label('Subject').fill('')
                    expect(b.locator('#status')).to_contain_text('removed in another tab')
                    for label in ('Recipient','Subject','Letter'):
                        expect(b.get_by_label(label)).to_have_value('')
                        expect(b.get_by_label(label)).to_be_disabled()
                    expect(b.locator('#save')).to_be_disabled()
                    expect(a.locator('#list button')).to_have_count(1)
                    expect(b.locator('#list button')).to_have_count(1)
                    a.get_by_label('Subject').fill('New letter')
                    expect(b.locator('#list button')).to_have_count(2)
                    page = context.new_page()
                    page.goto(url)
                    page.wait_for_selector('html[data-ready=true]')
                    page.locator('#trigger').click()
                    page.locator('#drafts').click()
                    expect(page.locator('#list button')).to_have_count(2)
                    # Existing v1 data from an older live tab remains untouched.
                    legacy_key = 'personalrealm.mail.drafts.v1'
                    old = '[{"title":"Legacy private","body":"original"}]'
                    a.evaluate("([key, value]) => localStorage.setItem(key,value)", [legacy_key, old])
                    expect(b.locator('#legacy-notice')).to_be_visible()
                    expect(page.locator('#legacy-notice')).to_be_visible()
                    self.assertEqual(page.evaluate("key => localStorage.getItem(key)", legacy_key), old)
                    # Keep an unsaved private edit in A's memory by injecting
                    # a write failure, then delete that draft from B.
                    for tab in (a,b):
                        tab.locator('#list button').filter(has_text='New letter').click()
                    a.evaluate("""() => {
                        const original=Storage.prototype.setItem;
                        Storage.prototype.setItem=function(key,value){
                            if(key.startsWith('personalrealm.mail.drafts.v2.') && key.endsWith('.body'))
                                throw new DOMException('test quota','QuotaExceededError');
                            return original.call(this,key,value);
                        };
                    }""")
                    a.get_by_label('Letter').fill('Unsaved private content')
                    expect(a.locator('#status')).to_contain_text('Storage unavailable')
                    a.locator('#write').click()
                    b.get_by_label('Subject').fill('')
                    expect(a.locator('#list button')).to_have_count(1)
                    expect(a.locator('#list button').filter(has_text='New letter')).to_have_count(0)
                finally:
                    context.close()
                    browser.close()
        finally:
            server.shutdown()
            worker.join()
            server.server_close()


if __name__=='__main__':
    unittest.main()
