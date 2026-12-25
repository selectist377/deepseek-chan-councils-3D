'use strict';
// jsdom 逐字解析约 180 MB 的纯媒体数据会占用数 GB。跳过这些惰性文本，
// 在第一段可执行脚本前放回全部原字节。浏览器测试仍直接打开完整离线文件。
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../dist/game.html'), 'utf8');
const mark = /<script type="(?:application\/octet-stream|audio\/[\w-]+|image\/[\w-]+)" id="([^"]+)">/g;
const media = new Map();
const parts = [];
let row, end = 0;
while ((row = mark.exec(source))) {
  const close = source.indexOf('</script>', mark.lastIndex);
  if (close <= mark.lastIndex || media.has(row[1])) throw Error('离线资源异常 ' + row[1]);
  media.set(row[1], source.slice(mark.lastIndex, close));
  parts.push(source.slice(end, mark.lastIndex), '</script>');
  end = mark.lastIndex = close + '</script>'.length;
}
if (!media.size) throw Error('请先构建离线版');
const html = parts.join('') + '<script>window.restoreMedia(document);document.currentScript.remove()</script>' + source.slice(end);
module.exports = (options) => {
  let jsdom;
  try { jsdom = require('jsdom'); }
  catch { jsdom = require(process.env.JSDOM_PATH || '../../work5/testenv/node_modules/jsdom'); }
  return new jsdom.JSDOM(html, {
    ...options,
    beforeParse(w) {
      options.beforeParse?.(w);
      w.restoreMedia = doc => {
        for (const [id, body] of media) doc.getElementById(id).textContent = body;
        delete w.restoreMedia;
      };
    }
  });
};
