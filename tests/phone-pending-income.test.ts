import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,closeSync,openSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import {reserveRace,changeBookingStatus} from '../lib/booking-service';
import {getSlots} from '../lib/slots';
import {localDate} from '../lib/catalog';
import {issuePhoneCode,verifyPhoneCode} from '../lib/phone-access';
import {recordCashPayment,refundCashPayment,getIncomeStats,incomePeriods} from '../lib/payments';
import {normalizePhone} from '../lib/phone';
import {saveDateRule} from '../lib/management';

test('phone formats map to the same Libyan customer identity',()=>{
  assert.equal(normalizePhone('٠٩١ ١٢٣-٤٥٦٧'),'0911234567');
  assert.equal(normalizePhone('+218 91 123 4567'),'0911234567');
  assert.equal(normalizePhone('00218911234567'),'0911234567');
});
test('Tripoli income periods use local midnight, Monday weeks and calendar months',()=>{
  const p=incomePeriods(new Date('2026-10-16T12:00:00Z'));
  assert.equal(p.day.start.toISOString(),'2026-10-15T22:00:00.000Z');
  assert.equal(p.week.start.toISOString(),'2026-10-11T22:00:00.000Z');
  assert.equal(p.month.start.toISOString(),'2026-09-30T22:00:00.000Z');
  assert.equal(p.month.end.toISOString(),'2026-10-31T22:00:00.000Z');
  assert.equal(incomePeriods(new Date('2026-12-31T23:00:00Z')).month.end.toISOString(),'2027-01-31T22:00:00.000Z');
});

