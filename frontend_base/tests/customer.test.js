import test from 'node:test';
import assert from 'node:assert/strict';
import {filterCatalog,productBadges} from '../src/domain/discovery.js';
import {formatCurrency} from '../src/domain/currency.js';
import {products} from '../src/data/catalog.js';
test('sale and new labels require explicit valid data',()=>{assert.deepEqual(productBadges({priceCents:1000,originalCents:900,isNew:false}),[]);assert.deepEqual(productBadges({priceCents:1000,originalCents:1200,isNew:true}),['SALE','NEW'])});
test('discovery combines actual variant size/color/stock and price filters',()=>{const result=filterCatalog(products,{category:'Men',size:'XL',color:'Black',inStock:true});assert.equal(result.length,0);assert.ok(filterCatalog(products,{query:'sky blue'}).some(p=>p.id==='sky-blue-wrap-suit'));assert.ok(filterCatalog(products,{maxPrice:1500}).every(p=>p.priceCents<=1500))});
test('display currency never changes canonical USD cents',()=>{assert.equal(formatCurrency(1234,'USD'),'$12.34');assert.equal(formatCurrency(1234,'ZAR'),'R 222.12');assert.equal(formatCurrency(1234,'ZWG'),'ZiG 370.20')});
