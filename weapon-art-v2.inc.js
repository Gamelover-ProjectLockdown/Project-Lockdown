// WEAPON ART V2 BEGIN — visual only; all coordinates retain existing rig anchors.
const weaponArtCache=new Map();
const weaponMaterialTones=new Map();
function weaponMaterialTone(color){
 if(weaponMaterialTones.has(color))return weaponMaterialTones.get(color);
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
 const value=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;
 // Restrained material colors, with compressed highlights rather than white outlines.
 const result='#'+rgb.map(v=>Math.round(23+(.72*value+.28*v)*.67).toString(16).padStart(2,'0')).join('');
 weaponMaterialTones.set(color,result);return result;
}
function paintWeaponArtV2(c,def,state={},open=0){
 const id=def.id;
 const ink='#10191d',dark='#263338',steel='#536870',edge='#93a5a6',light='#ccd5c8',wood='#684936',grain='#ae8054';
 const r=(x,y,w,h,color)=>{c.fillStyle=weaponMaterialTone(color);c.fillRect(x,y,w,h);};
 const p=(points,color)=>{c.fillStyle=weaponMaterialTone(color);c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();};
 const pin=(x,y)=>{r(x,y,1,1,ink);r(x,y,.5,.5,light);};
 const rail=(x,y,n)=>{r(x,y,n,.7,dark);for(let k=.5;k<n;k+=2.5)r(x+k,y,.45,.35,steel);};
 const barrel=(x,end,y=0,w=2.5)=>{r(x,y-w/2,end-x,w,dark);r(x,y-w/2+.25,end-x-.5,w-.5,steel);r(x,y-w/2+.4,end-x-2,.25,edge);r(end-1.5,y-w/2-.15,1.5,w+.3,ink);};
 const stock=(x,end,walnut=false,w=5)=>{
  p([[x,-w/2],[x+2,-w/2],[end-2,-1.5],[end, -1.5],[end,1.5],[x+2,w/2],[x,w/2]],ink);
  p([[x+1,-w/2+.7],[end-2,-1],[end-2,1],[x+1,w/2-.7]],walnut?wood:dark);
  r(x+1,-w/2+.7,3,.6,walnut?grain:edge);r(x,-w/2,1,w,ink);
  if(walnut){r(x+3,-.8,3,.5,grain);r(x+2,1,4,.5,'#473a2c');}
  else{r(x+3,-.7,3,1.4,ink);r(x+1,1,1,1,steel);}
 };
 if(def.revolver){
  c.save();c.scale(def.spriteScale||1,def.spriteScale||1);
  const silver=id==='governmentRevolver',finish=silver?'#8a9698':steel;
  p([[-6,-1.5],[-2,-1.8],[.5,.5],[-2,3],[-6,1.8]],ink);
  p([[-5.5,-.9],[-2.5,-1],[0,.6],[-2,2.3],[-5.5,1.4]],wood);
  for(let x=-5;x<-2;x+=1)r(x,-.5,.5,1.6,grain);
  pin(-3,.1);barrel(5,15,0,2.3);r(6,-1,7,.5,finish);r(12,-1.5,1.5,.6,ink);
  r(-1.5,-2.3,7.5,4.6,ink);r(-1,-1.8,6.5,3.6,finish);
  const cy=-open*5.2;
  if(open>.05){r(0,-1.2,5,2.4,ink);r(1,cy,1,-cy,steel);}
  p([[-.4,cy-1.6],[4.5,cy-1.6],[5.7,cy-1],[5.7,cy+1],[4.5,cy+1.6],[-.4,cy+1.6]],ink);
  r(.2,cy-1.2,4.8,2.4,finish);r(.7,cy-.7,3.7,.6,silver?light:edge);
  r(.8,cy+.5,3.5,.5,dark);r(4.5,cy-1.2,.6,2.4,dark);
  r(-1.2,-.5,7.2,1,steel);r(-.7,-.5,6,.4,light);pin(-1.2,1.4);
  const cock=def.singleAction?Math.min(1,(state.singleActionElapsed||0)/def.fireDelay):0;
  r(-3-cock*1.5,-1.7,2,.9,edge);c.restore();return;
 }
 if(id==='shotgun'||id==='sawedOff'){
  const short=id==='sawedOff';
  if(short)stock(-6,-1,true,4.8);
  else stock(-16,-1,true,5.8);
  r(-1,-3,4.5,6,ink);r(-.3,-2.5,3.3,5,steel);
  // The fore-end sits below the twin barrels in the top-down stack. Only
  // narrow wooden edges remain visible outside the steel tubes.
  const foreX=(short?5.5:8)+open*2.5,foreEnd=foreX+(short?6:11);
  p([[foreX,-2.95],[foreEnd-1,-2.95],[foreEnd,-2.5],[foreEnd,2.5],[foreEnd-1,2.95],[foreX,2.95]],ink);
  r(foreX+.5,-2.55,foreEnd-foreX-1.2,5.1,wood);
  r(foreX+1,-2.5,foreEnd-foreX-2,.25,grain);r(foreX+1,2.25,foreEnd-foreX-2,.25,grain);
  for(const [index,y] of [-2.9,.5].entries()){
   const x=3.5+open*2.5,end=(short?18.5:30)-open*1.5;
   barrel(x,end,y+1.2,2.4);r(x+.5,y+.25,end-x-2,.2,edge);
   if(open>.12){
    r(x-1,y,1.5,2.4,ink);
    const spent=(state.shotgunFiredMask||0)&(1<<index);
    const rounds=state.magazine===true?2:(state.magazine?.rounds?.length||0)+(state.chamberRound?1:0);
    if(spent||rounds>index){r(x-1,y+.5,1,1.5,spent?'#673d31':'#aa4b38');r(x-1,y+.8,.6,.9,spent?'#816844':'#d2b67a');}
   }
  }
  r(0,-.4,3.5,.8,edge);r(3,-2.6,.65,5.2,light);pin(0,1.5);return;
 }
 if(id==='pumpShotgun'){
  stock(-13,-2,true,5);r(-2,-3,10,6,ink);r(-1,-2.3,8,4.6,steel);r(0,-2.3,7,.6,edge);
  r(2,.6,4,1.2,ink);pin(0,1);pin(6,-1.5);barrel(8,36,-.7,2.25);r(8,1.2,25,1.7,dark);
  const t=state.pumpActive?clamp(state.pumpElapsed/(def.pumpDuration||.52),0,1):0;
  const shift=-6*(t<.5?smoothStep01(t*2):1-smoothStep01((t-.5)*2));
  // A compact sliding grip under the barrel, seen mostly at its edges.
  p([[14+shift,-2.7],[22+shift,-2.7],[23+shift,-2],[23+shift,2.7],[22+shift,3.3],[14+shift,3.3]],ink);
  r(14.6+shift,-2.15,7.5,4.9,wood);
  r(15.4+shift,2.4,6,.3,grain);r(15.4+shift,-2.1,6,.3,grain);
  for(let x=17;x<22;x+=2)r(x+shift,1.35,.35,1,'#403933');
  barrel(8,36,-.7,2.25);r(32,-2.4,1,1,light);return;
 }
 if(def.plasma){
  p([[-4,-3],[6,-3],[9,-2],[13,-2],[15,-1.5],[15,1.5],[9,2],[7,3],[-4,3]],ink);
  r(-3,-2.4,10,4.8,'#536660');r(-2,-2.4,8,.7,'#a3b7a5');r(1,-1.2,5,2.4,dark);
  r(-2,2.4,6.5,1.8,ink);r(-1,2.8,4.5,.7,'#8ca697');
  barrel(8,15,0,4);r(8.5,-1.3,3.5,.7,'#88b1ad');r(13,-2.4,2,4.8,ink);
  r(-8,-3.5,4.5,7,ink);r(-7.5,-3.2,3.5,6.4,steel);
  const heat=clamp((state.thermalLock||0)/(.4+3.6*(state.plasmaLastShotPower||0)),0,1);
  for(let y=-2.5;y<3;y+=1.4){r(-7,y,3,.7,ink);if(heat>.05)r(-6.8,y+.1,2.5,.4,heat>.6?'#e5a267':'#aa6545');}
  r(4,-2,2,.6,'#94d1c1');r(5,1.5,1,.5,'#d4b66a');pin(-2,1);return;
 }
 if(def.grenadeLauncher){
  c.save();c.scale(.78,.78);stock(-13,0,false,6);
  // Drum axis is parallel to the barrel. It projects below the receiver,
  // rather than appearing as a sideways magazine across the top.
  p([[-2,1],[12,1],[13,3],[13,8],[11,10],[-1,10],[-3,8],[-3,3]],ink);
  r(-1,2,12,7,'#596952');r(0,3,10,.7,'#8c9a78');
  for(let y=4;y<9;y+=1.6)r(0,y,10,.45,'#263d34');
  r(-3,-3.2,16,6.4,ink);r(-2,-2.5,14,5,'#596952');
  r(-2,-1,14,.7,steel);r(-2,-1,14,.25,edge);
  barrel(13,32,0,6.4);r(15,-2.5,12,.7,'#788b78');r(29,-3.8,3,7.6,ink);
  r(10,-4,14,1,ink);rail(11,-4,12);pin(0,-4);pin(11,3);c.restore();return;
 }
 const receiverId=def.receiverId||id;
 const smg=receiverId==='smg',lmg=receiverId==='lmg',battle=receiverId==='battleRifle';
 if(!['smg','lmg','battleRifle','assaultRifle'].includes(receiverId))return;
 if(smg){r(-10,-2,7,1,steel);r(-10,2,7,1,steel);r(-11,-2,1,5,ink);}
 else stock(lmg?-16:-14,-3,battle,lmg?7:6);
 const back=smg?-4:-3,end=lmg?13:10;
 p([[back,-2],[back+1,-3],[end-1,-3],[end,-2],[end,2.5],[end-1,3.5],[back+1,3.5],[back,2]],ink);
 r(back+1,-2.3,end-back-2,5,steel);r(back+2,-2.3,end-back-4,.6,edge);
 r(-1,-.7,end,1.4,dark);rail(0,-2,smg?7:9);pin(-2,1.2);pin(end-2,1.5);
 if(state.magazine){
  if(lmg){p([[-1,3],[10,3],[11,4],[11,11],[-1,11]],ink);r(0,4,10,6,'#53624b');r(1,4,8,.7,'#98a080');r(2,6,6,3,'#3a473b');r(0,10,11,1,ink);}
  else{
   const shortMag=id==='semi556Rifle'||id==='battleRifle';
   r(1,2.5,smg?5:7,smg?1.5:shortMag?2.5:4,ink);
   r(2,3,smg?3:5,.6,steel);
   if(!smg)for(let x=2;x<7;x+=2)r(x,4,.5,shortMag?0.7:1.5,edge);
  }
 }
 const front=smg?8:lmg?13:10,length=smg?6:lmg?17:battle?12:14;
 p([[front,-2.5],[front+1,-3.5],[front+length-1,-3.5],[front+length,-2.5],[front+length,2.5],[front+length-1,3.5],[front+1,3.5],[front,2.5]],ink);
 r(front+1,-2.7,length-2,5.4,battle?wood:lmg?'#47584c':dark);
 r(front+1,-2.7,length-2,.6,battle?grain:edge);
 for(let x=front+2;x<front+length-1;x+=3){r(x,-1.1,1.2,2.2,dark);r(x,-1.1,1.2,.25,steel);}
 if(!battle)rail(front,-.5,length);
 barrel(front+length,smg?19:lmg?38:battle?36:33,0,smg?2:2.5);
 r(front+length-1,-2,1.5,4,ink);r(front+length-1,-2,1,.5,light);
}
function drawWeaponArtV2(def=currentWeaponDef(),state=pistol,open=0){
 if(!diagnosticSettings.newWeaponSprites||['pistol','pistol9'].includes(def.id))return false;
 // Cache each moving-part pose; never allocate a new canvas for every actor/frame.
 const q=v=>Math.round((v||0)*12)/12;
 const pump=q(state.pumpActive?state.pumpElapsed/(def.pumpDuration||.52):0);
 const heat=q(clamp((state.thermalLock||0)/(.4+3.6*(state.plasmaLastShotPower||0)),0,1));
 const cock=q(def.singleAction?clamp((state.singleActionElapsed||0)/def.fireDelay,0,1):0);
 const key=[def.id,!!state.magazine,q(open),pump,heat,cock,state.shotgunFiredMask||0,(def.id==='shotgun'||def.id==='sawedOff')?(state.magazine?.rounds?.length||0)+(state.chamberRound?1:0):0].join('/');
 let canvas=weaponArtCache.get(key);
 if(!canvas){
  canvas=document.createElement('canvas');canvas.width=256;canvas.height=112;
  const c=canvas.getContext('2d');c.scale(4,4);c.translate(20,12);
  paintWeaponArtV2(c,def,{...state,pumpElapsed:pump*(def.pumpDuration||.52),thermalLock:heat*(.4+3.6*(state.plasmaLastShotPower||0)),singleActionElapsed:cock*def.fireDelay},q(open));
  if(weaponArtCache.size>=384)weaponArtCache.delete(weaponArtCache.keys().next().value);
  weaponArtCache.set(key,canvas);
 }
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(canvas,-20,-12,64,28);ctx.restore();return true;
}
function drawBladeArtV2(length=38,hilt=true,blade=true,knife=false){
 const r=(x,y,w,h,color)=>{ctx.fillStyle=weaponMaterialTone(color);ctx.fillRect(x,y,w,h);};
 if(blade){
  ctx.fillStyle='#3a3d3e';ctx.beginPath();ctx.moveTo(0,-2.2);ctx.lineTo(length-7,-1.75);ctx.lineTo(length,0);ctx.lineTo(length-7,1.75);ctx.lineTo(0,2.2);ctx.closePath();ctx.fill();
  ctx.fillStyle='#949897';ctx.beginPath();ctx.moveTo(.4,-1.8);ctx.lineTo(length-7,-1.4);ctx.lineTo(length-.5,0);ctx.lineTo(.4,0);ctx.closePath();ctx.fill();
  ctx.fillStyle='#717777';ctx.beginPath();ctx.moveTo(.4,0);ctx.lineTo(length-.5,0);ctx.lineTo(length-7,1.3);ctx.lineTo(.4,1.8);ctx.closePath();ctx.fill();
  r(2,-1.55,Math.max(1,length-10),.45,'#e3e7d7');r(3,-.35,Math.max(1,length-12),.55,'#405c65');
 }
 if(hilt){
  if(knife){
   r(-6.5,-2.3,6.5,4.6,'#151e21');r(-6,-1.6,5,3.2,'#3d5149');
   for(let x=-5.5;x<-1;x+=1.5)r(x,-1.5,.5,3,'#7e8c72');
   r(-1,-3,1.5,6,'#26393e');r(-1,-3,.5,6,'#b9c6b9');return;
  }
  r(-10,-1.8,10,3.6,'#151e21');r(-9,-1.2,8,2.4,knife?'#3d5149':'#584133');
  for(let x=-8;x<-1;x+=2)r(x,-1.2,.6,2.4,knife?'#7e8c72':'#a47b52');
  r(-1,-(knife?3:6),2,knife?6:12,'#26393e');r(-.5,-(knife?2.5:5.5),.6,knife?5:11,'#c1b18a');
  r(-12,-1.8,2.5,3.6,'#526a70');r(-12,-1.8,2,.6,'#d2cfac');
 }
}
function drawWeaponSideArtV2(){
 const def=currentWeaponDef();
 if(!diagnosticSettings.newWeaponSprites||['pistol','pistol9'].includes(def.id))return false;
 ctx.save();ctx.scale(def.revolver?.72:.92,def.revolver?.72:1.12);
 drawWeaponArtV2(def,pistol);
 if(def.revolver){
  const s=def.spriteScale||1;ctx.scale(s,s);
  ctx.fillStyle='#152126';ctx.beginPath();ctx.moveTo(-3,1);ctx.lineTo(2,2);ctx.lineTo(1,9);ctx.lineTo(-4,8);ctx.closePath();ctx.fill();
  ctx.fillStyle='#5d5147';ctx.fillRect(-2.5,2,3,5);ctx.fillStyle='#817568';ctx.fillRect(-2,3,.4,3);
 }else{
  ctx.fillStyle='#19272c';ctx.fillRect(-1,2.5,3.5,5);ctx.fillStyle='#64756b';ctx.fillRect(-.5,3,.6,3);
 }
 ctx.restore();return true;
}
// WEAPON ART V2 END
