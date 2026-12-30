import assert from 'node:assert/strict';
import {parsePricePage} from '../source/server/prices.mjs';
const heads=['ردیف','نوع میلگرد','حالت','آنالیز','وزن','واحد','بارگیری','سایز','نمودار','به روز رسانی','نوسان','قیمت (تومان)'];
const values=['1','میلگرد 12 کارخانه','شاخه','A3','10.65','کیلوگرم','کارخانه','12','','1405/10/8','5000'];
const html='<div class="filterTable" id="one"><p class="updatedate">1405/10/9 ساعت 14:30:29</p><div class="tr">'+heads.map(t=>'<div class="th">'+t+'</div>').join('')+'</div><div class="tr trbody">'+values.map(t=>'<div class="td">'+t+'</div>').join('')+'<div class="td priceText" data-price2="129091" data-price="142000">129,091</div></div></div>';
const rows=parsePricePage(html,{id:'qa',category:'REBAR',name:'Test only',url:'https://ahanmelal.com/'});
assert.equal(rows.length,1);assert.equal(rows[0].product,'میلگرد 12 کارخانه');assert.equal(rows[0].price,129091);assert.equal(rows[0].unit,'kg');assert.equal(rows[0].delivery,'کارخانه');assert.equal(rows[0].asOf,'2026-12-28T20:30:00.000Z');
console.log('PASS: server-side desktop table maps product, delivery, price unit and individual row date');
