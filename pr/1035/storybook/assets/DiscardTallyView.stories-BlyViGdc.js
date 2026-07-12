import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{a as t,s as n}from"./stories.common-C2opdlRq.js";import{a as r,i,n as a,r as o,t as s}from"./discardTallyNoise.test.common-vf0lTxk1.js";import{n as c,t as l}from"./DiscardTallyView-Cb2xmtyk.js";import{a as u,i as d}from"./MistakeQueueDialog.test.common-BLKkF2yb.js";var f;function p(){return(p=e((()=>{f=(e={})=>({decisions:24,meanExpectedPointsLoss:.7361,optimalDecisions:9,skippedHands:0,todayDecisions:0,todayMeanExpectedPointsLoss:null,todayOptimalDecisions:0,todaySkippedHands:0,todayWithinNoiseDecisions:0,withinNoiseDecisions:0,...e})})))()}var m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z;function B(){return(B=e((()=>{i(),c(),u(),p(),t(),{expect:m,fn:h,userEvent:g,waitFor:_}=__STORYBOOK_MODULE_TEST__,v=d(),y={component:l,parameters:{layout:`centered`},tags:[`autodocs`],title:`DiscardTallyView`},b=(e,t)=>({args:{summary:e},play:async({canvas:e})=>{await m(e.getByText(t)).toBeVisible()}}),x=b(f({todayDecisions:5,todayMeanExpectedPointsLoss:.4128,todayOptimalDecisions:2}),`0.41`),S=b(f({decisions:3,meanExpectedPointsLoss:0,optimalDecisions:3}),`0.00`),C=b(f({skippedHands:7,todayDecisions:5,todayMeanExpectedPointsLoss:.4128,todayOptimalDecisions:2,todaySkippedHands:3}),`Hands skipped`),w={args:{summary:f({decisions:0,meanExpectedPointsLoss:null,optimalDecisions:0})},play:async({canvasElement:e})=>{await m(e.textContent).toBe(``)}},T=f({decisions:10,meanExpectedPointsLoss:.25,optimalDecisions:7}),E={args:{summary:T},play:async({canvas:e})=>{let t=e.getByRole(`button`,{name:`Quality trend`});await m(t).toBeVisible(),await g.click(t),await m(e.getByText(`Decision quality over time`)).toBeVisible(),await g.click(e.getByRole(`button`,{name:`Close modal`})),await m(e.queryByText(`Decision quality over time`)).toBeNull()}},D={args:{summary:T,tally:v},play:async({canvas:e})=>{let t=e.getByRole(`button`,{name:`Practice queue`});await m(t).toBeVisible(),await g.click(t),await m(e.getByRole(`heading`,{name:`Practice queue`})).toBeVisible(),await _(async()=>{await m(e.getAllByRole(`note`,{name:/^Current-table comparison:/u})).toHaveLength(2)},{timeout:1e4})}},O={args:{summary:f({meanExpectedPointsLoss:.004})},play:async({canvas:e})=>{await m(e.getByRole(`note`,{name:`Recorded loss all time: less than 0.01 points per discard`})).toHaveTextContent(`< 0.01`),await g.click(e.getByText(`As recorded`)),await m(e.getByText(/Earlier results, queue membership and mastery are kept/u)).toBeVisible()}},k=b(f({skippedHands:2,todaySkippedHands:1}),`1/1`),A={args:{...D.args,onStartAutoDrill:h()},play:async({args:e,canvas:t})=>{await g.click(t.getByRole(`button`,{name:`Practice queue`})),await g.click(t.getByRole(`button`,{name:`Start drill`})),await m(e.onStartAutoDrill).toHaveBeenCalledTimes(1),await m(t.queryByRole(`heading`,{name:`Practice queue`})).toBeNull()}},j={args:{...D.args,onStartDrill:h()},play:async({args:e,canvas:t,canvasElement:r})=>{await g.click(t.getByRole(`button`,{name:`Quality trend`})),await n(r,e.onStartDrill),await m(t.queryByRole(`region`)).toBeNull(),await m(t.queryByText(`Decision quality over time`)).toBeNull()}},M=[a,o,s],N=(e,t)=>f({decisions:e,meanExpectedPointsLoss:t,optimalDecisions:1,withinNoiseDecisions:1}),P=N(3,.5137),F=b(P,`1/2`),I={args:{summary:N(2,.0205)},play:async({canvas:e})=>{await m(e.getByText(`1/1`)).toBeVisible(),await m(e.queryByRole(`button`,{name:`Practice queue`})).not.toBeInTheDocument()}},L={args:{summary:P,tally:r(M)},play:async({canvas:e})=>{await m(e.getByText(`1/2`)).toBeVisible(),await g.click(e.getByRole(`button`,{name:`Quality trend`})),await m(e.getAllByText(`50.0%`)).toHaveLength(2),e.getByRole(`button`,{name:`Decision #2, recorded cost 0.04 points, within simulation noise. Select to see the hand.`}).dispatchEvent(new MouseEvent(`click`,{bubbles:!0})),await m(await e.findByText(`Within noise`)).toBeVisible()}},R={args:{summary:f({meanDecisionActiveMs:8400,todayDecisions:1,todayMeanDecisionActiveMs:5200})},play:async({canvas:e})=>{await m(e.getByText(`Avg decision time`)).toBeVisible(),await m(e.getByText(`5.2 s`)).toBeVisible(),await m(e.getByText(`8.4 s`)).toBeVisible()}},z=[`Default`,`FaultlessSoFar`,`WithSkippedHands`,`NothingFacedYet`,`OpenQualityTrend`,`OpenMistakeQueue`,`RecordedSmallLoss`,`OnlySkippedToday`,`StartAutomaticDrill`,`PracticeClosesTrend`,`WithinNoiseLeftOutOfBestChoice`,`EveryMistakeWithinNoise`,`WithinNoiseInQualityTrend`,`MeasuredDecisionTime`],x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  todayDecisions: 5,
  todayMeanExpectedPointsLoss: 0.4128,
  todayOptimalDecisions: 2
}), "0.41")`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  decisions: 3,
  meanExpectedPointsLoss: 0,
  optimalDecisions: 3
}), "0.00")`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  skippedHands: 7,
  todayDecisions: 5,
  todayMeanExpectedPointsLoss: 0.4128,
  todayOptimalDecisions: 2,
  todaySkippedHands: 3
}), "Hands skipped")`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`{
  args: {
    summary: discardTallySummary({
      decisions: 0,
      meanExpectedPointsLoss: null,
      optimalDecisions: 0
    })
  },
  play: async ({
    canvasElement
  }) => {
    await expect(canvasElement.textContent).toBe("");
  }
}`,...w.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    summary: summaryWithMistakes
  },
  play: async ({
    canvas
  }) => {
    const trendButton = canvas.getByRole("button", {
      name: "Quality trend"
    });
    await expect(trendButton).toBeVisible();
    await userEvent.click(trendButton);
    await expect(canvas.getByText("Decision quality over time")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", {
      name: "Close modal"
    }));
    await expect(canvas.queryByText("Decision quality over time")).toBeNull();
  }
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  args: {
    summary: summaryWithMistakes,
    tally: sampleMistakeTally
  },
  play: async ({
    canvas
  }) => {
    const queueButton = canvas.getByRole("button", {
      name: "Practice queue"
    });
    await expect(queueButton).toBeVisible();
    await userEvent.click(queueButton);
    await expect(canvas.getByRole("heading", {
      name: "Practice queue"
    })).toBeVisible();

    // Classification runs in chunks after the dialog opens; wait for both recorded discards.
    await waitFor(async () => {
      await expect(canvas.getAllByRole("note", {
        name: /^Current-table comparison:/u
      })).toHaveLength(2);
    }, {
      timeout: 10000
    });
  }
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
  args: {
    summary: discardTallySummary({
      meanExpectedPointsLoss: 0.004
    })
  },
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByRole("note", {
      name: "Recorded loss all time: less than 0.01 points per discard"
    })).toHaveTextContent("< 0.01");
    await userEvent.click(canvas.getByText("As recorded"));
    await expect(canvas.getByText(/Earlier results, queue membership and mastery are kept/u)).toBeVisible();
  }
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  skippedHands: 2,
  todaySkippedHands: 1
}), "1/1")`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  args: {
    ...OpenMistakeQueue.args,
    onStartAutoDrill: fn()
  },
  play: async ({
    args,
    canvas
  }) => {
    await userEvent.click(canvas.getByRole("button", {
      name: "Practice queue"
    }));
    await userEvent.click(canvas.getByRole("button", {
      name: "Start drill"
    }));
    await expect(args.onStartAutoDrill).toHaveBeenCalledTimes(1);
    await expect(canvas.queryByRole("heading", {
      name: "Practice queue"
    })).toBeNull();
  }
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  args: {
    ...OpenMistakeQueue.args,
    onStartDrill: fn()
  },
  play: async ({
    args,
    canvas,
    canvasElement
  }) => {
    await userEvent.click(canvas.getByRole("button", {
      name: "Quality trend"
    }));
    await playPracticeFromDecisionMarker(canvasElement, args.onStartDrill);
    await expect(canvas.queryByRole("region")).toBeNull();
    await expect(canvas.queryByText("Decision quality over time")).toBeNull();
  }
}`,...j.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`showing(allThreeSummary, "1/2")`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  args: {
    summary: oneWithinNoise(2, 0.0205)
  },
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByText("1/1")).toBeVisible();
    await expect(canvas.queryByRole("button", {
      name: "Practice queue"
    })).not.toBeInTheDocument();
  }
}`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  args: {
    summary: allThreeSummary,
    tally: recordedTally(ALL_THREE)
  },
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByText("1/2")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", {
      name: "Quality trend"
    }));

    // The Best choice card and the one rolling batch's row agree.
    await expect(canvas.getAllByText("50.0%")).toHaveLength(2);
    canvas.getByRole("button", {
      name: "Decision #2, recorded cost 0.04 points, within simulation noise. Select to see the hand."
    }).dispatchEvent(new MouseEvent("click", {
      bubbles: true
    }));
    await expect(await canvas.findByText("Within noise")).toBeVisible();
  }
}`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  args: {
    summary: discardTallySummary({
      meanDecisionActiveMs: 8400,
      todayDecisions: 1,
      todayMeanDecisionActiveMs: 5200
    })
  },
  play: async ({
    canvas
  }) => {
    await expect(canvas.getByText("Avg decision time")).toBeVisible();
    await expect(canvas.getByText("5.2 s")).toBeVisible();
    await expect(canvas.getByText("8.4 s")).toBeVisible();
  }
}`,...R.parameters?.docs?.source}}}})))()}B();export{x as Default,I as EveryMistakeWithinNoise,S as FaultlessSoFar,R as MeasuredDecisionTime,w as NothingFacedYet,k as OnlySkippedToday,D as OpenMistakeQueue,E as OpenQualityTrend,j as PracticeClosesTrend,O as RecordedSmallLoss,A as StartAutomaticDrill,C as WithSkippedHands,L as WithinNoiseInQualityTrend,F as WithinNoiseLeftOutOfBestChoice,z as __namedExportsOrder,y as default};