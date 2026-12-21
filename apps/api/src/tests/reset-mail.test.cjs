const {test}=require('node:test');
const assert=require('node:assert/strict');
const {config}=require('../../dist/config');
const {resetMailConfiguration,deliverResetMail}=require('../../dist/lib/reset-mail');
test('Reset gateway requires trusted HTTPS configuration; sends only intended address and canonical reset link',async context=>{
  const old={frontend:config.frontendUrl,url:process.env.RESET_MAIL_URL,token:process.env.RESET_MAIL_TOKEN};
  try{
    config.frontendUrl='https://app.example.invalid';
    process.env.RESET_MAIL_URL='http://mail.example.invalid';process.env.RESET_MAIL_TOKEN='synthetic-test';
    assert.equal(resetMailConfiguration(),null);
    process.env.RESET_MAIL_URL='https://user:pass@mail.example.invalid';assert.equal(resetMailConfiguration(),null);
    process.env.RESET_MAIL_URL='https://mail.example.invalid/reset';const settings=resetMailConfiguration();assert.ok(settings);
    let call;
    context.mock.method(global,'fetch',async(url,options)=>{call={url,options};return {ok:true};});
    await deliverResetMail(settings,'synthetic@example.invalid','synthetic-token');
    assert.equal(call.url,'https://mail.example.invalid/reset');assert.equal(call.options.redirect,'error');
    assert.deepEqual(JSON.parse(call.options.body),{email:'synthetic@example.invalid',resetUrl:'https://app.example.invalid/auth/reset#synthetic-token'});
    context.mock.restoreAll();
    context.mock.method(global,'fetch',async()=>({ok:false}));
    await assert.rejects(deliverResetMail(settings,'synthetic@example.invalid','synthetic-token'),/rejected/);
  }finally{
    config.frontendUrl=old.frontend;
    for(const [k,v] of [['RESET_MAIL_URL',old.url],['RESET_MAIL_TOKEN',old.token]])if(v===undefined)delete process.env[k];else process.env[k]=v;
  }
});
