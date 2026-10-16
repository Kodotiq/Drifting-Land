import Link from 'next/link';
export default function NotFound(){return <main className="container section"><div className="empty"><h1 style={{fontSize:75,color:'var(--orange)'}}>OFF TRACK.</h1><p style={{marginTop:20}}>This page isn’t on the racing line.</p><Link href="/" className="button">Back to the arena ↗</Link></div></main>;}
