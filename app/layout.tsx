import "./globals.css";
export const metadata={title:"Gioushy Beauty Salon | كارت الولاء",description:"Your Gioushy Salon visits and rewards",icons:{icon:"/icon.png"}};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><head>
  <link rel="preconnect" href="https://fonts.googleapis.com"/>
  <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin=""/>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700&display=swap"/>
 </head><body>{children}</body></html>}
