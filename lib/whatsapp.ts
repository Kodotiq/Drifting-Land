export const BOOKING_WHATSAPP_NUMBER = '218922801616';

export type BookingReceipt = {
  code: string;
  packageName: string;
  packageNameAr: string;
  minutes: number;
  date: string;
  startTime: string;
  drivers: number;
  phone: string;
  name: string;
  total: number;
  waiting: boolean;
};

export function bookingWhatsAppUrl(receipt: BookingReceipt, language: 'ar' | 'en') {
  const arabic = language === 'ar';
  const message = [
    arabic ? 'مرحبًا دريفتينغ لاند، أرسلت طلب حجز عبر الموقع وأرغب في موافقة الإدارة.' : 'Hello Drifting Land, I submitted a booking request on the website and would like staff approval.',
    `${arabic ? 'رقم الطلب' : 'Request reference'}: ${receipt.code}`,
    ...(receipt.name.trim() ? [`${arabic ? 'الاسم' : 'Name'}: ${receipt.name.trim()}`] : []),
    `${arabic ? 'رقم الهاتف' : 'Phone'}: ${receipt.phone}`,
    `${arabic ? 'الباقة' : 'Package'}: ${arabic ? receipt.packageNameAr : receipt.packageName}`,
    `${arabic ? 'مدة السباق' : 'Track time'}: ${receipt.minutes} ${arabic ? 'دقيقة' : 'minutes'}`,
    `${arabic ? 'التاريخ' : 'Date'}: ${receipt.date}`,
    `${arabic ? 'الوقت (توقيت طرابلس)' : 'Time (Tripoli local time)'}: ${receipt.startTime}`,
    `${arabic ? 'عدد السائقين' : 'Drivers'}: ${receipt.drivers}`,
    `${arabic ? 'الإجمالي بعد الموافقة' : 'Total after approval'}: ${receipt.total} ${arabic ? 'د.ل' : 'LYD'}`,
    receipt.waiting
      ? (arabic ? 'الحالة: قائمة الانتظار — بانتظار موافقة الإدارة، والمكان غير مضمون.' : 'Status: waiting list — pending staff approval; a place is not guaranteed.')
      : (arabic ? 'الحالة: بانتظار موافقة الإدارة. هذا الطلب ليس حجزًا مؤكدًا.' : 'Status: pending staff approval. This request is not a confirmed booking.'),
  ].join('\n');
  return `https://wa.me/${BOOKING_WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
