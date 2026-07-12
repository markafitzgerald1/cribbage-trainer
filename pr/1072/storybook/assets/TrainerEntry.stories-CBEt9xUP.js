const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-DShMC5i5.js","./rolldown-runtime-Dxh6kD9_.js","./react-Dl6wxFMh.js","./jsx-runtime-DclU3Yl9.js","./Card-DuEwdzB6.js","./CardLabel-BuemcwQh.js","./CardLabel-DdSihx9l.css","./expectedCribPoints-rTtN1ZxF.js","./analysis-C5ejeqBu.js","./expectedPlayPoints-B3NjgKn7.js","./expectedPlayPointsTableLoader-CA_tpukv.js","./preload-helper-DT1md7C8.js","./trainingTelemetry-B5vS2fka.js","./decisionTime-CmxnZwqW.js","./privacyPolicyVersion-DfcUcUIG.js","./isObject-DTjrd1m4.js","./sortCards-D0XB3fwV.js","./SortOrder-Dqg5zgW3.js","./SortOrderName-CFYY1E_I.js","./PossibleHandCard-Df8IDD0F.js","./PossibleHandCard-CfUP1XhQ.css","./Hand.module-HcFD9L2F.js","./Hand-BzibbW8-.css","./HandCard.module-BSeJQCUz.js","./HandCard-Ddqpg70A.css","./PracticeDrillPanel.module-CyB7Nk4v.js","./PracticeDrillPanel-8fu-Oj06.css","./SortOrderInput-BHY8DyRB.js","./SortOrderInput-B1WMY5ZI.css","./Trainer.module-B60vruTd.js","./Trainer-BidYJeOU.css","./PlayUnavailable-D1kphaQL.js","./PlayUnavailable-C72GTEh7.css","./useSortOrder-BH6g14q8.js","./urlAnalysisState-ZB-zcPiZ.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./preload-helper-DT1md7C8.js";import{t as r}from"./react-Dl6wxFMh.js";import{t as i}from"./jsx-runtime-DclU3Yl9.js";import{C as a,T as o,d as s,x as c}from"./decisionTime-CmxnZwqW.js";import{i as l,r as u,s as d}from"./urlAnalysisState-ZB-zcPiZ.js";import{i as f,r as p,t as m}from"./PlayUnavailable-D1kphaQL.js";import{n as h,t as g}from"./Trainer-5j2qqfEa.js";function _(e){let[t,n]=(0,v.useState)(()=>u(window.location.search)?`play`:`trainer`),{initialSortOrder:r}=e,[i,s]=(0,v.useState)(null),c=i??r??null,l=(0,v.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${d(r)}${e}`),n(`returned`)},[]),{loadGoogleAnalytics:p,trackEvent:m}=e,h=(0,v.useCallback)((...e)=>{if(o())try{let t=a();p(t.consented),m(t,...e)}catch{}},[p,m]);return t===`play`?(0,y.jsx)(v.Suspense,{fallback:f({message:`Loading hand…`,onReturn:l,role:`status`}),children:(0,y.jsx)(b,{initialSortOrder:c,onReturn:l,onSortOrderChange:s,reportEvent:h})}):(0,v.createElement)(g,{...e,headingRef:t===`returned`?x:null,initialSortOrder:c})}var v,y,b,x;function S(){return(S=e((()=>{v=r(),p(),h(),l(),c(),y=i(),t(),b=(0,v.lazy)(()=>n(()=>import(`./PlayBotHand-DShMC5i5.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:m})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34]),import.meta.url)),x=e=>{e?.focus()},_.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var C,w,T,E,D,O,k;function A(){return(A=e((()=>{S(),c(),{expect:C,fn:w}=__STORYBOOK_MODULE_TEST__,T={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:w(),trackEvent:w()},component:_,title:`TrainerEntry`},E={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await C(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},D=()=>{throw new DOMException(`The quota is full.`,`QuotaExceededError`)},O={beforeEach:()=>(s(),()=>s()),play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Decline`}),r=Reflect.get(localStorage,`setItem`);Reflect.set(localStorage,`setItem`,D);try{await t.click(n),await C(e.getByText(/We couldn't save your choice\./u)).toBeVisible()}finally{Reflect.set(localStorage,`setItem`,r)}}},k=[`ReturnFromPlay`,`DeclineWithFullStorage`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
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
}`,...E.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    clearAnalyticsChoice();
    return () => clearAnalyticsChoice();
  },
  play: async ({
    canvas,
    userEvent
  }) => {
    const decline = await canvas.findByRole("button", {
      name: "Decline"
    });
    // The preview swaps localStorage for a plain object, so patch it, not Storage.
    const setItem = Reflect.get(localStorage, "setItem") as unknown;
    Reflect.set(localStorage, "setItem", refuseWrite);
    try {
      await userEvent.click(decline);
      await expect(canvas.getByText(/We couldn't save your choice\\./u)).toBeVisible();
    } finally {
      Reflect.set(localStorage, "setItem", setItem);
    }
  }
}`,...O.parameters?.docs?.source}}}})))()}A();export{O as DeclineWithFullStorage,E as ReturnFromPlay,k as __namedExportsOrder,T as default};