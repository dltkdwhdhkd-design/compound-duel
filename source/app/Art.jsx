const ink="#100935"
const colors={
 H:["#ffffff","#dff6ff","#99c9ff","#6391e9","#354594","#374888","#e8f7ff","#9bccff"],
 O:["#ffb8a4","#ff605c","#ed303f","#bb1753","#6f1345","#fff3d3","#fe6b52","#d42c4e"],
 C:["#8b96cd","#515984","#363860","#252047","#141335","#f3efff","#454779","#282450"],
 N:["#abeaff","#5799ff","#2d58ef","#1738bd","#12276b","#e1faff","#4181ff","#2941c0"],
 Mg:["#efffff","#c4cfde","#9ba4c6","#707998","#4e5472","#21294b","#d9e2ee","#9099b3"]
};
const ball="M10 0H20V1H23V2H25V4H27V6H29V9H30V12H31V20H30V23H28V26H26V28H23V30H20V31H11V30H8V29H6V27H4V25H2V22H1V19H0V12H1V9H2V7H4V5H6V3H8V2H10Z"
export function Orb({a="H",cls=""}){
 const [l,m,s,b,d]=colors[a]; const dark=a==="C";
 return <svg className={cls} aria-hidden="true" viewBox="-2 -2 35 36" shapeRendering="crispEdges">
  <path d={ball} fill={d} stroke={ink} strokeWidth="3"/>
  <path d="M10 0H20V1H23V2H25V4H27V6H29V9H30V13H31V18H30V21H28V24H25V26H22V28H10V27H7V25H5V23H3V20H1V12H2V9H3V7H5V5H7V3H10Z" fill={b}/>
  <path fill={s} d="M10 0H20V1H23V2H25V4H27V6H28V11H29V17H28V20H26V22H23V24H20V25H11V24H7V22H5V20H3V17H1V12H2V9H3V7H5V5H7V3H10Z"/>
  <path fill={m} d="M10 0H20V1H23V2H25V4H26V8H27V13H26V16H23V18H20V20H13V19H8V17H5V14H3V8H5V5H7V3H10Z"/>
  <path fill={l} d="M8 3H10V2H12V1H19V2H21V3H14V4H11V6H8V8H6V10H4V7H6V5H8Z"/>
  <path fill="#fff" d="M9 4H13V6H10V8H7V6H9ZM5 10H7V12H5Z"/>
  <path fill={l} d="M27 19H29V22H27V24H25V26H22V24H24V22H26V21H27Z"/>
  {dark?<g>
   <path fill={ink} d="M1 12H30V16H28V19H26V21H20V20H18V18H17V15H14V18H13V20H11V21H5V19H3V16H1Z"/>
   <path fill="#9dc4ff" d="M7 14H10V15H9V16H8V17H7V18H5V16H6V15H7ZM22 14H25V15H24V16H23V17H22V18H20V16H21V15H22Z"/>
   <path fill="white" d="M12 22H17V21H20V23H18V24H14V23H12Z"/>
  </g>:a==="O"?<g>
   <path fill={ink} d="M5 11H8V12H10V13H12V16H11V19H8V15H7V14H5ZM26 11H23V12H21V13H19V16H20V19H23V15H24V14H26Z"/>
   <path fill={ink} d="M11 19H20V23H19V24H17V25H14V24H12V23H11Z"/>
   <path fill="white" d="M12 20H19V21H12Z"/><path fill="#ff8886" d="M14 22H18V23H17V24H14Z"/>
   <path fill="#ffac87" d="M4 18H7V20H4ZM24 18H27V20H24Z"/>
  </g>:<g>
   <path fill={ink} d="M7 12H10V13H11V18H10V19H7V18H6V13H7ZM21 12H24V13H25V18H24V19H21V18H20V13H21Z"/>
   <path fill="white" d="M7 13H9V15H7ZM21 13H23V15H21Z"/>
   <path fill="#ff8196" d="M4 19H9V21H4ZM22 19H27V21H22Z"/>
   <path fill={ink} d="M11 18H20V22H19V23H18V24H13V23H12V22H11Z"/>
   <path fill="#ff6686" d="M13 21H18V23H13Z"/>
  </g>}
 </svg>
}
const glyphs={H:"M0 0H2V3H5V0H7V8H5V5H2V8H0Z",O:"M1 0H6V1H7V7H6V8H1V7H0V1H1ZM2 2V6H5V2Z",C:"M1 0H6V1H7V3H5V2H2V6H5V5H7V7H6V8H1V7H0V1H1Z"}
const frame="M4 0H48V1H51V3H52V68H51V70H49V71H3V70H1V68H0V3H1V1H4Z";
export function Card({a}){
 const c=colors[a];
 return <svg className={"atom art"+a} viewBox="-3 -3 58 79" shapeRendering="crispEdges" aria-hidden="true">
 <path fill={ink} stroke={ink} strokeWidth="4" transform="translate(0 2)" d={frame}/>
 <path fill="#d77d27" stroke={ink} strokeWidth="3" d={frame}/>
 <path fill="#ffcf53" d="M3 0H49V1H51V3H52V65H51V67H49V68H3V67H1V65H0V3H1V1H3Z"/>
 <path fill="#fff9bd" d="M3 0H49V1H51V3H3V65H0V3H1V1H3Z"/>
 <path fill={c[7]} stroke={ink} d="M5 4H47V5H48V63H47V64H5V63H4V5H5Z"/>
 <path fill={c[6]} d="M5 5H47V27H46V29H44V31H42V33H40V35H38V37H35V39H33V41H30V43H27V45H24V47H21V49H18V51H14V53H10V55H5Z"/>
 <path fill="#fff" opacity=".13" d="M18 5H24L5 25V19ZM28 5H39L5 40V29ZM47 44V47L31 63H28Z"/>
 <path fill={c[5]} fillRule="evenodd" transform={a==="C"?"translate(37 8)":"translate(8 8)"} d={glyphs[a]}/>
 <path fill={c[5]} transform={a==="C"?"translate(12 12)":"translate(39 12)"} d="M-1 -4H1V-1H4V1H1V4H-1V1H-4V-1H-1Z"/>
 <path fill={c[5]} opacity=".72" d="M7 44H8V46H10V47H8V49H7V47H5V46H7ZM43 21H44V23H46V24H44V26H43V24H41V23H43Z"/>
 <svg x="7" y="15" width="38" height="39"><Orb a={a}/></svg>
 <path fill="#fff" d="M3 1H9V2H3V4H1V2H3ZM43 1H49V2H43Z"/>
 </svg>
}
const han=[
 "M4 0H12V3H4ZM1 4H15V7H1ZM4 8H12V9H14V15H12V16H10V18H15V22H0V18H6V16H4V15H2V9H4ZM6 11V13H10V11ZM16 0H20V8H23V12H20V23H16Z",
 "M4 0H12V2H4ZM1 3H15V6H1ZM4 7H12V8H14V11H12V12H4V11H2V8H4ZM6 9V10H10V9ZM16 0H20V4H23V8H20V12H16ZM3 13H7V15H16V13H20V23H3ZM7 18V20H16V18Z",
 "M2 0H20V9H2ZM6 3V6H16V3ZM0 10H22V13H13V14H20V19.5H6V20.5H20V23H2V17.5H16V16.5H2V14H9V13H0Z",
 "M1 1H10V5H5V17H10V21H1ZM11 0H15V8H17V0H21V23H17V12H15V23H11Z",
 "M0 0H14V4H9V6H10V7H11V8H13V9H14V14H12V13H10V12H9V11H8V10H6V11H5V12H4V13H2V14H0V9H2V8H3V7H4V6H5V4H0ZM16 0H20V16H16V9H13V5H16ZM2 15H6V19H20V23H2Z"
]
export function Wordmark(){
 return <svg viewBox="-6 -4 143 36" aria-hidden="true" className="wordmark">
  <defs>
  <linearGradient id="ice" x2="0" y2="1"><stop stopColor="#fff"/><stop offset=".48" stopColor="#fff"/><stop offset=".49" stopColor="#d7faff"/><stop offset="1" stopColor="#8ce4ff"/></linearGradient>
  <linearGradient id="sun" x2="0" y2="1"><stop stopColor="#fff79b"/><stop offset=".15" stopColor="#ffe951"/><stop offset=".49" stopColor="#ffde27"/><stop offset=".5" stopColor="#ffc214"/><stop offset="1" stopColor="#ff8c13"/></linearGradient>
  </defs>
  {[[4.3,"#120931",5.7],[1,"#100835",5.7],[3.4,"#432389",2.2],[2,"#120934",2.2],[.8,"#120934",1.55],[0,"",0]].map(([y,c,w],i)=><g key={i} transform={"translate("+(-y*.19+1)+" "+y+") skewX(-5)"} strokeLinejoin="miter" fillRule="evenodd">
    {han.map((path,j)=><path key={j} d={path} transform={"translate("+[0,26,52,84,109][j]+" 0)"} fill={c||(j<3?"url(#ice)":"url(#sun)")} stroke={c||"none"} strokeWidth={w}/>)}
   </g>)}
 </svg>
}
export function Spark({cls="",color="#ffe54f"}){return <svg className={cls} viewBox="0 0 13 15" shapeRendering="crispEdges" aria-hidden="true"><path fill={color} d="M6 0H7V3H8V5H9V6H11V7H13V8H11V9H9V10H8V12H7V15H6V12H5V10H4V9H2V8H0V7H2V6H4V5H5V3H6Z"/><path fill="white" d="M6 4H7V7H9V8H7V11H6V8H4V7H6Z"/></svg>}
export function Hero(){
 return <div className="heroArt">
   <div className="orbits"><svg viewBox="0 0 700 310" fill="none" aria-hidden="true">
    <defs><linearGradient id="orbit" x2="1" y2=".6"><stop stopColor="#15cffe" stopOpacity=".08"/><stop offset=".45" stopColor="#63dffa"/><stop offset="1" stopColor="#774dff" stopOpacity=".12"/></linearGradient></defs>
    {[18,-18].map(a=><g key={a} transform={"rotate("+a+" 350 171)"}><ellipse cx="350" cy="171" rx="303" ry="82" stroke="url(#orbit)" strokeWidth="2.4"/><circle cx="47" cy="171" r="8" fill={a===18?"#6effff":"#ff83fc"}/></g>)}
   </svg></div>
   <div className="fan"><Card a="H"/><Card a="C"/><Card a="O"/></div>
   <h1 aria-label="화합물 대전"><Wordmark/></h1>
   {[[20,22,4],[68,5,3],[82,39,5],[11,48,4],[29,7,2],[90,62,2.4],[7,33,2],[74,20,2.6],[1,71,2.4],[95,80,3],[36,1,1.5],[61,14,1.5],[22,51,2],[15,17,1.5],[83,14,1.8],[66,42,1.5]].map(([x,y,w],i)=><i aria-hidden="true" key={i} style={{left:x+"%",top:y+"%",width:w+"%", animationDelay:(-i*1.31)+"s"}}><Spark color={["#ffe54f","#8dfbff","#ffc941","#fab1ff"][i%4]}/></i>)}
 </div>
}
export function Star({size=20}){
 return <svg width={size} height={size} aria-hidden="true" viewBox="-2 -2 20 20" shapeRendering="crispEdges"><path stroke="#311836" strokeWidth="2" fill="#ffab21" d="M7 0H9V2H10V4H11V5H16V8H14V10H12V12H13V16H11V15H9V14H7V15H5V16H3V12H4V10H2V8H0V5H5V4H6V2H7Z"/><path fill="#ffeb49" d="M7 0H9V2H10V4H11V5H16V6H14V8H12V9H11V11H10V12H7V13H5V14H3V12H4V10H2V8H0V5H5V4H6V2H7Z"/><path fill="white" d="M7 3H8V5H7V7H4V6H6V5H7Z"/></svg>
}


