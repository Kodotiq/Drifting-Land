import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,closeSync,openSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {PrismaClient} from '@prisma/client';
import {saveDateRule,saveWeek,removeDateRule,synchronizeSlots} from '../lib/management';
import {reserveRace} from '../lib/booking-service';
import {localDate} from '../lib/catalog';
import {sessionTimes} from '../lib/operations';

test('sessions must fit before closing and invalid operating windows are rejected',()=>{
  assert.deepEqual(sessionTimes({opensAt:'10:00',closesAt:'11:10',slotMinutes:30,isClosed:false}),[{startTime:'10:00',endTime:'10:30'},{startTime:'10:30',endTime:'11:00'}]);
  assert.deepEqual(sessionTimes({opensAt:'10:00',closesAt:'11:00',slotMinutes:30,isClosed:true}),[]);
  assert.throws(()=>sessionTimes({opensAt:'22:00',closesAt:'10:00',slotMinutes:30,isClosed:false}));
  assert.throws(()=>sessionTimes({opensAt:'25:00',closesAt:'26:00',slotMinutes:30,isClosed:false}));
});

test('admin configuration and customer bookings remain consistent in a real migrated database',async t=>{
  const directory=mkdtempSync(join(tmpdir(),'drifting-land-admin-')),file=join(directory,'test.db');
  closeSync(openSync(file,'a'));
  const url=`file:${file}`,env={...process.env,DATABASE_URL:url,SEED_ADMIN_PHONE:'0918888888',SEED_ADMIN_PASSWORD:'Disposable-admin-test-password!'};
  execFileSync(process.execPath,['node_modules/prisma/build/index.js','migrate','deploy'],{env,stdio:'pipe'});
  execFileSync(process.execPath,['--import','tsx','prisma/seed.ts'],{env,stdio:'pipe'});
  const db=new PrismaClient({datasources:{db:{url}}});
  try{
    const actor=await db.user.findUniqueOrThrow({where:{phone:env.SEED_ADMIN_PHONE}}),date=localDate(1);
    const rule={opensAt:'10:00',closesAt:'12:00',slotMinutes:30,isClosed:false};
    await saveDateRule(date,rule,db);
    let slots=await db.timeSlot.findMany({where:{date,isActive:true},orderBy:{startTime:'asc'}});
    assert.equal(slots.length,4);
    const ticket=await reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:10,office:true,fullName:'Walk-in Driver',phone:'0917777777'},actor.id,db);
    await t.test('desk booking creates a guest and a QR-ready ticket with server pricing',async()=>{
      assert.equal(ticket.totalPrice,400);assert.equal(ticket.packageName,'The Sprint');assert.equal(ticket.packageMinutes,10);
      const guest=await db.user.findUniqueOrThrow({where:{phone:'0917777777'}});
      assert.equal(guest.password,null);assert.equal(guest.role,'CUSTOMER');assert.equal(ticket.userId,guest.id);
      assert.equal(await db.notification.count({where:{userId:guest.id}}),1);
    });
    await t.test('full sessions and unauthorized customer walk-ins are rejected',async()=>{
      await assert.rejects(()=>reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1},actor.id,db),/Not enough karts/);
      await assert.rejects(()=>reserveRace({slotId:slots[1].id,packageId:'sprint',driverCount:1,office:true,fullName:'Other Driver',phone:'0916666666'},ticket.userId,db),/Not authorized/);
    });
    await t.test('changing prices does not rewrite existing tickets and existing customers are reused',async()=>{
      await db.racePackage.update({where:{id:'sprint'},data:{price:55,name:'Updated Sprint',minutes:20}});
      await assert.rejects(()=>reserveRace({slotId:slots[1].id,packageId:'sprint',driverCount:1,expectedPrice:40,expectedMinutes:10},actor.id,db),/package has changed/);
      const next=await reserveRace({slotId:slots[1].id,packageId:'sprint',driverCount:1,office:true,fullName:'Another Spelling',phone:'0917777777'},actor.id,db);
      assert.equal(next.totalPrice,55);assert.equal(next.userId,ticket.userId);
      assert.equal(await db.user.count({where:{phone:'0917777777'}}),1);
      const old=await db.booking.findUniqueOrThrow({where:{id:ticket.id}});
      assert.equal(old.totalPrice,400);assert.equal(old.packageName,'The Sprint');assert.equal(old.packageMinutes,10);
    });
    await t.test('closing or retiming a booked date rolls back the entire change',async()=>{
      await assert.rejects(()=>saveDateRule(date,{...rule,isClosed:true},db),/conflicts with a confirmed booking/);
      await assert.rejects(()=>saveDateRule(date,{...rule,slotMinutes:20},db),/conflicts with a confirmed booking/);
      const saved=await db.scheduleOverride.findUniqueOrThrow({where:{date}});
      assert.equal(saved.isClosed,false);assert.equal(saved.slotMinutes,30);
      assert.equal(await db.timeSlot.count({where:{date,isActive:true}}),4);
    });
    await t.test('hidden packages reject stale browser requests',async()=>{
      await db.racePackage.update({where:{id:'sprint'},data:{isActive:false}});
      await assert.rejects(()=>reserveRace({slotId:slots[2].id,packageId:'sprint',driverCount:1},actor.id,db),/no longer available/);
      await db.racePackage.update({where:{id:'sprint'},data:{isActive:true}});
    });
    await t.test('cancelled bookings allow closures; closed and too-short sessions cannot be booked',async()=>{
      await db.booking.updateMany({where:{slot:{date}},data:{status:'CANCELLED'}});
      await saveDateRule(date,{...rule,isClosed:true},db);
      assert.equal(await db.timeSlot.count({where:{date,isActive:true}}),0);
      await assert.rejects(()=>reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1},actor.id,db),/no longer available/);
      await saveDateRule(date,{...rule,slotMinutes:10},db);
      slots=await db.timeSlot.findMany({where:{date,isActive:true},orderBy:{startTime:'asc'}});
      await assert.rejects(()=>reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1},actor.id,db),/longer than the selected session/);
    });
    await t.test('restoring weekly hours and editing the week protect booked sessions',async()=>{
      await removeDateRule(date,db);
      slots=await db.timeSlot.findMany({where:{date,isActive:true},orderBy:{startTime:'asc'}});
      assert.equal(slots[0].startTime,'16:00');assert.equal(slots.length,18);
      await reserveRace({slotId:slots[0].id,packageId:'sprint',driverCount:1,office:true,phone:actor.phone},actor.id,db);
      const week=await db.operatingHours.findMany({orderBy:{weekday:'asc'}});
      const day=new Date(`${date}T12:00:00Z`).getUTCDay();
      await assert.rejects(()=>saveWeek(week.map(r=>r.weekday===day?{...r,isClosed:true}:r),db),/conflicts with a confirmed booking/);
      assert.equal((await db.operatingHours.findUniqueOrThrow({where:{weekday:day}})).isClosed,false);
      await db.$transaction(tx=>synchronizeSlots(tx,date));
      assert.equal(await db.timeSlot.count({where:{date,isActive:true}}),18);
    });
  }finally{await db.$disconnect();rmSync(directory,{recursive:true,force:true});}
});
