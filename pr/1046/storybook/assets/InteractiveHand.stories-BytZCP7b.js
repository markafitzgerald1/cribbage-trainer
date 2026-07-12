import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{c as t,l as n,o as r,t as i,u as a}from"./Card-DuEwdzB6.js";import{n as o,t as s}from"./SortOrder-Dqg5zgW3.js";import{t as c}from"./SortOrderName-wXAb5P2O.js";import{a as l,d as u,n as d}from"./stories.common-w2wTc9nE.js";import{s as f,t as p}from"./expectedCribPoints-BYFqXVym.js";import{o as m,t as h,u as g}from"./PracticeDrillPanel.test.common-Cp93IZmh.js";import{n as _,t as v}from"./InteractiveHand-DNjo6FdN.js";function y(e){return{args:{cribRole:p.Dealer,dealtCards:u(C),onCardChange:()=>null,onDeal:()=>null,onEnterCards:()=>null,onSortOrderChange:()=>null,sortOrder:e}}}var b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z;function B(){return(B=e((()=>{a(),o(),l(),m(),f(),_(),{expect:b,within:x}=__STORYBOOK_MODULE_TEST__,S={argTypes:d(`sortOrder`,c),component:v,parameters:{layout:`centered`},tags:[`autodocs`],title:`InteractiveHand`},C=[i.JACK,i.FIVE,n(r.JACK,t.DIAMONDS),i.ACE,i.FOUR,i.QUEEN],w=y(s.DealOrder),T=y(s.Descending),E=y(s.Ascending),D=e=>({args:{...y(s.DealOrder).args,practiceDrill:e}}),O={...D(h({phase:`choosing`})),play:async({canvasElement:e})=>{let t=x(e);await b(t.getByRole(`region`,{name:`Practice drill`})).toBeVisible();let n=t.queryAllByRole(`button`,{name:/^(?:Deal|Enter cards)$/u});await b(n).toHaveLength(0)}},k=D(h({phase:`revealed`,verdict:g()})),A=e=>({args:{...y(s.DealOrder).args,uncountedReason:e}}),j=A(`linked`),M=A(`seeded`),N=A(`entered`),P=A(`restored`),F=A(`revised`),I=A(`decided`),L=A(`drill`),R={args:{...y(s.DealOrder).args,dealtCards:u(C,[0,1]),decisionActiveMs:4200},play:async({canvasElement:e})=>{await b(x(e).getAllByRole(`checkbox`,{checked:!0})).toHaveLength(4),await b(x(e).getByText(`Decided in 4.2 s`)).toBeVisible()}},z=[`JackFiveJackAceFourQueenDealOrder`,`JackFiveJackAceFourQueenDescending`,`JackFiveJackAceFourQueenAscending`,`WithPracticeDrillChoosing`,`WithPracticeDrillVerdict`,`NotCountedLinkedHand`,`NotCountedSeededHand`,`NotCountedEnteredHand`,`NotCountedRestoredHand`,`NotCountedRevisedHand`,`NotCountedDecidedHand`,`NotCountedDrillHand`,`WithDecisionTime`],w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`createStory(SortOrder.DealOrder)`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`createStory(SortOrder.Descending)`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`createStory(SortOrder.Ascending)`,...E.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  ...drillStory(basePanelArgs({
    phase: "choosing"
  })),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole("region", {
      name: "Practice drill"
    })).toBeVisible();
    const handActions = canvas.queryAllByRole("button", {
      name: /^(?:Deal|Enter cards)$/u
    });
    await expect(handActions).toHaveLength(0);
  }
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`drillStory(basePanelArgs({
  phase: "revealed",
  verdict: sampleVerdict()
}))`,...k.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`uncountedStory("linked")`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`uncountedStory("seeded")`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`uncountedStory("entered")`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`uncountedStory("restored")`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`uncountedStory("revised")`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`uncountedStory("decided")`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`uncountedStory("drill")`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  args: {
    ...createStory(SortOrder.DealOrder).args,
    dealtCards: toDealtCards(SAMPLE_HAND, [0, 1]),
    decisionActiveMs: 4200
  },
  play: async ({
    canvasElement
  }) => {
    await expect(within(canvasElement).getAllByRole("checkbox", {
      checked: true
    })).toHaveLength(4);
    await expect(within(canvasElement).getByText("Decided in 4.2 s")).toBeVisible();
  }
}`,...R.parameters?.docs?.source}}}})))()}B();export{E as JackFiveJackAceFourQueenAscending,w as JackFiveJackAceFourQueenDealOrder,T as JackFiveJackAceFourQueenDescending,I as NotCountedDecidedHand,L as NotCountedDrillHand,N as NotCountedEnteredHand,j as NotCountedLinkedHand,P as NotCountedRestoredHand,F as NotCountedRevisedHand,M as NotCountedSeededHand,R as WithDecisionTime,O as WithPracticeDrillChoosing,k as WithPracticeDrillVerdict,z as __namedExportsOrder,S as default};