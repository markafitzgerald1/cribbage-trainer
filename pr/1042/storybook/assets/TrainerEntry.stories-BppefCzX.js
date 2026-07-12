const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-O3nmEH44.js","./rolldown-runtime-sJBDdmOt.js","./react-DlPsW1c0.js","./jsx-runtime-MKhVqBIO.js","./Card-D0ULrYYh.js","./expectedCribPoints-CuzFjpg4.js","./analysis-B2jcez6H.js","./expectedPlayPoints-Dk2yHFMM.js","./expectedPlayPointsTableLoader-C97kdfdb.js","./preload-helper-Dt5pTa-y.js","./PlayBotHand.module-B4KXYkVg.js","./PlayBotHand-DQWbxMW-.css","./dealHand-DPD3GOTg.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./preload-helper-Dt5pTa-y.js";import{t as r}from"./react-DlPsW1c0.js";import{t as i}from"./jsx-runtime-MKhVqBIO.js";import{d as a,f as o,h as s}from"./recordedAdmission-DoXYVla_.js";import{i as c,n as l}from"./PlayBotHand.module-B4KXYkVg.js";import{n as u,t as d}from"./PlayUnavailable-Bfc13ZgA.js";import{n as f,t as p}from"./Trainer-D00gyalW.js";function m(e){let[t,n]=(0,h.useState)(()=>a(window.location.search)?`play`:`trainer`),r=(0,h.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${s(r)}${e}`),n(`returned`)},[]);return t===`play`?(0,g.jsx)(h.Suspense,{fallback:(0,g.jsx)(`p`,{className:c,role:`status`,children:`Loading hand…`}),children:(0,g.jsx)(_,{onReturn:r})}):(0,h.createElement)(p,{...e,headingRef:t===`returned`?v:null})}var h,g,_,v;function y(){return(y=e((()=>{l(),h=r(),f(),o(),u(),g=i(),t(),_=(0,h.lazy)(()=>n(()=>import(`./PlayBotHand-O3nmEH44.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:d})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12]),import.meta.url)),v=e=>{e?.focus()},m.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var b,x,S,C,w;function T(){return(T=e((()=>{y(),{expect:b,fn:x}=__STORYBOOK_MODULE_TEST__,S={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:x(),trackEvent:x()},component:m,title:`TrainerEntry`},C={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await b(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},w=[`ReturnFromPlay`],C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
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
}`,...C.parameters?.docs?.source}}}})))()}T();export{C as ReturnFromPlay,w as __namedExportsOrder,S as default};