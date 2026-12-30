// Run with: node js/bag.test.mjs
import assert from 'node:assert/strict';
import { parseBag, addItem, removeItem, countItems, subtotal, MAX_QTY } from './bag.js';

assert.deepEqual(parseBag(null), []);
assert.deepEqual(parseBag('{broken'), []);
assert.deepEqual(parseBag('[{"size":"toString","qty":1},{"size":"20x20","qty":"-4"},null]'), [{ size: '20x20', qty: 1 }]);

let bag = addItem([], '20x20', 2);
bag = addItem(bag, '20x20', 1);
bag = addItem(bag, '24x24', 1);
assert.equal(countItems(bag), 4);
assert.equal(subtotal(bag), 3 * 148 + 192);
assert.equal(addItem(bag, '20x20', 999)[0].qty, MAX_QTY);
assert.deepEqual(removeItem(bag, '20x20'), [{ size: '24x24', qty: 1 }]);
console.log('bag: ok');
