'use client';
import {useLocale} from './locale';
import type {getIncomeStats} from '@/lib/payments';
type Stats=Awaited<ReturnType<typeof getIncomeStats>>;
export function IncomeStats({stats}:{stats:Stats}){
  const {t}=useLocale();const labels={day:t('Today’s income','دخل اليوم'),week:t('This week · Mon–Sun','هذا الأسبوع · الاثنين–الأحد'),month:t('This calendar month','هذا الشهر الميلادي')};
  return <><div className="stat-grid income-grid">{(['day','week','month'] as const).map(key=><div className="stat-card" key={key}><span>{labels[key]}</span><strong>{stats[key].net.toLocaleString()} <small>LYD</small></strong><p>{t('Collected','محصل')}: {stats[key].collected} · {t('Refunded','مسترد')}: {stats[key].refunds}</p><small>{stats[key].payments} {t('recorded payments','دفعات مسجلة')}</small></div>)}</div><p className="reduced-copy income-note">{t('Income is cash recorded as paid, minus refunds on the date money was returned. Pending requests and unpaid confirmations are excluded. All periods use Tripoli time.','الدخل هو النقد المسجل كمدفوع ناقص المبالغ المستردة في تاريخ ردها. لا يشمل الطلبات المعلقة أو الحجوزات غير المدفوعة. جميع الفترات بتوقيت طرابلس.')}</p></>;
}