test('phone-only requests, approval, history codes and cash income work in a migrated database',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'drifting-land-phone-')),file=join(directory,'test.db');closeSync(openSync(file,'a'));
  const url=`file:${file}`,env={...process.env,DATABASE_URL:url,SEED_ADMIN_PHONE:'0918888888',SEED_ADMIN_PASSWORD:'Disposable-admin-test-password!'};
  execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy'],{env,stdio:'pipe'});
  execFileSync(process.execPath,['--import','tsx','prisma/seed.ts'],{env,stdio:'pipe'});
  const db=new PrismaClient({datasources:{db:{url}}});
  const secret='Isolated-history-code-test-secret-2026';
  try{
    const actor=await db.user.findUniqueOrThrow({where:{phone:env.SEED_ADMIN_PHONE}}),date=localDate(1);
    const slots=await getSlots(date,db);
    const first=await reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:8,phone:'0911234567'},null,db);
    const second=await reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:5,phone:'0911234568'},null,db);
    await t.test('phone-only requests create private guest history and show free, tentative and waiting counts',async()=>{
      assert.equal(first.status,'PENDING');assert.equal(first.createdInOffice,false);assert.equal(second.waiting,true);
      const customer=await db.user.findUniqueOrThrow({where:{phone:'0911234567'}});assert.equal(customer.password,null);assert.equal(customer.role,'CUSTOMER');
      const state=(await getSlots(date,db))[0];assert.equal(state.available,0);assert.equal(state.pendingSpots,10);assert.equal(state.pendingDrivers,13);assert.equal(state.waitingDrivers,3);assert.equal(state.confirmable,10);
      await assert.rejects(()=>reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1,phone:'+218911234567'},null,db),/already a pending request/);
      await assert.rejects(()=>changeBookingStatus(first.id,'CONFIRMED',customer.id,db),/only cancel/);
      await assert.rejects(()=>reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1,phone:'0911234567',office:true},null,db),/Not authorized/);
    });
    await t.test('approval rechecks capacity; staff can confirm remaining tentative places directly',async()=>{
      await changeBookingStatus(first.id,'CONFIRMED',actor.id,db);
      await assert.rejects(()=>changeBookingStatus(second.id,'CONFIRMED',actor.id,db),/Not enough karts/);
      const desk=await reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:2,phone:'0911234569',office:true,collectPayment:true},actor.id,db);
      assert.equal(desk.status,'CONFIRMED');assert.equal((await db.payment.findUniqueOrThrow({where:{bookingId:desk.id}})).amount,80);
      const state=(await getSlots(date,db))[0];assert.equal(state.available,0);assert.equal(state.confirmable,0);assert.equal(state.waitingDrivers,5);
      await changeBookingStatus(second.id,'REJECTED',actor.id,db);assert.equal((await getSlots(date,db))[0].pendingDrivers,0);
      await assert.rejects(()=>changeBookingStatus(second.id,'CONFIRMED',actor.id,db),/already been updated/);
    });
    await t.test('simultaneous approvals never exceed capacity',async()=>{
      const a=await reserveRace({slotId:slots[1].id,packageId:'sprint',driverCount:6,phone:'0911234501'},null,db);
      const b=await reserveRace({slotId:slots[1].id,packageId:'sprint',driverCount:6,phone:'0911234502'},null,db);
      const results=await Promise.allSettled([changeBookingStatus(a.id,'CONFIRMED',actor.id,db),changeBookingStatus(b.id,'CONFIRMED',actor.id,db)]);
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      assert.equal((await db.booking.aggregate({where:{slotId:slots[1].id,status:'CONFIRMED'},_sum:{driverCount:true}}))._sum.driverCount,6);
    });
    await t.test('a guest signs into all earlier phone history with a staff-issued one-use code',async()=>{
      const extra=await reserveRace({slotId:slots[2].id,packageId:'sprint',driverCount:1,phone:'+218 91 123 4567'},null,db);
      assert.equal(extra.userId,first.userId);
      const access=await issuePhoneCode('0911234567',actor.id,db,secret);
      const stored=await db.phoneAccessCode.findUniqueOrThrow({where:{userId:first.userId}});assert.notEqual(stored.codeHash,access.code);
      assert.equal(await verifyPhoneCode('0911234568',access.code,db,secret),null);
      const user=await verifyPhoneCode('+218911234567',access.code,db,secret);assert.equal(user?.id,first.userId);
      assert.equal(await db.booking.count({where:{userId:user!.id}}),2);assert.equal(user?.password,null);
      assert.equal(await verifyPhoneCode('0911234567',access.code,db,secret),null);
      await assert.rejects(()=>issuePhoneCode(actor.phone,actor.id,db,secret),/must use their password/);
      await assert.rejects(()=>issuePhoneCode('0911234567',first.userId,db,secret),/Only staff/);
      await changeBookingStatus(extra.id,'CANCELLED',first.userId,db);
    });
    await t.test('history codes expire, lock after five wrong attempts, and are replaced when reissued',async()=>{
      const now=new Date('2026-10-16T12:00:00Z');
      const expired=await issuePhoneCode('0911234567',actor.id,db,secret,now);
      assert.equal(await verifyPhoneCode('0911234567',expired.code,db,secret,new Date(now.getTime()+600001)),null);
      const locked=await issuePhoneCode('0911234567',actor.id,db,secret,now);
      for(let i=0;i<5;i++)assert.equal(await verifyPhoneCode('0911234567','000000',db,secret,now),null);
      assert.equal(await verifyPhoneCode('0911234567',locked.code,db,secret,now),null);
      const replacement=await issuePhoneCode('0911234567',actor.id,db,secret,now);
      assert.equal((await verifyPhoneCode('0911234567',replacement.code,db,secret,now))?.id,first.userId);
    });
    await t.test('only confirmed cash payments enter income, and duplicates/refunds are controlled',async()=>{
      const pending=await reserveRace({slotId:slots[3].id,packageId:'sprint',driverCount:1,phone:'0911234599'},null,db);
      await assert.rejects(()=>recordCashPayment(pending.id,actor.id,db),/Only confirmed/);
      await assert.rejects(()=>recordCashPayment(first.id,first.userId,db),/Only staff/);
      const payment=await recordCashPayment(first.id,actor.id,db);assert.equal(payment.amount,320);
      await assert.rejects(()=>recordCashPayment(first.id,actor.id,db),/already been recorded/);
      await assert.rejects(()=>refundCashPayment(first.id,first.userId,db),/Only administrators/);
      await refundCashPayment(first.id,actor.id,db);
      await assert.rejects(()=>refundCashPayment(first.id,actor.id,db),/No unrefunded/);
      // Move these fixture entries outside the periods tested below.
      await db.payment.updateMany({data:{paidAt:new Date('2020-01-01'),refundedAt:null}});
      await changeBookingStatus(pending.id,'CANCELLED',pending.userId,db);
    });
    await t.test('income periods include local-midnight receipts and subtract refunds on their actual return date',async()=>{
      const entries=[['2026-10-15T22:00:00Z',40,null],['2026-10-15T21:59:59Z',20,null],['2026-10-11T22:00:00Z',30,null],['2026-10-11T21:59:59Z',10,null],['2026-09-30T22:00:00Z',15,null],['2026-09-30T21:59:59Z',99,'2026-10-16T10:00:00Z']] as const;
      for(const [paidAt,amount,refundedAt] of entries){const booking=await db.booking.create({data:{code:`TEST-${crypto.randomUUID()}`,userId:first.userId,slotId:slots[4].id,totalPrice:amount,status:'COMPLETED'}});await db.payment.create({data:{bookingId:booking.id,amount,paidAt:new Date(paidAt),receivedById:actor.id,refundedAt:refundedAt?new Date(refundedAt):null}});}
      const stats=await getIncomeStats(db,new Date('2026-10-16T12:00:00Z'));
      assert.deepEqual(stats.day,{collected:40,refunds:99,net:-59,payments:1});
      assert.deepEqual(stats.week,{collected:90,refunds:99,net:-9,payments:3});
      assert.deepEqual(stats.month,{collected:115,refunds:99,net:16,payments:5});
    });
    await t.test('schedule closures automatically decline pending requests but protect confirmed races',async()=>{
      const otherDate=localDate(2);const freshSlots=await getSlots(otherDate,db);
      const request=await reserveRace({slotId:freshSlots[0].id,packageId:'sprint',driverCount:1,phone:'0911234000'},null,db);
      await saveDateRule(otherDate,{opensAt:'16:00',closesAt:'22:00',slotMinutes:20,isClosed:true},db);
      assert.equal((await db.booking.findUniqueOrThrow({where:{id:request.id}})).status,'REJECTED');
      assert.equal((await getSlots(otherDate,db)).filter(s=>s.confirmable).length,0);
      await assert.rejects(()=>saveDateRule(date,{opensAt:'16:00',closesAt:'22:00',slotMinutes:20,isClosed:true},db),/conflicts with a confirmed booking/);
    });
  }finally{await db.$disconnect();rmSync(directory,{recursive:true,force:true});}
});
