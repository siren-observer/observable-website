"use strict";
// Helpers shared by the live scene on the home page and the data page.
window.BASE={
 esc:s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),
 f:v=>v==null||!isFinite(v)?'—':Math.abs(v)>=1e4?Math.round(v).toLocaleString('en'):v===0?'0':Math.abs(v)<1e-5?v.toExponential(1):String(+v.toPrecision(Math.abs(v)<.01?2:3)),
 med:a=>{a=a.filter(v=>v!=null).sort((x,y)=>x-y);const n=a.length;return n?(n%2?a[n>>1]:(a[n/2-1]+a[n/2])/2):null},
};
