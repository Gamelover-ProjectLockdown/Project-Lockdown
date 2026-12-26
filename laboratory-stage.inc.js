// Included inside the game's existing closure: shared actors, weapons and SAM.
const facilityVoice={
 researcher:['I just want this shift to end.','Did you hear that?','That was not the ventilation.','Hello? Is someone there?','Someone is inside!','I saw them by the doorway!','Stay back!','I need a second!','I am out of ammunition!','Get away from me!','I have been hit!','Oh no. No, no!','Where did they go?','I am getting out of here!'],
 guard:['Keep the entrance clear.','Hold on. What was that?','That is the second noise. Check it.','Security. Show yourself.','Intruder! Weapon in hand!','Contact near the doorway!','Drop the weapon!','Cover me. Reloading!','I am dry!','Back off!','I am hit!','Officer down!','Lost sight of them.','Fall back to the next room!'],
 soldier:['Check your corners.','Possible movement.','Multiple sounds. Eyes up.','Moving to investigate.','Contact front!','Target moving. Track them.','Engaging!','Reloading. Cover me.','Primary is dry. Switching.','Too close!','Hit. Still fighting.','Man down. Watch that angle.','Target slipped out of sight.','Break contact. Reposition.'],
 riot:['Hold the line.','Noise ahead.','That is coming closer.','Advance carefully.','Contact. Close formation.','Target at the far entrance.','Keep them pinned!','Reloading behind you.','Weapon empty. Cover the gap.','Push them back!','Armor took a hit!','We lost one. Hold position.','Do not chase blind.','Step back together.'],
 incompleteSuper:['I can hear the lights again.','Something moved.','I know where it is.','I am going to look.','There you are.','I see them. Come here.','Stop moving!','Just a moment.','Fine. I will use my hands.','Too close? Good.','That hurt.','They killed one of us.','I know you are still here.','Not yet. I need space.'],
 superSoldier:['Stay alert.','I heard movement.','Confirmed. Someone is nearby.','Checking the source.','Target acquired.','Target crossing the corridor.','Firing.','Reloading.','Changing weapons.','You are too close.','Impact registered.','One down. Adjust positions.','Target lost. Continue searching.','Creating distance.']
};
const facilityEvents=['idle','suspicion','repeatNoise','investigate','contact','share','fire','reload','empty','melee','hurt','loss','lost','retreat'];
// Only situations already emitted by the current AI. Suppress routine combat narration.
const researcherVoiceDraft={
 idle:['Another late shift. Great.','This equipment is older than I am.','I could use some coffee.'],
 suspicion:['Did you hear that?','What was that noise?','Was that a gunshot?'],
 repeatNoise:['There it is again.','That is not the ventilation.','Something is wrong.'],
 investigate:['Hello? Anyone there?','Let me take a look.','Stay here. I will check.'],
 contact:['Someone is in here!','Security! Over here!','Get back! They have a weapon!'],
 empty:['I am out!','No ammunition!','Damn it. Empty!'],
 loss:['Oh God. No.','They are down!','Stay away from the door!'],
 retreat:['I am getting out of here!','Get back!','We have to go!']
};
const oldVoicePicker=randomVoiceLine;
randomVoiceLine=function(actor,event){
 const profile=actor.systemProfileId||actor.enemyKind||actor.enemyType?.id;
 if(profile==='researcher'){const lines=researcherVoiceDraft[event];return lines?lines[Math.floor(Math.random()*lines.length)]:null;}
 const bank=facilityVoice[profile];
 const i=facilityEvents.indexOf(event);return bank&&i>=0?bank[i]:oldVoicePicker(actor,event);
};
const facilityBaseSpeak=speakCombatLine;
speakCombatLine=function(actor,event,loudness='combat',chance=1){
 const researcher=(actor?.systemProfileId||actor?.enemyKind||actor?.enemyType?.id)==='researcher';
 if(researcher&&(!researcherVoiceDraft[event]||performance.now()<(actor.researcherVoiceReadyAt||0)))return false;
 const played=facilityBaseSpeak(actor,event,loudness,chance);
 if(played&&researcher){actor.researcherVoiceReadyAt=performance.now()+10000;actor.voiceCooldown=Math.max(actor.voiceCooldown,10);}
 return played;
};
const baseSamPreset=samVoicePreset;
samVoicePreset=function(actor){
 const id=actor?.systemProfileId||actor?.enemyType?.id;
 const pitches={researcher:61,guard:54,soldier:48,riot:43,incompleteSuper:39,superSoldier:34};
 return {...baseSamPreset(actor),pitch:pitches[id]??52,speed:id==='researcher'?79:72};
};
let facilityVoiceClock=0;
const facilityFallen=new WeakSet();
function updateFacilityVoices(dt){
 // Allies already tick their cooldown in the shared AI; simulation enemies do not.
 for(const a of simulationEnemies)a.voiceCooldown=Math.max(0,(a.voiceCooldown||0)-dt);
 facilityVoiceClock-=dt;if(facilityVoiceClock>0)return;facilityVoiceClock=.25;
 for(const list of [simulationEnemies,squadAllies])for(const a of list){
  if(a.hp<=0)continue;
  const s=a.weaponState,p=a.facilityVoiceState||{},sees=!!a.cachedSeesPlayer;
  const empty=!!s&&!s.noEquipment&&!s.chamberRound&&!s.magazine?.rounds.length;
  const event=s?.reloading&&!p.reload?'reload':
   sees&&!p.sees?'contact':a.aiGunMeleeBusy&&!p.melee?'melee':!sees&&p.sees?'lost':
   a.tacticalRetreat&&!p.retreat?'retreat':a.heardTimer>0&&!p.heard?'suspicion':
   a.heardTimer>0&&p.heard&&a.lastHeardSoundId!==p.soundId&&Math.random()<.35?'repeatNoise':
   empty&&!p.empty?'empty':!sees&&a.visualMemory>0&&Math.random()<.012?'investigate':
   sees&&(a.lastShotAge??99)<.3&&Math.random()<.045?'fire':
   !sees&&!(a.heardTimer>0)&&Math.random()<.001?'idle':null;
  a.facilityVoiceState={reload:!!s?.reloading,melee:a.aiGunMeleeBusy,sees,retreat:a.tacticalRetreat,heard:a.heardTimer>0,soundId:a.lastHeardSoundId,empty};
  if(event&&Math.hypot(a.x-player.x,a.y-player.y)<850)speakCombatLine(a,event,event==='idle'?'quiet':'combat',1);
 }
 // A death is considered once, rather than an all-pairs corpse scan every tick.
 for(const team of [simulationEnemies,squadAllies])for(const dead of team){
  if(dead.hp>0||facilityFallen.has(dead))continue;facilityFallen.add(dead);
  const witness=team.find(a=>a.hp>0&&Math.hypot(a.x-dead.x,a.y-dead.y)<220&&!lineBlocked(a.x,a.y,dead.x,dead.y));
  if(witness&&Math.hypot(witness.x-player.x,witness.y-player.y)<850)speakCombatLine(witness,'loss','combat',1);
 }
}
const facilityMaps={
 lab:{ko:'연구소',en:'Research Facility',detailKo:'기본 · 연구원과 경비',detailEn:'Standard · Researchers and guards'},
 depot:{ko:'격리 물류동',en:'Containment Depot',detailKo:'어려움 · 군인과 장갑 진압반',detailEn:'Hard · Soldiers and armored response units'}
};
const linkedStage=new URLSearchParams(location.search).get('stage');
let selectedFacilityMap=linkedStage==='depot'?'depot':'lab';
let activeFacilityMap='lab';
let labMode=linkedStage==='lab'||linkedStage==='depot';
const labLoadout={primary1:'none',primary2:'none',sidearm:'pistol',melee:'knife'};
const labMenuStyle=document.createElement('style');labMenuStyle.textContent='#startPanel{max-height:96vh;overflow-y:auto}#startActions{flex-wrap:wrap}#startPanel:has(#labPreparation:not([hidden])){width:min(620px,92vw)}#labPreparation p{letter-spacing:0;margin-bottom:16px}';document.head.appendChild(labMenuStyle);
const labButton=document.createElement('button');labButton.textContent='룸 클리어링 실험 · 연구소';
labButton.onclick=()=>openLabPreparation();
document.getElementById('startActions').insertBefore(labButton,document.getElementById('settingsButton'));
const labPreparation=document.createElement('section');
labPreparation.id='labPreparation';labPreparation.hidden=true;
labPreparation.style.cssText='width:min(560px,100%);max-height:55vh;overflow:auto;margin:14px auto;padding:16px;box-sizing:border-box;border:1px solid #7e8975;background:#17211f;color:#e4e7d4;text-align:left;font:16px monospace';
const labPrepTitle=document.createElement('h2');labPrepTitle.textContent='연구소 습격 · 출격 준비';labPrepTitle.style.fontSize='20px';labPreparation.appendChild(labPrepTitle);
const facilityMapRow=document.createElement('label');
const facilityMapLabel=document.createElement('span');
const facilityMapSelect=document.createElement('select');
facilityMapSelect.style.cssText='display:block;width:100%;padding:10px;margin:6px 0 10px;background:#28322c;color:#f1eedc;font:16px monospace;border:1px solid #849079';
const facilityMapOptions={};
for(const id of Object.keys(facilityMaps)){
 const option=document.createElement('option');option.value=id;
 facilityMapOptions[id]=option;facilityMapSelect.appendChild(option);
}
facilityMapSelect.value=selectedFacilityMap;
facilityMapSelect.addEventListener('change',()=>{
 selectedFacilityMap=facilityMapSelect.value;
 refreshFacilityMapMenu();
});
facilityMapRow.appendChild(facilityMapLabel);facilityMapRow.appendChild(facilityMapSelect);
labPreparation.appendChild(facilityMapRow);
const facilityMapDetail=document.createElement('div');
facilityMapDetail.style.cssText='font-size:13px;color:#b7c1ab;margin-bottom:12px';
labPreparation.appendChild(facilityMapDetail);
const labPrepNote=document.createElement('p');labPrepNote.textContent='선택한 총기는 완전 장전 + 예비 탄창 2개. 산탄총은 예비 산탄, 플라즈마는 수소 탱크 지급. 수류탄 2개.';labPrepNote.style.cssText='line-height:1.6;font-size:14px';labPreparation.appendChild(labPrepNote);
const labLoadoutSelects={};
for(const [key,label,ids] of [
 ['primary1','주무기 1',ENEMY_PRIMARY_IDS],['primary2','주무기 2',ENEMY_PRIMARY_IDS],
 ['sidearm','보조무기',ENEMY_SIDEARM_IDS.filter(id=>id!=='none')],['melee','근접무기',['knife','armingSword','longsword']]
]){
 const row=document.createElement('label');row.style.cssText='display:grid;grid-template-columns:100px minmax(0,1fr);gap:12px;align-items:center;margin:12px 0';
 const title=document.createElement('span');title.textContent=label;row.appendChild(title);
 const select=document.createElement('select');select.setAttribute('aria-label',label);select.style.cssText='width:100%;min-width:0;padding:10px;background:#28322c;color:#f1eedc;font:16px monospace;border:1px solid #849079';
 for(const id of ids){const option=document.createElement('option');option.value=id;option.textContent=id==='none'?'없음':id==='knife'?'단검':id==='armingSword'?'아밍소드':id==='longsword'?'장검':localizedWeaponName(id);select.appendChild(option);}
 select.value=labLoadout[key];select.addEventListener('change',()=>{labLoadout[key]=select.value;});labLoadoutSelects[key]=select;row.appendChild(select);labPreparation.appendChild(row);
}
for(const event of ['keydown','keyup','mousedown','mouseup','wheel'])labPreparation.addEventListener(event,e=>e.stopPropagation());
const labPrepBack=document.createElement('button');labPrepBack.textContent='돌아가기';labPrepBack.onclick=()=>{labMode=false;labPreparation.hidden=true;labButton.hidden=false;setLanguage(uiLanguage);};labPreparation.appendChild(labPrepBack);
document.getElementById('startPanel').appendChild(labPreparation);
function openLabPreparation(){
 labMode=true;labPreparation.hidden=false;labButton.hidden=true;settingsPanel.classList.remove('open');setLanguage(uiLanguage);
}
function applyLaboratoryLoadout(){
 availableWeaponIds.clear();inventory.magazines=[];
 for(const key of Object.keys(inventory.loose))inventory.loose[key]=0;
 const make=id=>{
  if(id==='none')return null;
  const def=WEAPON_BY_ID[id],ammo=def.defaultAmmo||({battleRifle:'rifle762',heavyRevolver:'rifle762',assaultRifle:'rifle556',lmg:'rifle556',pumpShotgun:'buckshot',shotgun:'buckshot'}[id])||'standard';
  const state=createWeaponState(def,def.plasma?null:createMagazine(def.magazineType,def.magSize,Array(def.magSize).fill(ammo)));
  availableWeaponIds.add(id);weaponStates[id]=state;
 if(id==='pumpShotgun'||isDoubleBarrelId(id))inventory.loose.buckshot=(inventory.loose.buckshot||0)+def.magSize*2;
  else if(!def.plasma)for(let i=0;i<2;i++)inventory.magazines.push(createMagazine(def.magazineType,def.magSize,Array(def.magSize).fill(ammo)));
  return state;
 };
 for(const [slot,key] of [['one','primary1'],['two','primary2']]){quickWeaponSlots[slot]=labLoadout[key];quickWeaponStates[slot]=make(labLoadout[key]);}
 sidearmWeaponId=labLoadout.sidearm;sidearmWeaponState=make(sidearmWeaponId);
 activeQuickSlot=quickWeaponStates.one?'one':quickWeaponStates.two?'two':'one';
 const active=quickWeaponStates[activeQuickSlot]||sidearmWeaponState;commitPlayerWeaponState(active.weaponId,active);
 meleeWeaponId=labLoadout.melee;meleeState.active=false;grenadeState.count=GRENADE_START_COUNT;
}
const labDesignRooms=[
 {name:'01 / RECEPTION',kind:'reception',x:2700,y:1600,w:490,h:380,tone:'#36403d',door:1780},
 {name:'02 / RECORDS',kind:'records',x:2700,y:1980,w:490,h:600,tone:'#343935',door:2280},
 {name:'CENTRAL SPINE',kind:'hall',x:3190,y:1600,w:220,h:1360,tone:'#394342'},
 {name:'03 / LAB A',kind:'labA',x:3410,y:1600,w:690,h:680,tone:'#364640',door:1940},
 {name:'04 / LAB B',kind:'labB',x:3410,y:2280,w:690,h:680,tone:'#39434a',door:2620},
 {name:'05 / SECURITY',kind:'security',x:2700,y:2580,w:490,h:380,tone:'#323d43',door:2770}
];
// Expand floor area without scaling people, weapons, furniture or typography.
function labExpandedPoint(x,y){
 return {x:x<=3190?2795+(x-3190)*1.3:x>=3410?3805+(x-3410)*1.3:3300+(x-3300)*1.5,
  y:y<1600?1750+(y-1600)*1.9:1750+(y-1600)*1.5};
}
const labRooms=labDesignRooms.map(r=>({...r,...labExpandedPoint(r.x,r.y),w:r.w*(r.kind==='hall'?1.5:1.3),h:r.h*1.5,door:r.door===undefined?undefined:labExpandedPoint(r.x,r.door).y}));
// The hall starts on the inside of the connector gap, unlike the left wing.
labRooms[2].x=3135;
function labPassageWidth(kind){return kind.startsWith('lab')?140:120;}
const labConnectors=labRooms.filter(r=>r.kind!=='hall').map(r=>({
 x:r.x<3200?r.x+r.w:3465,y:r.door-labPassageWidth(r.kind)/2,w:340,h:labPassageWidth(r.kind),room:r.kind
}));
function expandLaboratoryGeometry(){
 for(const w of walls){
  const mid=w.x+w.w/2,scale=mid<=3190?1.3:mid>=3410?1.3:1.5;
  const pos=labExpandedPoint(w.x,w.y);w.x=pos.x;w.y=pos.y;
  if(!w.furniture){w.w*=scale;w.h*=w.y<1750?1.9:1.5;}
 }
 for(const p of labProps){const pos=labExpandedPoint(p.x,p.y);p.x=pos.x;p.y=pos.y;}
 // Proper enclosed vestibules, with separate thresholds at each end.
 for(const v of labConnectors)for(const y of [v.y-18,v.y+v.h]){
  labWall(v.x,y,84,18);labWall(v.x+84,y,v.w-168,18,!v.room.startsWith('lab'));labWall(v.x+v.w-84,y,84,18);
 }
 for(const side of ['left','right']){
  const x=side==='left'?3135:3447;
  const doors=labConnectors.filter(v=>side==='left'?v.x<3300:v.x>3300).sort((a,b)=>a.y-b.y);
  let y=1750;
  for(const v of doors){labWall(x,y,18,v.y-y);y=v.y+v.h;}
  labWall(x,y,18,3790-y);
 }
 labWall(2795,1712,340,38);labWall(3465,1712,340,38);
 labWall(2795,3790,340,30);labWall(3465,3790,340,30);
 // Service yards and enlarged outdoor approach: real cover, not painted boxes.
 for(const x of [2870,3650])for(const y of [900,1160,1430])labFurniture(x,y,26,70,'bollard');
 labFurniture(2490,1100,185,82,'generator');labFurniture(2490,1230,110,65,'crate');labFurniture(2640,1250,85,65,'crate');
 labFurniture(3910,1150,150,90,'generator');labFurniture(4130,1280,100,65,'crate');
 labFurniture(3020,1490,70,90,'monitor');labFurniture(3510,1490,70,90,'cabinet');
 for(const r of labRooms.filter(r=>r.kind!=='hall')){
  labFurniture(r.x+35,r.y+r.h-95,60,40,'cart');
  if(r.kind.startsWith('lab')){
   labFurniture(r.x+r.w-150,r.y+150,95,56,'freezer');
   labFurniture(r.x+320,r.y+r.h-100,170,52,'sample');
   labFurniture(r.x+r.w-155,r.y+r.h-100,95,50,'cabinet');
   labFurniture(r.x+45,r.y+410,76,58,r.kind==='labA'?'centrifuge':'autoclave');
   labFurniture(r.x+r.w-110,r.y+610,50,95,'cabinet');
  }else if(r.kind==='records'){
   labFurniture(r.x+210,r.y+350,110,52,'shelf');labFurniture(r.x+210,r.y+570,110,52,'shelf');
   labFurniture(r.x+60,r.y+360,110,48,'desk');
  }else if(r.kind==='reception'){
   labFurniture(r.x+80,r.y+300,155,58,'sofa');labFurniture(r.x+400,r.y+r.h-90,65,50,'cabinet');
   labFurniture(r.x+35,r.y+185,24,34,'bin');
  }else{labFurniture(r.x+300,r.y+310,140,52,'monitor');labFurniture(r.x+40,r.y+175,40,95,'server');}
 }
}
let labProps=[],labActive=false,labComplete=false,labFinished=false,labElapsed=0,labPopulation=0;
let labChunks=[],labVisibility=[];
const LAB_SHADOW_CELL=256,LAB_SHADOW_REACH=1800;
let labShadowGrid=new Map(),labShadowCorners=[],labShadowWallCount=-1;
let labShadowX=NaN,labShadowY=NaN,labShadowRaySerial=0;
const labShadowAngles=[];
const labShadowStats={updates:0,rays:0,wallTests:0,opaqueWalls:0};
const labChats=[];
const labArmorySeeds=[armoryPrimaryPickups.slice(),armorySidearmPickups.slice(),armoryMeleePickups.slice()];
const facilityTestWorld={walls:walls.slice(),colliders:MELEE_SANDBOX_COLLIDERS.slice(),dummies:meleeDummies.slice(),range:shootingRangeDummies.slice(),inspectorDisplay:systemInspector.style.display};
function restoreFacilityTestWorld(){
 clearSimulationEnemies();
 walls.splice(0,walls.length,...facilityTestWorld.walls);
 MELEE_SANDBOX_COLLIDERS.splice(0,MELEE_SANDBOX_COLLIDERS.length,...facilityTestWorld.colliders);
 meleeDummies.splice(0,meleeDummies.length,...facilityTestWorld.dummies);
 shootingRangeDummies.splice(0,shootingRangeDummies.length,...facilityTestWorld.range);
 for(const [i,list] of [armoryPrimaryPickups,armorySidearmPickups,armoryMeleePickups].entries())list.splice(0,list.length,...labArmorySeeds[i]);
 sandboxWallGridCount=-1;simulationNavBlockedCache.clear();simulationNavEdgeCache.clear();
 labActive=false;labComplete=false;labFinished=false;labChats.length=0;labChunks.length=0;labVisibility.length=0;
 systemInspector.style.display=facilityTestWorld.inspectorDisplay||'';
}
function labWall(x,y,w,h,transparent=false){
 const wall={x,y,w,h,visionTransparent:transparent};walls.push(wall);MELEE_SANDBOX_COLLIDERS.push(wall);return wall;
}
function labFurniture(x,y,w,h,kind,solid=true){
 const p={x,y,w,h,kind};labProps.push(p);
 if(solid){p.wall=labWall(x,y,w,h,!['shelf','server','cabinet'].includes(kind));p.wall.furniture=true;p.wall.lowObstacle=['desk','bench','sample','coffee','cart','sink','chair','stool','sofa'].includes(kind);}
 return p;
}
// Supplies sit on reachable table edges; props remain ordinary low obstacles.
function addFacilityRefreshments(){
 for(const p of labProps.filter(p=>p.kind==='coffee'||p.refreshments)){
  for(const [fraction,kind] of [[.28,'food'],[.76,'coffee']]){
   const x=p.x+p.w*fraction;
   const choices=[{x,y:p.y+p.h-7,accessX:x,accessY:p.y+p.h+24},{x,y:p.y+7,accessX:x,accessY:p.y-24}];
   const spot=choices.find(s=>!circleTouchesTestRoomWall(s.accessX,s.accessY,PLAYER_RADIUS));
   if(spot&&!consumableItems.some(i=>Math.hypot(i.x-spot.x,i.y-spot.y)<19))consumableItems.push({...spot,kind,used:false});
  }
 }
}
function labSpawnClear(x,y){
 const r=23;
 return !walls.some(w=>x>w.x-r&&x<w.x+w.w+r&&y>w.y-r&&y<w.y+w.h+r)&&
  !simulationEnemies.some(a=>Math.hypot(a.x-x,a.y-y)<55);
}
function labSafeSpawn(x,y,room){
 for(let radius=0;radius<=240;radius+=24)for(let n=0;n<(radius?16:1);n++){
  const angle=n*Math.PI/8,px=x+Math.cos(angle)*radius,py=y+Math.sin(angle)*radius;
  if(room&&(px<room.x+35||px>room.x+room.w-35||py<room.y+35||py>room.y+room.h-35))continue;
  if(labSpawnClear(px,py)){
   const route=findSimulationPath(px,py,3300,room?.door||1490);
   if(route.length&&!simulationMovementLineBlocked(px,py,route[0].x,route[0].y))return {x:px,y:py};
  }
 }
 throw Error('No safe laboratory spawn at '+x+','+y);
}
function setupLaboratory(){
 activeFacilityMap=selectedFacilityMap;
 for(const [i,list] of [armoryPrimaryPickups,armorySidearmPickups,armoryMeleePickups].entries())list.splice(0,list.length,...labArmorySeeds[i]);
 resetMeleeSandbox();labActive=true;labComplete=false;labFinished=false;labElapsed=0;
 setGamePaused(false);document.getElementById('pauseTitle').textContent=uiLanguage==='ko'?'일시정지':'PAUSED';
 for(const source of activeSamVoices){try{source.stop();}catch{}}activeSamVoices.clear();globalVoiceReadyAt=performance.now()+700;
 clearSimulationEnemies();squadAllies.length=0;meleeDummies.length=0;testSubjects.length=0;shootingRangeDummies.length=0;
 walls.length=0;MELEE_SANDBOX_COLLIDERS.length=0;labProps=[];labChats.length=0;
 if(activeFacilityMap==='depot'){setupContainmentDepot();return;}
 for(const r of labDesignRooms){
  if(r.kind==='hall')continue;
  labWall(r.x,r.y,r.w,16);labWall(r.x,r.y+r.h-16,r.w,16);
  const left=r.x<3200,edge=left?r.x+r.w-16:r.x;
  // Door geometry is authored before the 1.5x vertical expansion.
  const doorHalf=labPassageWidth(r.kind)/3;
  labWall(edge,r.y,16,r.door-doorHalf-r.y);labWall(edge,r.door+doorHalf,16,r.y+r.h-r.door-doorHalf);
  // A glazed exterior observation strip, still physically solid.
  const outer=left?r.x:r.x+r.w-16;
  labWall(outer,r.y,16,90);labWall(outer,r.y+90,16,100,true);labWall(outer,r.y+190,16,r.h-190);
 }
 labWall(2680,1580,510,20);labWall(3410,1580,710,20);
 labWall(2680,2960,510,20);labWall(3410,2960,710,20);
 // Exterior perimeter, gate furniture and service equipment.
 labWall(2680,1160,16,420);labWall(4104,1160,16,420);
 for(const x of [3100,3480])labFurniture(x,1450,22,60,'bollard');
 labFurniture(2820,1390,130,72,'generator');labFurniture(3890,1400,100,58,'crate');
 labFurniture(2760,1640,235,52,'desk');labFurniture(3015,1640,110,56,'monitor');
 labFurniture(2750,1845,155,58,'sofa');labFurniture(2960,1850,55,50,'coffee');
 labFurniture(3070,1870,35,35,'plant');labFurniture(2825,1740,42,40,'chair');
 labFurniture(3045,1720,40,38,'chair');
 for(const x of [2740,3025])for(const y of [2030,2190,2400])labFurniture(x,y,110,52,'shelf');
 labFurniture(2875,2450,100,44,'desk');labFurniture(2890,2025,60,36,'cart');
 for(const r of labDesignRooms.filter(r=>r.kind==='labA'||r.kind==='labB')){
  for(const y of [r.y+190,r.y+375,r.y+550])for(const x of [r.x+125,r.x+425]){
   labFurniture(x,y,170,52,r.kind==='labA'?'bench':'sample');
   labFurniture(x+60,y+65,30,30,'stool');
  }
  labFurniture(r.x+45,r.y+40,110,48,'sink');labFurniture(r.x+270,r.y+35,135,52,'cabinet');
  labFurniture(r.x+540,r.y+40,90,56,r.kind==='labA'?'incubator':'freezer');
  labFurniture(r.x+r.w-60,r.y+245,30,65,'cylinder');
 }
 labFurniture(2740,2620,360,52,'monitor');
 labFurniture(2740,2770,72,142,'server');labFurniture(3070,2820,65,95,'cabinet');
 labFurniture(2850,2870,140,46,'desk');
 for(const y of [1710,2110,2490,2850])labFurniture(3374,y,18,36,'extinguisher');
 expandLaboratoryGeometry();
 sandboxWallGridCount=-1;simulationNavBlockedCache.clear();simulationNavEdgeCache.clear();
 armoryPrimaryPickups.length=0;armorySidearmPickups.length=0;armoryMeleePickups.length=0;consumableItems.length=0;START_CELL_ARMOR.active=false;
 // Place supplies near tabletop edges, reachable without stepping into furniture.
 for(const room of labRooms.filter(r=>r.kind!=='hall')){
  const tables=labProps.filter(p=>['desk','bench','sample'].includes(p.kind)&&p.x>=room.x&&p.x<room.x+room.w&&p.y>=room.y&&p.y<room.y+room.h);
  for(const table of tables.filter((_,i)=>i%3===0)){
   const candidates=[];
   for(const fraction of [.2,.8,.5])for(const bottom of [true,false])candidates.push({x:table.x+table.w*fraction,y:bottom?table.y+table.h-7:table.y+7,accessX:table.x+table.w*fraction,accessY:bottom?table.y+table.h+20:table.y-20});
   const spot=candidates.find(p=>!circleTouchesTestRoomWall(p.accessX,p.accessY,PLAYER_RADIUS));
   if(spot)consumableItems.push({...spot,kind:'food',used:false});
  }
 }
 addFacilityRefreshments();
 const groups=[
  ['guard','smg',2,3230,1490,140,null],['guard','pistol',2,2985,1770,0,0],['researcher','pistol',2,2910,1770,0,0],
  ['researcher','pistol',16,2780,2140,105,1],['guard','smg',6,3300,1850,0,2],['guard','pistol9',5,3300,2430,0,2],
  ['researcher','smg',22,3480,1710,165,3],['researcher','pistol',16,3480,2385,165,4],
  ['guard','assaultRifle',5,2790,2720,125,5],['guard','smg',8,2845,2800,85,5]
 ];
 for(const [kind,weapon,count,x,y,gap,ri] of groups)for(let i=0;i<count;i++){
  const room=ri===null?null:labRooms[ri],hall=ri===2;
  const desired=labExpandedPoint(x+(hall?0:i%4*gap),y+(hall?i*145:Math.floor(i/4)*205));
  if([1,3,4].includes(ri)){
   desired.x=room.x+90+(i%4)*(room.w-180)/3;
   desired.y=room.y+145+Math.floor(i/4)*(room.h-250)/Math.max(1,Math.ceil(count/4)-1);
  }
  const pos=labSafeSpawn(desired.x,desired.y,room);
  const type=SIMULATION_ENEMY_TYPES.find(t=>t.id===kind),side=ENEMY_SIDEARM_IDS.includes(weapon);
  const a=createSimulationEnemy(type,pos.x,pos.y,simulationEnemies.length,{primary1:side?'none':weapon,primary2:'none',sidearm:side?weapon:'none',melee:'none',bodyArmor:type.defaultBodyArmor,headArmor:'none'});
 const angle=ri===null?-Math.PI/2:ri===0?(kind==='researcher'?0:Math.PI):((i%4)*Math.PI/2);
  a.angle=a.bodyAngle=a.headAngle=a.weaponAngle=a.aimAngle=angle;
  a.facilityHome={...pos};a.facilityFacing=angle;a.facilityCivilian=weapon==='none';a.facilityRoom=ri;
  if(a.facilityCivilian)a.enemyType={...type,passiveFollower:true};
  if(kind==='researcher'&&!a.facilityCivilian){
   const holstered=createWeaponState(WEAPON_BY_ID.pistol,null);
   holstered.noEquipment=true;
   a.facilityHolsteredState=holstered;
   a.weaponState=holstered;
   a.activePrimary=-1;
   syncGuardWeaponAliases(a);
  }
  simulationEnemies.push(a);meleeDummies.push(a);testSubjects.push(a);
 }
 player.x=3300;player.y=850;player.angle=player.bodyAngle=player.headAngle=player.weaponAngle=Math.PI/2;
 applyLaboratoryLoadout();
 camera.x=player.x-W/2;camera.y=player.y-H/2;
 labPopulation=simulationEnemies.length;
 const occupants=room=>simulationEnemies.filter(a=>a.facilityRoom===room);
 addFacilityChat([occupants(0).find(a=>a.enemyType.id==='researcher'),occupants(0).find(a=>a.enemyType.id==='guard')],
  ['Is the coffee machine broken again?','It works if you hit the button twice.','That is what you said about the door.','And the door still opens.']);
 addFacilityChat(occupants(1).slice(0,2),['Another box of paper records.','I thought we went digital.','We did. Now we print the backups.','That explains the budget.']);
 addFacilityChat(occupants(3).slice(0,2),['The sample moved again.','Turn off the fan.','The fan is already off.','Then do not open the lid.']);
 addFacilityChat(occupants(5).slice(0,2),['Front gate. Status?','Quiet so far.','Keep the cameras on the corridor.']);
 prepareFacilityRoutines();
 buildLaboratoryChunks();buildLaboratoryVisibilityIndex();updateLaboratoryVisibility(0);rebuildCombatSpatialHash();
}
const depotRooms=[
 {name:'01 / RECEIVING',x:2440,y:1240,w:1880,h:660,tone:'#383d3d'},
 {name:'02 / COLD STORAGE',x:2440,y:1900,w:1880,h:720,tone:'#303d42'},
 {name:'03 / DISPATCH',x:2440,y:2620,w:1880,h:780,tone:'#424039'}
];
const depotEntry={x:3300,y:1000};
const depotExit={x:3980,y:3480};
function setupContainmentDepot(){
 const wall=18,left=2440,right=4320;
 labWall(left,1240,wall,2160);
 labWall(right-wall,1240,wall,2160);
 for(const [y,door] of [[1240,3300],[1900,2860],[2620,3880],[3382,3980]]){
  const halfDoor=112;
  labWall(left,y,door-halfDoor-left,wall);
  labWall(door+halfDoor,y,right-door-halfDoor,wall);
 }
 // Pallet aisles and cold-storage racks break up the open floor.
 for(const x of [2570,3160,3770])for(const y of [1510,2240,2930]){
  labFurniture(x,y,220,64,y===2240?'freezer':'crate');
 }
 for(const [x,y] of [[2760,1680],[4000,1990],[2550,3090]]){
  labFurniture(x,y,100,46,'desk');
 }
 // Wall-side workstations leave the existing pallet lanes and all doorways free.
 labFurniture(2475,1285,165,50,'monitor');
 labFurniture(4080,1285,160,52,'cabinet');
 labFurniture(4080,1760,150,52,'desk').refreshments=true;
 labFurniture(4215,1680,55,50,'coffee');
 labFurniture(2475,1950,115,48,'sink');
 labFurniture(4150,2410,95,56,'freezer');
 labFurniture(2475,2655,160,50,'monitor');
 labFurniture(4120,3240,150,52,'desk').refreshments=true;
 labFurniture(2475,3280,155,58,'sofa');
 labFurniture(2660,3280,55,50,'coffee');
 for(const [x,y] of [[2480,1790],[4250,2530],[4250,3320]])labFurniture(x,y,20,36,'extinguisher');
 sandboxWallGridCount=-1;
 simulationNavBlockedCache.clear();simulationNavEdgeCache.clear();
 armoryPrimaryPickups.length=0;armorySidearmPickups.length=0;armoryMeleePickups.length=0;
 consumableItems.length=0;START_CELL_ARMOR.active=false;
 for(const desk of labProps.filter(prop=>prop.kind==='desk')){
  consumableItems.push({x:desk.x+55,y:desk.y+desk.h-7,kind:'food',used:false});
 }
 addFacilityRefreshments();
 const groups=[
  {room:0,kind:'guard',weapon:'smg',x:2640,y:1390,count:5},
  {room:0,kind:'soldier',weapon:'assaultRifle',x:3080,y:1720,count:7},
  {room:1,kind:'soldier',weapon:'assaultRifle',x:2580,y:2070,count:8},
  {room:1,kind:'riot',weapon:'pumpShotgun',x:3060,y:2450,count:7},
  {room:2,kind:'soldier',weapon:'assaultRifle',x:2640,y:2780,count:9},
  {room:2,kind:'riot',weapon:'smg',x:3150,y:3180,count:8}
 ];
 for(const {room,kind,weapon,x,y,count} of groups)for(let i=0;i<count;i++){
  const type=SIMULATION_ENEMY_TYPES.find(entry=>entry.id===kind);
  const actor=createSimulationEnemy(type,x+i*152,y,simulationEnemies.length,{
   primary1:weapon,primary2:'none',sidearm:'pistol9',melee:'none',
   bodyArmor:type.defaultBodyArmor,headArmor:type.defaultHeadArmor
  });
  actor.facilityRoom=room;
  actor.angle=actor.bodyAngle=actor.headAngle=actor.weaponAngle=actor.aimAngle=-Math.PI/2;
  actor.facilityHome={x:actor.x,y:actor.y};actor.facilityFacing=-Math.PI/2;
  simulationEnemies.push(actor);meleeDummies.push(actor);testSubjects.push(actor);
 }
 addFacilityChat(simulationEnemies.filter(a=>a.facilityRoom===0).slice(0,2),
  ['Did we log the last pallet?','The scanner froze again.','Write it down before you forget.']);
 addFacilityChat(simulationEnemies.filter(a=>a.facilityRoom===1).slice(0,2),
  ['How cold is it in there?','Cold enough that the display gave up.']);
 player.x=depotEntry.x;player.y=depotEntry.y;
 player.angle=player.bodyAngle=player.headAngle=player.weaponAngle=Math.PI/2;
 applyLaboratoryLoadout();
 camera.x=player.x-W/2;camera.y=player.y-H/2;
 labPopulation=simulationEnemies.length;
 prepareFacilityRoutines();
 buildLaboratoryChunks();buildLaboratoryVisibilityIndex();updateLaboratoryVisibility(0);rebuildCombatSpatialHash();
}
function resetObserverAwareness(){
 if(!diagnosticSettings.observerMode)return;
 for(let i=soundEvents.length-1;i>=0;i--)if(soundEvents[i].source===player||soundEvents[i].source==='player')soundEvents.splice(i,1);
 for(const a of simulationEnemies){
  // Keep genuine fights with companions intact; discard the observer's old trail.
  if(a.combatTarget&&a.combatTarget!==player&&a.combatTarget.hp>0)continue;
  Object.assign(a,{combatTarget:null,cachedSeesPlayer:false,visualMemory:0,alertMemory:0,heardTimer:0,
   revengeTargetRef:null,pendingIntel:null,facilityReadyTime:0,facilityRoutine:null,senseTimer:0,
   lastSeenX:undefined,lastSeenY:undefined,heardX:undefined,heardY:undefined});
 }
}
let facilityRoutineStations=[];
function prepareFacilityRoutines(){
 facilityRoutineStations=[];
 for(const p of labProps){
  if(!['bench','sample','desk','monitor','shelf','coffee','sink'].includes(p.kind))continue;
  const room=facilityRoomAt(p.x+p.w/2,p.y+p.h/2);
  for(const fraction of p.w>140?[.25,.75]:[.5])for(const side of [1,-1]){
   const x=p.x+p.w*fraction,y=side===1?p.y+p.h+25:p.y-25;
   if(!walls.some(w=>circleRectOverlap(x,y,18,w)))facilityRoutineStations.push({x,y,room,angle:side===1?-Math.PI/2:Math.PI/2,work:p.kind!=='coffee'});
  }
 }
 simulationEnemies.forEach((a,i)=>{
  a.facilityRoutineIndex=i;a.facilityRoutineWait=.4+(i%9)*.35;
  a.facilityWorkBlend=0;a.facilityWorkPhase=i;
 });
}
function updateFacilityRoutine(a,dt){
 const researcher=!!a.facilityHolsteredState;
 const calm=!a.cachedSeesPlayer&&!(a.visualMemory>0)&&!(a.alertMemory>0)&&!(a.heardTimer>0)&&
  !(a.hitFlash>0)&&!isCriticallyWoundedEnemy(a)&&!a.equipmentTransition;
 a.facilityWorkPhase=(a.facilityWorkPhase||0)+dt;
 if(!calm){a.facilityRoutine=null;a.facilityWorkBlend*=Math.exp(-dt*12);return false;}
 a.adsBlend*=Math.exp(-dt*8);a.sprintBlend*=Math.exp(-dt*8);
 a.facilityRoutineWait=Math.max(0,(a.facilityRoutineWait||0)-dt);
 const home=a.facilityHome||{x:a.x,y:a.y};
 const homeRoom=facilityRoomAt(home.x,home.y);
 // Gate sentries keep looking out at the approach; corridor guards walk their beat.
 if(!researcher&&a.facilityRoom!==2){
  const angle=(a.facilityFacing??-Math.PI/2)+Math.sin(a.facilityWorkPhase*.25)*.12;
  updateSimulationEnemyAimMotion(a,angle,simulationEnemyTurnRate(),dt);
  a.moveBlend*=Math.exp(-dt*8);return true;
 }
 let task=a.facilityRoutine;
 if(!task&&a.facilityRoutineWait<=0){
  const trip=(a.facilityRoutineTrip||0)+1;a.facilityRoutineTrip=trip;
  const corridor=activeFacilityMap==='lab'&&(!researcher||(a.facilityRoutineIndex%5===0&&trip%3===1));
  let candidates;
  if(corridor){
   candidates=[1950,2400,2850,3350].map(y=>({x:3300+(a.facilityRoutineIndex%2?40:-40),y,angle:Math.PI/2,work:false}));
  }else candidates=facilityRoutineStations.filter(p=>p.room===homeRoom);
  const free=candidates.filter(p=>!simulationEnemies.some(other=>other!==a&&other.hp>0&&
   ((other.facilityRoutine&&Math.hypot(other.facilityRoutine.x-p.x,other.facilityRoutine.y-p.y)<42)||Math.hypot(other.x-p.x,other.y-p.y)<35)));
  if(free.length){const point=free[(a.facilityRoutineIndex+trip*3)%free.length];task=a.facilityRoutine={...point,elapsed:0,stay:6+(a.facilityRoutineIndex%7)*1.5,travel:0};}
  else a.facilityRoutineWait=2+a.facilityRoutineIndex%3;
 }
 let moved=0,working=false;
 if(task){
  const distance=Math.hypot(task.x-a.x,task.y-a.y);
  if(distance>9){
   task.travel+=dt;
   const route=simulationNavigationDirection(a,task.x,task.y,dt),x=a.x,y=a.y;
   if(!route.waiting){
    const speed=researcher?35:40;
    moveSandboxDummy(a,route.x*Math.min(speed*dt,distance),route.y*Math.min(speed*dt,distance));
    updateSimulationEnemyAimMotion(a,Math.atan2(route.y,route.x),simulationEnemyTurnRate(),dt);
   }
   moved=Math.hypot(a.x-x,a.y-y);
   if(task.travel>45){a.facilityRoutine=null;a.facilityRoutineWait=3;}
  }else{
   task.elapsed+=dt;working=researcher&&task.work;
   updateSimulationEnemyAimMotion(a,task.angle,simulationEnemyTurnRate(),dt);
   if(task.elapsed>task.stay){a.facilityRoutine=null;a.facilityRoutineWait=2+(a.facilityRoutineIndex%4);}
  }
 }
 a.movePhase+=moved*.06;a.moveBlend+=(Number(moved>.001)-a.moveBlend)*Math.min(1,dt*8);
 a.facilityWorkBlend+=(Number(working)-a.facilityWorkBlend)*Math.min(1,dt*5);
 return true;
}
function facilityRoomAt(x,y){
 const rooms=activeFacilityMap==='depot'?depotRooms:labRooms;
 return rooms.find(r=>x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h);
}
function cancelFacilityWeaponPickup(a){
 if(a.facilityGunDrop?.facilityOwner===a)a.facilityGunDrop.facilityOwner=null;
 a.facilityGunDrop=null;a.facilityGunElapsed=0;
 if(a.magazinePickup?.facilityWeapon)a.magazinePickup={active:false,elapsed:0,magazine:null};
}
function updateFacilityResearcherEquipment(a,dt,sees){
 const holstered=a.facilityHolsteredState;
 if(!holstered||a.facilityCivilian)return false;
 const threateningSound=a.heardTimer>0&&!a.heardUncertain&&
  ['gunshot','plasma','explosion','shared'].includes(a.heardKind);
 const danger=sees||a.visualMemory>0||threateningSound||a.hitFlash>0;
 if(danger)a.facilityReadyTime=5;
 else a.facilityReadyTime=Math.max(0,(a.facilityReadyTime||0)-dt);

 if(a.equipmentTransition){
  if(a.equipmentTransition.facilityHolster&&!a.equipmentTransition.committed&&danger){
   // Reverse the player's draw blend at its current pose, without hiding the gun.
   a.weaponDrawElapsed=a.weaponDrawDuration*(1-.54*a.weaponDrawElapsed/(.46*a.weaponDrawDuration));
   Object.assign(a.equipmentTransition,{next:a.weaponState,committed:true,facilityHolster:false});
  }
  return true;
 }
 if(a.weaponState===holstered){
  if(a.facilityReadyTime>0){
   const gun=a.primarySlots.find(state=>companionHasSupply(a,state))||
    (companionHasSupply(a,a.storedSidearm)?a.storedSidearm:null)||
    a.primarySlots.find(Boolean)||a.storedSidearm;
   if(gun)beginCompanionEquipmentSwitch(a,gun);
  }
  if(a.facilityReadyTime<=0&&updateFacilityRoutine(a,dt))return true;
  a.facilityWorkBlend*=Math.exp(-dt*12);
  a.moveBlend*=Math.exp(-dt*8);
  a.sprintBlend*=Math.exp(-dt*8);
  a.adsBlend*=Math.exp(-dt*8);
  return true;
 }
 if(a.facilityReadyTime<=0&&!a.facilityGunDrop&&!a.magazinePickup?.active&&
  !a.meleeAttack&&!companionGunMeleeActive(a)&&beginCompanionEquipmentSwitch(a,holstered)){
  a.equipmentTransition.facilityHolster=true;
  return true;
 }
 return false;
}
function updateFacilitySurvival(a,dt,opponent,sees){
 if(!labActive||a.facilityRoom===undefined)return false;
 if(updateFacilityResearcherEquipment(a,dt,sees))return true;
 if(a.facilityArming){if(a.equipmentTransition)return true;a.facilityArming=false;}
 const civilian=!!a.facilityCivilian;
 const room=facilityRoomAt(a.x,a.y),distance=Math.hypot(a.x-opponent.x,a.y-opponent.y);
 const eligible=civilian||(!a.primarySlots.some(Boolean)&&!!a.storedSidearm);
 const unsafe=sees&&distance<110;
 let drop=a.facilityGunDrop;
 if(drop&&(!eligible||unsafe||drop.playerPickupPending||!enemyWeaponDrops.includes(drop)||facilityRoomAt(drop.x,drop.y)!==room||
  Math.hypot(drop.x-a.x,drop.y-a.y)>340||drop.facilityOwner!==a)){
  cancelFacilityWeaponPickup(a);drop=null;
 }
 a.facilitySeekTimer=(a.facilitySeekTimer||0)-dt;
 if(!drop&&eligible&&room&&!unsafe&&a.facilitySeekTimer<=0&&!a.weaponState.reloading&&!a.equipmentTransition){
  a.facilitySeekTimer=.65+Math.random()*.3;let nearest=300;
  for(const item of enemyWeaponDrops){
   const def=WEAPON_BY_ID[item.weaponId],state=item.weaponState;
   if(item.playerPickupPending||!def||!state||state.noEquipment||(!civilian&&ENEMY_SIDEARM_IDS.includes(item.weaponId)))continue;
   if(!companionHasSupply(a,state)||facilityRoomAt(item.x,item.y)!==room)continue;
   if(item.facilityOwner&&item.facilityOwner!==a&&item.facilityOwner.hp>0&&item.facilityUntil>lightingTime)continue;
   const d=Math.hypot(item.x-a.x,item.y-a.y);
   if(d<nearest&&!lineBlocked(a.x,a.y,item.x,item.y)){nearest=d;drop=item;}
  }
  if(drop){cancelSimulationEnemyMagazinePickup(a);a.facilityGunDrop=drop;drop.facilityOwner=a;a.facilityGunElapsed=0;a.facilityGunProgressAt=lightingTime;a.facilityGunBest=nearest;}
 }
 if(drop){
  drop.facilityUntil=lightingTime+1.5;
  const d=Math.hypot(drop.x-a.x,drop.y-a.y);
  if(d<a.facilityGunBest-3){a.facilityGunBest=d;a.facilityGunProgressAt=lightingTime;}
  if(lightingTime-a.facilityGunProgressAt>3){cancelFacilityWeaponPickup(a);a.facilitySeekTimer=2;return civilian;}
  const angle=Math.atan2(drop.y-a.y,drop.x-a.x);
  updateSimulationEnemyAimMotion(a,angle,simulationEnemyTurnRate(),dt);
  if(d>25){
   const beforeX=a.x,beforeY=a.y,route=simulationNavigationDirection(a,drop.x,drop.y,dt);
   if(!route.waiting)moveSandboxDummy(a,route.x*85*dt,route.y*85*dt);
   const moved=Math.hypot(a.x-beforeX,a.y-beforeY);a.movePhase+=moved*.06;a.moveBlend+=(Number(moved>.001)-a.moveBlend)*Math.min(1,dt*10);a.sprintBlend+=(.7-a.sprintBlend)*Math.min(1,dt*8);
  }else{
   a.moveBlend*=Math.exp(-dt*12);a.sprintBlend*=Math.exp(-dt*12);a.facilityGunElapsed+=dt;
   a.magazinePickup={active:true,facilityWeapon:true,elapsed:a.facilityGunElapsed,magazine:{x:drop.x,y:drop.y,magazine:drop.weaponState.magazine},rounds:0,collected:false};
   if(a.facilityGunElapsed>=.65){
    const state=drop.weaponState,id=drop.weaponId;
    // Move the actual weapon state, preserving its chamber, magazine and heat.
    if(beginCompanionEquipmentSwitch(a,state,false)){
     if(ENEMY_SIDEARM_IDS.includes(id)){a.storedSidearm=state;a.loadout.sidearm=id;}
     else{a.primarySlots[0]=state;a.loadout.primary1=id;}
     a.weaponStates[id]=state;enemyWeaponDrops.splice(enemyWeaponDrops.indexOf(drop),1);
     a.facilityCivilian=false;a.enemyType={...a.enemyType,passiveFollower:false};a.emptyPistol=false;
     cancelFacilityWeaponPickup(a);a.facilityArming=true;
    }
   }
  }
  return true;
 }
 if(!civilian)return updateFacilityRoutine(a,dt);
 a.armed=false;a.unarmed=true;a.meleeAttack=null;a.aiGunMeleeBusy=false;a.adsBlend=0;
 const alerted=sees||a.visualMemory>0||a.heardTimer>0||a.alertMemory>0;
 if(!alerted){a.moveBlend*=Math.exp(-dt*8);a.sprintBlend*=Math.exp(-dt*8);return true;}
 const tx=sees?opponent.x:(Number.isFinite(a.lastSeenX)?a.lastSeenX:a.heardX);
 const ty=sees?opponent.y:(Number.isFinite(a.lastSeenY)?a.lastSeenY:a.heardY);
 if(!Number.isFinite(tx)||!Number.isFinite(ty))return true;
 a.facilityFleeTimer=(a.facilityFleeTimer||0)-dt;
 if(!a.facilityFleeGoal||a.facilityFleeTimer<=0){
  a.facilityFleeTimer=.8+Math.random()*.3;
  let best=-Infinity,goal=null;
  // Pick a safe destination; shared navigation handles furniture and doorways.
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6,px=a.x+Math.cos(angle)*240,py=a.y+Math.sin(angle)*240;
   if(!facilityRoomAt(px,py)&&!labConnectors.some(v=>px>v.x&&px<v.x+v.w&&py>v.y&&py<v.y+v.h))continue;
   if(walls.some(w=>circleRectOverlap(px,py,18,w)))continue;
   const score=Math.hypot(px-tx,py-ty)+(lineBlocked(tx,ty,px,py)?110:0);
   if(score>best){best=score;goal={x:px,y:py};}
  }
  a.facilityFleeGoal=goal;
 }
 const goal=a.facilityFleeGoal,bx=a.x,by=a.y;
 if(goal&&Math.hypot(goal.x-a.x,goal.y-a.y)>15){
  const route=simulationNavigationDirection(a,goal.x,goal.y,dt);
  if(!route.waiting){moveSandboxDummy(a,route.x*95*dt,route.y*95*dt);updateSimulationEnemyAimMotion(a,Math.atan2(route.y,route.x),simulationEnemyTurnRate(),dt);}
 }
 const moved=Math.hypot(a.x-bx,a.y-by);a.movePhase+=moved*.06;
 a.moveBlend+=(Number(moved>.001)-a.moveBlend)*Math.min(1,dt*10);a.sprintBlend+=(Number(moved>.001)-a.sprintBlend)*Math.min(1,dt*8);
 return true;
}
function paintLaboratory(c){
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const label=(text,x,y,size=11,color='#bdc9be')=>{c.font='bold '+size+'px monospace';c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y);};
 box(2050,530,2750,3500,'#202b2a');box(2990,610,620,1140,'#3c403e');
 for(let y=630;y<1740;y+=90){box(3297,y,6,42,'#a79e72');box(2990,y,14,40,'#66736b');box(3596,y,14,40,'#66736b');}
 for(const x of [2370,3840]){
  box(x,1020,440,480,'#303b39');
  for(let y=1040;y<1490;y+=100){box(x+15,y,410,3,'#7b7c60');label('SERVICE / KEEP CLEAR',x+220,y+20,10,'#8f9d89');}
 }
 for(let x=2300;x<4580;x+=36){box(x,1640,2,50,'#3d4e44');box(x+8,1662,7,2,'#59614d');}
 for(const x of [2960,3620])for(let y=650;y<1600;y+=220){box(x,y,10,32,'#62746e');box(x+2,y+2,6,10,'#d0d1b1');}
 // Paired walkways, concrete expansion joints, drains and inspection hatch.
 for(const x of [2910,3625]){
  box(x,610,65,1060,'#58645c');
  for(let y=620;y<1660;y+=55)box(x,y,65,2,'#36463e');
  for(let y=750;y<1600;y+=190)for(let i=0;i<9;i++)box(x+9+i*5,y,2,24,'#24352f');
 }
 box(3070,1250,56,56,'#70776a');box(3075,1255,46,46,'#39483f');
 for(let i=0;i<6;i++)box(3081+i*6,1261,2,34,'#637466');
 for(const x of [2420,3920]){box(x,1540,180,4,'#515e51');box(x+176,1375,4,169,'#515e51');}
 box(3150,1690,300,35,'#202b2c');label('RESEARCH / B3',3300,1714,18,'#ddcea0');
 label('AUTHORIZED PERSONNEL ONLY',3300,1370,14);label('SECURITY CHECKPOINT',3300,1570,14);label('ENTRY / VISITORS KEEP LEFT',3300,1120,14);
 for(const r of labRooms){
  box(r.x,r.y,r.w,r.h,r.tone);
  for(let y=r.y+16;y<r.y+r.h;y+=40)for(let x=r.x+16;x<r.x+r.w;x+=40){
   box(x,y,38,38,((x+y)%120)?r.tone:'#414b47');box(x,y,38,1,'#4a5550');box(x,y,1,38,'#293331');
  }
  if(r.kind==='hall'){
   box(r.x+32,r.y,3,r.h,'#8b9271');box(r.x+r.w-35,r.y,3,r.h,'#8b9271');
   for(let y=r.y+140;y<r.y+r.h;y+=240){label('▼',3300,y,18,'#bec8a2');box(3235,y+25,130,3,'#74836f');}
  }else{
   label(r.name,r.x+r.w/2,r.y+150,15);
   const left=r.x<3200,dx=left?r.x+r.w-18:r.x;
   const passage=labPassageWidth(r.kind),half=passage/2;
   box(dx-8,r.door-half,32,passage,'#53605a');
   for(let offset=7;offset<passage-5;offset+=18)box(dx-5,r.door-half+offset,26,5,'#a89c66');
   box(dx-3,r.door-half-8,22,8,'#8ca99c');box(dx-3,r.door+half,22,8,'#8ca99c');
   box(left?dx-15:dx+22,r.door-half-23,8,12,'#1c292b');box(left?dx-13:dx+24,r.door-half-21,4,4,'#7ebfa2');
   // Wall conduit, floor drains and emergency signage.
   box(r.x+24,r.y+22,r.w-48,3,'#83968b');box(r.x+24,r.y+r.h-28,r.w-48,2,'#1f2b2b');
   // Recessed light strips and ventilation grilles stay on the wall edge.
   for(let x=r.x+65;x<r.x+r.w-40;x+=180){box(x-5,r.y+16,72,9,'#263735');box(x,r.y+18,62,4,'#cbd5b8');}
   for(let i=0;i<7;i++)box(r.x+r.w-63+i*5,r.y+r.h-58,2,12,'#788c80');
   if(r.kind==='labA'||r.kind==='labB'){
    box(r.x+35,r.y+235,55,36,'#b0a46f');box(r.x+39,r.y+239,47,28,'#3a4841');
    label(r.kind==='labA'?'BIO / 02':'COLD / 04',r.x+62,r.y+251,8,'#d7c38b');label('PPE REQUIRED',r.x+62,r.y+263,7,'#d7c38b');
    box(r.x+r.w-88,r.y+r.h-58,26,26,'#738a7c');box(r.x+r.w-85,r.y+r.h-55,20,4,'#293d39');
   }else if(r.kind==='reception'){
    box(r.x+330,r.y+260,95,38,'#7e8c79');box(r.x+335,r.y+265,85,28,'#2a3938');
    label('VISITOR CHECK-IN',r.x+377,r.y+277,8);label('BADGE REQUIRED',r.x+377,r.y+289,8);
   }
   for(let i=0;i<8;i++)box(r.x+25+i*5,r.y+r.h-45,2,12,'#172522');
   // Small service labels and notice boards, away from the walking lanes.
   box(r.x+r.w-100,r.y+30,62,43,'#736e54');box(r.x+r.w-96,r.y+34,54,35,'#2b3833');
   for(let i=0;i<3;i++){box(r.x+r.w-91+i*16,r.y+39,12,22,'#c1c1a4');box(r.x+r.w-89+i*16,r.y+44,8,2,'#727e6d');}
   for(let i=0;i<5;i++){const xx=r.x+80+(i*137)%(r.w-130),yy=r.y+r.h-70-(i%2)*8;box(xx,yy,18+i*3,2,'#526055');}
   label('EXIT →',r.x+r.w-65,r.y+r.h-38,10,'#9bbf9e');
  }
 }
 for(const v of labConnectors){
  box(v.x,v.y,v.w,v.h,'#44534e');
  for(let x=v.x+20;x<v.x+v.w;x+=40)box(x,v.y,1,v.h,'#63736a');
  for(let y=v.y+20;y<v.y+v.h;y+=40)box(v.x,y,v.w,1,'#35453f');
  box(v.x+12,v.y+12,v.w-24,4,'#b7b586');box(v.x+12,v.y+v.h-16,v.w-24,4,'#b7b586');
  label(v.room.startsWith('lab')?'AIRLOCK / PPE':'ACCESS LOBBY',v.x+v.w/2,v.y+v.h/2,11,'#d2d8bf');
  for(const x of [v.x+10,v.x+v.w-18])for(let offset=15;offset<v.h-10;offset+=18)box(x,v.y+offset,8,5,'#a99e70');
 }
 // Exterior gaps between connectors are landscaped service courts.
 for(const x of [2840,3510])for(let y=1800;y<3750;y+=130){
  if(labConnectors.some(v=>x>=v.x&&x<v.x+v.w&&y>v.y-45&&y<v.y+v.h+45))continue;
  box(x,y,245,64,'#2d3d34');box(x+10,y+10,225,44,'#405444');
  for(let i=0;i<17;i++)box(x+17+i*12,y+18+(i%3)*7,7,17,'#526449');
  box(x+7,y+70,231,3,'#4f5e52');
 }
 paintFacilityFloorDetails(c,labRooms);
 for(const w of walls)if(!w.furniture){
  box(w.x+4,w.y+6,w.w,w.h,'#101b1c');box(w.x,w.y,w.w,w.h,w.visionTransparent?'#477579':'#677873');
  box(w.x,w.y,w.w,3,w.visionTransparent?'#a7c8c3':'#9ba99c');
  if(w.visionTransparent)box(w.x+5,w.y+5,2,w.h-10,'#a9cbca');
 }
 paintFacilityProps(c);
 box(3160,3760,280,18,'#6b886e');label('REAR EXIT',3300,3890,15);
}
function paintFacilityProps(c){
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const label=(text,x,y,size=11,color='#bdc9be')=>{c.font='bold '+size+'px monospace';c.textAlign='center';c.fillStyle=color;c.fillText(text,x,y);};
 for(const p of labProps){
  const {x,y,w,h,kind:k}=p;
  box(x+5,y+6,w,h,'#142020');box(x,y,w,h,'#71827b');box(x+3,y+3,w-6,h-6,'#354441');
  if(['desk','bench','sample','monitor','coffee','sink'].includes(k))box(x+4,y+4,w-8,h-11,'#9ba99a');
  if(k==='desk'){
   box(x+12,y+9,24,29,'#d4d4b9');box(x+15,y+13,15,2,'#667268');box(x+15,y+19,12,2,'#667268');
   box(x+w-47,y+10,24,18,'#283b3b');box(x+w-44,y+13,18,10,'#648d82');box(x+w-47,y+32,25,8,'#475854');
   box(x+w/2,y+14,11,11,'#ddd5ba');box(x+w/2+3,y+17,5,5,'#544839');
  }else if(k==='bench'||k==='sample'){
   box(x+14,y+13,28,26,'#3d5353');box(x+20,y+9,9,15,'#c1cbc2');box(x+26,y+7,12,5,'#243b3b');
   box(x+60,y+12,26,22,'#c5c8ae');box(x+65,y+16,17,2,'#65786c');
   for(let i=0;i<5;i++){box(x+103+i*10,y+13,6,19,k==='sample'?'#809cae':'#9bba8a');box(x+104+i*10,y+10,4,4,'#e2d9bb');}
   box(x+96,y+32,60,4,'#506965');
   box(x+51,y+37,25,7,'#657c70');box(x+55,y+39,17,2,'#bed0b6');
   if((y|0)%3){box(x+84,y+7,10,10,'#b3ae8b');box(x+87,y+10,4,4,'#423f32');}
  }else if(k==='monitor')for(let xx=x+12;xx<x+w-30;xx+=62){
   box(xx,y+8,44,27,'#1a292c');box(xx+3,y+11,38,19,'#254b47');box(xx+7,y+16,24,2,'#83b49a');box(xx+7,y+22,12,2,'#6c978c');box(xx+8,y+38,30,7,'#455954');
  }else if(k==='shelf')for(let i=0;i<11;i++){
   box(x+7+i*9,y+7,6,33,['#aa9c74','#788f87','#a18479','#b2b5a0'][i%4]);box(x+8+i*9,y+16,4,5,'#d1ccb0');
  }else if(k==='sofa'){for(let i=0;i<3;i++)box(x+9+i*47,y+10,43,h-17,'#71745b');box(x+3,y+3,w-6,7,'#858974');}
  else if(k==='chair'||k==='stool'){box(x+4,y+5,w-8,h-12,'#65766c');box(x+3,y+h-9,w-6,6,'#253735');}
  else if(k==='sink'){box(x+12,y+8,53,h-17,'#415855');box(x+17,y+12,42,h-26,'#758e89');box(x+37,y+4,5,18,'#d3d5c3');box(x+w-20,y+11,9,20,'#abc4ac');}
  else if(k==='coffee'){box(x+9,y+8,25,30,'#263838');box(x+13,y+13,17,9,'#655645');box(x+38,y+29,9,10,'#e3d7bb');}
  else if(k==='server'||k==='cabinet'||k==='freezer'||k==='incubator'||k==='generator'){
   for(let yy=y+8;yy<y+h-8;yy+=16){box(x+7,yy,w-14,10,'#263937');box(x+11,yy+3,w-32,2,'#5b716a');box(x+w-16,yy+3,4,4,k==='server'?'#86b798':'#bdbba2');}
   if(k==='incubator'||k==='freezer')label(k==='freezer'?'-20 C':'37 C',x+w/2,y+h/2+3,10,'#a6d9c4');
  }else if(k==='cylinder'){box(x+6,y+7,w-12,h-14,'#87a19a');box(x+10,y+3,9,7,'#c5b98c');box(x+6,y+22,w-12,9,'#b59c62');}
  else if(k==='plant'){box(x+8,y+8,w-16,h-16,'#758467');box(x+3,y+14,w-6,7,'#587a62');box(x+14,y+3,7,h-6,'#55785d');}
  else if(k==='extinguisher'){box(x+4,y+5,w-8,h-10,'#a16450');box(x+6,y+14,w-12,7,'#d6d1b8');}
  else if(k==='bollard'){box(x+3,y+3,w-6,h-6,'#a6a17b');for(let yy=y+10;yy<y+h;yy+=18)box(x+3,yy,w-6,5,'#394642');}
  else if(k==='centrifuge'||k==='autoclave'){
   box(x+8,y+8,w-16,h-16,'#a6b5a3');box(x+14,y+13,w-28,h-29,'#314c48');
   box(x+22,y+17,w-44,h-37,'#708c7f');box(x+13,y+h-13,18,4,'#355949');box(x+w-19,y+h-13,5,4,'#baaa70');
   label(k==='centrifuge'?'RPM':'STERILE',x+w/2,y+h+11,8,'#a7bca9');
  }else if(k==='bin'){box(x+3,y+4,w-6,6,'#8d9b87');box(x+7,y+15,w-14,8,'#bbc0a3');}
  else if(k==='crate'||k==='cart'){
   box(x+10,y+9,w-20,h-18,'#8f8e71');
   for(let xx=x+18;xx<x+w-12;xx+=29)box(xx,y+9,2,h-18,'#656953');
   for(const xx of [x+6,x+w-11]){box(xx,y+3,5,h-6,'#3a4943');box(xx+1,y+8,2,3,'#b3b89c');}
   box(x+w*.55,y+13,30,19,'#d3c6a2');box(x+w*.55+4,y+17,21,2,'#555e52');
   for(let i=0;i<9;i++)box(x+w*.55+4+i*2,y+22,1,6,'#555e52');
  }
 }
}
// Static markings and small props are baked once, not updated as particle objects.
function paintFacilityFloorDetails(c,rooms){
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const text=(s,x,y,color='#a8b4a9',size=12)=>{c.fillStyle=color;c.textAlign='left';c.font='bold '+size+'px monospace';c.fillText(s,x,y);};
 const depot=activeFacilityMap==='depot';
 for(const [i,r] of rooms.entries()){
  if(r.kind==='hall')continue;
  const accent=depot?['#ad9b66','#7ba7ad','#a58c68'][i]:r.kind==='labB'?'#789da9':r.kind==='labA'?'#89a989':'#a99d7d';
  // A colored service band, inset drainage, fasteners and small wear marks.
  box(r.x+21,r.y+25,r.w-42,5,accent);
  for(let x=r.x+40;x<r.x+r.w-40;x+=180){box(x,r.y+38,3,3,'#859187');box(x,r.y+r.h-25,3,3,'#859187');}
  for(let j=0;j<18;j++){
   const x=r.x+45+(j*173+i*59)%(r.w-100),y=r.y+165+(j*97)%(r.h-220);
   box(x,y,7+j%4*3,1,'#4c5550');box(x+5,y+4,8,1,'#2b3533');
  }
  box(r.x+30,r.y+r.h-58,82,18,'#202e2c');
  for(let j=0;j<12;j++)box(r.x+34+j*6,r.y+r.h-55,2,12,'#63756b');
  text(depot?['INBOUND / INSPECTION','TEMPERATURE CONTROLLED','OUTBOUND / MANIFEST'][i]:r.kind.startsWith('lab')?'CONTROLLED LAB / KEEP CLEAN':r.kind==='records'?'ARCHIVE / RETURN FILES':r.kind==='security'?'CONTROL / RESTRICTED':'VISITOR SERVICES',r.x+34,r.y+112,accent);
  if(!depot){
   if(r.kind==='reception'){
    box(r.x+70,r.y+286,200,102,'#424e48');
    for(let yy=r.y+292;yy<r.y+382;yy+=7)box(r.x+76,yy,188,2,'#566057');
    text('WAITING AREA',r.x+82,r.y+410,'#9eaa95');
   }else if(r.kind==='records'){
    for(const [n,xx] of [r.x+220,r.x+450].entries()){
     box(xx,r.y+160,2,r.h-290,'#6c7260');text('AISLE '+(n+1),xx-30,r.y+r.h-100,'#a6a58a');
    }
   }else if(r.kind==='security'){
    box(r.x+30,r.y+35,r.w-60,62,'#273735');
    for(let xx=r.x+35;xx<r.x+r.w-40;xx+=12)box(xx,r.y+40,3,52,'#364943');
   }else if(r.kind.startsWith('lab')){
    text(r.kind==='labA'?'SPECIMEN ANALYSIS':'CRYOGENIC RESEARCH',r.x+r.w-330,r.y+155,accent,14);
    for(let j=0;j<3;j++){
     const yy=r.y+280+j*265;
     box(r.x+170,yy,r.w-280,2,'#60796d');
     text('STATION 0'+(j+1),r.x+180,yy-9,'#8faba0',10);
    }
   }
  }
 }
 for(const [i,p] of labProps.entries()){
  if(['crate','freezer','generator','incubator'].includes(p.kind)){
   // A painted footprint clarifies the object's solid boundary and aisle clearance.
   box(p.x-7,p.y-7,p.w+14,2,'#8b8864');box(p.x-7,p.y+p.h+5,p.w+14,2,'#8b8864');
   box(p.x-7,p.y-7,2,p.h+14,'#8b8864');box(p.x+p.w+5,p.y-7,2,p.h+14,'#8b8864');
   text((p.kind==='crate'?'LOT ':p.kind==='freezer'?'COLD ':'UNIT ')+String(i+1).padStart(2,'0'),p.x+4,p.y+p.h+21,'#9ca98f',10);
  }
  if(['desk','monitor','bench','sample'].includes(p.kind)){
   // Floor sockets and short cable runs terminate under the furniture.
   box(p.x+p.w-16,p.y+p.h,3,14,'#202c2b');box(p.x+p.w-21,p.y+p.h+12,13,8,'#5c6c60');
  }
 }
}
function buildLaboratoryChunks(){
 labChunks=[];
 for(let y=512;y<4096;y+=512)for(let x=2048;x<5120;x+=512){
  const tile=document.createElement('canvas');tile.width=tile.height=512;
  const c=tile.getContext('2d');c.imageSmoothingEnabled=false;c.translate(-x,-y);
  if(activeFacilityMap==='depot')paintContainmentDepot(c);else paintLaboratory(c);
  labChunks.push({x,y,image:tile});
 }
}
function paintContainmentDepot(c){
 const box=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
 const label=(line,x,y)=>{c.font='bold 17px monospace';c.textAlign='center';c.fillStyle='#cabd91';c.fillText(line,x,y);};
 box(2240,810,2320,2830,'#22282a');
 for(const room of depotRooms){
  box(room.x,room.y,room.w,room.h,room.tone);
  for(let x=room.x+80;x<room.x+room.w-50;x+=98)box(x,room.y+53,55,4,'#9d8d58');
  for(let y=room.y+125;y<room.y+room.h-35;y+=72)box(room.x+24,y,room.w-48,1,'#242c2c');
  label(room.name,room.x+room.w/2,room.y+104);
 }
 // Outdoor receiving apron with parking bays and a pedestrian approach.
 box(3070,840,460,400,'#3b4240');
 for(let y=850;y<1230;y+=70)box(3297,y,6,32,'#b1a474');
 for(const x of [2500,3740]){
  for(let y=900;y<1200;y+=95){box(x,y,480,3,'#73765f');box(x,y,3,72,'#73765f');}
 }
 // Marked transport lanes connect the staggered doors, never painting fake cover.
 for(const [y,door] of [[1240,3300],[1900,2860],[2620,3880],[3382,3980]]){
  box(door-105,y-7,210,32,'#67756a');
  for(let x=door-99;x<door+100;x+=22)box(x,y+2,10,8,'#c0af73');
  box(door-88,y+38,176,3,'#92946c');
 }
 for(const [i,r] of depotRooms.entries()){
  for(const x of [2825,3435,4045]){
   for(let y=r.y+150;y<r.y+r.h-100;y+=45)box(x,y,3,20,i===1?'#648e95':'#888468');
  }
  for(let x=r.x+80;x<r.x+r.w-80;x+=240){
   box(x,r.y+20,100,10,'#1e2e2c');box(x+5,r.y+22,90,4,i===1?'#b4d3d4':'#d1cba9');
  }
  // Room-specific floor graphics: weigh-in, refrigeration and dispatch staging.
  const gx=i===1?4110:2940,gy=r.y+r.h-125;
  box(gx,gy,130,60,i===1?'#40565c':'#51564b');
  for(let n=0;n<6;n++)box(gx+8+n*20,gy+7,3,46,'#6c7b70');
  label(i===0?'WEIGH / SCAN':i===1?'DEFROST DRAIN':'PALLET CHECK',gx+65,gy-12);
 }
 paintFacilityFloorDetails(c,depotRooms);
 paintFacilityProps(c);
 for(const w of walls)if(!w.furniture){
  box(w.x,w.y,w.w,w.h,'#525a57');box(w.x,w.y,w.w,3,'#858b80');
 }
 label('B4 / CONTAINMENT DEPOT',depotEntry.x,1120);
 label('EXIT',depotExit.x,depotExit.y+54);
}
function drawLaboratoryFloor(){
 ctx.fillStyle='#202b2a';ctx.fillRect(0,0,W,H);
 for(const t of labChunks){const p=worldToScreen(t.x,t.y);if(p.x>W||p.y>H||p.x+512<0||p.y+512<0)continue;ctx.drawImage(t.image,p.x,p.y);}
 // Ground decal chunks are drawn by the existing drawWeaponDebris layer.
}
function buildLaboratoryVisibilityIndex(){
 labShadowGrid.clear();labShadowCorners.length=0;labShadowWallCount=walls.length;
 labShadowX=labShadowY=NaN;labShadowStats.opaqueWalls=0;
 const cornerKeys=new Set();
 for(const wall of walls){
  if(wall.visionTransparent)continue;
  const entry={wall,stamp:0};labShadowStats.opaqueWalls++;
  for(let cy=Math.floor(wall.y/LAB_SHADOW_CELL);cy<=Math.floor((wall.y+wall.h)/LAB_SHADOW_CELL);cy++)
   for(let cx=Math.floor(wall.x/LAB_SHADOW_CELL);cx<=Math.floor((wall.x+wall.w)/LAB_SHADOW_CELL);cx++){
    const key=cx+','+cy;let cell=labShadowGrid.get(key);
    if(!cell){cell=[];labShadowGrid.set(key,cell);}cell.push(entry);
   }
  for(const x of [wall.x,wall.x+wall.w])for(const y of [wall.y,wall.y+wall.h]){
   const key=x+','+y;if(cornerKeys.has(key))continue;cornerKeys.add(key);labShadowCorners.push({x,y});
  }
 }
}
function castLaboratoryShadowRay(ox,oy,ux,uy,reach=LAB_SHADOW_REACH){
 const serial=++labShadowRaySerial;labShadowStats.rays++;
 let cx=Math.floor(ox/LAB_SHADOW_CELL),cy=Math.floor(oy/LAB_SHADOW_CELL),distance=reach;
 const sx=ux<0?-1:1,sy=uy<0?-1:1;
 const dx=Math.abs(ux)<1e-12?Infinity:LAB_SHADOW_CELL/Math.abs(ux);
 const dy=Math.abs(uy)<1e-12?Infinity:LAB_SHADOW_CELL/Math.abs(uy);
 let tx=dx===Infinity?Infinity:((cx+(sx>0?1:0))*LAB_SHADOW_CELL-ox)/ux;
 let ty=dy===Infinity?Infinity:((cy+(sy>0?1:0))*LAB_SHADOW_CELL-oy)/uy;
 // Traverse cells in ray order, stopping as soon as the nearest hit is reached.
 for(let entered=0;entered<=distance;){
  const cell=labShadowGrid.get(cx+','+cy);
  if(cell)for(const entry of cell){
   if(entry.stamp===serial)continue;entry.stamp=serial;labShadowStats.wallTests++;
   distance=Math.min(distance,rayRectDistance(ox,oy,ux,uy,entry.wall,distance));
  }
  if(Math.min(tx,ty)>distance)break;
  if(tx<ty){entered=tx;tx+=dx;cx+=sx;}else{entered=ty;ty+=dy;cy+=sy;}
 }
 return distance;
}
function updateLaboratoryVisibility(_dt){
 if(labShadowWallCount!==walls.length)buildLaboratoryVisibilityIndex();
 // Static walls + stationary observer need no retracing, even when the camera pans.
 if(player.x===labShadowX&&player.y===labShadowY)return;
 labShadowX=player.x;labShadowY=player.y;labShadowStats.updates++;
 labShadowStats.rays=0;labShadowStats.wallTests=0;labShadowAngles.length=0;
 const tau=Math.PI*2;
 for(let i=0;i<96;i++)labShadowAngles.push(i*tau/96);
 // Rays on both sides of each corner prevent door edges stepping between coarse rays.
 for(const p of labShadowCorners){
  const x=p.x-player.x,y=p.y-player.y;if(x*x+y*y>LAB_SHADOW_REACH*LAB_SHADOW_REACH)continue;
  const angle=Math.atan2(y,x);
  for(const offset of [-.00001,0,.00001])labShadowAngles.push((angle+offset+tau)%tau);
 }
 labShadowAngles.sort((a,b)=>a-b);
 let count=0,previous=-1;
 for(const angle of labShadowAngles){
  if(angle-previous<1e-9)continue;previous=angle;
  const ux=Math.cos(angle),uy=Math.sin(angle);
  const distance=castLaboratoryShadowRay(player.x,player.y,ux,uy);
  const p=labVisibility[count]||(labVisibility[count]={x:0,y:0});count++;
  p.x=player.x+ux*distance;p.y=player.y+uy*distance;
 }
 labVisibility.length=count;
}
function drawLaboratoryOcclusion(){
 if(!labActive||labVisibility.length<3)return;
 ctx.save();ctx.beginPath();ctx.rect(0,0,W,H);
 for(let i=0;i<labVisibility.length;i++){const p=worldToScreen(labVisibility[i].x,labVisibility[i].y);if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);}
 ctx.closePath();ctx.fillStyle='rgba(3,9,11,.94)';ctx.fill('evenodd');ctx.restore();
}
const facilityBaseUpdate=update,facilityBaseRender=render,facilityBaseFloor=drawMeleeSandboxFloor;
const facilityBaseLighting=drawTestRoomLightingOverlay;
drawTestRoomLightingOverlay=function(){
 if(labActive)drawLaboratoryOcclusion();else facilityBaseLighting();
 for(const a of simulationEnemies)drawActorSpeechCaption(a,false);
 for(const a of squadAllies)drawActorSpeechCaption(a,true);
};
drawMeleeSandboxFloor=function(){if(labActive)drawLaboratoryFloor();else facilityBaseFloor();};
function addFacilityChat(actors,lines){
 if(actors.length!==2||actors.some(a=>!a))return;
 labChats.push({actors,lines,step:0,next:.45+Math.random()*.65});
}
function updateFacilityChatter(dt){
 for(const chat of labChats){
  if(chat.step>=chat.lines.length)continue;
  if(chat.actors.some(a=>a.hp<=0)){chat.step=chat.lines.length;continue;}
  const busy=chat.actors.some(a=>a.cachedSeesPlayer||a.visualMemory>0||
   a.equipmentTransition||(a.disabledUntil||0)>lightingTime||isCriticallyWoundedEnemy(a)||
   (a.heardTimer>0&&['gunshot','plasma','explosion','shared'].includes(a.heardKind)));
  const inEarshotAndHidden=chat.actors.every(a=>{
   if(Math.hypot(a.x-player.x,a.y-player.y)>500)return false;
   const point=worldToViewportScreen(a.x,a.y);
   return !insideCombatViewport(point.x,point.y)||!subjectIsVisible(a);
  });
  if(busy||!inEarshotAndHidden){
   if(chat.step>0)chat.step=chat.lines.length;
   continue;
  }
  chat.next-=dt;
  const speaker=chat.actors[chat.step%chat.actors.length];
  const now=performance.now();
  if(chat.next>0||now<globalVoiceReadyAt||speaker.voiceCooldown>0||activeSamVoices.size>0)continue;
  if(!playSamCombatVoice(chat.lines[chat.step],speaker)){chat.next=1;continue;}
  chat.step++;
  chat.next=2.6+Math.random()*.7;
  speaker.voiceCooldown=2.5;
  globalVoiceReadyAt=now+2200;
 }
}
update=function(dt){
 facilityBaseUpdate(dt);if(!gameStarted||gamePaused||player.hp<=0)return;
 updateFacilityVoices(dt);if(!labActive)return;
 labElapsed+=dt;updateLaboratoryVisibility(dt);
 for(let i=enemyWeaponDrops.length-1;i>=0;i--)if(!WEAPON_BY_ID[enemyWeaponDrops[i].weaponId])enemyWeaponDrops.splice(i,1);
 labComplete=labPopulation>0&&simulationEnemies.length===labPopulation&&simulationEnemies.every(a=>a.hp<=0);
 updateFacilityChatter(dt);
 const atExit=activeFacilityMap==='depot'
  ?Math.hypot(player.x-depotExit.x,player.y-depotExit.y)<85
  :player.y>3820&&player.x>3135&&player.x<3465;
 if(labComplete&&!labFinished&&atExit){
  labFinished=true;setGamePaused(true);
  const map=facilityMaps[activeFacilityMap];
  document.getElementById('pauseTitle').textContent=uiLanguage==='ko'?map.ko+' 완료':map.en+' cleared';
 }
};
const facilityBaseHud=drawVerticalSideHud;
drawVerticalSideHud=function(){
 facilityBaseHud();if(!labActive||inventory.open||playerDeath.active)return;
 ctx.save();ctx.setTransform(RENDER_SCALE,0,0,RENDER_SCALE,0,0);
 const width=Math.min(360,GAME_VIEW_SIZE-28),x=W/2-width/2;
 ctx.fillStyle='rgba(8,17,18,.88)';ctx.fillRect(x,12,width,43);ctx.fillStyle='#dce4cc';ctx.font='bold 12px monospace';ctx.textAlign='center';
 const title=activeFacilityMap==='depot'?'B4 / CONTAINMENT DEPOT':'B3 / RESEARCH FACILITY';
 ctx.fillText(title+'   '+simulationEnemies.filter(a=>a.hp>0).length+' / '+labPopulation,W/2,29);
 ctx.font='11px monospace';ctx.fillStyle='#a7baad';ctx.fillText(labComplete?'SECURED / PROCEED TO REAR EXIT':'ENTER / CLEAR THE FACILITY',W/2,46);ctx.restore();
};
const facilityWeaponName=localizedWeaponName;
localizedWeaponName=function(id){return !id||id==='none'?(uiLanguage==='ko'?'비어 있음':'EMPTY'):facilityWeaponName(id);};
const facilityBaseLabel=drawOneMeleeDummyLabel;
drawOneMeleeDummyLabel=function(actor,label){if(labActive&&!subjectIsVisible(actor))return;facilityBaseLabel(actor,label);};
const facilityBaseLanguage=setLanguage;
function refreshFacilityMapMenu(){
 const ko=uiLanguage==='ko';
 for(const [id,map] of Object.entries(facilityMaps))facilityMapOptions[id].textContent=ko?map.ko:map.en;
 facilityMapLabel.textContent=ko?'맵 선택':'MAP';
 const map=facilityMaps[selectedFacilityMap];
 facilityMapDetail.textContent=ko?map.detailKo:map.detailEn;
 labPrepTitle.textContent=ko?'출격 준비':'MISSION PREPARATION';
 labPrepBack.textContent=ko?'돌아가기':'BACK';
 if(labMode){
  startButton.textContent=ko?'선택한 맵 진입':'ENTER SELECTED MAP';
  document.getElementById('menuSubtitle').textContent='ROOM CLEARING';
 }
}
setLanguage=function(language){
 facilityBaseLanguage(language);labButton.textContent=uiLanguage==='ko'?'룸 클리어링 · 맵 선택':'ROOM CLEARING / MAP SELECT';
 refreshFacilityMapMenu();
};
const facilityBaseBegin=beginInsertionMission,facilityBaseRespawn=respawnPlayer;
beginInsertionMission=function(){labPreparation.hidden=true;if(labMode){setupLaboratory();systemInspector.style.display='none';}else{if(labActive)restoreFacilityTestWorld();facilityBaseBegin();}};
const facilityBaseRestart=restartGame;
restartGame=function(){
 if(labActive)restoreFacilityTestWorld();
 labMode=false;labPreparation.hidden=true;labButton.hidden=false;
 facilityBaseRestart();
 settingsPanel.classList.remove('open');pauseSettingsPanel.classList.remove('open');
 inventory.open=false;simulationControl.open=false;
 for(const source of activeSamVoices){try{source.stop();}catch{}}activeSamVoices.clear();
 if(document.pointerLockElement&&document.exitPointerLock)document.exitPointerLock();
 setLanguage(uiLanguage);
};
respawnPlayer=function(){if(!labActive)return facilityBaseRespawn();if(!playerDeath.active||playerDeath.elapsed<playerDeath.readyDelay)return false;setupLaboratory();return true;};
const facilityBaseRangeLighting=drawSimulationRangeLightingOverlay,facilityBaseSimPrompt=drawSimulationPrompt,facilityBaseTestPrompt=drawTestRoomPrompt,facilityBaseConsoleKey=handleSimulationConsoleKey;
drawSimulationRangeLightingOverlay=function(){if(!labActive)return facilityBaseRangeLighting();};
drawSimulationPrompt=function(){if(!labActive)return facilityBaseSimPrompt();};
drawTestRoomPrompt=function(){if(!labActive)return facilityBaseTestPrompt();};
handleSimulationConsoleKey=function(...args){return labActive?false:facilityBaseConsoleKey(...args);};
const facilityBaseToggleLight=toggleTestRoomLight,facilityBaseBath=updateTestBath,facilityBaseHealth=updateSimulationHealthStation,facilityBaseNearConsole=playerNearSimulationConsole,facilityBaseResupply=tryResupplyGrenades,facilityBaseDark=isInDarkZone;
toggleTestRoomLight=function(...args){return labActive?false:facilityBaseToggleLight(...args);};
updateTestBath=function(...args){if(!labActive)return facilityBaseBath(...args);};
updateSimulationHealthStation=function(...args){if(!labActive)return facilityBaseHealth(...args);};
playerNearSimulationConsole=function(){return labActive?false:facilityBaseNearConsole();};
tryResupplyGrenades=function(){return labActive?false:facilityBaseResupply();};
isInDarkZone=function(...args){return labActive?false:facilityBaseDark(...args);};
if(labMode)openLabPreparation();
setLanguage(uiLanguage);
