import test from 'node:test';
import assert from 'node:assert/strict';
import {bookingWhatsAppUrl,type BookingReceipt} from '../lib/whatsapp';

const receipt:BookingReceipt={code:'DL-TEST42',packageName:'Sprint',packageNameAr:'سباق السرعة',minutes:15,date:'2026-10-20',startTime:'18:30',drivers:2,phone:'0912345678',name:'أحمد & Ali',total:120,waiting:false};

test('WhatsApp request targets the arena and preserves saved booking details and Unicode',()=>{
  const url=new URL(bookingWhatsAppUrl(receipt,'ar'));
  assert.equal(url.origin,'https://wa.me');
  assert.equal(url.pathname,'/218922801616');
  const message=url.searchParams.get('text')!;
  for(const detail of ['DL-TEST42','سباق السرعة','أحمد & Ali','0912345678','2026-10-20','18:30','120 د.ل','عدد السائقين: 2','مدة السباق: 15 دقيقة','توقيت طرابلس','ليس حجزًا مؤكدًا'])assert.ok(message.includes(detail),detail);
  assert.equal([...url.searchParams].length,1);
});

test('English WhatsApp request explicitly keeps waiting requests unconfirmed and omits an empty name',()=>{
  const message=new URL(bookingWhatsAppUrl({...receipt,name:'  ',waiting:true},'en')).searchParams.get('text')!;
  for(const detail of ['Package: Sprint','Drivers: 2','120 LYD','waiting list','pending staff approval','a place is not guaranteed'])assert.ok(message.includes(detail),detail);
  assert.ok(!message.includes('Name:'));
});

test('English requests without a waiting list still require staff approval',()=>{
  const message=new URL(bookingWhatsAppUrl(receipt,'en')).searchParams.get('text')!;
  assert.ok(message.includes('This request is not a confirmed booking.'));
});
