'use client';
import {createContext,useContext,useEffect,useState} from 'react';
type Language='en'|'ar';
const Locale=createContext<{lang:Language;toggle:()=>void;t:(en:string,ar:string)=>string}>({lang:'ar',toggle:()=>{},t:(_en,ar)=>ar});
export function LocaleProvider({children}:{children:React.ReactNode}){
  const [lang,setLang]=useState<Language>('ar');
  useEffect(()=>{try{const saved=localStorage.getItem('dl-language');if(saved==='en'||saved==='ar')setLang(saved);}catch{/* Arabic remains the default when storage is unavailable. */}},[]);
  useEffect(()=>{document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';},[lang]);
  function toggle(){const next=lang==='en'?'ar':'en';try{localStorage.setItem('dl-language',next);}catch{/* Language switching also works without storage. */}setLang(next);}
  return <Locale.Provider value={{lang,toggle,t:(en,ar)=>lang==='en'?en:ar}}>{children}</Locale.Provider>;
}
export const useLocale=()=>useContext(Locale);
export function T({en,ar}:{en:string;ar:string}){return useLocale().t(en,ar);}
