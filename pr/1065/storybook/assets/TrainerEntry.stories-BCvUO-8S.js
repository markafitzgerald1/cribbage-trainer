const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-D-AHfzOy.js","./rolldown-runtime-Dxh6kD9_.js","./react-D_lY8FQD.js","./jsx-runtime-tLXMZmm6.js","./Card-DuEwdzB6.js","./CardLabel-BLW3bBC5.js","./CardLabel-DdSihx9l.css","./expectedCribPoints-BYFqXVym.js","./classifyMistake-BCcA0E8E.js","./expectedPlayPoints-DLfLUajE.js","./expectedTables-CMEMiLH2.js","./preload-helper-DjmV1yly.js","./trainingTelemetry-DXNQWgif.js","./decisionTime-Kpq2JQ6M.js","./privacyPolicyVersion-DOV4SyVf.js","./isObject-DTjrd1m4.js","./tableIdentity-BHtZWaLP.js","./Hand.module-HcFD9L2F.js","./Hand-BzibbW8-.css","./HandCard.module-BSeJQCUz.js","./HandCard-Ddqpg70A.css","./HandReview-BOIvBLxU.js","./useRetryFocus-DMQ0A7TF.js","./playUncertainty-CbeJcryx.js","./recordedAdmission-B6umHogf.js","./SortOrder-Dqg5zgW3.js","./oppositeRoleLoss-CEOJc1Rt.js","./recordedHistory-CDmHOO8b.js","./handKey-DY6KgNxT.js","./ScoredPossibleKeepDiscards.module-CeANUuXc.js","./ScoredPossibleKeepDiscards-C4IwFtQz.css","./sortCards-Cf314Fe9.js","./SortOrderName-wXAb5P2O.js","./PossibleHandCard-BEkZZyEL.js","./PossibleHandCard-CfUP1XhQ.css","./openingPlaysText-25UXcfNN.js","./discardVerdict-lXUm7Af2.js","./RoleLossPairText-jExId8Vk.js","./RoleLossPairText-BKA6e2vL.css","./NoiseVerdictBadge-siz5mBRi.js","./PlayBotHand.module-u0ZdX8fH.js","./PlayBotHand-BawLOf1t.css","./PracticeDrillPanel.module-CyB7Nk4v.js","./PracticeDrillPanel-8fu-Oj06.css","./Trainer.module-3QNwGL7q.js","./Trainer-A3KPOTS6.css","./dealHand-BhKoMQrt.js","./SortOrderInput-vcuQ6FP_.js","./SortOrderInput-B1WMY5ZI.css","./PlayUnavailable-Cz2xgyUK.js","./useSortOrder-KqCmI9ex.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./preload-helper-DjmV1yly.js";import{t as r}from"./react-D_lY8FQD.js";import{t as i}from"./jsx-runtime-tLXMZmm6.js";import{C as a,T as o,d as s,x as c}from"./decisionTime-Kpq2JQ6M.js";import{_ as l,m as u,p as d}from"./recordedAdmission-B6umHogf.js";import{i as f,r as p,t as m}from"./PlayUnavailable-Cz2xgyUK.js";import{n as h,t as g}from"./Trainer-BPJr7vFS.js";function _(e){let[t,n]=v.useState(()=>d(window.location.search)?`play`:`trainer`),{initialSortOrder:r}=e,[i,s]=v.useState(null),c=i??r??null,u=v.useCallback(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${l(r)}${e}`),n(`returned`)},[]),{loadGoogleAnalytics:p,trackEvent:m}=e,h=v.useCallback((...e)=>{if(o())try{let t=a();p(t.consented),m(t,...e)}catch{}},[p,m]);return t===`play`?y.jsx(v.Suspense,{fallback:f({message:`Loading hand…`,onReturn:u,role:`status`}),children:y.jsx(b,{initialSortOrder:c,onReturn:u,onSortOrderChange:s,reportEvent:h})}):v.createElement(g,{...e,headingRef:t===`returned`?x:null,initialSortOrder:c})}var v,y,b,x;function S(){return(S=e((()=>{v=r(),p(),h(),u(),c(),y=i(),t(),b=v.lazy(()=>n(()=>import(`./PlayBotHand-D-AHfzOy.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:m})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50]),import.meta.url)),x=e=>{e?.focus()},_.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var C,w,T,E,D,O,k;function A(){return(A=e((()=>{S(),c(),{expect:C,fn:w}=__STORYBOOK_MODULE_TEST__,T={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:w(),trackEvent:w()},component:_,title:`TrainerEntry`},E={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await C(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},D=()=>{throw new DOMException(`The quota is full.`,`QuotaExceededError`)},O={beforeEach:()=>(s(),()=>s()),play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Decline`}),r=Reflect.get(localStorage,`setItem`);Reflect.set(localStorage,`setItem`,D);try{await t.click(n),await C(e.getByText(/We couldn't save your choice\./u)).toBeVisible()}finally{Reflect.set(localStorage,`setItem`,r)}}},k=[`ReturnFromPlay`,`DeclineWithFullStorage`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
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