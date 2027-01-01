/* All styling for the wall screen and the phone settings page. */
export const CSS = `:host{display:block;color-scheme:light dark;font:16px/1.5 Figtree,system-ui,sans-serif;--pg:light-dark(#ffffff,#0c1f25);--pi:light-dark(#07303b,#eaf6f8);--pm:light-dark(#44646c,#a5c2c9);--pl:light-dark(#c9dadd,#2b464e);--pa:light-dark(#0b5f73,#7fd3e6);--pt:light-dark(#fff,#07303b);color:var(--pi)}
*{box-sizing:border-box;min-width:0}
button,input,select{font:inherit;color:inherit}button{cursor:pointer;touch-action:manipulation}
:focus-visible{outline:3px solid #ff7a59;outline-offset:2px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
/* Each "look" is just a list of colors. Add a new look by copying one line and adding it to LOOKS in the script. */
[data-look=coast]{--gr:#0b5f73;--og:#fff;--cd:#fdfefe;--ik:#07303b;--mu:#48666e;--ln:#d7e5e8;--ac:#ff7a59;--ai:#3a1206;--s1:#4fb4d4;--s2:#ffe2c2;--h1:#8fc9d3;--h2:#2b93aa;--h3:#0b5f73;--sun:#fff6dc}
[data-look=meadow]{--gr:#2f7d4a;--og:#fff;--cd:#fcfef8;--ik:#14301e;--mu:#4d6a56;--ln:#d9e6d8;--ac:#ffd24a;--ai:#33270a;--s1:#79c8ea;--s2:#f3fadb;--h1:#a9d79a;--h2:#5fae69;--h3:#2f7d4a;--sun:#fffbe0}
[data-look=dusk]{--gr:#38204e;--og:#fff;--cd:#4b2f66;--ik:#fdf4ff;--mu:#d5c0e4;--ln:#66487f;--ac:#ffb35c;--ai:#3a1f05;--s1:#653a8c;--s2:#ff9d76;--h1:#b05a8c;--h2:#6b3879;--h3:#38204e;--sun:#ffe3b0}
[data-look=night]{--gr:#101815;--og:#eef4f0;--cd:#1d2824;--ik:#eef4f0;--mu:#a9bab1;--ln:#33423b;--ac:#9be0b0;--ai:#0d2415;--s1:#0c1826;--s2:#2c5566;--h1:#24444f;--h2:#19302f;--h3:#101815;--sun:#f4f1dc}
#view{overflow:hidden;background:#111;position:relative}
#size{position:relative}
#wall{position:absolute;left:0;top:0;width:1600px;height:900px;transform-origin:0 0;background:var(--gr);color:var(--ik);display:grid;grid-template-columns:410px minmax(0,1fr);grid-template-rows:900px;overflow:hidden;user-select:none}
/* --z is the Text size setting: 1 for Normal, 1.25 for Large. Text on the wall multiplies its size by it.
   The settings page is part of the wall, so it grows too and the choice can be seen as it is made. */
#wall{--z:1}#wall.big{--z:1.25}#wall.big #set .body{zoom:1.2}#phone.big{zoom:1.2}[data-set=text]{scroll-margin:24px}
#wall.flip{grid-template-columns:minmax(0,1fr) 410px}
#wall.flip #scene{order:2}
#wall button{border:0;background:none;text-align:left}
/* Left side: landscape, clock, weather */
#scene{position:relative;color:#fff;overflow:hidden}
#scene>canvas{position:absolute;inset:0;width:100%;height:100%}
#wall #grow{position:absolute;inset:0;width:100%}
#wall.full #scene{position:absolute;inset:0;z-index:2}
/* The calendar stays in its own wide column behind the weather, so events that arrive meanwhile are measured at the right size */
#wall.full #main{grid-column:2}
#wall.full.flip #main{grid-column:1}
#wall.full #wx{right:auto;width:470px}#wall.full #clock b,#wall.full #clock b.long{font-size:170px;padding:0}#wall.full #alert{top:300px;right:auto;width:520px}
/* The hourly and 10-day forecast, beside the clock while the weather fills the screen. Taps go through it to the
   button underneath, except on the hours, which can be swiped. No blur behind it: that is too slow on a small computer. */
#fc{position:absolute;left:600px;right:32px;top:28px;bottom:28px;display:flex;flex-direction:column;gap:16px;pointer-events:none;color:#fff;font-size:calc(21px*var(--z));line-height:1.15}
#fc section{background:rgba(5,24,31,.74);border-radius:22px;padding:14px 22px}#wall #fc h3{margin:0 0 8px;font-size:calc(19px*var(--z));font-weight:600}#fc h3::before{content:none}
#hours{display:flex;overflow-x:auto;scrollbar-width:none;pointer-events:auto;margin:0 -22px;padding:0 12px;-webkit-mask:linear-gradient(90deg,#000 88%,transparent);mask:linear-gradient(90deg,#000 88%,transparent)}
#hours>div{flex:none;width:calc(76px*var(--z));text-align:center;font-weight:600}#hours>div:last-child{margin-right:60px}#hours span{font-size:calc(18px*var(--z));white-space:nowrap}#hours svg{display:block;margin:6px auto;width:40px;height:40px}#hours b{display:block;font-size:calc(24px*var(--z))}
#fc small{color:#a9e2f7;font-size:calc(18px*var(--z));font-weight:600;white-space:nowrap}#hours small{display:block;min-height:1.2em;margin-top:2px;font-size:calc(16px*var(--z))}
.fcd{flex:1;min-height:0;display:flex;flex-direction:column}.fcd>div{flex:1;min-height:0;display:flex;flex-direction:column}
.fcd>div>div{flex:1 1 0;max-height:84px;min-height:0;display:grid;grid-template-columns:calc(72px*var(--z)) calc(76px*var(--z)) 48px calc(86px*var(--z)) calc(52px*var(--z)) minmax(0,1fr) calc(52px*var(--z));align-items:center;gap:12px}.fcd>div>div+div{border-top:1px solid rgba(255,255,255,.2)}
.fcd svg{width:38px;height:38px;max-height:100%}.fcd b{font-weight:700}.fcd i{font-style:normal;font-weight:600;text-align:right}.fcd b:last-child{text-align:left}
/* Each bar shows its part of one long line that runs from cold to warm */
.fcd u{height:10px;border-radius:99px;background:rgba(255,255,255,.2);text-decoration:none}.fcd s{display:block;height:100%;background:linear-gradient(90deg,#7fd0ee,#ffe08a 55%,#ff9b5c);clip-path:inset(0 var(--b) 0 var(--a) round 99px)}
#fc p{margin:0;display:flex;justify-content:space-between;font-size:calc(17px*var(--z));font-weight:600}#fc p span{background:rgba(5,24,31,.74);border-radius:99px;padding:5px 16px}
#wall.fcon #wx .days{display:none}
#alert{position:absolute;left:28px;right:28px;top:214px;background:#c4161c;color:#fff;border-radius:16px;padding:12px 18px;font-size:calc(22px*var(--z,1));line-height:1.2;font-weight:700}
#alert span{display:block;font-size:calc(18px*var(--z,1));font-weight:500;margin-top:2px}
#flash{position:absolute;inset:0;background:#dfe9ff;opacity:0;pointer-events:none;z-index:3}
#clock{position:absolute;left:36px;top:34px;right:20px}
#clock b{display:block;font-size:118px;line-height:.95;font-weight:700;letter-spacing:-.045em;font-variant-numeric:tabular-nums;white-space:nowrap}
#clock b.long{font-size:104px;padding-top:8px}#clock b.long small{font-size:32px;margin-left:5px}
#wall.big #clock span{display:block;line-height:1.15;text-wrap:balance}#wall.big:not(.full) #alert{top:246px}
#clock b small{font-size:36px;letter-spacing:0;margin-left:8px;font-weight:600}
#clock span{font-size:calc(30px*var(--z,1));font-weight:600}
/* The holiday's name, under the date. On the full screen it stays left of the forecast. */
#clock em{display:block;margin-top:6px;font-style:normal;font-size:calc(25px*var(--z,1));line-height:1.15;font-weight:700;text-wrap:balance}#clock em+em{margin-top:2px}#wall.full #clock em{max-width:530px}
#wx{position:absolute;left:36px;right:30px;bottom:24px;color:var(--og)}
#wx .now{display:flex;align-items:center;gap:16px;margin-bottom:10px}
#wx .now b{font-size:76px;line-height:1;font-weight:700;letter-spacing:-.03em}
#wx .now span{font-size:calc(22px*var(--z,1));line-height:1.25}
#wx .days{display:flex;justify-content:space-between;text-align:center;font-size:calc(19px*var(--z,1));font-weight:600}
#wx .days svg{display:block;margin:4px auto;width:38px;height:38px}
#wx .days i{display:block;font-style:normal;line-height:1.1;opacity:.8;font-weight:500}
/* Right side: calendar, rooms, cameras */
/* --side and --row are the column's width and the row's height. They follow the card sizes chosen under Layout. */
#main{display:grid;grid-template-columns:minmax(0,1fr) var(--side,300px);grid-template-rows:minmax(0,1fr) auto;gap:18px;padding:24px}
#main{position:relative}
#main.nohome{grid-template-columns:minmax(0,1fr)}
#cal,#home{background:var(--cd);border-radius:22px;padding:20px;display:flex;flex-direction:column;overflow:hidden}
#cal header{display:flex;align-items:center;gap:22px;margin-bottom:14px}
#cal h2{font-size:30px;line-height:1.1;margin:0 auto 0 0;font-weight:700;letter-spacing:-.015em}
#fam{flex:none;max-width:420px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#legend{display:flex;gap:20px;flex:1;min-width:0;overflow-x:auto;scrollbar-width:none}#wall #gear{flex:none}
.who span{white-space:nowrap;max-width:150px;overflow:hidden;text-overflow:ellipsis}
#wall .who{flex:none}.who{display:flex;align-items:center;gap:8px;font-size:calc(19px*var(--z));font-weight:600}
.who::before{content:"";flex:none;width:16px;height:16px;border-radius:50%;background:var(--c)}
.who.off{opacity:.4}
#days{flex:1;display:grid;gap:8px;min-height:0}
.day{border-radius:14px;padding:8px 6px;overflow:hidden}
.day h3{margin:0 0 8px 4px;font-size:calc(19px*var(--z,1));font-weight:600;color:var(--mu);line-height:1.1}
.day h3 b{display:block;font-size:calc(32px*var(--z,1));color:var(--ik);font-weight:700}
.day.today{background:color-mix(in srgb,var(--ac) 24%,var(--cd))}.day.today h3{background:var(--ac);color:var(--ai);border-radius:10px;margin:0 0 8px;padding:7px 10px}.day.today h3 b{color:var(--ai)}
.ev{background:var(--c);color:#fff;border-radius:10px;padding:8px 6px;margin-bottom:7px;font-size:calc(17px*var(--z));line-height:1.2;font-weight:600;overflow-wrap:break-word;hyphens:auto}
.ev small{display:block;font-size:calc(15px*var(--z));font-weight:500}
.agenda .day{padding:14px 18px}.agenda .ev{font-size:calc(24px*var(--z));padding:14px 18px}.agenda .ev small{font-size:calc(19px*var(--z))}
.agenda .day h3{font-size:calc(22px*var(--z,1))}
#home h3{margin:0 0 5px;line-height:1.2;font-size:calc(19px*var(--z,1));font-weight:600;color:var(--mu)}
#home h3:not(:first-child){margin-top:8px}
#wall .dev{display:flex;align-items:center;gap:12px;width:100%;height:calc(52px*var(--z));padding:0 14px;border-radius:14px;margin-bottom:8px;box-shadow:inset 0 0 0 2px var(--ln);font-size:calc(20px*var(--z));font-weight:600;transition:background .15s}
.dev span{min-width:0;overflow:hidden;text-align:left;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}.dev i{flex:none}
.dev svg{width:28px;height:28px;flex:none}
.dev i{margin-left:auto;font-style:normal;font-size:17px;font-weight:500;color:var(--mu)}#wall.big .dev{gap:8px}
#wall .dev.on{background:var(--ac);color:var(--ai);box-shadow:none}.dev.on i{color:inherit}
#wall #off{margin-top:auto;height:58px;border-radius:14px;background:var(--ik);color:var(--cd);font-size:calc(21px*var(--z,1));font-weight:700;text-align:center}
#wall #cams.bar{height:68px}#cams.bar .allc{display:flex;align-items:center;justify-content:center;gap:12px;font-size:calc(22px*var(--z))}#cams.bar svg{width:30px;height:30px}
#row{grid-column:1/-1;display:flex;gap:18px;height:var(--row,212px)}#row.slim{height:auto}#cams{flex:2;min-width:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px}
#wall .cam{position:relative;border-radius:22px;overflow:hidden;padding:0}
.cam svg{position:absolute;inset:0;width:100%;height:100%}
.cam span{position:absolute;left:14px;bottom:12px;background:rgba(5,20,24,.78);color:#fff;font-size:calc(20px*var(--z,1));font-weight:600;padding:5px 14px;border-radius:99px}
#live{position:absolute;inset:0;background:rgba(3,14,18,.86);display:grid;place-items:center;z-index:3}
#live .cam{width:1240px;height:700px}
#wall #shut{position:absolute;right:36px;top:30px;background:#fff;color:#07303b;font-size:24px;font-weight:700;padding:14px 30px;border-radius:99px}
#wall #sleep{position:absolute;inset:0;z-index:4;background:#000;color:#6d6257;text-align:center;font-size:210px;font-weight:600;letter-spacing:-.04em;width:100%}
#sleep small{display:block;font-size:calc(30px*var(--z,1));letter-spacing:0;font-weight:500}
#wall #gear{width:56px;height:56px;border-radius:50%;box-shadow:inset 0 0 0 2px var(--ln);display:grid;place-items:center}#gear svg{width:30px;height:30px}
/* The column beside the calendar. In the standard layout the HomePod card is a strip under the calendar when it is the only card here. */
#main.left{grid-template-columns:var(--side,300px) minmax(0,1fr)}#main.left #side{order:-1}
#side{display:flex;flex-direction:column;gap:18px;min-height:0}#side #home{flex:1;min-height:168px}#wall.sup #side #home{min-height:130px}
#play{flex:none;max-height:min(350px,56%);overflow:auto;scrollbar-width:none;background:var(--cd);border-radius:22px;padding:16px;display:grid;gap:16px}
.song{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;align-items:center}.song+.song{border-top:2px solid var(--ln);padding-top:16px}
.art{position:relative;width:72px;height:72px;border-radius:12px;overflow:hidden;background:var(--ln);color:var(--mu);display:grid;place-items:center}.art svg{width:34px;height:34px}.art img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.what{line-height:1.2;font-size:calc(17px*var(--z))}.what>*{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.what b{font-size:calc(20px*var(--z));font-weight:700}.what small{font-size:calc(16px*var(--z));color:var(--mu)}
.keysm{grid-column:1/-1;display:flex;align-items:center;gap:8px}.keysm output{flex:1;text-align:center;font-size:calc(19px*var(--z,1));font-weight:600;font-variant-numeric:tabular-nums}
#wall .keysm button{flex:none;width:56px;height:56px;border-radius:50%;display:grid;place-items:center;box-shadow:inset 0 0 0 2px var(--ln)}#wall .keysm .go{background:var(--ac);color:var(--ai);box-shadow:none;margin-right:auto}.keysm svg{width:26px;height:26px}
#side.strip #play,#row.slim #play{grid-template-columns:repeat(auto-fit,minmax(480px,1fr));max-height:120px;padding:12px 16px}:is(.strip,.slim) .song{grid-template-columns:72px minmax(0,1fr) auto}:is(.strip,.slim) .song+.song{border:0;padding:0}:is(.strip,.slim) .keysm{grid-column:auto}:is(.strip,.slim) .keysm output{min-width:64px}
/* The same songs, large, opened by a tap on the card. One song fills the view, and several are listed under each other. */
#todo,#play{cursor:pointer}
#live .sheet.nowp{width:1240px;padding:44px}.nowp .song{grid-template-columns:480px minmax(0,1fr);grid-template-rows:1fr auto;gap:32px 48px}.nowp .art{width:480px;height:480px;border-radius:22px;grid-row:1/3}.nowp .art svg{width:200px;height:200px}
.nowp .what{align-self:center;font-size:calc(32px*var(--z));display:grid;gap:10px}.nowp .what>*{white-space:normal;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2}.nowp .what b{font-size:calc(50px*var(--z));line-height:1.1;-webkit-line-clamp:4}.nowp .what small{font-size:calc(26px*var(--z))}
.nowp .keysm{grid-column:2;gap:16px}.nowp .keysm output{font-size:calc(32px*var(--z))}#wall .nowp .keysm button{width:96px;height:96px}.nowp .keysm svg{width:44px;height:44px}.nowp .quiet .what{grid-row:1/3}
.nowp.many .song{grid-template-columns:180px minmax(0,1fr) 380px;grid-template-rows:auto;gap:32px}.nowp.many .song+.song{margin-top:24px;padding-top:24px}.nowp.many .art{width:180px;height:180px;grid-row:auto}.nowp.many .art svg{width:90px;height:90px}
.nowp.many .what{font-size:calc(26px*var(--z))}.nowp.many .what b{font-size:calc(32px*var(--z));-webkit-line-clamp:2}.nowp.many .what small{font-size:calc(22px*var(--z))}.nowp.many .keysm{grid-column:3}#wall .nowp.many .keysm button{width:80px;height:80px}.nowp.many .keysm output{font-size:calc(26px*var(--z))}
/* The photo card, and photos over the whole screen. Photos fade in over the last one. */
#wall #pics{position:relative;flex:0 1 200px;min-height:110px;width:100%;border-radius:22px;overflow:hidden;background:var(--cd);padding:0;color:var(--mu)}#side.loose #pics{flex:1}#wall #row #pics{flex:none;width:300px;height:100%}#wall #row.one #pics{flex:1}
#pics span{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:16px;font-size:calc(20px*var(--z,1));font-weight:600}
.frames{position:absolute;inset:0}.frames img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 1.2s}.frames img.lit{opacity:1}.frames img.whole{object-fit:contain;background:#0a0f11}
#wall #show{position:absolute;inset:0;z-index:3;width:100%;padding:0;background:#0a0f11;color:#fff}
#show .info{position:absolute;inset:auto 0 0;padding:150px 48px 40px;background:linear-gradient(transparent,rgba(0,0,0,.72));display:grid;justify-items:start}
#show b{font-size:130px;line-height:1;font-weight:700;letter-spacing:-.04em;font-variant-numeric:tabular-nums}#show small{font-size:40px;letter-spacing:0;margin-left:10px}
#show .info span{font-size:calc(34px*var(--z));font-weight:600}#show .info i{font-style:normal;font-size:calc(30px*var(--z));font-weight:500;display:flex;align-items:center;gap:14px;margin-top:8px;max-width:100%}#show .info i:empty{display:none}
#show em{flex:none;width:20px;height:20px;border-radius:50%;background:var(--c);box-shadow:0 0 0 2px #fff}#wall.sup #show{top:var(--bar)}
/* Three cards above a full row: music stays low, so every list keeps a usable height */
#side.crowd #play{max-height:174px}#side.tune #play{max-height:none;flex:1;align-content:start}
/* Cameras in the column: one under the other */
#side #cams{flex:0 1 auto;min-height:150px;grid-auto-rows:minmax(124px,1fr);gap:12px;overflow:auto;scrollbar-width:none;border-radius:22px}#side.loose #cams{flex:1}#wall.sup #side #cams{min-height:110px}#wall #side #cams.bar{flex:none;height:68px;min-height:68px}#side #cams:not(.bar) .allc{height:60px;align-self:end}
/* Cards in the row under the calendar. Lists run sideways there, because the row is wide and low. */
#row #play,#row #todo,#row #home{flex:1.3;max-height:none;min-height:0}#row:not(.slim) #play{align-content:center;flex:1}#row:not(.slim) .keysm{max-width:420px}
#row #home{flex-direction:row;gap:14px;padding:14px 16px}#row #rooms{margin:0;height:100%;columns:210px auto;column-gap:14px;column-fill:auto;overflow:auto hidden}#row #rooms h3{break-after:avoid;margin-top:0}#row .dev{break-inside:avoid}#wall #row #off{flex:none;width:84px;height:100%;margin:0;padding:0 8px;line-height:1.2}
#row .tds{display:grid;grid-template-columns:repeat(auto-fit,minmax(calc(230px*var(--z)),1fr));align-items:start;gap:10px 20px}#row .tds section+section{margin-top:0}
#wall #row.slim:not(.one) #cams.bar{height:auto;flex:1}#row.slim:not(.one) #play{flex:2}
/* ---------- Card sizes ----------
   Only used in an area where a card is Small or Large. --part is the card's share of the area, from layout.js.
   The least sizes add up to less than the area, also with the support banner showing. */
#wall #main #side.sized>:not(.bar){flex:var(--part) var(--part) 0;max-height:none;min-height:var(--least)}#side.sized{--least:110px}
#wall #side.sized #pics{--least:90px}#wall #side.sized #pics[data-sz=l]{--least:110px}#wall #side.sized #home{--least:168px}#wall #side.sized #home[data-sz=s]{--least:150px}#wall #side.sized #todo{--least:140px}#wall.sup #side.sized #home,#wall.sup #side.sized #todo{--least:130px}
#wall #side.sized.hug #home{flex:0 1 auto;max-height:calc(var(--part)*100%)}
#wall #side.sized #play{--least:180px;align-content:start}#wall #side.sized #play[data-sz=s]{--least:124px}#wall #side.sized #play[data-sz=l]{--least:212px}#wall.sup #side.sized #play{--least:176px}#wall.sup #side.sized #play[data-sz=l]{--least:192px}
#wall #main #row.sized>:not(.bar){flex:var(--part) var(--part) 0;min-width:240px}#wall #main #row.sized #pics{width:auto;min-width:170px}#wall #main #row.sized #pics[data-sz=l]{min-width:200px}#wall #main #row.sized #home{min-width:320px}#wall #main #row.sized #play{min-width:290px}#wall #main #row.sized #play[data-sz=s]{min-width:262px;padding:12px}#wall #main #row.sized #play[data-sz=l]{min-width:320px}
#wall.sup #row{max-height:212px}
#side.sized #home:not([data-sz=l]){padding:14px}#wall #side.sized #home:not([data-sz=l]) #off{height:48px}
#wall #side #cams[data-sz=s]:not(.bar) .allc{height:auto;align-self:stretch;padding:0 6px;font-size:18px}
/* Music: Small leaves out the cover, and Large has a bigger one. The buttons are always there. */
#play[data-sz=s] .art{display:none}#play[data-sz=s] .song{grid-template-columns:minmax(0,1fr)}#side:not(.strip,.tune) #play[data-sz=s]{gap:10px;padding:14px 16px}#side:not(.strip,.tune) #play[data-sz=s] .song{gap:6px}#side:not(.strip,.tune) #play[data-sz=s] .what>:not(b){display:none}
#play[data-sz=l] .song{grid-template-columns:112px minmax(0,1fr)}#play[data-sz=l] .art{width:112px;height:112px}#play[data-sz=l] .what{font-size:calc(20px*var(--z))}#play[data-sz=l] .what b{font-size:calc(24px*var(--z))}#wall.sup #play[data-sz=l] .song{grid-template-columns:92px minmax(0,1fr)}#wall.sup #play[data-sz=l] .art{width:92px;height:92px}
#wall :is(.strip,.slim) #play[data-sz=s]{padding:6px 16px}:is(.strip,.slim) #play[data-sz=s] .song{grid-template-columns:minmax(0,1fr) auto}
#wall :is(.strip,.slim) #play[data-sz=l]{max-height:150px}#wall :is(.strip,.slim) #play[data-sz=l] .song{grid-template-columns:112px minmax(0,1fr) auto}#wall.sup :is(.strip,.slim) #play[data-sz=l] .song{grid-template-columns:92px minmax(0,1fr) auto}
/* The to-do card. It shares the column with the lights: each takes what it needs, and scrolls when both are long. */
#side.both #home{flex:0 1 auto;min-height:168px;max-height:50%}#side.both #play{max-height:174px}#wall.sup #side.both #home{min-height:130px}
#todo{flex:1 1 0;min-height:190px;background:var(--cd);border-radius:22px;padding:14px 16px 0;display:flex;flex-direction:column;overflow:hidden}#wall.sup #todo{min-height:130px}
#wall .tdh{flex:none;display:flex;align-items:center;min-height:44px;margin-bottom:4px;font-size:calc(24px*var(--z,1));font-weight:700;letter-spacing:-.01em}.tdh span{margin-left:auto;font-size:calc(17px*var(--z,1));font-weight:600;letter-spacing:0;color:var(--mu)}
.tds{flex:1;min-height:0;overflow:auto;scrollbar-width:none;padding-bottom:12px}
.tds section+section{margin-top:10px}
section>h3{display:flex;align-items:center;gap:8px;margin:0 0 4px;font-size:calc(19px*var(--z,1));line-height:1.2;font-weight:600}section>h3::before{content:"";flex:none;width:16px;height:16px;border-radius:50%;background:var(--c)}section>h3 span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}section>h3 b{margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums;color:var(--mu)}
.td{display:flex;align-items:center;gap:12px;width:100%;min-height:calc(50px*var(--z,1));padding:5px 0;border:0;background:none;text-align:left;font-size:calc(19px*var(--z,1));line-height:1.15;font-weight:500}
.td:disabled{cursor:default}.td i{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;box-shadow:inset 0 0 0 3px var(--c);color:#fff}.td.done i{background:var(--c)}.td i svg{width:22px;height:22px}
.td span{overflow:hidden;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical}.td.done span{text-decoration:line-through;opacity:.6}
.td small{display:block;font-size:.84em}.td small,section>p{color:var(--mu,var(--pm))}.td small.late{font-weight:700;color:inherit}#wall section>p{margin:0;padding:6px 0 6px 24px;font-size:calc(18px*var(--z))}
/* Every list side by side, opened from the card */
#live .sheet.todos{width:1440px;height:760px;max-height:760px;display:flex;flex-direction:column}#wall.sup2 #live .sheet.todos{height:690px}
.todos .cols{flex:1;min-height:0;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(320px,1fr);grid-template-rows:minmax(0,1fr);gap:32px;overflow:auto hidden}.cols>div{overflow:auto;scrollbar-width:none}
.todos section>h3{position:sticky;top:0;background:var(--cd);font-size:calc(26px*var(--z));padding-bottom:8px}.todos .td{font-size:calc(24px*var(--z));min-height:calc(64px*var(--z))}.todos .td i{width:38px;height:38px}.todos .td i svg{width:28px;height:28px}.todos>.empty{margin:14px 0 0}
/* The same lists on a phone, with a box to add to them */
.tdp{padding:6px 0 18px}.tdp+.tdp{border-top:2px solid var(--pl);padding-top:16px}.tdp section>p{margin:4px 0}.tdp form{display:flex;gap:8px;margin-top:8px}.tdp form .b{flex:none}#phone .bad{border-radius:12px;padding:10px 14px;font-weight:600;background:light-dark(#fde4e1,#4a1f1b)}
#rooms{flex:1;min-height:0;overflow:auto;margin-bottom:10px}#rooms h3:first-child{margin-top:0}
/* Settings sheet on the wall. It covers the calendar but leaves the scene in view, so changes show live. */
#set{position:absolute;inset:24px;z-index:2;background:var(--cd);color:var(--ik);border-radius:22px;display:grid;grid-template-columns:270px minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto;overflow:hidden;--pg:var(--cd);--pi:var(--ik);--pm:var(--mu);--pl:var(--ln);--pa:var(--ac);--pt:var(--ai)}
#set nav{padding:24px 16px;display:flex;flex-direction:column;gap:6px;border-right:2px solid var(--ln)}
#set nav h2{font-size:calc(30px*var(--z,1));margin:0 0 14px 14px;line-height:1.1}
#wall #set nav button{flex:none;height:56px;border-radius:14px;padding:0 16px;font-size:calc(22px*var(--z,1));font-weight:600}
#wall #set nav button[aria-selected=true]{background:var(--ac);color:var(--ai)}
#set .body{padding:26px 34px;overflow:auto}
#set .foot{grid-column:1/-1;border-top:2px solid var(--ln);padding:16px 24px;display:flex;gap:12px;align-items:center;font-size:calc(19px*var(--z,1));color:var(--mu)}
#set .foot span{margin-right:auto}
#wall #set .b{min-height:58px;font-size:21px;padding:0 24px;border:2px solid var(--ln);text-align:center}
#wall #set .b[aria-pressed=true],#wall #set .b.go{background:var(--ac);border-color:var(--ac);color:var(--ai)}
#set .grp h3{font-size:22px;margin:0 0 10px}#set .grp{margin-bottom:24px}#set .grp p{font-size:18px}
#set .in,#set .per input[type=color]{height:56px;font-size:21px}#set .per{grid-template-columns:56px minmax(0,1fr)}#set .per input[type=color]{width:56px}
#set .list button{font-size:21px}#set .per2{grid-template-columns:1fr 1fr}
/* ---------- The Layout page: a small picture of the wall ----------
   Solid boxes are cards. The one being moved is filled in, and the dashed boxes are where it can go. */
.map{display:flex;gap:8px;min-height:340px;margin-bottom:12px;padding:10px;border-radius:16px;background:color-mix(in srgb,currentColor 12%,transparent)}
.mstrip,.mcol,.mcal,.mmain{display:flex;flex-direction:column;gap:8px}.mstrip{flex:0 0 21%}.mmain{flex:1}.mtop{flex:1;display:flex;gap:8px}.mcal{flex:1}.mcol{flex:0 0 34%}.mrow{display:flex;gap:8px;min-height:64px}
.map button{min-height:44px;font-weight:600}#wall .map button,.map button{text-align:center}
#wall .mc,.mc{flex:1 1 0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px;border-radius:12px;border:2px solid var(--pl);background:var(--pg);color:var(--pi);font-size:14px;line-height:1.15}.mc span{max-width:100%;overflow-wrap:anywhere}.mc small{display:block;font-size:.85em;text-decoration:underline}
.mc svg{width:26px;height:26px;flex:none}#phone .mc svg{display:none}#phone .mc,#phone .spot{font-size:12px;padding:0}#phone .mrow{gap:5px}#phone .mrow .spot:not(:only-child){flex-basis:36px;border-width:2px}#phone .mc span{overflow-wrap:normal}@media(max-width:350px){#phone .mc,#phone .mrow .spot{font-size:11px;border-width:1px}}#phone .mstrip{flex-basis:17%}
#wall .mc.up,.mc.up{background:var(--pa);border-color:var(--pi);color:var(--pt);box-shadow:0 0 0 2px var(--pi)}#wall .mc.new,.mc.new{border-color:var(--pi);box-shadow:0 0 0 2px var(--pi)}#wall .mc.trade,.mc.trade{border:2px dashed var(--pi)}
#wall .spot,.spot{flex:0 0 44px;padding:0;border:3px dashed var(--pi);border-radius:12px;background:color-mix(in srgb,var(--pa) 30%,var(--pg));color:var(--pi);font-size:14px}.mrow .spot:only-child,.mcol .spot:only-child{flex:1}
/* A resized area in the picture, and the buttons to choose a size */
.mcol.zs{flex-basis:27%}.mcol.zl{flex-basis:44%}.mrow.zs{min-height:50px}.mrow.zl{min-height:96px}#wall .mrow.zs{min-height:70px}#wall .mrow.zl{min-height:140px}.mcol .mc{min-height:44px}
.msize{display:flex;align-items:center;gap:8px;margin-bottom:12px}.msize b{margin-right:6px}#set .msize{font-size:21px}#phone .msize .b{flex:1;padding:0 8px}
.msay{min-height:3em}#phone .msay{min-height:4.5em}#phone .msay,#set .msay{margin:0 0 10px;color:inherit}
#wall .map{min-height:480px}#wall .mcol .mc{flex-direction:row;gap:10px}#wall .map button{font-size:19px}#wall .spot{flex-basis:62px}#wall .mrow{min-height:96px}
/* PIN pad */
#set .pin{grid-column:1/-1;display:grid;place-content:center;justify-items:center;gap:20px;text-align:center}
.pin h2{font-size:34px;margin:0}.pin p{margin:0;font-size:20px;color:var(--mu)}
.dots{display:flex;gap:16px}.dots i{width:22px;height:22px;border-radius:50%;border:3px solid var(--ik)}.dots i.on{background:var(--ik)}
.keys{display:grid;grid-template-columns:repeat(3,96px);gap:12px}#wall .keys button{height:80px;border-radius:18px;box-shadow:inset 0 0 0 2px var(--ln);font-size:32px;font-weight:600;text-align:center}
#wall .keys button.t{font-size:20px}
#wall [hidden],#wall[hidden]{display:none!important}
#ctl{max-width:1240px;margin:auto;padding:18px 16px 48px}
#ctl .top{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:20px}
#ctl h1{font-size:28px;line-height:1.1;margin:0 auto 0 0;letter-spacing:-.02em}
#ctl .note{flex-basis:100%;margin:0;color:var(--pm);max-width:68ch}
.b{min-height:44px;padding:0 18px;border-radius:99px;border:2px solid var(--pl);background:none;font-weight:600}
.b[aria-pressed=true],.b.go{background:var(--pa);border-color:var(--pa);color:var(--pt)}
.sets{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:26px 36px}
fieldset{border:0;margin:0;padding:0}
legend{font-weight:700;font-size:18px;padding:0;margin-bottom:10px}
.row{display:flex;flex-wrap:wrap;gap:8px}
.sw{display:inline-flex;align-items:center;gap:9px}
.sw::before{content:"";width:22px;height:22px;border-radius:50%;background:linear-gradient(135deg,var(--a) 50%,var(--z2) 50%);box-shadow:0 0 0 2px var(--pg)}
.in{width:100%;height:44px;border:2px solid var(--pl);border-radius:12px;background:transparent;padding:0 12px;font-size:16px}
.per{display:grid;grid-template-columns:44px minmax(0,1fr);gap:8px;margin-bottom:8px}
.per input[type=color]{width:44px;height:44px;border:2px solid var(--pl);border-radius:12px;padding:3px;background:none}
#phone{margin-top:36px;border-top:2px solid var(--pl);padding-top:26px}#phone h1{margin-bottom:6px}
#ph{max-width:520px;margin-top:16px}#ph>details{margin:0;padding:6px 0;border-top:2px solid var(--pl)}#ph>details:first-child{border-top:0}
#ph summary{padding:8px 0}
.grp{margin:0 0 20px}.grp h4{margin:16px 0 2px;font-size:1em;line-height:1.3;color:var(--pm)}.grp h3{font-size:16px;margin:0 0 8px;line-height:1.3}.grp p{margin:8px 0 0;color:var(--pm);font-size:15px;max-width:60ch}
.per2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
/* On/off rows */
.list button{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;border:0;background:none;font-weight:500;text-align:left;padding:4px 0}
.list button::after{content:"";margin-left:auto;flex:none;width:52px;height:30px;border-radius:99px;background:radial-gradient(circle at 15px 50%,var(--pg) 10px,transparent 11px),var(--pm)}
.list button[aria-checked=true]::after{background:radial-gradient(circle at 37px 50%,var(--pg) 10px,transparent 11px),var(--pa)}
.list small{color:var(--pm);font-size:.85em}
select.in{appearance:auto}select.in option{color:#07303b;background:#fff}
label.f{display:block;font-weight:500;margin-bottom:10px}
details{margin-top:30px;border-top:2px solid var(--pl);padding-top:14px}
summary{font-weight:700;font-size:18px;min-height:44px;cursor:pointer}
pre{overflow-x:auto;background:light-dark(#edf5f6,#132c34);padding:16px;border-radius:12px;font-size:14px;line-height:1.5}

/* ---------- Added for the live version ---------- */
#view{width:100%;height:100%}#size{height:100%}
#phone button,#phone p,#set button{overflow-wrap:anywhere;min-width:0}#phone [role=switch]>span,#set [role=switch]>span{min-width:0}#phone .b,#set .b{max-width:100%}
.grp ol{margin:8px 0;padding-left:1.4em;max-width:60ch;line-height:1.5}.grp ol li{margin-bottom:6px}.b:disabled{opacity:.55}
.grp p+.b{margin-top:10px}
.grp .qr{display:block;width:220px;height:220px;border-radius:14px;margin:4px 0 10px;box-shadow:0 0 0 1px rgba(128,128,128,.35)}
.sws{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}#wall .swa,.swa{width:46px;height:46px;min-height:0;padding:0;border-radius:50%;background:var(--c);border:0;box-shadow:inset 0 0 0 2px rgba(128,128,128,.45)}#wall .swa[aria-pressed=true],.swa[aria-pressed=true]{box-shadow:0 0 0 3px light-dark(#fff,#0c1f25),0 0 0 6px currentColor}
.sws input[type=color]{width:64px;height:46px;padding:3px;border:2px solid currentColor;border-radius:12px;background:none}
.cust input[type=range]{display:block;width:100%;max-width:520px;height:44px;margin:0;accent-color:currentColor}.cust .hue{appearance:none;-webkit-appearance:none;background:linear-gradient(90deg,red,#ff0,lime,cyan,blue,#f0f,red) center/100% 14px no-repeat}
.cust .hue::-webkit-slider-thumb{-webkit-appearance:none;width:34px;height:34px;border-radius:50%;background:#fff;border:4px solid #26343a}.cust .hue::-moz-range-thumb{width:28px;height:28px;border-radius:50%;background:#fff;border:4px solid #26343a}
a[data-go]:not(.b){display:block;width:fit-content;padding:9px 0}
#phone{margin:0 auto;border:0;padding:18px 16px 48px;max-width:560px;background:var(--pg)}
#phone h1{font-size:28px;line-height:1.1;letter-spacing:-.02em}
#wall .day{display:block;width:100%;color:inherit;height:100%}
.day{display:flex}#wall .day.today{background:color-mix(in srgb,var(--ac) 24%,var(--cd))}
#wall .day{justify-content:flex-start;font-weight:400;text-align:left;align-self:stretch;display:flex;flex-direction:column}
.ev.past,.bar.past{opacity:.55}.ev{flex:none}.more{white-space:nowrap;font-size:calc(17px*var(--z,1));font-weight:600;color:var(--mu);padding-left:6px}
.empty{color:var(--mu);font-size:calc(20px*var(--z,1))}
/* ---------- Events over several days ----------
   Every heading has the same height, so the bars line up under all of them. The bars lie over the
   days in a grid with the same columns, and each day leaves empty lines (.lanes) where bars pass. */
#days{--head:calc(56px*var(--z) + 14px);--pad:8px;--side:6px;--bh:calc(21px*var(--z) + 14px)}#days.agenda{--head:calc(60px*var(--z) + 14px);--pad:14px;--side:18px;--bh:calc(29px*var(--z) + 20px)}
#days .day h3{height:var(--head);margin:0 0 8px;padding:7px 4px}#days .day.today h3{padding:7px 10px}
.lanes{flex:none;height:calc(var(--k)*(var(--bh) + 7px))}
.spans{grid-area:1/1/2/-1;z-index:1;pointer-events:none;display:grid;grid-template-columns:inherit;column-gap:inherit;row-gap:7px;grid-auto-rows:var(--bh);align-content:start;padding-top:calc(var(--pad) + var(--head) + 8px);overflow:hidden}
.spans .bar{background:var(--c);color:#fff;border-radius:10px;margin:0 var(--side);padding:0 10px;font-size:calc(17px*var(--z));line-height:var(--bh);font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.spans small{font-size:.88em;font-weight:500}.agenda .bar{font-size:calc(24px*var(--z));padding:0 18px}
/* A flat edge that touches the side: it began earlier, or goes on later */
#days .cutl{border-top-left-radius:0;border-bottom-left-radius:0;margin-left:0}#days .cutr{border-top-right-radius:0;border-bottom-right-radius:0;margin-right:0}
#days .ev.cutl{margin-left:calc(-1*var(--side))}#days .ev.cutr{margin-right:calc(-1*var(--side))}
/* The owner's list of setup steps */
.steps button{display:flex;align-items:center;gap:12px;width:100%;min-height:60px;padding:8px 0;border:0;background:none;text-align:left;font-weight:600}#wall .steps button,.steps button{border-top:2px solid var(--pl)}.steps button:first-child{border-top:0!important}
.steps button::after{content:"›";margin-left:auto;font-size:1.6em;line-height:1;color:var(--pm)}.steps small{display:block;font-weight:400;color:var(--pm);overflow-wrap:anywhere}#set .steps button{font-size:21px}#set .steps small{font-size:18px}
.dev.gone{opacity:.45}#wall .dev{line-height:1.1}
.cam img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;background:#15272d}
.cam .none{position:absolute;inset:0;display:grid;place-items:center;background:#15272d;color:#c5d6da;font-size:18px}
.cam span small{font-size:.8em;font-weight:500;opacity:.85;margin-left:8px}
#wall .allc{border-radius:22px;background:var(--cd);color:var(--ik);font-size:calc(20px*var(--z,1));font-weight:700;text-align:center;line-height:1.2}
#live .grid{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:18px;width:1440px;margin-top:70px}
#live .grid .cam{width:auto;height:var(--h)}
#live .busy{position:absolute;top:36px;left:50%;translate:-50% 0;background:rgba(5,20,24,.8);color:#fff;font-size:22px;font-weight:600;border-radius:99px;padding:8px 22px}
#live .sheet{background:var(--cd);color:var(--ik);border-radius:22px;padding:30px 36px;width:760px;max-height:760px;overflow:auto}
#live .sheet h2{font-size:calc(34px*var(--z,1));margin:0 0 16px}#live .sheet .ev{font-size:calc(24px*var(--z,1));padding:14px 18px}#live .sheet .ev small{font-size:calc(19px*var(--z,1))}
#net{position:absolute;left:50%;bottom:14px;translate:-50% 0;z-index:5;background:#07303b;color:#fff;font-size:calc(20px*var(--z,1));font-weight:600;border-radius:99px;padding:10px 24px;box-shadow:0 0 0 2px #fff}
#net:empty{display:none}
#phone .keys{grid-template-columns:repeat(3,minmax(0,84px))}#phone .keys button{height:60px;border:2px solid var(--pl);border-radius:14px;background:none;font-size:24px;font-weight:600}#phone .keys button.t{font-size:16px}
#phone .dots i{border-color:var(--pi)}#phone .dots i.on{background:var(--pi)}
#phone .pin,#set .body .pin{display:grid;gap:14px;justify-items:start;text-align:left}
#wall .full #home,#wall [hidden]{display:none!important}
[hidden]{display:none!important}

/* ---------- What's new ----------
   The page that pops up after an update: a heading, notes that scroll, and a button that always stays in view */
.news ul,.newsb ul{margin:0;padding-left:1.2em}.news li,.newsb li{margin-bottom:8px;overflow-wrap:anywhere}.news h3 small{margin-left:10px;font-weight:500;color:var(--pm)}.news{border-top:2px solid var(--pl);padding-top:20px}.news:first-child{border:0;padding:0}
#set .news ul{font-size:20px;line-height:1.4}
#live .sheet.newsp{width:980px;padding:0;overflow:hidden;display:flex;flex-direction:column}#live .newsp h2{margin:0;padding:30px 40px 12px;font-size:calc(40px*var(--z))}
.newsp .newsb{flex:1;min-height:0;overflow:auto;padding:0 40px 16px;font-size:calc(24px*var(--z));line-height:1.35}.newsb p{margin:0}.newsp .newsb p,.newsf span{color:var(--mu,var(--pm))}.newsb h3{margin:20px 0 8px;font-size:1.05em}
.newsf{flex:none;display:flex;align-items:center;gap:20px;border-top:2px solid var(--ln,var(--pl));padding:18px 40px;font-size:calc(19px*var(--z,1))}.newsf .b{margin-left:auto;flex:none}
#wall .newsf .b{min-height:68px;padding:0 48px;border-radius:99px;background:var(--ac);color:var(--ai);font-size:calc(24px*var(--z));font-weight:700}
#news{width:min(520px,calc(100vw - 24px));max-height:calc(100dvh - 32px);padding:0;border:0;border-radius:20px;background:var(--pg);color:var(--pi);overflow:hidden}#news[open]{display:flex;flex-direction:column}#news::backdrop{background:rgba(3,14,18,.72)}
/* Large text grows the notes only, because growing the whole page would push the button off a small screen */
#phone.big~#news .newsb{font-size:1.2em}
#news h2{margin:0;padding:20px 20px 8px;font-size:26px;line-height:1.1}#news .newsb{flex:1;min-height:0;overflow:auto;padding:0 20px 12px}#news .newsf{padding:14px 20px;font-size:14px;line-height:1.35}#news .newsf .b{min-height:48px;padding:0 26px;font-size:17px}

/* ---------- Support banner ----------
   Quiet while support may sign in, and bright yellow with stripes once they have. Red stays for storms. */
.supbar{display:flex;align-items:center;gap:8px 22px;min-height:64px;padding:8px 24px;background:#26343a;color:#fff;font-size:22px;line-height:1.2}
.supbar b{font-weight:700}.supbar.here{background:repeating-linear-gradient(135deg,#161200 0 14px,#ffd400 14px 28px) top/100% 8px no-repeat #ffd400;color:#161200;padding-top:12px;padding-bottom:4px}
.supbar.here b{font-size:27px}
#wall .supbar button,.supbar button{margin-left:auto;flex:none;min-height:46px;padding:0 24px;border:0;border-radius:99px;background:#fff;color:#161200;font-size:20px;font-weight:700;text-align:center}
#wall .supbar.here button,.supbar.here button{background:#161200;color:#fff}
/* On the wall the bar takes the top 64 pixels and everything else moves down, so it never hides an event */
#sup{position:absolute;inset:0 0 auto;z-index:6}#sup:empty,#psup:empty{display:none}
#wall.sup{--bar:64px;grid-template-rows:calc(900px - var(--bar));padding-top:var(--bar)}#wall.sup2{--bar:128px}#wall.sup2 #live .grid{zoom:.92}#wall.sup2 #live .sheet{max-height:690px}#wall.sup #scene>canvas{height:900px;top:auto;bottom:0}
#wall.sup.full #scene,#wall.sup #live,#wall.sup #sleep{top:var(--bar)}
#set nav{overflow:auto}
/* The notice about a new login. Two buttons for the owner, side by side */
.supbar.login{background:#1b4f8f}.supbar .two{display:flex;gap:10px;margin-left:auto;flex:none}#wall .supbar .two button{margin:0}
#sup .supbar{height:64px;white-space:nowrap}#sup .supbar b,#sup .supbar span{overflow:hidden;text-overflow:ellipsis}#sup .supbar b{flex:0 1 auto;max-width:46%}
.newlogin{border-top:2px solid var(--pl);padding:12px 0}.newlogin .row{margin-top:10px}
/* On a phone it sits above the settings and wraps */
#psup{margin:-18px -16px 18px}#phone .two{margin:0}#phone .supbar b,#phone .supbar span{overflow-wrap:anywhere}#phone .supbar{flex-wrap:wrap;padding-bottom:12px;font-size:17px}#phone .supbar.here b{font-size:20px}#phone .supbar button{margin-left:0;font-size:17px}
`;
