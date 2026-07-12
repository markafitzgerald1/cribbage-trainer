import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{a as t,s as n}from"./stories.common-w2wTc9nE.js";import{a as r,t as i}from"./recordedHistory-BgtK0o4N.js";import{a,i as o,n as s,r as c,t as l}from"./discardTallyNoise.test.common-ChEe9lWU.js";import{n as u,t as d}from"./DiscardTallyView-Be6sd-L7.js";import{a as f,i as p}from"./MistakeQueueDialog.test.common-w89RYIvB.js";var m;function h(){return(h=e((()=>{m=(e={})=>({decisions:24,meanExpectedPointsLoss:.7361,optimalDecisions:9,skippedHands:0,todayDecisions:0,todayMeanExpectedPointsLoss:null,todayOptimalDecisions:0,todaySkippedHands:0,todayWithinNoiseDecisions:0,withinNoiseDecisions:0,...e})})))()}var g,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,U,W,G,K,q;function J(){return(J=e((()=>{o(),u(),r(),f(),h(),t(),{expect:g,fn:_,userEvent:v,waitFor:y}=__STORYBOOK_MODULE_TEST__,b=p(),x={component:d,parameters:{layout:`centered`},tags:[`autodocs`],title:`DiscardTallyView`},S=(e,t)=>({args:{summary:e},play:async({canvas:e})=>{await g(e.getByText(t)).toBeVisible()}}),C=S(m({todayDecisions:5,todayMeanExpectedPointsLoss:.4128,todayOptimalDecisions:2}),`0.41`),w=S(m({decisions:3,meanExpectedPointsLoss:0,optimalDecisions:3}),`0.00`),T=S(m({skippedHands:7,todayDecisions:5,todayMeanExpectedPointsLoss:.4128,todayOptimalDecisions:2,todaySkippedHands:3}),`Hands skipped`),E={args:{summary:m({decisions:0,meanExpectedPointsLoss:null,optimalDecisions:0})},play:async({canvasElement:e})=>{await g(e.textContent).toBe(``)}},D=m({decisions:10,meanExpectedPointsLoss:.25,optimalDecisions:7}),O={args:{summary:D},play:async({canvas:e})=>{let t=e.getByRole(`button`,{name:`Quality trend`});await g(t).toBeVisible(),await v.click(t),await g(e.getByText(`Decision quality over time`)).toBeVisible(),await v.click(e.getByRole(`button`,{name:`Close modal`})),await g(e.queryByText(`Decision quality over time`)).toBeNull()}},k={args:{summary:D,tally:b},play:async({canvas:e})=>{let t=e.getByRole(`button`,{name:`Practice queue`});await g(t).toBeVisible(),await v.click(t),await g(e.getByRole(`heading`,{name:`Practice queue`})).toBeVisible(),await y(async()=>{await g(e.getAllByRole(`note`,{name:/^Current-table comparison:/u})).toHaveLength(2)},{timeout:1e4})}},A={args:{summary:m({meanExpectedPointsLoss:.004})},play:async({canvas:e})=>{await g(e.getByRole(`note`,{name:`Recorded loss all time: less than 0.01 points per discard`})).toHaveTextContent(`< 0.01`),await v.click(e.getByText(`Discards`)),await g(e.getByText(/Earlier results, queue membership and mastery are kept/u)).toBeVisible()}},j=S(m({skippedHands:2,todaySkippedHands:1}),`1/1`),M={args:{...k.args,onStartAutoDrill:_()},play:async({args:e,canvas:t})=>{await v.click(t.getByRole(`button`,{name:`Practice queue`})),await v.click(t.getByRole(`button`,{name:`Start drill`})),await g(e.onStartAutoDrill).toHaveBeenCalledTimes(1),await g(t.queryByRole(`heading`,{name:`Practice queue`})).toBeNull()}},N={args:{...k.args,onStartDrill:_()},play:async({args:e,canvas:t,canvasElement:r})=>{await v.click(t.getByRole(`button`,{name:`Quality trend`})),await n(r,e.onStartDrill),await g(t.queryByRole(`region`)).toBeNull(),await g(t.queryByText(`Decision quality over time`)).toBeNull()}},P=[s,c,l],F=(e,t)=>m({decisions:e,meanExpectedPointsLoss:t,optimalDecisions:1,withinNoiseDecisions:1}),I=F(3,.5137),L=S(I,`1/2`),R={args:{summary:F(2,.0205)},play:async({canvas:e})=>{await g(e.getByText(`1/1`)).toBeVisible(),await g(e.queryByRole(`button`,{name:`Practice queue`})).not.toBeInTheDocument()}},z={args:{summary:I,tally:a(P)},play:async({canvas:e})=>{await g(e.getByText(`1/2`)).toBeVisible(),await v.click(e.getByRole(`button`,{name:`Quality trend`})),await g(e.getAllByText(`50.0%`)).toHaveLength(2),e.getByRole(`button`,{name:`Decision #2, recorded cost 0.04 points, within simulation noise. Select to see the hand.`}).dispatchEvent(new MouseEvent(`click`,{bubbles:!0})),await g(await e.findByText(`Within noise`)).toBeVisible()}},B={args:{summary:m({meanDecisionActiveMs:8400,todayDecisions:1,todayMeanDecisionActiveMs:5200})},play:async({canvas:e})=>{await g(e.getByText(`Avg decision time`)).toBeVisible(),await g(e.getByText(`5.2 s`)).toBeVisible(),await g(e.getByText(`8.4 s`)).toBeVisible()}},V=S(m({isUnsaved:!0}),i),H={decisions:0,meanExpectedPointsLoss:null,optimalDecisions:0},U=S(m({...H,isUnsaved:!0}),i),W=(e,t)=>({args:{summary:m({...e,isNoticeDismissed:!0,isUnsaved:!0})},play:async({canvas:e,canvasElement:n})=>{await t(n),await g(e.queryByText(i)).toBeNull()}}),G=W({},async e=>{await g(e).toHaveTextContent(`Discards`)}),K=W(H,async e=>{let t=e.querySelector(`[tabindex]`);await g(getComputedStyle(t).position).toBe(`absolute`)}),q=[`Default`,`FaultlessSoFar`,`WithSkippedHands`,`NothingFacedYet`,`OpenQualityTrend`,`OpenMistakeQueue`,`RecordedSmallLoss`,`OnlySkippedToday`,`StartAutomaticDrill`,`PracticeClosesTrend`,`WithinNoiseLeftOutOfBestChoice`,`EveryMistakeWithinNoise`,`WithinNoiseInQualityTrend`,`MeasuredDecisionTime`,`HistoryNotSaved`,`HistoryNotSavedWithNothingScored`,`HistoryNoticeDismissed`,`HistoryNoticeDismissedWithNothingScored`],C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  todayDecisions: 5,
  todayMeanExpectedPointsLoss: 0.4128,
  todayOptimalDecisions: 2
}), "0.41")`,...C.parameters?.docs?.source}}},w.parameters={...w.parameters,docs:{...w.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  decisions: 3,
  meanExpectedPointsLoss: 0,
  optimalDecisions: 3
}), "0.00")`,...w.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  skippedHands: 7,
  todayDecisions: 5,
  todayMeanExpectedPointsLoss: 0.4128,
  todayOptimalDecisions: 2,
  todaySkippedHands: 3
}), "Hands skipped")`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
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
}`,...E.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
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
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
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
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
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
    await userEvent.click(canvas.getByText("Discards"));
    await expect(canvas.getByText(/Earlier results, queue membership and mastery are kept/u)).toBeVisible();
  }
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  skippedHands: 2,
  todaySkippedHands: 1
}), "1/1")`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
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
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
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
}`,...N.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`showing(allThreeSummary, "1/2")`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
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
}`,...R.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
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
}`,...z.parameters?.docs?.source}}},B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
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
}`,...B.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  isUnsaved: true
}), HISTORY_UNSAVED_NOTICE)`,...V.parameters?.docs?.source}}},U.parameters={...U.parameters,docs:{...U.parameters?.docs,source:{originalSource:`showing(discardTallySummary({
  ...NOTHING_SCORED,
  isUnsaved: true
}), HISTORY_UNSAVED_NOTICE)`,...U.parameters?.docs?.source}}},G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`dismissed({}, async root => {
  await expect(root).toHaveTextContent("Discards");
})`,...G.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`dismissed(NOTHING_SCORED, async root => {
  const held = root.querySelector("[tabindex]") as HTMLElement;
  await expect(getComputedStyle(held).position).toBe("absolute");
})`,...K.parameters?.docs?.source}}}})))()}J();export{C as Default,R as EveryMistakeWithinNoise,w as FaultlessSoFar,V as HistoryNotSaved,U as HistoryNotSavedWithNothingScored,G as HistoryNoticeDismissed,K as HistoryNoticeDismissedWithNothingScored,B as MeasuredDecisionTime,E as NothingFacedYet,j as OnlySkippedToday,k as OpenMistakeQueue,O as OpenQualityTrend,N as PracticeClosesTrend,A as RecordedSmallLoss,M as StartAutomaticDrill,T as WithSkippedHands,z as WithinNoiseInQualityTrend,L as WithinNoiseLeftOutOfBestChoice,q as __namedExportsOrder,x as default};