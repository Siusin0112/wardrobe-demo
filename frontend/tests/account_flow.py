"""Run only with an isolated local API on port 18114. Creates and deletes a random user."""
from playwright.sync_api import sync_playwright
import secrets
if __name__ == '__main__':
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome')
        a = b.new_page(viewport={'width': 390, 'height': 844}, locale='zh-CN')
        a.set_default_timeout(5500)
        errors = []
        a.on('pageerror', lambda e: errors.append(str(e)))
        a.goto('http://127.0.0.1:18114/')
        name = 'ac_' + secrets.token_hex(5)
        pw = secrets.token_urlsafe()

        def button(label):
            a.get_by_role('button', name=label, exact=True).last.click()

        def login(password):
            a.fill('#username', name)
            a.fill('#password', password)
            a.click('#auth [type=submit]')
            a.click('[data-act=tab][data-k=me]')
        a.click('#switchMode')
        login(pw)
        a.click('.settings')
        a.locator('dialog .line').first.click()
        a.fill('dialog input[maxlength="40"]', '小衣橱')
        button('保存资料')
        a.locator('#who', has_text='小衣橱').wait_for()
        a.locator('dialog .line', has_text='生成恢复码').click()
        a.fill('dialog input[type=password]', pw)
        button('生成恢复码')
        code = a.inner_text('dialog code')
        button('返回')
        button('关闭')
        a.click('#logout')
        button('忘记密码？')
        a.fill('#username', name)
        a.fill('#password', pw + '2')
        a.fill('#recoveryCode', code)
        button('重设密码')
        a.wait_for_selector('#recoveryCode', state='detached')
        login(pw + '2')
        a.locator('#who', has_text='小衣橱').wait_for()
        a.click('[data-act=tab][data-k=cal]')
        a.click('#dayDetail [data-act=rec]')
        a.fill('#feel', 'testing-p1')
        writes = []

        def drop_first_response(route):
            if route.request.method != 'PATCH':
                route.continue_()
                return
            writes.append(route.request.post_data_json)
            response = route.fetch()
            assert response.ok
            if len(writes) == 1:
                route.abort()
            else:
                route.fulfill(response=response)
        a.route('**/api/wardrobe/sync', drop_first_response)
        a.click('[data-act=save]')
        a.locator('.sync-alert', has_text='未同步').click()
        a.locator('#sync', has_text='已同步').wait_for(state='attached')
        assert len(writes) == 2 and writes[0] == writes[1]
        assert 'wardrobe_checks_v2' in writes[0]['records']
        a.reload()
        a.click('[data-act=tab][data-k=cal]')
        a.get_by_text('testing-p1', exact=False).first.wait_for()
        a.click('[data-act=tab][data-k=me]')
        a.click('.settings')
        a.locator('dialog .line', has_text='注销账号').click()
        a.fill('dialog input[type=password]', pw + '2')
        a.locator('dialog input').last.fill(name)
        a.on('dialog', lambda d: d.accept())
        button('注销账号')
        a.wait_for_selector('#username')
        assert not errors, errors
        print('UI PASS')
