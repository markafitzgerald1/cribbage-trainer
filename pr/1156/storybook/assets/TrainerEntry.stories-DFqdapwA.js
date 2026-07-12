const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-BMtueR0k.js","./rolldown-runtime-Dxh6kD9_.js","./react-D_lY8FQD.js","./jsx-runtime-tLXMZmm6.js","./Card-DuEwdzB6.js","./CardLabel-BLW3bBC5.js","./CardLabel-DdSihx9l.css","./CostliestPlays-hZs0Q_sd.js","./expectedPlayPoints-DLfLUajE.js","./expectedCribPoints-BYFqXVym.js","./isObject-DTjrd1m4.js","./isFiniteNonNegative-CA3RRKoB.js","./PlayBotHand.module-Dv514xyD.js","./PlayBotHand-yTfVbKMJ.css","./Trainer.module-3QNwGL7q.js","./Trainer-A3KPOTS6.css","./classifyMistake-m9RMGZ6F.js","./PossibleHandCard-BEkZZyEL.js","./PossibleHandCard-CfUP1XhQ.css","./sortCards-Cf314Fe9.js","./SortOrder-Dqg5zgW3.js","./SortOrderName-wXAb5P2O.js","./expectedTables-BhNYOGdc.js","./preload-helper-DjmV1yly.js","./trainingTelemetry-DAbtmUcT.js","./decisionTime-CizSreK6.js","./privacyPolicyVersion-DOV4SyVf.js","./tableIdentity-DolA-YFm.js","./Hand.module-HcFD9L2F.js","./Hand-BzibbW8-.css","./HandCard.module-BSeJQCUz.js","./HandCard-Ddqpg70A.css","./PracticeDrillPanel.module-CyB7Nk4v.js","./PracticeDrillPanel-8fu-Oj06.css","./HandReview-tIDRkHvB.js","./playUncertainty-J9zsKsPR.js","./useRetryFocus-2vLPLzXe.js","./ScoredPossibleKeepDiscards.module-CGwuH3RR.js","./ScoredPossibleKeepDiscards-WkMeCcrT.css","./recordedHistory-CDmHOO8b.js","./oppositeRoleLoss-CYHFIIGy.js","./oppositeRoleLoss-BKA6e2vL.css","./NoiseVerdictBadge-w-BDy7zT.js","./recordedAdmission-Cz1DU4s7.js","./handKey-DY6KgNxT.js","./SortOrderInput-DO4c__dZ.js","./SortOrderInput-B1WMY5ZI.css","./useSortOrder-DbLmF83Y.js","./PlayUnavailable-DBhE_pOE.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./preload-helper-DjmV1yly.js";import{t as r}from"./react-D_lY8FQD.js";import{t as i}from"./jsx-runtime-tLXMZmm6.js";import{R as a,v as o}from"./PlayBotHand.module-Dv514xyD.js";import{C as s,T as c,d as l,x as u}from"./decisionTime-CizSreK6.js";import{_ as d,m as f,p}from"./recordedAdmission-Cz1DU4s7.js";import{i as m,r as h,t as g}from"./PlayUnavailable-DBhE_pOE.js";import{n as _,t as v}from"./Trainer-BCqAQYgb.js";import{n as y,t as b}from"./getInitialProps-CIOOUQUQ.js";function x(){let[e,t]=S.useState(()=>({mode:p(window.location.search)?`play`:`trainer`})),n=S.useRef(null);return S.useEffect(()=>{let e=()=>{n.current=w(document.activeElement)??n.current,t(T)};return window.addEventListener(`popstate`,e),()=>{window.removeEventListener(`popstate`,e)}},[]),S.useLayoutEffect(()=>{if(e.mode===`play`&&n.current!==null){let{focused:e,screen:t,scrollTop:r}=n.current;e.focus({preventScroll:!0}),t.scrollTop=r}},[e]),{handleOpenTrainer:S.useCallback(e=>{n.current=w(e),window.history.pushState(null,``,e.href),t(C(`linked`))},[]),handleReturn:S.useCallback(()=>{let{hash:e,pathname:n,search:r}=window.location;window.history.replaceState(window.history.state,``,`${n}${d(r)}${e}`),t(C(`returned`))},[]),view:e}}var S,C,w,T;function E(){return(E=e((()=>{o(),f(),S=r(),y(),C=e=>({hand:b(window.location.search),mode:e}),w=e=>{let t=document.querySelector(`.${a}:not([hidden])`);return t===null?null:{focused:e,screen:t,scrollTop:t.scrollTop}},T=e=>p(window.location.search)?{mode:`play`}:e.mode===`play`?C(`linked`):e})))()}function D(e){let{handleOpenTrainer:t,handleReturn:n,view:r}=x(),{initialSortOrder:i}=e,[a,o]=O.useState(null),l=a??i??null,{loadGoogleAnalytics:u,trackEvent:d}=e,f=O.useCallback((...e)=>{if(c())try{let t=s();u(t.consented),d(t,...e)}catch{}},[u,d]),p=r.mode===`play`;return k.jsxs(k.Fragment,{children:[p||r.mode===`linked`?k.jsx(O.Suspense,{fallback:p?m({message:`Loading hand…`,onReturn:n,role:`status`}):null,children:k.jsx(A,{initialSortOrder:l,isHidden:!p,onOpenTrainer:t,onReturn:n,onSortOrderChange:o,reportEvent:f})}):null,p?null:O.createElement(v,{...e,...`hand`in r?r.hand:null,headingRef:r.mode===`trainer`?null:j,...r.mode===`returned`&&a!==null?{initialSortOrder:a}:null})]})}var O,k,A,j;function M(){return(M=e((()=>{O=r(),h(),_(),u(),E(),k=i(),t(),A=O.lazy(()=>n(()=>import(`./PlayBotHand-BMtueR0k.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:g})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48]),import.meta.url)),j=e=>{e?.focus()},D.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var N,P,F,I,L,R,z;function B(){return(B=e((()=>{M(),u(),{expect:N,fn:P}=__STORYBOOK_MODULE_TEST__,F={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:P(),trackEvent:P()},component:D,title:`TrainerEntry`},I={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to trainer`});await t.click(n),await N(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},L=()=>{throw new DOMException(`The quota is full.`,`QuotaExceededError`)},R={beforeEach:()=>(l(),()=>l()),play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Decline`}),r=Reflect.get(localStorage,`setItem`);Reflect.set(localStorage,`setItem`,L);try{await t.click(n),await N(e.getByText(/We couldn't save your choice\./u)).toBeVisible()}finally{Reflect.set(localStorage,`setItem`,r)}}},z=[`ReturnFromPlay`,`DeclineWithFullStorage`],I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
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
}`,...I.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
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
}`,...R.parameters?.docs?.source}}}})))()}B();export{R as DeclineWithFullStorage,I as ReturnFromPlay,z as __namedExportsOrder,F as default};