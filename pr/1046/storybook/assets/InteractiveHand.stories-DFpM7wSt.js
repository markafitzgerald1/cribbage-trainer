import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t,u as n}from"./Card-D0ULrYYh.js";import{n as r,t as i}from"./SortOrder-CEtbOzlr.js";import{t as a}from"./SortOrderName-CZNMd6op.js";import{a as o,d as s,n as c}from"./stories.common-C2opdlRq.js";import{s as l,t as u}from"./expectedCribPoints-CuzFjpg4.js";import{o as d,t as f,u as p}from"./PracticeDrillPanel.test.common-CetS_-1i.js";import{n as m,t as h}from"./InteractiveHand-CHhkb-s5.js";function g(e){return{args:{cribRole:u.Dealer,dealtCards:s(b),onCardChange:()=>null,onDeal:()=>null,onEnterCards:()=>null,onSortOrderChange:()=>null,sortOrder:e}}}var _,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I;function L(){return(L=e((()=>{r(),o(),d(),n(),l(),m(),{expect:_,within:v}=__STORYBOOK_MODULE_TEST__,y={argTypes:c(`sortOrder`,a),component:h,parameters:{layout:`centered`},tags:[`autodocs`],title:`InteractiveHand`},b=[t.JACK,t.FIVE,t.JACK,t.ACE,t.FOUR,t.QUEEN],x=g(i.DealOrder),S=g(i.Descending),C=g(i.Ascending),w=e=>({args:{...g(i.DealOrder).args,practiceDrill:e}}),T={...w(f({phase:`choosing`})),play:async({canvasElement:e})=>{let t=v(e);await _(t.getByRole(`region`,{name:`Practice drill`})).toBeVisible();let n=t.queryAllByRole(`button`,{name:/^(?:Deal|Enter cards)$/u});await _(n).toHaveLength(0)}},E=w(f({phase:`revealed`,verdict:p()})),D=e=>({args:{...g(i.DealOrder).args,uncountedReason:e}}),O=D(`linked`),k=D(`seeded`),A=D(`entered`),j=D(`restored`),M=D(`revised`),N=D(`decided`),P=D(`drill`),F={args:{...g(i.DealOrder).args,dealtCards:s(b,[0,1]),decisionActiveMs:4200},play:async({canvasElement:e})=>{await _(v(e).getAllByRole(`checkbox`,{checked:!0})).toHaveLength(4),await _(v(e).getByText(`Decided in 4.2 s`)).toBeVisible()}},I=[`JackFiveJackAceFourQueenDealOrder`,`JackFiveJackAceFourQueenDescending`,`JackFiveJackAceFourQueenAscending`,`WithPracticeDrillChoosing`,`WithPracticeDrillVerdict`,`NotCountedLinkedHand`,`NotCountedSeededHand`,`NotCountedEnteredHand`,`NotCountedRestoredHand`,`NotCountedRevisedHand`,`NotCountedDecidedHand`,`NotCountedDrillHand`,`WithDecisionTime`],x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`createStory(SortOrder.DealOrder)`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`createStory(SortOrder.Descending)`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`createStory(SortOrder.Ascending)`,...C.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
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
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`drillStory(basePanelArgs({
  phase: "revealed",
  verdict: sampleVerdict()
}))`,...E.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`uncountedStory("linked")`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`uncountedStory("seeded")`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`uncountedStory("entered")`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`uncountedStory("restored")`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`uncountedStory("revised")`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`uncountedStory("decided")`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`uncountedStory("drill")`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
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
}`,...F.parameters?.docs?.source}}}})))()}L();export{C as JackFiveJackAceFourQueenAscending,x as JackFiveJackAceFourQueenDealOrder,S as JackFiveJackAceFourQueenDescending,N as NotCountedDecidedHand,P as NotCountedDrillHand,A as NotCountedEnteredHand,O as NotCountedLinkedHand,j as NotCountedRestoredHand,M as NotCountedRevisedHand,k as NotCountedSeededHand,F as WithDecisionTime,T as WithPracticeDrillChoosing,E as WithPracticeDrillVerdict,I as __namedExportsOrder,y as default};