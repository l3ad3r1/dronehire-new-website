'use strict';

// A run stays guided once the pilot has requested a cue, including across refills.
function createFlightReview(kind){
  let assisted=false;
  return {
    guide(){assisted=true;},
    finish(seconds,storage=()=>window.localStorage){
      const mode=assisted?'Guided':'Solo';
      const key='dronehire.drills.v1.'+kind+'.'+mode;
      const time=Math.max(1,Math.round(seconds*10));
      let best=null,improved=false;
      try{
        const store=storage();
        const last=Number(store.getItem(key));
        const valid=Number.isSafeInteger(last)&&last>0;
        if(!valid||time<last)store.setItem(key,String(time));
        best=valid?Math.min(time,last):time;
        improved=valid&&time<last;
      }catch{
        // The flight report still works with browser storage blocked.
      }
      return {mode,time,best,improved};
    }
  };
}

function formatDrillTime(tenths){
  return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+'.'+tenths%10;
}

if(typeof module!=='undefined')module.exports={createFlightReview,formatDrillTime};
