'use client';
import {Printer} from 'lucide-react';
import {useLocale} from './locale';
export function PrintTicket(){const {t}=useLocale();return <button className="button print-control" onClick={()=>window.print()}><Printer size={16}/>{t('Print customer ticket','طباعة تذكرة العميل')}</button>;}
