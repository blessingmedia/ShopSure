// Run from the patched OpenInbox root. Use existing company artwork unchanged.
import {readFileSync,writeFileSync,copyFileSync} from 'node:fs';
const pub='src/web/public/';
function edit(file, changes){
  let text=readFileSync(file,'utf8');
  for(const [old,next] of changes){
    if(!text.includes(old)) throw new Error('Review upstream change in '+file+': '+old);
    text=text.replaceAll(old,next);
  }
  writeFileSync(file,text);
}
for(const [from,to] of [['android-chrome-192x192.png','icon-192.png'],['android-chrome-512x512.png','icon-512.png'],['apple-touch-icon.png','apple-touch-icon.png']]){
  copyFileSync(new URL('../../apps/web/public/assets/favicon/'+from,import.meta.url),pub+to);
}
const brand=['OpenInbox','ShopSure Mail'];
edit('index.html',[['#4f46e5','#006B3E'],['type="image/svg+xml" href="/favicon.svg"','type="image/png" href="/icon-192.png"'],['<meta name="author"','<meta name="developer" content="Dr BennyT">\n    <meta name="author"']]);
edit(pub+'manifest.webmanifest',[brand,['Your own email, on your own domains.','Private mail for the ShopSure team.'],['#4f46e5','#006B3E'],['    { "src": "/favicon.svg", "sizes": "any", "type": "image/svg+xml" },\n','']]);
edit('src/web/index.css',[['#4f46e5','#006b3e'],['#4338ca','#005330'],['#eef0ff','#eaf5ed'],['79 70 229','0 107 62'],['#7c74ff','#00844d'],['#918aff','#007342'],['#221f47','#103324'],['#b3aeff','#91e1b9'],['124 116 255','96 216 156']]);
const logo='src/web/components/Logo.tsx', before=readFileSync(logo,'utf8');
edit(logo,[[before.substring(before.indexOf('<svg'),before.indexOf('</svg>')+6),'<img src="/icon-192.png" width={size} height={size} alt="" />'],brand]);
for(const f of ['src/web/pages/auth/LoginPage.tsx','src/web/components/layout/AppShell.tsx','src/web/pages/mail/MailPage.tsx','src/worker/db/settings.ts']){
  edit(f,[["'OpenInbox'","'ShopSure Mail'"]]);
}
edit('src/web/pages/mail/MailPage.tsx',[['Inbox · OpenInbox','Inbox · ShopSure Mail']]);
