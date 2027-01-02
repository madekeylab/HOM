/* 나눠 둔 소스를 매장 프로그램용 파일 하나로 합칩니다: node 1688/build.js */
const fs = require('fs'), path = require('path');
const FILES = ['text', 'items', 'table', 'pagetext', 'xlsx', 'parse', 'declare', 'cnkred'];
const OUT = path.join(__dirname, '../madekeyshop/assets/china.js');
const build = () => '/* 자동으로 만든 파일입니다. 1688/src를 고친 뒤 node 1688/build.js 를 실행하세요. */\n' + FILES.map((f) => fs.readFileSync(path.join(__dirname, 'src', f + '.js'), 'utf8')).join('\n');
const load = () => { FILES.forEach((f) => require('./src/' + f + '.js')); return globalThis.MKC; };
if (require.main === module) { fs.writeFileSync(OUT, build()); console.log('만듦: madekeyshop/assets/china.js'); }
module.exports = { FILES, OUT, build, load };
