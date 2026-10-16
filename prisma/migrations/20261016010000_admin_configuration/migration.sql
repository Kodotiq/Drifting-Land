-- CreateTable
CREATE TABLE "RacePackage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "ar" TEXT NOT NULL,
    "desc" TEXT NOT NULL,
    "descAr" TEXT NOT NULL,
    "minutes" INTEGER NOT NULL,
    "price" INTEGER NOT NULL,
    "min" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0
);

-- CreateTable
CREATE TABLE "OperatingHours" (
    "weekday" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "opensAt" TEXT NOT NULL DEFAULT '16:00',
    "closesAt" TEXT NOT NULL DEFAULT '22:00',
    "slotMinutes" INTEGER NOT NULL DEFAULT 20,
    "isClosed" BOOLEAN NOT NULL DEFAULT false
);

-- CreateTable
CREATE TABLE "ScheduleOverride" (
    "date" TEXT NOT NULL PRIMARY KEY,
    "opensAt" TEXT NOT NULL,
    "closesAt" TEXT NOT NULL,
    "slotMinutes" INTEGER NOT NULL,
    "isClosed" BOOLEAN NOT NULL DEFAULT false
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_TimeSlot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "date" TEXT NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "maxCapacity" INTEGER NOT NULL DEFAULT 10,
    "isActive" BOOLEAN NOT NULL DEFAULT true
);
INSERT INTO "new_TimeSlot" ("date", "endTime", "id", "maxCapacity", "startTime") SELECT "date", "endTime", "id", "maxCapacity", "startTime" FROM "TimeSlot";
DROP TABLE "TimeSlot";
ALTER TABLE "new_TimeSlot" RENAME TO "TimeSlot";
CREATE UNIQUE INDEX "TimeSlot_date_startTime_key" ON "TimeSlot"("date", "startTime");
CREATE TABLE "new_Booking" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "driverCount" INTEGER NOT NULL DEFAULT 1,
    "packageId" TEXT NOT NULL DEFAULT 'sprint',
    "packageName" TEXT NOT NULL DEFAULT 'The Sprint',
    "packageNameAr" TEXT NOT NULL DEFAULT 'السباق السريع',
    "packageMinutes" INTEGER NOT NULL DEFAULT 10,
    "totalPrice" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "paymentType" TEXT NOT NULL DEFAULT 'CASH_DESK',
    "createdInOffice" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Booking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Booking_slotId_fkey" FOREIGN KEY ("slotId") REFERENCES "TimeSlot" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Booking" ("code", "createdAt", "createdInOffice", "driverCount", "id", "packageId", "paymentType", "slotId", "status", "totalPrice", "userId") SELECT "code", "createdAt", "createdInOffice", "driverCount", "id", "packageId", "paymentType", "slotId", "status", "totalPrice", "userId" FROM "Booking";
DROP TABLE "Booking";
ALTER TABLE "new_Booking" RENAME TO "Booking";
CREATE UNIQUE INDEX "Booking_code_key" ON "Booking"("code");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- Preserve the package details of tickets issued before package management.
UPDATE "Booking" SET "packageName"='Grand Prix', "packageNameAr"='الجائزة الكبرى', "packageMinutes"=20 WHERE "packageId"='grand-prix';
UPDATE "Booking" SET "packageName"='The Crew', "packageNameAr"='تحدي الأصدقاء', "packageMinutes"=20 WHERE "packageId"='crew';
INSERT INTO "RacePackage" ("id","name","ar","desc","descAr","minutes","price","min","isActive","sortOrder") VALUES ('sprint','The Sprint','السباق السريع','Your first taste of the racing line.','خطوتك الأولى على خط السباق.',10,40,1,1,0);
INSERT INTO "RacePackage" ("id","name","ar","desc","descAr","minutes","price","min","isActive","sortOrder") VALUES ('grand-prix','Grand Prix','الجائزة الكبرى','More laps. More time to find your limit.','لفات أكثر. ووقت أطول لتتحدى نفسك.',20,65,1,1,1);
INSERT INTO "RacePackage" ("id","name","ar","desc","descAr","minutes","price","min","isActive","sortOrder") VALUES ('crew','The Crew','تحدي الأصدقاء','Bring your rivals. Leave as legends.','اجمع أصدقاءك وانطلقوا نحو التحدي.',20,60,2,1,2);
INSERT INTO "OperatingHours" ("weekday") VALUES (0);
INSERT INTO "OperatingHours" ("weekday") VALUES (1);
INSERT INTO "OperatingHours" ("weekday") VALUES (2);
INSERT INTO "OperatingHours" ("weekday") VALUES (3);
INSERT INTO "OperatingHours" ("weekday") VALUES (4);
INSERT INTO "OperatingHours" ("weekday") VALUES (5);
INSERT INTO "OperatingHours" ("weekday") VALUES (6);
