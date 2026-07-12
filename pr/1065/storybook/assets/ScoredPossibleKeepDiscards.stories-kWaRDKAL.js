import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{p as t,t as n,u as r}from"./Card-DuEwdzB6.js";import{n as i,t as a}from"./SortOrder-Dqg5zgW3.js";import{t as ee}from"./SortOrderName-wXAb5P2O.js";import{a as te,d as o,f as s,l as c,n as ne,o as re}from"./stories.common-w2wTc9nE.js";import{i as ie,r as ae}from"./playUncertainty-CbeJcryx.js";import{s as l,t as u}from"./expectedCribPoints-BYFqXVym.js";import{a as oe,d as se,f as ce,i as le,m as ue,o as de,r as et,v as tt,y as nt}from"./useRetryFocus-DMQ0A7TF.js";import{D as rt,w as d}from"./classifyMistake-BCcA0E8E.js";import{c as it,i as at,l as ot,o as st,s as ct}from"./expectedTables-CMEMiLH2.js";import{n as lt,t as ut}from"./ScoredPossibleKeepDiscards-BM9GL52L.js";var f,p,m;function h(){return(h=e((()=>{nt(),ae(),l(),ue(),`0`.repeat(64),tt({discardKey:`A_2_Suited`,role:u.Dealer,slot:`total`,starterRank:`K`}),ie({handKey:`A_2_3_4`,role:u.Dealer}),f=(e,t)=>function(n){Reflect.set(n,e,t)},p=()=>new Promise(e=>{setTimeout(e,0)}),m=e=>{let t=[];return{loadCount:()=>t.length,settled:async()=>{await Promise.all(t),await p()},source:{getUncertaintySync:()=>null,loadUncertainty:()=>{let n=p().then(()=>{if(e===`reject`)throw Error(`offline`);return null});return t.push(n.catch(()=>null)),n}}}},f(`policy_uncertainty`,.01)})))()}var g,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,dt,en,tn,nn,rn,N,P,F,I,L,R,z,B,V,H,an,on,U,W,G,K,q,J,Y,X,Z,Q,$,sn;function cn(){return(cn=e((()=>{ct(),at(),r(),i(),te(),l(),ce(),rt(),lt(),oe(),et(),h(),{expect:g,fireEvent:_,fn:v,waitFor:y,within:b}=__STORYBOOK_MODULE_TEST__,x=!1,S=()=>x?(x=!1,Promise.reject(Error(`Fake load error`))):it(),C={argTypes:ne(`sortOrder`,ee),component:ut,parameters:{layout:`centered`},tags:[`autodocs`],title:`ScoredPossibleKeepDiscards`},w=(e,t)=>({args:{cribRole:u.Dealer,dealtCards:e,onAnalysisRendered:v(),onScoreSortKeyChange:v(),scoreSortKey:d.ExpectedNetPoints,sortOrder:t}}),T=o([n.JACK,n.SIX,n.FIVE,n.FOUR,n.KING,n.QUEEN],[0,1]),E=w(T,a.Descending),D={...w(T,a.Ascending),args:{...w(T,a.Ascending).args,cribRole:u.Pone}},O=w(T,a.DealOrder),k={...E,play:c},A={...k,play:re},j={...A,args:{...A.args,cribRole:u.Pone}},M={...E,args:{...E.args,scoreSortKey:d.ExpectedHandPoints},play:async({canvasElement:e})=>{let t=b(e);await s(t);let n=await t.findByRole(`columnheader`,{name:`Expected hand points`});await g(n).toHaveAttribute(`aria-sort`,`descending`)}},dt=e=>{let{textDecorationLine:t,textDecorationThickness:n}=getComputedStyle(e);return`${t} ${n===`auto`?`auto`:`set`}`},en=e=>{let t=getComputedStyle(e,`::before`),n=getComputedStyle(e,`::after`);return[t.content,n.content,n.borderTopStyle,n.borderBottomStyle,t.forcedColorAdjust,n.forcedColorAdjust].join(` `)},tn=e=>{let[t,n]=e.querySelectorAll(`button > span`);return{arrow:n?en(n):``,underline:t?dt(t):``}},nn=async e=>(await s(b(e)),b(e).getAllByRole(`columnheader`).filter(e=>e.querySelector(`button`)!==null)),rn=e=>{let t=e.querySelector(`button > span:last-child`),n=e=>{let n=getComputedStyle(t,e);return Math.round(100*parseFloat(n.top)/parseFloat(n.fontSize))/100};return[n(`::before`),n(`::after`)]},N=async(e,t)=>{let n=await nn(e),r={arrow:`none none none none auto auto`,underline:`none auto`},i=n[2];await g(i).toHaveAttribute(`aria-sort`,t),await g(rn(i)).toStrictEqual(t===`ascending`?[.6,.25]:[.25,.8]),await g(n.map(tn)).toStrictEqual([r,r,{arrow:`"" "" ${t===`ascending`?`none solid`:`solid none`} none none`,underline:`underline set`},r,r])},P={...D,args:{...D.args,scoreSortKey:d.ExpectedHandAndCribPoints},play:({canvasElement:e})=>N(e,`descending`)},F={...P,args:{...P.args,analysisOrder:`ascending`},play:({canvasElement:e})=>N(e,`ascending`)},I=async(e,t)=>{let n=b(e);return await s(n),await y(async()=>{await g(e.querySelector(`figcaption`)).not.toBeNull()},{timeout:se*2}),await g(e.querySelector(`figcaption`)).toHaveTextContent(t),n},L={...w(o(t(`9D,9C,9H,4C,4H,3S`),[0,5]),a.Descending),play:async({canvasElement:e})=>{let t=(await I(e,`Sub-optimal: 3.37 dealer, 0.00 pone`)).getByText(`0.00 pone`),n=window.getComputedStyle(t),r=t.parentElement;await g(n.textDecorationLine).toBe(`underline`),await g(n.textDecorationThickness).toBe(`2px`),await g(n.color).toBe(window.getComputedStyle(r).color)}},R=w(o(t(`KH,QS,10D,9C,6S,5H`),[0,4]),a.Descending),z={...R,args:{...R.args,cribRole:u.Pone},play:async({canvasElement:e})=>{let t=await I(e,`Sub-optimal: 0.58 pts lost`);await g(t.queryByText(/dealer/u)).toBeNull()}},B=m(`resolve`),V=B.source,H=async e=>(await c(e),b(e.canvasElement)),an=/^\u00b1\d+\.\d\d$/u,on=/\u00b1\d+\.\d\d/u,U=async(e,t)=>{let n=await H(e);return await B.settled(),await y(async()=>{await g(n.queryAllByText(an)).toHaveLength(t)},{timeout:1e4}),n},W=(e,t,n)=>({...k,args:{...k.args,cribUncertaintySource:e,playUncertaintySource:t},play:async e=>{let t=await U(e,1);await g(t.getByRole(`button`,{name:n})).toHaveTextContent(on)}}),G=W(de,V,/Crib avg/u),K=W(V,le,/You - Opp/u),q={...k,play:async e=>{let t=await H(e),n=()=>_.click(t.getByRole(`button`,{name:/You - Opp/u})),r=()=>t.queryByText(/near-optimally/u);await g(r()).toBeNull(),await n(),await g(await t.findByText(`Assumes both players peg near-optimally`)).toBeVisible(),await n(),await g(r()).toBeNull()}},J={...k,args:{...k.args,cribUncertaintySource:V,playUncertaintySource:V},play:async e=>{let t=await U(e,0);await g(await t.findByText(`Crib avg`)).toBeVisible()}},Y={getUncertaintySync:()=>null,loadUncertainty:()=>Promise.resolve({totals:{get:()=>.25}})},X=w(o(t(`4H,5D,KH,6H,8C,KC`),[2,5]),a.Descending),Z={...X,args:{...X.args,cribRole:u.Dealer,cribUncertaintySource:Y,playUncertaintySource:Y},play:async({canvasElement:e})=>{let t=await I(e,`Within noise: 0.12 pts lost`);await g(t.queryByText(/Sub-optimal/u)).toBeNull()}},Q={...E,args:{...E.args,loadCribTable:S},loaders:[()=>{x=!0,ot(null),st(null)}],play:async({canvasElement:e})=>{let t=b(e),n=await t.findByRole(`button`,{name:/Retry/u});await g(n).toBeVisible(),await _.click(n),await s(t)}},$={...E,args:{...E.args,drillPreviousDiscard:`KC,QS`,isPracticeDrill:!0},play:async({canvasElement:e})=>{let t=b(e);await s(t);let n=await t.findByRole(`row`,{name:`Earlier drill discard.`});await g(n).toHaveAttribute(`data-is-earlier-choice`,`true`),await g(n).toHaveAttribute(`id`,`drill-earlier-choice-row`)}},sn=[`JackSixFiveFourKingQueenSortedDescending`,`JackSixFiveFourKingQueenSortedAscending`,`JackSixFiveFourKingQueenSortedDealOrder`,`Expanded`,`DoubleExpanded`,`DoubleExpandedPone`,`SortedByHandPoints`,`SortedByHandAndCribPoints`,`WorstFirstByHandAndCribPoints`,`RoleLossPair`,`RoleLossWithheld`,`CribUncertainty`,`PlayUncertainty`,`PlayAssumption`,`UncertaintyUnavailable`,`WithinSimulationNoise`,`LoadError`,`InDrillReviewWithEarlierChoiceHighlighted`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`createStory(dealtCards, SortOrder.Descending)`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  ...createStory(dealtCards, SortOrder.Ascending),
  args: {
    ...createStory(dealtCards, SortOrder.Ascending).args,
    cribRole: CribRole.Pone
  }
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`createStory(dealtCards, SortOrder.DealOrder)`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  ...JackSixFiveFourKingQueenSortedDescending,
  play: playToggle
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  ...Expanded,
  play: playDoubleExpanded
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  ...DoubleExpanded,
  args: {
    ...DoubleExpanded.args,
    cribRole: CribRole.Pone
  }
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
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
}`,...M.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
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
}`,...$.parameters?.docs?.source}}}})))()}cn();export{G as CribUncertainty,A as DoubleExpanded,j as DoubleExpandedPone,k as Expanded,$ as InDrillReviewWithEarlierChoiceHighlighted,D as JackSixFiveFourKingQueenSortedAscending,O as JackSixFiveFourKingQueenSortedDealOrder,E as JackSixFiveFourKingQueenSortedDescending,Q as LoadError,q as PlayAssumption,K as PlayUncertainty,L as RoleLossPair,z as RoleLossWithheld,P as SortedByHandAndCribPoints,M as SortedByHandPoints,J as UncertaintyUnavailable,Z as WithinSimulationNoise,F as WorstFirstByHandAndCribPoints,sn as __namedExportsOrder,C as default};