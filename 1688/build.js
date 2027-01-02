/* 나눠 둔 소스를 매장 프로그램용 · 크롬 확장용 파일로 합칩니다: node 1688/build.js */
const fs = require('fs'), path = require('path');
const FILES = ['text', 'items', 'table', 'pagetext', 'xlsx', 'parse', 'declare', 'cnkred'];
const OUT = { shop: path.join(__dirname, '../madekeyshop/assets/china.js'), ext: path.join(__dirname, 'extension/mkc.js') };
const LIST = { shop: FILES, ext: ['text', 'items', 'pagetext', 'xlsx', 'declare', 'orders', 'taobao'] };
const build = (to) => '/* 자동으로 만든 파일입니다. 1688/src를 고친 뒤 node 1688/build.js 를 실행하세요. */\n' + LIST[to].map((f) => fs.readFileSync(path.join(__dirname, 'src', f + '.js'), 'utf8')).join('\n');
const load = () => { [...FILES, 'orders', 'taobao'].forEach((f) => require('./src/' + f + '.js')); return globalThis.MKC; };
if (require.main === module) for (const k in OUT) { fs.writeFileSync(OUT[k], build(k)); console.log('만듦:', path.relative(process.cwd(), OUT[k])); }
module.exports = { OUT, build, load };
