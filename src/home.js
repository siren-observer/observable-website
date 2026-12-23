"use strict";
// Page glue for the home page: the first screen fills the window under the shared header, and the last
// section is one still picture of the stag, drawn when it comes near.
{
const bar=document.querySelector('re8ch-navigator'),c=document.getElementById('endscene'),box=c.parentElement;let near=false,was='';
new ResizeObserver(()=>document.documentElement.style.setProperty('--nav',bar.offsetHeight+'px')).observe(bar);
const paint=()=>{const W=box.clientWidth,H=box.clientHeight,r=Math.min(devicePixelRatio||1,1.5),slim=W<=860,k=W+'x'+H;if(!near||!W||k===was)return;was=k;c.width=W*r;c.height=H*r;
 LEGEND.draw(c.getContext('2d'),LEGEND.list.find(m=>m.id==='stag'),{W:c.width,H:c.height,top:0,t:2.6,up:1,still:true,cx:slim?.72:.74});
 if(!slim)return;const x=c.getContext('2d'),g=x.createLinearGradient(0,240*r,0,420*r);g.addColorStop(0,'#05010600');g.addColorStop(1,'#050106e6');x.fillStyle=g;x.fillRect(0,0,c.width,c.height)};
new IntersectionObserver(e=>{if(e.some(v=>v.isIntersecting)){near=true;paint()}},{rootMargin:'400px'}).observe(box);
new ResizeObserver(paint).observe(box);
}
