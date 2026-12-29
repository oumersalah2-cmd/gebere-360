const {test}=require('node:test');
const assert=require('node:assert/strict');
const {resetMailer}=require('../../dist/lib/reset-mail');
test('reset mail isolates providers, requires HTTPS and reports rejection',async t=>{
 const env={RESEND_API_KEY:'test',RESET_MAIL_FROM:'a@example.invalid'};
 const origin='https://web.example.invalid/';
 assert.equal(resetMailer(env,'http://web.example.invalid'),undefined);
 assert.equal(resetMailer({},origin),undefined);
 assert.equal(resetMailer({...env,RESET_MAIL_URL:'https://gateway.invalid'},origin),undefined);
 const mock=t.mock.method(global,'fetch',async()=>({ok:true}));
 await resetMailer(env,origin)('qa@example.invalid','abc');
 const [url,options]=mock.mock.calls[0].arguments;
 assert.equal(url,'https://api.resend.com/emails');
 assert.ok(JSON.parse(options.body).text.includes('https://web.example.invalid/auth/reset#abc'));
 mock.mock.mockImplementation(async()=>({ok:false}));
 await assert.rejects(resetMailer(env,origin)('qa@example.invalid','abc'));
});
