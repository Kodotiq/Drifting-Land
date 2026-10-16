'use client';
import {createContext,useContext,useEffect,useState} from 'react';
type Language='en'|'ar';
const Locale=createContext<{lang:Language;toggle:()=>void;t:(en:string,ar:string)=>string}>({lang:'en',toggle:()=>{},t:en=>en});
export function LocaleProvider({children}:{children:React.ReactNode}){
  const [lang,setLang]=useState<Language>('en');
  useEffect(()=>{if(localStorage.getItem('dl-language')==='ar')setLang('ar');},[]);
  useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';},[lang]);
  function toggle(){const next=lang==='en'?'ar':'en';localStorage.setItem('dl-language',next);setLang(next);}
  return <Locale.Provider value={{lang,toggle,t:(en,ar)=>lang==='en'?en:ar}}>{children}</Locale.Provider>;
}
export const useLocale=()=>useContext(Locale);
export function T({en,ar}:{en:string;ar:string}){return useLocale().t(en,ar);}
