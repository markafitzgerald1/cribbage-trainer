import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{a as t,c as n,i as r,t as i,u as a}from"./stories.common-C2opdlRq.js";import{i as o,n as s,t as c}from"./discardTallyNoise.test.common-DsKZbw3a.js";import{n as l,t as u}from"./MistakeQueueDialog-BB96yPPl.js";import{a as d,n as f}from"./MistakeQueueDialog.test.common-DqJQ8odv.js";var p,m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k;function A(){return(A=e((()=>{o(),t(),l(),d(),{expect:p,fn:m,within:h}=__STORYBOOK_MODULE_TEST__,g=f.createSampleMistakeTally(),_=f.createAllMasteredTally(),v=f.createEmptyMistakeTally(),y={args:{initialQuantileFilter:`all`,initialRoleFilter:`all`,initialSortOrder:`priority`,initialStatusFilter:`active`,onClose:m(),onStartAutoDrill:m(),onStartDrill:m(),show:!0,tally:g},component:u,tags:[`autodocs`],title:`MistakeQueueDialog`},b={play:async({canvasElement:e})=>{await r(e,`Practice queue`),await a(e,`Highest loss`),await a(e,`Priority`)}},x={play:async({canvasElement:e})=>{await a(e,`Dealer`)}},S={play:async({canvasElement:e})=>{await a(e,`Mastered`)}},C={args:{initialStatusFilter:`all`},play:async({canvasElement:e})=>{await a(e,/^High severity/u)}},w={args:{tally:_},play:async({canvasElement:e})=>{await r(e,`All mistake hands mastered!`)}},T={args:{tally:v},play:async({canvasElement:e})=>{await r(e,/No mistake hands recorded yet/iu)}},E={play:n},D={play:async({args:e,canvasElement:t})=>{h(t).getAllByRole(`button`,{name:`Practice this`})[0]?.click(),await p(e.onStartDrill).toHaveBeenCalledTimes(1),await i(t,`Start drill`,e.onStartAutoDrill)}},O={args:{tally:{...g,records:[{...s,decisionActiveMs:12600},{...c,decisionActiveMs:0}]}},play:async({canvas:e,canvasElement:t})=>{await p(e.queryByText(`Decision time: 12.6 s`)).toBeNull(),await a(t,`Longest time`),await p(e.getAllByText(/^Decision time/u).map(e=>e.textContent)).toStrictEqual([`Decision time: 12.6 s`,`Decision time: 0.0 s`]),await p(e.getAllByText(`Best choice`)).toHaveLength(1)}},k=[`DefaultOpen`,`FilterByRole`,`FilterByStatus`,`FilterByQuantile`,`AllMasteredEmptyState`,`EmptyQueueNotice`,`DismissWithEscape`,`StartDrillFromCard`,`BrowseByDecisionTime`],b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    await expectStoryTextVisible(canvasElement, "Practice queue");
    await selectStoryRadioOption(canvasElement, "Highest loss");
    await selectStoryRadioOption(canvasElement, "Priority");
  }
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    await selectStoryRadioOption(canvasElement, "Dealer");
  }
}`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }) => {
    await selectStoryRadioOption(canvasElement, "Mastered");
  }
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  args: {
    initialStatusFilter: "all"
  },
  play: async ({
    canvasElement
  }) => {
    await selectStoryRadioOption(canvasElement, /^High severity/u);
  }
}`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    tally: allMasteredTally
  },
  play: async ({
    canvasElement
  }) => {
    await expectStoryTextVisible(canvasElement, "All mistake hands mastered!");
  }
}`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`{
  args: {
    tally: emptyMistakeTally
  },
  play: async ({
    canvasElement
  }) => {
    await expectStoryTextVisible(canvasElement, /No mistake hands recorded yet/iu);
  }
}`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  play: playStoryEscape
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  play: async ({
    args,
    canvasElement
  }) => {
    within(canvasElement).getAllByRole("button", {
      name: "Practice this"
    })[0]?.click();
    await expect(args.onStartDrill).toHaveBeenCalledTimes(1);
    await clickStoryButtonExpectingCall(canvasElement, "Start drill", args.onStartAutoDrill);
  }
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    tally: {
      ...sampleTally,
      records: [{
        ...RECORDED_OPTIMAL,
        decisionActiveMs: 12600
      }, {
        ...RECORDED_MISTAKE,
        decisionActiveMs: 0
      }]
    }
  },
  play: async ({
    canvas,
    canvasElement
  }) => {
    await expect(canvas.queryByText("Decision time: 12.6 s")).toBeNull();
    await selectStoryRadioOption(canvasElement, "Longest time");
    await expect(canvas.getAllByText(/^Decision time/u).map(badge => badge.textContent)).toStrictEqual(["Decision time: 12.6 s", "Decision time: 0.0 s"]);
    await expect(canvas.getAllByText("Best choice")).toHaveLength(1);
  }
}`,...O.parameters?.docs?.source}}}})))()}A();export{w as AllMasteredEmptyState,O as BrowseByDecisionTime,b as DefaultOpen,E as DismissWithEscape,T as EmptyQueueNotice,C as FilterByQuantile,x as FilterByRole,S as FilterByStatus,D as StartDrillFromCard,k as __namedExportsOrder,y as default};