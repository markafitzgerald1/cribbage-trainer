const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-CjoP2G1J.js","./rolldown-runtime-sJBDdmOt.js","./react-DlPsW1c0.js","./jsx-runtime-MKhVqBIO.js","./Card-D0ULrYYh.js","./CardLabel-SNRBAo9O.js","./CardLabel-D96nyl5h.css","./expectedCribPoints-CuzFjpg4.js","./analysis-B2jcez6H.js","./expectedPlayPoints-Dk2yHFMM.js","./expectedPlayPointsTableLoader-CVV3Q3rl.js","./preload-helper-Dt5pTa-y.js","./trainingTelemetry-CTGwv373.js","./decisionTime-DGuys5cd.js","./isObject-Dm3gldxq.js","./PossibleHandCard-DXCbusps.js","./PossibleHandCard-DqAH1ER3.css","./Hand.module-ComcnL-m.js","./Hand-EV4uQET6.css","./HandCard.module-ZeTgMs0B.js","./HandCard-ChdIsaMF.css","./PracticeDrillPanel.module-BT3-i-AV.js","./PracticeDrillPanel-cM2n5-8F.css","./Trainer.module-02w0laHt.js","./Trainer-86spupiU.css","./PlayUnavailable-DqRMc8H9.js","./PlayUnavailable-CuE90iEV.css","./dealHand-DPD3GOTg.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./preload-helper-Dt5pTa-y.js";import{t as r}from"./react-DlPsW1c0.js";import{t as i}from"./jsx-runtime-MKhVqBIO.js";import{S as a,x as o,y as s}from"./decisionTime-DGuys5cd.js";import{_ as c,m as l,p as u}from"./recordedAdmission-DAOoCRMw.js";import{i as d,r as f,t as p}from"./PlayUnavailable-DqRMc8H9.js";import{n as m,t as h}from"./Trainer-CdU0x0AV.js";function g(e){let[t,n]=(0,_.useState)(()=>u(window.location.search)?`play`:`trainer`),r=(0,_.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${c(r)}${e}`),n(`returned`)},[]),{loadGoogleAnalytics:i,trackEvent:s}=e,l=(0,_.useCallback)((...e)=>{if(a())try{let t=o();i(t.consented),s(t,...e)}catch{}},[i,s]);return t===`play`?(0,v.jsx)(_.Suspense,{fallback:d({message:`Loading hand…`,onReturn:r,role:`status`}),children:(0,v.jsx)(y,{onReturn:r,reportEvent:l})}):(0,_.createElement)(h,{...e,headingRef:t===`returned`?b:null})}var _,v,y,b;function x(){return(x=e((()=>{_=r(),f(),m(),l(),s(),v=i(),t(),y=(0,_.lazy)(()=>n(()=>import(`./PlayBotHand-CjoP2G1J.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:p})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27]),import.meta.url)),b=e=>{e?.focus()},g.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var S,C,w,T,E;function D(){return(D=e((()=>{x(),{expect:S,fn:C}=__STORYBOOK_MODULE_TEST__,w={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:C(),trackEvent:C()},component:g,title:`TrainerEntry`},T={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await S(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},E=[`ReturnFromPlay`],T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    const previousUrl = window.location.href;
    const previousState = window.history.state as unknown;
    const playUrl = new URL(previousUrl);
    playUrl.searchParams.set("play", "1");
    window.history.replaceState(previousState, "", playUrl);
    return () => window.history.replaceState(previousState, "", previousUrl);
  },
  play: async ({
    canvas,
    userEvent
  }) => {
    const back = await canvas.findByRole("button", {
      name: "Back to trainer"
    });
    await userEvent.click(back);
    await expect(canvas.getByRole("heading", {
      name: "Cribbage Trainer"
    })).toHaveFocus();
  }
}`,...T.parameters?.docs?.source}}}})))()}D();export{T as ReturnFromPlay,E as __namedExportsOrder,w as default};