import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bookingPrice,validDate,localDate,slotIsFuture} from '../lib/catalog';
test('server price is calculated from package and driver count',()=>{
  assert.equal(bookingPrice('sprint',3),120);
  assert.equal(bookingPrice('grand-prix',2),130);
  assert.equal(bookingPrice('crew',10),600);
});
test('rejects unknown packages, fractional, negative, excessive or ineligible crew counts',()=>{
  for(const [p,n] of [['unknown',1],['sprint',0],['sprint',-1],['sprint',1.5],['sprint',11],['crew',1]] as const)assert.throws(()=>bookingPrice(p,n));
});
test('booking date is restricted to the next 30 days in Tripoli',()=>{
  assert.equal(validDate(localDate()),true);
  assert.equal(validDate(localDate(30)),true);
  assert.equal(validDate(localDate(-1)),false);
  assert.equal(validDate(localDate(31)),false);
  assert.equal(validDate('invalid'),false);
});
test('expired sessions cannot be booked',()=>{
  assert.equal(slotIsFuture('2000-01-01','16:00'),false);
  assert.equal(slotIsFuture(localDate(1),'16:00'),true);
});
