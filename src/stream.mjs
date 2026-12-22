// Keep the camera and crosshair alive across rolling range queries.
export function stream(chart,line,box,initial,fmt,following,pause){
  const scale=chart.timeScale(),plot=box.querySelector('.plot');
  const value=box.querySelector('.num'),stamp=document.createElement('time');
  box.querySelector('.bar').append(stamp);
  let previous=[],pending=initial;
  for(const event of ['pointerdown','wheel'])plot.addEventListener(event,()=>{
    if(following)pause();
  },{passive:true});
  function render(){
    const next=pending.values;
    const [time,last]=next.at(-1);
    const width=scale.getVisibleLogicalRange();
    const append=previous.length&&next.length>=previous.length&&
      previous.every(([t,v],i)=>next[i][0]===t&&(i===previous.length-1||next[i][1]===v));
    if(append){
      for(const [time,value] of next.slice(previous.length-1))line.update({time,value});
    }else line.setData(next.map(([time,value])=>({time,value})));
    const span=previous.length&&width?width.to-width.from:Math.min(100,Math.max(15,next.length+4));
    scale.setVisibleLogicalRange({from:next.length+3-span,to:next.length+3});
    previous=next;
    value.textContent=fmt(last)+' '+pending.unit;
    stamp.dateTime=new Date(time*1000).toISOString();
    stamp.textContent=stamp.dateTime.slice(11,19);
    stamp.title=stamp.dateTime;
  }
  render();
  return {
    update(row){pending=row;if(following)render();},
    follow(active){following=active;if(active)render();}
  };
}
