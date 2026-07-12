const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-DGX_ZuzD.js","./rolldown-runtime-Dxh6kD9_.js","./react-Dl6wxFMh.js","./jsx-runtime-DclU3Yl9.js","./Card-DuEwdzB6.js","./CardLabel-BuemcwQh.js","./CardLabel-DdSihx9l.css","./expectedCribPoints-rTtN1ZxF.js","./analysis-C5ejeqBu.js","./expectedPlayPoints-B3NjgKn7.js","./expectedPlayPointsTableLoader-C70jlrOh.js","./preload-helper-DT1md7C8.js","./trainingTelemetry-DtFwjkG2.js","./decisionTime-BID4Bke8.js","./isObject-DTjrd1m4.js","./sortCards-D0XB3fwV.js","./SortOrder-Dqg5zgW3.js","./SortOrderName-CFYY1E_I.js","./PossibleHandCard-Df8IDD0F.js","./PossibleHandCard-CfUP1XhQ.css","./Hand.module-HcFD9L2F.js","./Hand-BzibbW8-.css","./HandCard.module-BSeJQCUz.js","./HandCard-Ddqpg70A.css","./PracticeDrillPanel.module-CyB7Nk4v.js","./PracticeDrillPanel-8fu-Oj06.css","./SortOrderInput-BHY8DyRB.js","./SortOrderInput-B1WMY5ZI.css","./Trainer.module-Dwv7Qt_f.js","./Trainer-wfTV-XFS.css","./PlayUnavailable-D1kphaQL.js","./PlayUnavailable-C72GTEh7.css","./useSortOrder-BH6g14q8.js","./urlAnalysisState-ZB-zcPiZ.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./preload-helper-DT1md7C8.js";import{t as r}from"./react-Dl6wxFMh.js";import{t as i}from"./jsx-runtime-DclU3Yl9.js";import{S as a,x as o,y as s}from"./decisionTime-BID4Bke8.js";import{i as c,r as l,s as u}from"./urlAnalysisState-ZB-zcPiZ.js";import{i as d,r as f,t as p}from"./PlayUnavailable-D1kphaQL.js";import{n as m,t as h}from"./Trainer-BT6Q5y4M.js";function g(e){let[t,n]=(0,_.useState)(()=>l(window.location.search)?`play`:`trainer`),{initialSortOrder:r}=e,[i,s]=(0,_.useState)(null),c=i??r??null,f=(0,_.useCallback)(()=>{let{hash:e,pathname:t,search:r}=window.location;window.history.replaceState(window.history.state,``,`${t}${u(r)}${e}`),n(`returned`)},[]),{loadGoogleAnalytics:p,trackEvent:m}=e,g=(0,_.useCallback)((...e)=>{if(a())try{let t=o();p(t.consented),m(t,...e)}catch{}},[p,m]);return t===`play`?(0,v.jsx)(_.Suspense,{fallback:d({message:`Loading hand…`,onReturn:f,role:`status`}),children:(0,v.jsx)(y,{initialSortOrder:c,onReturn:f,onSortOrderChange:s,reportEvent:g})}):(0,_.createElement)(h,{...e,headingRef:t===`returned`?b:null,initialSortOrder:c})}var _,v,y,b;function x(){return(x=e((()=>{_=r(),f(),m(),c(),s(),v=i(),t(),y=(0,_.lazy)(()=>n(()=>import(`./PlayBotHand-DGX_ZuzD.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:p})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33]),import.meta.url)),b=e=>{e?.focus()},g.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var S,C,w,T,E;function D(){return(D=e((()=>{x(),{expect:S,fn:C}=__STORYBOOK_MODULE_TEST__,w={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:C(),trackEvent:C()},component:g,title:`TrainerEntry`},T={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await S(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},E=[`ReturnFromPlay`],T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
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