'use client';
export default function ErrorPage({reset}:{reset:()=>void}){return <main className="container section"><div className="empty"><h2>A QUICK PIT STOP.</h2><p style={{marginTop:20}}>Something interrupted this page. Try again in a moment.</p><button className="button" onClick={reset}>Try again ↗</button></div></main>;}