export function PixelIcon({kind}){
 const art={
   solo:<><path fill="#53669d" d="M11 2H13V9H11ZM1 12H23V19H1Z"/><path fill="#ffac34" d="M10 1H14V5H10Z"/><path fill="#bfd6ff" d="M5 7H19V9H21V20H19V22H5V20H3V9H5Z"/><path fill="#fff" d="M5 7H19V9H7V10H5V16H3V9H5Z"/><path fill="#1c2753" d="M7 11H17V12H19V17H17V18H7V17H5V12H7Z"/><path fill="#60fff4" d="M8 13H10V16H8ZM14 13H16V16H14Z"/></>,
   create:<><path fill="#de90ff" d="M4 6H8V11H4ZM2 13H9V19H1V15H2ZM16 6H20V11H16ZM15 13H22V15H23V19H15Z"/><path fill="#fff2c5" stroke="#352051" strokeWidth="1.4" d="M10 3H14V4H16V10H14V11H10V10H8V4H10Z"/><path fill="#606efa" stroke="#352051" strokeWidth="1.4" d="M9 13H15V14H17V16H18V21H6V16H7V14H9Z"/><path fill="white" d="M9 14H12V15H10V17H8V15H9Z"/></>,
   enter:<><path fill="#a585f8" d="M8 2H21V22H8Z"/><path fill="#302051" d="M10 4H19V22H10Z"/><path fill="#fff6bb" d="M2 8H14V21H2Z" transform="translate(-.5 -1)" opacity="0"/><path fill="#fff" d="M1 10H8V6H10V8H12V10H14V12H16V13H14V15H12V17H10V19H8V15H1Z"/><path fill="#9781f3" d="M17 4H19V21H17Z"/></>
 };
 return <svg viewBox="-1 -1 26 26" aria-hidden="true" className="pixelIcon" shapeRendering="crispEdges">{art[kind]}</svg>
}

