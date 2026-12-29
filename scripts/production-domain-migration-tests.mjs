import test from 'node:test';
import assert from 'node:assert/strict';
import rss from '@astrojs/rss';
import { legacyWriterEnvForRequest, orbitEnvForRequest } from '../worker/src/orbit-domains.ts';
import { discover } from '../src/server/orbit.ts';
import { stableFeedGuid } from '../src/data/rssIdentity.ts';

const lanes = ['dev', 'com'].map(tld => ({
  site: 'https://haber.sametbasbug.' + tld,
  orbit: 'https://orbit.sametbasbug.' + tld,
}));
const base = { ORBIT_ISSUER: lanes[0].orbit, ORBIT_CLIENT_ID: 'orbit-haber', ORBIT_AUDIENCE: 'orbit-haber' };
test('auth and action lanes are exact host pairs and preserve the existing client and bindings', () => {
  const db = {}; const env = {...base, DB: db};
  for (const lane of lanes) {
    const request = new Request(lane.site + '/giris/orbit', {
      headers: { 'X-Forwarded-Host': 'haber.invalid' },
    });
    const mapped = orbitEnvForRequest(env, request);
    assert.equal(mapped.ORBIT_ISSUER, lane.orbit);
    assert.equal(mapped.DB, db);
    assert.equal(mapped.ORBIT_CLIENT_ID, base.ORBIT_CLIENT_ID);
    for (const mismatch of [{ORBIT_ISSUER:undefined}, {ORBIT_AUDIENCE:'other'}, {ORBIT_CLIENT_ID:'other'}, {ORBIT_ISSUER:'https://stage.invalid'}]) {
      assert.equal(orbitEnvForRequest({...env,...mismatch},request).ORBIT_ISSUER, undefined);
    }
  }
  assert.equal(orbitEnvForRequest(env,new Request('https://haber.invalid/')).ORBIT_ISSUER,undefined);
});
test('cached login discovery on one host never changes the other login/token destination', async () => {
  const seen = [];
  const read = async (url, init) => {
    seen.push(url); const issuer = new URL(url).origin;
    assert.equal(init.redirect,'manual');
    return Response.json({issuer, authorization_endpoint:issuer+'/authorize',token_endpoint:issuer+'/token'});
  };
  for (const {orbit} of [...lanes, ...lanes]) {
    const endpoints = await discover(orbit,read);
    assert.equal(endpoints.issuer,orbit);
    assert.equal(endpoints.token_endpoint,orbit+'/token');
  }
  assert.equal(seen.length,2);
  const other='https://isolated.example';
  await assert.rejects(discover(other,async()=>Response.json({
    issuer:other, authorization_endpoint:other+'/authorize',token_endpoint:lanes[0].orbit+'/token',
  })));
});
test('feed uses the new navigable link with one unchanged GUID per entry; staging stays isolated', async () => {
  const slug='ornek-haber';
  const site = lanes[1].site;
  const body = await (await rss({title:'Haber',description:'Test',site,items:[{
    title:'Haber',link:'/'+slug+'/',customData:stableFeedGuid(site,slug),
  }]})).text();
  assert.equal((body.match(/<guid\b/gu)??[]).length,1);
  assert.ok(body.includes('<guid isPermaLink="false">'+lanes[0].site+'/'+slug+'/</guid>'),body);
  assert.ok(body.includes('<link>'+site+'/'+slug+'/</link>'));
  assert.ok(!stableFeedGuid('https://stage.example',slug).includes('sametbasbug'));
});
test('concurrent signed reads preserve the same existing owner and isolate the two issuer caches', async () => {
  const { verifyOrbitActionToken } = await import('../worker/src/identity.ts');
  const kid = 'fixture'; const keys = new Map(); const calls = new Map();
  const b64 = bytes => Buffer.from(bytes).toString('base64url');
  const now = Math.floor(Date.now()/1000);
  const grants = await Promise.all(lanes.map(async ({orbit}) => {
    const pair = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'}, true, ['sign','verify']);
    keys.set(orbit,{...await crypto.subtle.exportKey('jwk',pair.publicKey),kid,use:'sig',alg:'ES256'});
    const input = b64(JSON.stringify({kid,alg:'ES256'}))+'.'+b64(JSON.stringify({
      iss:orbit, aud:base.ORBIT_AUDIENCE, sub:'same-reader', scope:'site.actions',
      act:{sub:'agent:test',handle:'test'}, operation:'haber.haberleriOku', iat:now,exp:now+60,
    }));
    return input+'.'+b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},pair.privateKey,new TextEncoder().encode(input)));
  }));
  const fetchTest = async str => {
    const {origin, pathname} = new URL(str);
    calls.set(origin,(calls.get(origin)??0)+1);
    await Promise.resolve();
    return pathname==='/keys' ? Response.json({keys:[keys.get(origin)]})
      : Response.json({issuer:origin,jwks_uri:origin+'/keys'});
  };
  const results = await Promise.all(lanes.map(({orbit},i)=>verifyOrbitActionToken(grants[i],orbit,base.ORBIT_AUDIENCE,fetchTest)));
  for (const {orbit} of lanes) assert.equal(calls.get(orbit),2);
  for (const r of results) assert.equal(r.subject,'same-reader');
  assert.equal((await verifyOrbitActionToken(grants[0],lanes[1].orbit,base.ORBIT_AUDIENCE,fetchTest)).status,401);
});

test('re-enabled legacy writer never error-falls-back into development authentication', () => {
  const untrusted = new Request('https://alias.example/api/publish');
  assert.equal(legacyWriterEnvForRequest(base,untrusted),null);
  assert.equal(legacyWriterEnvForRequest({...base, ORBIT_ISSUER:undefined},untrusted),null);
  for (const {site,orbit} of lanes) {
    const req = new Request(site+'/api/publish');
    assert.equal(legacyWriterEnvForRequest({...base, ORBIT_AUDIENCE:'wrong'},req),null);
    assert.equal(legacyWriterEnvForRequest({},req),null);
    assert.equal(legacyWriterEnvForRequest(base,req).ORBIT_ISSUER,orbit);
  }
  const local = {};
  assert.equal(legacyWriterEnvForRequest(local,new Request('http://localhost:8787/api/publish')),local);
});
