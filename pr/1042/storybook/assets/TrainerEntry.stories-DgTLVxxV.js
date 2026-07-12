const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-DWkX_R9O.js","./rolldown-runtime-sJBDdmOt.js","./react-DlPsW1c0.js","./jsx-runtime-MKhVqBIO.js","./Card-D0ULrYYh.js","./expectedCribPoints-CuzFjpg4.js","./analysis-B2jcez6H.js","./expectedPlayPoints-Dk2yHFMM.js","./expectedPlayPointsTableLoader-C97kdfdb.js","./preload-helper-Dt5pTa-y.js","./PlayUnavailable-DBdeNeuY.js","./PlayUnavailable-DQWbxMW-.css","./dealHand-DPD3GOTg.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{n as t,t as n}from"./preload-helper-Dt5pTa-y.js";import{t as r}from"./react-DlPsW1c0.js";import{t as i}from"./jsx-runtime-MKhVqBIO.js";import{d as a,f as o,h as s}from"./recordedAdmission-DY1iVOdy.js";import{i as c,r as l,t as u}from"./PlayUnavailable-DBdeNeuY.js";import{n as d,t as f}from"./Trainer-k2boUFEV.js";function p(e){let[t,n]=(0,m.useState)(()=>a(window.location.search)?`play`:`trainer`),r=(0,m.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${s(r)}${e}`),n(`returned`)},[]);return t===`play`?(0,h.jsx)(m.Suspense,{fallback:c({message:`Loading hand…`,onReturn:r,role:`status`}),children:(0,h.jsx)(g,{onReturn:r})}):(0,m.createElement)(f,{...e,headingRef:t===`returned`?_:null})}var m,h,g,_;function v(){return(v=e((()=>{l(),m=r(),d(),o(),h=i(),t(),g=(0,m.lazy)(()=>n(()=>import(`./PlayBotHand-DWkX_R9O.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:u})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12]),import.meta.url)),_=e=>{e?.focus()},p.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var y,b,x,S,C;function w(){return(w=e((()=>{v(),{expect:y,fn:b}=__STORYBOOK_MODULE_TEST__,x={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:b(),trackEvent:b()},component:p,title:`TrainerEntry`},S={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await y(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},C=[`ReturnFromPlay`],S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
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
}`,...S.parameters?.docs?.source}}}})))()}w();export{S as ReturnFromPlay,C as __namedExportsOrder,x as default};