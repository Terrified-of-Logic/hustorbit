const { assert, today, stamp, errors, button, label, seen, go, note, setup, api, launch, origin, pass } = require('./browser-helper.cjs');

const { execFileSync } = require('node:child_process');
async function status(page, path, method='GET', data, authenticated=true) {
  const token = await page.evaluate(() => localStorage.getItem('hustorbit.token'));
  return await page.request.fetch(origin+'/api/v1'+path, {
    method,data,headers:authenticated?{'Authorization':'Bearer '+token}:{},
  });
}
(async () => {
  const browser = await launch();
  try {
    const { page, ctx, name } = await setup(browser,'运营');
    await go(page,'/app/admin');
    await seen(page,'需要运营权限。请联系管理员。');
    assert.equal((await status(page,'/admin/competitions')).status(),403);
    await go(page,'/app/courses');
    await label(page,'冰岩 Key').fill('fixture-invalid-12345');
    await button(page,'连接').click();
    await page.getByRole('alert').filter({hasText:/Key|冰岩/}).first().waitFor();
    assert.equal(await button(page,'添加课程').isEnabled(),true);
    note('冰岩无效 Key 可见错误，保留手动录入');

    await page.route('**/api/v1/bingyan/schedule/terms',route => route.fulfill({json:{terms:[]}}));
    await page.route('**/api/v1/courses',route => route.fulfill({json:{binding:{status:'connected'},stale:false,notice:null,term:null,schedule:[],events:[],completed:[]}}));
    await label(page,'冰岩 Key').fill('fixture-key-12345');
    await button(page,'连接').click();
    await page.getByText(/未同步当前学期/).first().waitFor();
    await page.unroute('**/api/v1/courses');
    await page.unroute('**/api/v1/bingyan/schedule/terms');
    await page.route('**/api/v1/bingyan/schedule/terms',route=>route.fulfill({status:403,json:{error:{code:'BINGYAN_SCOPE_REQUIRED',message:'冰岩 Key 缺少课表读取权限，请重新授权'}}}));
    await page.reload();
    await page.getByRole('alert').filter({hasText:'缺少课表读取权限'}).first().waitFor();
    await page.unroute('**/api/v1/bingyan/schedule/terms');
    await page.route('**/api/v1/bingyan/schedule/terms',route=>route.fulfill({json:{binding:{status:'expired'}}}));
    await page.reload();
    await seen(page,'冰岩 Key 已失效');
    assert.equal(await button(page,'添加课程').isEnabled(),true);
    note('模拟未同步、权限不足和过期响应，页面提示下一步');

    const bad=await status(page,'/grades/import/commit','POST',{csv:'name,term,score,credits\n坏成绩,20261,90,'});
    assert.equal(bad.status(),422);
    const rejected=await bad.json();
    assert.equal(rejected.error.code,'IMPORT_CONFLICT');
    const orphan=await status(page,'/content/competitions/no-such-edition','GET',undefined,false);
    assert.equal(orphan.status(),404);
    note('接口实测 CSV 422 与不存在赛事 404');

    const lead=await api(page,'/competitions/leads',{method:'POST',data:{kind:'correction',title:'联调线索'+stamp,url:'https://example.com/reference',description:'测试错误状态'}});
    execFileSync(process.env.QA_BACKEND,['set-role',name,'admin'],{env:{...process.env,DATABASE_PATH:process.env.QA_DB},stdio:'pipe'});
    await go(page,'/app/admin');
    await button(page,'学生线索').click();
    const form=page.locator('form').filter({hasText:'联调线索'+stamp});
    await form.getByRole('combobox',{name:'处理状态'}).selectOption('resolved');
    await form.getByLabel('回复线索').fill('已核对来源');
    await form.getByRole('button',{name:'保存处理结果'}).click();
    await form.getByLabel('回复线索').waitFor();
    assert.equal((await api(page,'/competitions/leads')).items.find(x=>x.id===lead.id).status,'resolved');
    await button(page,'竞赛内容').click();

    const edition='qa-edition-'+stamp;
    const newTitle='临时运营赛事'+stamp;
    const payload={schema_version:1,publication_status:'published',verified_on:today,edition_id:edition,competition_id:edition,
      name:newTitle,edition:'2026 年验收',edition_year:2026,level:'campus',team_mode:'team',description:'仅用于隔离测试',
      tracks:[],sources:[{id:'notice',title:'测试来源',publisher:'验收',url:'https://example.com/reference'}],windows:[]};
    await seen(page,'导入并预览差异');
    await page.getByText('导入并预览差异',{exact:true}).click();
    await label(page,'内容文件').setInputFiles({name:edition+'.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(payload))});
    await button(page,'预览差异').click();
    await seen(page,'已核对 1 条内容');
    await button(page,'生成草稿').click();
    await seen(page,'已生成待提交的草稿');
    assert.equal((await status(page,'/content/competitions/'+edition,'GET',undefined,false)).status(),404);
    await label(page,'搜索内容').fill(edition);
    const row=page.locator('li').filter({hasText:newTitle});
    await row.getByRole('button',{name:'查看内容',exact:true}).click();
    assert.equal((await status(page,'/admin/competitions/'+edition+'/publish','POST',{version:1})).status(),409);
    await button(page,'提交审核').click();
    await button(page,'通过审核').click();
    await button(page,'发布内容').click();
    await button(page,'下线内容').waitFor();
    assert.equal((await status(page,'/content/competitions/'+edition,'GET',undefined,false)).status(),200);
    page.once('dialog',d=>d.accept());
    await button(page,'下线内容').click();
    await button(page,'下线内容').waitFor({state:'detached'});
    await page.getByText(/ · 下线内容 · /).first().waitFor();
    assert.equal((await status(page,'/content/competitions/'+edition,'GET',undefined,false)).status(),404);
    const expiry=page.locator('li').filter({hasText:/ · 下线内容 · /});
    page.once('dialog',d=>d.accept());
    await expiry.getByRole('button',{name:'回滚此版本',exact:true}).click();
    await button(page,'下线内容').waitFor();
    assert.equal((await status(page,'/content/competitions/'+edition,'GET',undefined,false)).status(),200);
    note('运营导入预览、保存草稿、审核发布、下线与审计回滚；错误流转返回 409');
    await ctx.close();

    const mobile=await browser.newContext({viewport:{width:375,height:880}, reducedMotion:'reduce', recordVideo:{dir:process.env.QA_ARTIFACTS+'/recordings',size:{width:375,height:880}}});
    const mobilePage=await mobile.newPage();
    const { token }=await (await mobilePage.request.post(origin+'/api/v1/auth/login',{data:{nickname:name,password:pass}})).json();
    await mobilePage.addInitScript((t)=> localStorage.setItem('hustorbit.token',t), token);
    await go(mobilePage,'/app/account');
    await mobilePage.getByRole('heading',{name:'我的星籍'}).waitFor();
    assert.equal(await mobilePage.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches),true);
    const names=await mobilePage.locator('.personal-orbit a, .personal-orbit button').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label') || n.textContent.trim()));
    assert.match(names[1],/^比赛/);
    assert.match(names[2],/^课程/);
    assert.match(names[3],/^学业/);
    await mobilePage.getByText('修改画像',{exact:true}).focus();
    for (const expected of [/^比赛/,/^课程/,/^学业/,/^打开星伴对话/]) {
      await mobilePage.keyboard.press('Tab');
      assert.match(await mobilePage.evaluate(()=>document.activeElement?.getAttribute('aria-label') ?? ''),expected);
      await mobilePage.waitForTimeout(450);
    }
    await mobilePage.keyboard.press('Enter');
    await mobilePage.getByRole('dialog',{name:'对话'}).waitFor();
    await mobilePage.waitForTimeout(1200);
    const video=mobilePage.video();
    await mobile.close();
    await video.saveAs(process.env.QA_ARTIFACTS+'/account-keyboard.webm');
    note('减少动态开启，键盘依次聚焦比赛、课程、学业和星伴，留下录屏');
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
