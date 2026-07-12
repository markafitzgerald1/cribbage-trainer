const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./PlayBotHand-b4S1x0Yk.js","./rolldown-runtime-Dxh6kD9_.js","./react-D_lY8FQD.js","./jsx-runtime-tLXMZmm6.js","./Card-DuEwdzB6.js","./CardLabel-BRmIOhZK.js","./CardLabel-8sEcWrVe.css","./useCostliestList-B0ksn5QK.js","./CardBack-DW-NOrdZ.js","./CardBack-B_OjYSen.css","./isObject-DTjrd1m4.js","./isFiniteNonNegative-CA3RRKoB.js","./PlayBotHand.module-BXPchFFg.js","./PlayBotHand-C4HDWbYf.css","./Trainer.module-CmhYeoPH.js","./Trainer-ojZ3sSKD.css","./classifyMistake-zEMyJcy8.js","./expectedCribPoints-BYFqXVym.js","./expectedPlayPoints-DLfLUajE.js","./PossibleHandCard-Bbb9Xgqp.js","./PossibleHandCard-B0v73R5k.css","./sortCards-Cf314Fe9.js","./SortOrder-Dqg5zgW3.js","./SortOrderName-wXAb5P2O.js","./CostliestPlays-C5w_4DS6.js","./expectedTables-CX3Y_FnW.js","./preload-helper-DjmV1yly.js","./tableIdentity-DolA-YFm.js","./trainingTelemetry-BX5hfh12.js","./decisionTime-aAd5z-vN.js","./privacyPolicyVersion-CgH8vN0A.js","./Hand.module-CNY8XB8H.js","./Hand-DSRL55ZN.css","./HandCard.module-cqyb19_2.js","./HandCard-xZoaBcn_.css","./PracticeDrillPanel.module-BNiGfMwu.js","./PracticeDrillPanel-7YMkYGVm.css","./HandReview-67eGUSvg.js","./CostliestDiscards-D69N2J9k.js","./urlAnalysisState-D34QOYcH.js","./useRetryFocus-DVUsUl-V.js","./playUncertainty-BM70RNHk.js","./recordedAdmission-DhwlReIn.js","./oppositeRoleLoss-ks1F1B7l.js","./recordedHistory-BeMSMswH.js","./handKey-DY6KgNxT.js","./ScoredPossibleKeepDiscards.module-BXm5SxaP.js","./ScoredPossibleKeepDiscards-CgVvHMKz.css","./openingPlaysText-25UXcfNN.js","./discardVerdict-B72djmhe.js","./RoleLossPairText-jExId8Vk.js","./RoleLossPairText-BKA6e2vL.css","./NoiseVerdictBadge-D_0TtIOz.js","./dealHand-BhKoMQrt.js","./SortOrderInput-jYo1zatE.js","./SortOrderInput-BSWgq4pA.css","./PlayUnavailable-BrlBfljd.js","./useSortOrder-DL9uUkbB.js"])))=>i.map(i=>d[i]);
import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./preload-helper-DjmV1yly.js";import{t as r}from"./react-D_lY8FQD.js";import{t as i}from"./jsx-runtime-tLXMZmm6.js";import{tt as a,x as o}from"./PlayBotHand.module-BXPchFFg.js";import{a as s,c,i as l,n as u,s as d}from"./urlAnalysisState-D34QOYcH.js";import{E as f,d as p,w as m,x as h}from"./decisionTime-aAd5z-vN.js";import{i as g,r as _,t as v}from"./PlayUnavailable-BrlBfljd.js";import{n as y,t as b}from"./Trainer-D-jhyl_D.js";import{n as x,t as S}from"./getInitialProps-gnXuTvZP.js";function C(){let[e,t]=w.useState(()=>({mode:l(window.location.search)?`play`:`trainer`})),[n,r]=w.useState(0),[i,a]=w.useState(!1),o=w.useRef(null),s=w.useRef(!1);return w.useEffect(()=>{let e=()=>{o.current=O(document.activeElement)??o.current,t(k(s.current?`returned`:`linked`)),s.current=!1};return window.addEventListener(`popstate`,e),()=>{window.removeEventListener(`popstate`,e)}},[]),w.useLayoutEffect(()=>{if(e.mode===`play`&&o.current!==null){let{focused:e,screen:t,scrollTop:n}=o.current;e.focus({preventScroll:!0}),t.scrollTop=n}},[e]),{handleOpenTrainer:w.useCallback(e=>{o.current=O(e),window.history.pushState(null,``,e.href),r(e=>e+1),a(!0),t(D(`linked`))},[]),handlePlay:w.useCallback(()=>{let{hash:e,pathname:n,search:r}=window.location;window.history.pushState(T,``,`${n}${u(r)}${e}`),t({isFromButton:!0,mode:`play`})},[]),handleReturn:w.useCallback(()=>{let{hash:e,pathname:n,search:i}=window.location;E(window.history.state)?(s.current=!0,window.history.back()):(window.history.replaceState(window.history.state,``,`${n}${c(i)}${e}`),r(e=>e+1),t(D(`returned`)))},[]),hasOpenedReview:i,trainerKey:n,view:e}}var w,T,E,D,O,k;function A(){return(A=e((()=>{o(),s(),w=r(),x(),T={isPlayFromTrainer:!0},E=e=>typeof e==`object`&&!!e&&`isPlayFromTrainer`in e,D=e=>({hand:S(window.location.search),mode:e}),O=e=>{let t=document.querySelector(`.${a}:not([hidden])`);return t===null?null:{focused:e,screen:t,scrollTop:t.scrollTop}},k=e=>t=>l(window.location.search)?{mode:`play`}:t.mode===`play`?D(e):t})))()}function j(e){let{handleOpenTrainer:t,handlePlay:n,handleReturn:r,hasOpenedReview:i,trainerKey:a,view:o}=C(),{initialSortOrder:s}=e,[c,l]=M.useState(null),u=c??s??null,{loadGoogleAnalytics:p,trackEvent:h}=e,[_,v]=M.useState(0),y=M.useRef(new Set),x=M.useCallback((...e)=>{let t=f();if(e[0]===`play_hand_started`&&!t&&y.current.add(e[1].tryId),t&&!(e[0]===`play_error`&&e[1].stage===`deal`&&y.current.has(e[1].tryId)))try{let t=m();p(t.consented),h(t,...e)}catch{}},[p,h]),S=M.useCallback(()=>{l(d(window.location.search).sortOrder),v(e=>e+1),n()},[n]),w=o.mode===`play`,[T,E]=M.useState(null);return!w&&T?.key!==a&&E({key:a,view:o}),w&&i&&T!==null&&E(null),N.jsxs(N.Fragment,{children:[o.mode===`trainer`?null:N.jsx(M.Suspense,{fallback:w?g({message:`Loading hand…`,onReturn:r,role:`status`}):null,children:N.jsx(P,{headingRef:o.mode===`play`&&o.isFromButton?F:null,initialSortOrder:u,isHidden:!w,onOpenTrainer:t,onReturn:r,onSortOrderChange:l,opening:_,reportEvent:x})}),T===null?null:M.createElement(b,{...e,...`hand`in T.view?T.view.hand:null,headingRef:w||o.mode===`trainer`?null:F,key:T.key,onPlayHand:S,playVisit:{isAway:w,sortOrder:o.mode===`returned`?c:null},...T.view.mode===`returned`&&c!==null?{initialSortOrder:c}:null})]})}var M,N,P,F;function I(){return(I=e((()=>{M=r(),_(),y(),h(),s(),A(),N=i(),t(),P=M.lazy(()=>n(()=>import(`./PlayBotHand-b4S1x0Yk.js`).then(e=>(e.r(),e.n)).then(e=>({default:e.PlayBotHand}),()=>({default:v})),__vite__mapDeps([0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57]),import.meta.url)),F=e=>{e?.focus()},j.__docgenInfo={description:``,methods:[],displayName:`TrainerEntry`}})))()}var L,R,z,B,V,H,U;function W(){return(W=e((()=>{I(),h(),{expect:L,fn:R}=__STORYBOOK_MODULE_TEST__,z={args:{generateRandomNumber:()=>0,loadGoogleAnalytics:R(),trackEvent:R()},component:j,title:`TrainerEntry`},B={beforeEach:()=>{let e=window.location.href,t=window.history.state,n=new URL(e);return n.searchParams.set(`play`,`1`),window.history.replaceState(t,``,n),()=>window.history.replaceState(t,``,e)},play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Back to discard trainer`});await t.click(n),await L(e.getByRole(`heading`,{name:`Cribbage Trainer`})).toHaveFocus()}},V=()=>{throw new DOMException(`The quota is full.`,`QuotaExceededError`)},H={beforeEach:()=>(p(),()=>p()),play:async({canvas:e,userEvent:t})=>{let n=await e.findByRole(`button`,{name:`Decline`}),r=Reflect.get(localStorage,`setItem`);Reflect.set(localStorage,`setItem`,V);try{await t.click(n),await L(e.getByText(/We couldn't save your choice\./u)).toBeVisible()}finally{Reflect.set(localStorage,`setItem`,r)}}},U=[`ReturnFromPlay`,`DeclineWithFullStorage`],B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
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
      name: "Back to discard trainer"
    });
    await userEvent.click(back);
    await expect(canvas.getByRole("heading", {
      name: "Cribbage Trainer"
    })).toHaveFocus();
  }
}`,...B.parameters?.docs?.source}}},H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`{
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
}`,...H.parameters?.docs?.source}}}})))()}W();export{H as DeclineWithFullStorage,B as ReturnFromPlay,U as __namedExportsOrder,z as default};