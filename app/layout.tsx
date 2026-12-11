import "./globals.css";
export const metadata={title:"EF Stamp | كروت ولاء للمحلات",description:"كروت ولاء رقمية لمحلك على محفظة موبايل عميلك. اعمل حسابك، صمّم الكارت، وابدأ تجمع عملاءك.",openGraph:{title:"EF Stamp | كروت ولاء للمحلات",description:"كروت ولاء رقمية لمحلك على محفظة موبايل عميلك."},twitter:{title:"EF Stamp | كروت ولاء للمحلات"},icons:{icon:"/icon.png"}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><head>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin=""/>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800&family=Inter:wght@400;500;600;700&display=swap"/>

  <script dangerouslySetInnerHTML={{__html:`
(function(){
 var KEY='gioushy-chunk-reload';
 function looksLikeChunk(v){
  try{
   var s=String((v&&(v.name||''))+' '+(v&&(v.message||''))+' '+(v&&(v.stack||''))+' '+(typeof v==='string'?v:''));
   return /ChunkLoadError|Loading chunk [0-9]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i.test(s);
  }catch(e){return false}
 }
 function recover(why){
  try{
   var t=Number(sessionStorage.getItem(KEY))||0;
   if(Date.now()-t<15000){return}
   sessionStorage.setItem(KEY,String(Date.now()));
  }catch(e){return}
  try{console.warn('[gioushy] stale asset, reloading once:',why)}catch(e){}
  location.reload();
 }
 window.addEventListener('error',function(e){
  var t=e&&e.target;
  if(t&&(t.tagName==='SCRIPT'||t.tagName==='LINK')){recover('asset element failed to load');return}
  if(looksLikeChunk(e&&e.error)||looksLikeChunk(e&&e.message)){recover('script error')}
 },true);
 window.addEventListener('unhandledrejection',function(e){ if(looksLikeChunk(e&&e.reason)){recover('rejected import')} });
})();
`}}/>
 </head><body>{children}</body></html>}
