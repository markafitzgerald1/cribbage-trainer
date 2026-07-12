import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{p as t,t as n,u as r}from"./Card-D0ULrYYh.js";import{n as i,t as a}from"./SortOrder-CEtbOzlr.js";import{t as ee}from"./SortOrderName-CZNMd6op.js";import{a as te,d as o,f as s,l as ne,n as re,o as ie}from"./stories.common-C2opdlRq.js";import{i as ae,r as oe}from"./playUncertainty-B30jVG-B.js";import{s as c,t as l}from"./expectedCribPoints-CuzFjpg4.js";import{_ as se,a as ce,d as le,f as ue,g as de,l as fe,o as pe,u as me}from"./useScoredDiscard-B7wh2isV.js";import{g as he,p as u}from"./analysis-B2jcez6H.js";import{c as ge,i as _e,n as ve,o as ye,s as be}from"./expectedPlayPointsTableLoader-C97kdfdb.js";import{n as xe,t as Se}from"./ScoredPossibleKeepDiscards-BWMFT3ut.js";var d,f,Ce;function we(){return(we=e((()=>{se(),oe(),c(),`0`.repeat(64),de({discardKey:`A_2_Suited`,role:l.Dealer,slot:`total`,starterRank:`K`}),ae({handKey:`A_2_3_4`,role:l.Dealer}),d=(e,t)=>function(n){Reflect.set(n,e,t)},f=()=>new Promise(e=>{setTimeout(e,0)}),Ce=e=>{let t=[];return{loadCount:()=>t.length,settled:async()=>{await Promise.all(t),await f()},source:{getUncertaintySync:()=>null,loadUncertainty:()=>{let n=f().then(()=>{if(e===`reject`)throw Error(`offline`);return null});return t.push(n.catch(()=>null)),n}}}},d(`policy_uncertainty`,.01)})))()}var p,m,h,g,_,v,Te,Ee,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,De,Oe,U,W,G,K,q,J,Y,X,Z,Q,$,ke;function Ae(){return(Ae=e((()=>{ye(),ve(),r(),i(),te(),c(),pe(),he(),xe(),le(),fe(),we(),{expect:p,fireEvent:m,fn:h,waitFor:g,within:_}=__STORYBOOK_MODULE_TEST__,v=!1,Te=()=>v?(v=!1,Promise.reject(Error(`Fake load error`))):be(),Ee={argTypes:re(`sortOrder`,ee),component:Se,parameters:{layout:`centered`},tags:[`autodocs`],title:`ScoredPossibleKeepDiscards`},y=(e,t)=>({args:{cribRole:l.Dealer,dealtCards:e,onAnalysisRendered:h(),onScoreSortKeyChange:h(),scoreSortKey:u.ExpectedNetPoints,sortOrder:t}}),b=o([n.JACK,n.SIX,n.FIVE,n.FOUR,n.KING,n.QUEEN],[0,1]),x=y(b,a.Descending),S={...y(b,a.Ascending),args:{...y(b,a.Ascending).args,cribRole:l.Pone}},C=y(b,a.DealOrder),w={...x,play:ne},T={...w,play:ie},E={...T,args:{...T.args,cribRole:l.Pone}},D={...x,args:{...x.args,scoreSortKey:u.ExpectedHandPoints},play:async({canvasElement:e})=>{let t=_(e);await s(t);let n=await t.findByRole(`columnheader`,{name:`Expected hand points`});await p(n).toHaveAttribute(`aria-sort`,`descending`)}},O=e=>{let{textDecorationLine:t,textDecorationThickness:n}=getComputedStyle(e);return`${t} ${n===`auto`?`auto`:`set`}`},k=e=>{let t=getComputedStyle(e,`::before`),n=getComputedStyle(e,`::after`);return[t.content,n.content,n.borderTopStyle,n.borderBottomStyle,t.forcedColorAdjust,n.forcedColorAdjust].join(` `)},A=e=>{let[t,n]=e.querySelectorAll(`button > span`);return{arrow:n?k(n):``,underline:t?O(t):``}},j=async e=>(await s(_(e)),_(e).getAllByRole(`columnheader`).filter(e=>e.querySelector(`button`)!==null)),M=e=>{let t=e.querySelector(`button > span:last-child`),n=e=>{let n=getComputedStyle(t,e);return Math.round(100*parseFloat(n.top)/parseFloat(n.fontSize))/100};return[n(`::before`),n(`::after`)]},N=async(e,t)=>{let n=await j(e),r={arrow:`none none none none auto auto`,underline:`none auto`},i=n[2];await p(i).toHaveAttribute(`aria-sort`,t),await p(M(i)).toStrictEqual(t===`ascending`?[.6,.25]:[.25,.8]),await p(n.map(A)).toStrictEqual([r,r,{arrow:`"" "" ${t===`ascending`?`none solid`:`solid none`} none none`,underline:`underline set`},r,r])},P={...S,args:{...S.args,scoreSortKey:u.ExpectedHandAndCribPoints},play:({canvasElement:e})=>N(e,`descending`)},F={...P,args:{...P.args,analysisOrder:`ascending`},play:({canvasElement:e})=>N(e,`ascending`)},I=async(e,t)=>{let n=_(e);return await s(n),await g(async()=>{await p(e.querySelector(`figcaption`)).not.toBeNull()},{timeout:ce*2}),await p(e.querySelector(`figcaption`)).toHaveTextContent(t),n},L={...y(o(t(`9D,9C,9H,4C,4H,3S`),[0,5]),a.Descending),play:async({canvasElement:e})=>{let t=(await I(e,`Sub-optimal: 3.37 dealer, 0.00 pone`)).getByText(`0.00 pone`),n=window.getComputedStyle(t),r=t.parentElement;await p(n.textDecorationLine).toBe(`underline`),await p(n.textDecorationThickness).toBe(`2px`),await p(n.color).toBe(window.getComputedStyle(r).color)}},R=y(o(t(`KH,QS,10D,9C,6S,5H`),[0,4]),a.Descending),z={...R,args:{...R.args,cribRole:l.Pone},play:async({canvasElement:e})=>{let t=await I(e,`Sub-optimal: 0.58 pts lost`);await p(t.queryByText(/dealer/u)).toBeNull()}},B=Ce(`resolve`),V=B.source,H=async e=>(await ne(e),_(e.canvasElement)),De=/^\u00b1\d+\.\d\d$/u,Oe=/\u00b1\d+\.\d\d/u,U=async(e,t)=>{let n=await H(e);return await B.settled(),await g(async()=>{await p(n.queryAllByText(De)).toHaveLength(t)},{timeout:1e4}),n},W=(e,t,n)=>({...w,args:{...w.args,cribUncertaintySource:e,playUncertaintySource:t},play:async e=>{let t=await U(e,1);await p(t.getByRole(`button`,{name:n})).toHaveTextContent(Oe)}}),G=W(ue,V,/Crib avg/u),K=W(V,me,/You - Opp/u),q={...w,play:async e=>{let t=await H(e),n=()=>m.click(t.getByRole(`button`,{name:/You - Opp/u})),r=()=>t.queryByText(/near-optimally/u);await p(r()).toBeNull(),await n(),await p(await t.findByText(`Assumes both players peg near-optimally`)).toBeVisible(),await n(),await p(r()).toBeNull()}},J={...w,args:{...w.args,cribUncertaintySource:V,playUncertaintySource:V},play:async e=>{let t=await U(e,0);await p(await t.findByText(`Crib avg`)).toBeVisible()}},Y={getUncertaintySync:()=>null,loadUncertainty:()=>Promise.resolve({totals:{get:()=>.25}})},X=y(o(t(`4H,5D,KH,6H,8C,KC`),[2,5]),a.Descending),Z={...X,args:{...X.args,cribRole:l.Dealer,cribUncertaintySource:Y,playUncertaintySource:Y},play:async({canvasElement:e})=>{let t=await I(e,`Within noise: 0.12 pts lost`);await p(t.queryByText(/Sub-optimal/u)).toBeNull()}},Q={...x,args:{...x.args,loadCribTable:Te},loaders:[()=>{v=!0,ge(null),_e(null)}],play:async({canvasElement:e})=>{let t=_(e),n=await t.findByRole(`button`,{name:/Retry/u});await p(n).toBeVisible(),await m.click(n),await s(t)}},$={...x,args:{...x.args,drillPreviousDiscard:`KC,QS`,isPracticeDrill:!0},play:async({canvasElement:e})=>{let t=_(e);await s(t);let n=await t.findByRole(`row`,{name:`Earlier drill discard.`});await p(n).toHaveAttribute(`data-is-earlier-choice`,`true`),await p(n).toHaveAttribute(`id`,`drill-earlier-choice-row`)}},ke=[`JackSixFiveFourKingQueenSortedDescending`,`JackSixFiveFourKingQueenSortedAscending`,`JackSixFiveFourKingQueenSortedDealOrder`,`Expanded`,`DoubleExpanded`,`DoubleExpandedPone`,`SortedByHandPoints`,`SortedByHandAndCribPoints`,`WorstFirstByHandAndCribPoints`,`RoleLossPair`,`RoleLossWithheld`,`CribUncertainty`,`PlayUncertainty`,`PlayAssumption`,`UncertaintyUnavailable`,`WithinSimulationNoise`,`LoadError`,`InDrillReviewWithEarlierChoiceHighlighted`],x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`createStory(dealtCards, SortOrder.Descending)`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  ...createStory(dealtCards, SortOrder.Ascending),
  args: {
    ...createStory(dealtCards, SortOrder.Ascending).args,
    cribRole: CribRole.Pone
  }
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`createStory(dealtCards, SortOrder.DealOrder)`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedDescending,
  play: playToggle
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  ...Expanded,
  play: playDoubleExpanded
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  ...DoubleExpanded,
  args: {
    ...DoubleExpanded.args,
    cribRole: CribRole.Pone
  }
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedDescending,
  args: {
    ...JackSixFiveFourKingQueenSortedDescending.args,
    scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandPoints
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    await waitForLoadingToDisappear(canvas);
    const handHeader = await canvas.findByRole("columnheader", {
      name: "Expected hand points"
    });
    await expect(handHeader).toHaveAttribute("aria-sort", "descending");
  }
}`,...D.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedAscending,
  args: {
    ...JackSixFiveFourKingQueenSortedAscending.args,
    scoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandAndCribPoints
  },
  play: ({
    canvasElement
  }) => assertHandAndCribMarker(canvasElement, "descending")
}`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  ...SortedByHandAndCribPoints,
  args: {
    ...SortedByHandAndCribPoints.args,
    analysisOrder: "ascending"
  },
  play: ({
    canvasElement
  }) => assertHandAndCribMarker(canvasElement, "ascending")
}`,...F.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  ...createStory(toDealtCards(parseHand("9D,9C,9H,4C,4H,3S"), [0, 5]), SortOrder.Descending),
  play: async ({
    canvasElement
  }) => {
    const canvas = await captionAfterLoad(canvasElement, "Sub-optimal: 3.37 dealer, 0.00 pone");

    /*
     * Assert what the reader sees rather than the class that produced it.
     * The underline is now the whole mark, so its thickness is pinned too:
     * the browser default is thinner and would satisfy a bare "underline"
     * while reading as a quirk of the font. The color is pinned to the
     * badge's own, because a brighter one here outshouted the figure that
     * matters — the cost under the role actually held.
     */
    const figure = canvas.getByText("0.00 pone");
    const rendered = window.getComputedStyle(figure);
    const badge = figure.parentElement as HTMLElement;
    await expect(rendered.textDecorationLine).toBe("underline");
    await expect(rendered.textDecorationThickness).toBe("2px");
    await expect(rendered.color).toBe(window.getComputedStyle(badge).color);
  }
}`,...L.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
  ...roleLossWithheldStory,
  args: {
    ...roleLossWithheldStory.args,
    cribRole: CribRole.Pone
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await captionAfterLoad(canvasElement, "Sub-optimal: 0.58 pts lost");

    // The caption is on screen with its single figure, so the reversed-role clause is absent rather than simply not rendered.
    await expect(canvas.queryByText(/dealer/u)).toBeNull();
  }
}`,...z.parameters?.docs?.source}}},G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`figureStory(shippedCribUncertainty, NO_UNCERTAINTY, /Crib avg/u)`,...G.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`figureStory(NO_UNCERTAINTY, shippedPlayUncertainty, /You - Opp/u)`,...K.parameters?.docs?.source}}},q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`{
  ...Expanded,
  play: async context => {
    const canvas = await expandedCanvas(context);
    const toggle = () => fireEvent.click(canvas.getByRole("button", {
      name: /You - Opp/u
    }));
    const note = () => canvas.queryByText(/near-optimally/u);
    await expect(note()).toBeNull();
    await toggle();
    await expect(await canvas.findByText("Assumes both players peg near-optimally")).toBeVisible();
    await toggle();
    await expect(note()).toBeNull();
  }
}`,...q.parameters?.docs?.source}}},J.parameters={...J.parameters,docs:{...J.parameters?.docs,source:{originalSource:`{
  ...Expanded,
  args: {
    ...Expanded.args,
    cribUncertaintySource: NO_UNCERTAINTY,
    playUncertaintySource: NO_UNCERTAINTY
  },
  play: async context => {
    const canvas = await expandedWithFigures(context, 0);
    await expect(await canvas.findByText("Crib avg")).toBeVisible();
  }
}`,...J.parameters?.docs?.source}}},Z.parameters={...Z.parameters,docs:{...Z.parameters?.docs,source:{originalSource:`{
  ...withinNoiseStory,
  args: {
    ...withinNoiseStory.args,
    cribRole: CribRole.Dealer,
    cribUncertaintySource: WIDE_NOISE,
    playUncertaintySource: WIDE_NOISE
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await captionAfterLoad(canvasElement, "Within noise: 0.12 pts lost");
    await expect(canvas.queryByText(/Sub-optimal/u)).toBeNull();
  }
}`,...Z.parameters?.docs?.source}}},Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedDescending,
  args: {
    ...JackSixFiveFourKingQueenSortedDescending.args,
    loadCribTable: failOnceLoader
  },
  loaders: [() => {
    failNextLoad = true;
    cribLoader.setTableSync(null);
    playLoader.setTableSync(null);
  }],
  play: async ({
    canvasElement
  }) => {
    const canvas = within(canvasElement);
    const retryButton = await canvas.findByRole("button", {
      name: /Retry/u
    });
    await expect(retryButton).toBeVisible();
    await fireEvent.click(retryButton);
    await waitForLoadingToDisappear(canvas);
  }
}`,...Q.parameters?.docs?.source}}},$.parameters={...$.parameters,docs:{...$.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedDescending,
  args: {
    ...JackSixFiveFourKingQueenSortedDescending.args,
    drillPreviousDiscard: "KC,QS",
    isPracticeDrill: true
  },
  play: async ({
    canvasElement
  }) => {
    const tableScope = within(canvasElement);
    await waitForLoadingToDisappear(tableScope);
    const row = await tableScope.findByRole("row", {
      name: "Earlier drill discard."
    });
    await expect(row).toHaveAttribute("data-is-earlier-choice", "true");
    await expect(row).toHaveAttribute("id", "drill-earlier-choice-row");
  }
}`,...$.parameters?.docs?.source}}}})))()}Ae();export{G as CribUncertainty,T as DoubleExpanded,E as DoubleExpandedPone,w as Expanded,$ as InDrillReviewWithEarlierChoiceHighlighted,S as JackSixFiveFourKingQueenSortedAscending,C as JackSixFiveFourKingQueenSortedDealOrder,x as JackSixFiveFourKingQueenSortedDescending,Q as LoadError,q as PlayAssumption,K as PlayUncertainty,L as RoleLossPair,z as RoleLossWithheld,P as SortedByHandAndCribPoints,D as SortedByHandPoints,J as UncertaintyUnavailable,Z as WithinSimulationNoise,F as WorstFirstByHandAndCribPoints,ke as __namedExportsOrder,Ee as default};