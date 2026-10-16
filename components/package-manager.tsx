'use client';
import {useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {Plus,X,Timer,ArrowUpRight} from 'lucide-react';
import Link from 'next/link';
import type {RacePackageData} from '@/lib/catalog';
import {savePackage} from '@/app/admin/actions';
import {useLocale} from './locale';
const blank={name:'',ar:'',desc:'',descAr:'',minutes:20,price:0,min:1,isActive:true,sortOrder:0};
export function PackageManager({packages}:{packages:RacePackageData[]}) {
  const {t}=useLocale(),router=useRouter();
  const [editing,setEditing]=useState<Partial<RacePackageData>|null>(null),[error,setError]=useState(''),[success,setSuccess]=useState(''),[pending,startTransition]=useTransition();
  function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));
    startTransition(async()=>{
      setError('');const result=await savePackage({...data,id:editing?.id,isActive:data.isActive==='on'});
      if(result.error)setError(result.error);else{setSuccess(t('Package saved. Website prices and booking options are updated.','تم حفظ الباقة وتحديث أسعار الموقع وخيارات الحجز.'));setEditing(null);router.refresh();}
    });
  }
  function edit(data:Partial<RacePackageData>){setEditing(data);setError('');setSuccess('');}
  return <section><div className="dash-header"><div><h1>{t('RACE PACKAGES.','باقات السباق.')}</h1><p>{t('Your prices, durations and driver options. Live across the website.','أسعارك ومدد السباق وخيارات السائقين. تُحدّث مباشرة في الموقع.')}</p></div><button className="button small" onClick={()=>edit(blank)}><Plus size={16}/>{t('New package','باقة جديدة')}</button></div>
    <div className="notice" style={{marginBottom:24}}>{t('Existing bookings keep their original name, duration and total. Hide a package to stop new bookings without deleting ticket history. Prices are whole LYD per driver.','تحتفظ الحجوزات القائمة بالاسم والمدة والسعر الأصلي. أخفِ الباقة لإيقاف الحجوزات الجديدة دون حذف السجل. الأسعار بالدينار لكل سائق.')} <Link href="/admin/schedule" className="text-link orange">{t('Check session lengths','راجع مدة الجلسات')}<ArrowUpRight size={14}/></Link></div>
    {success&&<div className="success" role="status" style={{marginBottom:20}}>{success}</div>}
    <div className="management-grid">{packages.map(p=><article key={p.id} className="panel managed-package"><div className="managed-package-top"><span className={`badge ${p.isActive?'':'cancelled'}`}>{p.isActive?t('VISIBLE','ظاهرة'):t('HIDDEN','مخفية')}</span><span className="muted">#{p.sortOrder}</span></div><h3>{t(p.name,p.ar)}</h3><p className="reduced-copy">{t(p.desc,p.descAr)}</p><div className="price"><strong>{p.price}</strong><div>LYD<span>{t('per driver','لكل سائق')}</span></div></div><div className="summary-row"><span><Timer size={12}/> {p.minutes} {t('minutes','دقيقة')}</span><b>{p.min}–10 {t('drivers','سائقين')}</b></div><button className="button secondary full" style={{marginTop:20}} onClick={()=>edit(p)}>{t('Edit package','تعديل الباقة')}</button></article>)}</div>
    {editing&&<div className="modal-backdrop"><div className="modal" role="dialog" aria-modal="true" aria-labelledby="package-title"><div className="modal-heading"><h3 id="package-title">{editing.id?t('EDIT PACKAGE','تعديل الباقة'):t('NEW PACKAGE','باقة جديدة')}</h3><button className="icon-button" onClick={()=>setEditing(null)} aria-label="Close"><X/></button></div><form onSubmit={submit}>
      <div className="form-row"><label className="form-field"><span>Name · English</span><input name="name" defaultValue={editing.name} required minLength={2} maxLength={80} autoFocus/></label><label className="form-field"><span>الاسم · العربية</span><input name="ar" dir="rtl" defaultValue={editing.ar} required minLength={2} maxLength={80}/></label></div>
      <label className="form-field"><span>Description · English</span><textarea name="desc" defaultValue={editing.desc} required minLength={3} maxLength={300} rows={2}/></label><label className="form-field"><span>الوصف · العربية</span><textarea name="descAr" dir="rtl" defaultValue={editing.descAr} required minLength={3} maxLength={300} rows={2}/></label>
      <div className="form-row"><label className="form-field"><span>{t('Price per driver (LYD)','السعر لكل سائق (د.ل)')}</span><input name="price" type="number" min={0} max={10000} step={1} defaultValue={editing.price} required/></label><label className="form-field"><span>{t('Race duration (minutes)','مدة السباق (دقائق)')}</span><input name="minutes" type="number" min={5} max={120} defaultValue={editing.minutes} required/></label></div>
      <div className="form-row"><label className="form-field"><span>{t('Minimum drivers','الحد الأدنى للسائقين')}</span><input name="min" type="number" min={1} max={10} defaultValue={editing.min} required/></label><label className="form-field"><span>{t('Display order','ترتيب العرض')}</span><input name="sortOrder" type="number" min={0} max={1000} defaultValue={editing.sortOrder} required/></label></div>
      <label className="switch-label" style={{marginBottom:20}}><input type="checkbox" name="isActive" defaultChecked={editing.isActive}/>{t('Visible and available for new bookings','ظاهرة ومتاحة للحجوزات الجديدة')}</label>
      {error&&<div className="error" role="alert" style={{marginBottom:20}}>{error}</div>}<button className="button full" disabled={pending}>{pending?t('Saving…','جارٍ الحفظ…'):t('Save package','حفظ الباقة')}</button>
    </form></div></div>}
  </section>;
}
