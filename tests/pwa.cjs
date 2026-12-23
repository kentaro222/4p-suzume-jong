// Run from the repository root. Simulate the worker with network access disabled.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const manifest = require('../manifest.json');
const root = 'https://example.org/4p-suzume-jong/';
const handlers = {};
const deleted = [];
const cached = new Set();
let ready = false, claimed = false, fail = true, name;

vm.runInNewContext(fs.readFileSync('sw.js','utf8'), {
  URL, Request,
  self: {
    registration: {scope:root},
    addEventListener(type, handler) { handlers[type] = handler; },
    skipWaiting() { ready = true; },
    clients: {claim() { claimed = true; }}
  },
  caches: {
    async open(key) {
      name = key;
      return {async addAll(requests) {
        if (fail) throw new Error('offline');
        for (const r of requests) {
          assert.equal(r.cache,'reload');
          assert(r.url.startsWith(root));
          cached.add(r.url);
        }
      }};
    },
    keys: async () => [name,'suzume-jan-v16','another-app'],
    delete(key) { deleted.push(key); },
    match(key, opts) {
      assert.equal(opts.cacheName,name);
      if (cached.has(key)) return key;
    }
  },
  fetch() { throw new Error('offline'); }
});

function lifecycle(type) {
  let pending;
  handlers[type]({waitUntil(p) { pending = p; }});
  return pending;
}
function request(path, method='GET') {
  let result;
  handlers.fetch({request:new Request(new URL(path,root),{method}),respondWith(p){result=p;}});
  return result;
}
(async () => {
  await assert.rejects(lifecycle('install'), /offline/);
  assert(!ready && !claimed && deleted.length===0);
  fail = false;
  await lifecycle('install');
  await lifecycle('activate');
  assert(ready && claimed);
  assert.deepEqual(deleted,['suzume-jan-v16']);
  assert.equal(new URL(manifest.scope,root).href,root);
  assert.equal(await request(manifest.start_url),root+'index.html');
  assert.equal(await request('./?source=home'),root+'index.html');
  assert.equal(await request('guide.html?test=1'),root+'guide.html');
  const assets = new Set(manifest.icons.map(i=>i.src));
  for (const page of ['index.html','guide.html','style.css']) {
    const content=fs.readFileSync(page,'utf8');
    if (page.endsWith('html')) assert(content.includes('name="theme-color" content="'+manifest.theme_color+'"'));
    for (const match of content.matchAll(/(?:src="|href="|url\(["']?)([\w.-]+)/g)) assets.add(match[1]);
  }
  for (const asset of assets) assert.equal(await request(asset),root+asset);
  assert.equal(request('index.html','POST'),undefined);
  assert.equal(request('https://example.net/index.html'),undefined);
  assert.equal(request('../another-app/'),undefined);
  console.log('Passed: failed update, activation, cleanup, offline routes and manifest assets');
})();
