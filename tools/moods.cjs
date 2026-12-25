'use strict';
// 供构建脚本和测试读取 src/moods.js 里的表情清单。
const fs=require('node:fs'),path=require('node:path'),window={};
require('node:vm').runInNewContext(fs.readFileSync(path.join(__dirname,'../src/moods.js'),'utf8'),{window});
module.exports=window.InnMoods;
