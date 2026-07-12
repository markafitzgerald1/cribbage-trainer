const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-DF7zogPa.js","./rolldown-runtime-sJBDdmOt.js","./react-DlPsW1c0.js","./jsx-runtime-MKhVqBIO.js","./Card-D0ULrYYh.js","./expectedCribPoints-CuzFjpg4.js","./analysis-B2jcez6H.js","./expectedPlayPoints-Dk2yHFMM.js","./expectedPlayPointsTableLoader-C97kdfdb.js","./preload-helper-Dt5pTa-y.js","./PlayBotHand.module-B4KXYkVg.js","./PlayBotHand-DQWbxMW-.css","./dealHand-DPD3GOTg.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./preload-helper-Dt5pTa-y.js";import{t as r}from"./react-DlPsW1c0.js";import{t as i}from"./jsx-runtime-MKhVqBIO.js";import{d as a,f as o,h as s}from"./recordedAdmission-DY1iVOdy.js";import{i as c,n as l}from"./PlayBotHand.module-B4KXYkVg.js";import{n as u,t as d}from"./PlayUnavailable-Bfc13ZgA.js";import{d as f,f as p,n as m,p as h,t as g}from"./Trainer--w079_Hh.js";function _(e){let[t,n]=(0,v.useState)(()=>a(window.location.search)?`play`:`trainer`),r=(0,v.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${s(r)}${e}`),n(`returned`)},[]),{loadGoogleAnalytics:i,trackEvent:o}=e,l=(0,v.useCallback)((...e)=>{h()&&(i(!0),o(p(),...e))},[i,o]);return t===`play`?(0,y.jsx)(v.Suspense,{fallback:(0,y.jsx)(`p`,{className:c,role:`status`,children:`Loading hand…`}),children:(0,y.jsx)(b,{onReturn:r,reportEvent:l})}):(0,v.createElement)(g,{...e,headingRef:t===`returned`?x:null})}var v,y,b,x;function S(){return(S=e((()=>{l(),v=r(),m(),o(),f(),u(),y=i(),t(),b=(0,v.lazy)(()=>n(()=>import(`./PlayBotHand-DF7zogPa.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:d})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12]),import.meta.url)),x=e=>{e?.focus()},_.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var C,w,T,E,D;function O(){return(O=e((()=>{S(),{expect:C,fn:w}=__STORYBOOK_MODULE_TEST__,T={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:w(),trackEvent:w()},component:_,title:`TrainerEntry`},E={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await C(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},D=[`ReturnFromPlay`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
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
}`,...E.parameters?.docs?.source}}}})))()}O();export{E as ReturnFromPlay,D as __namedExportsOrder,T as default};