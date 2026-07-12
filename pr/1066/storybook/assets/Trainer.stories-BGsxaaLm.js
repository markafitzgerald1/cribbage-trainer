import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./jsx-runtime-DclU3Yl9.js";import{c as n,l as r,o as i,u as ee}from"./Card-DuEwdzB6.js";import{n as te,t as a}from"./SortOrder-Dqg5zgW3.js";import{n as ne,r as re,t as ie}from"./SortOrderName-CFYY1E_I.js";import{a as ae,l as oe,n as se}from"./stories.common-CM4HRiQ1.js";import{C as ce,E as le,d as ue,f as de,l as o,s,u as fe,y as pe}from"./decisionTime-BID4Bke8.js";import{s as me,t as he}from"./expectedCribPoints-rTtN1ZxF.js";import{_ as ge,m as _e}from"./analysis-C5ejeqBu.js";import{a as ve,c as ye}from"./CutResultRow-CPdSbcFl.js";import{c,g as be,l,p as xe}from"./mistakeQueue-B7xrhEXv.js";import{a as Se,n as u,r as Ce,t as we}from"./MistakeQueueDialog.test.common-CXcaiGx4.js";import{i as Te,r as Ee}from"./useSortOrder-BH6g14q8.js";import{n as De,t as d}from"./Trainer-B1iQAZ9b.js";import{n as Oe,t as ke}from"./randomNumberGenerator-DLRDv0Ue.js";var f,p,m,h,g,_,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,U,W,G,K,q,J,Y,X,Ae,Z,Q,$,je;function Me(){return(Me=e((()=>{pe(),te(),ae(),ee(),xe(),Se(),me(),ye(),ge(),De(),Te(),Oe(),re(),f=t(),{expect:p,fireEvent:m,waitFor:h,within:g}=__STORYBOOK_MODULE_TEST__,_={argTypes:se(`sortOrder`,ie),args:{generateRandomNumber:ke(`1`),loadGoogleAnalytics:()=>null,trackEvent:()=>null},beforeEach:()=>()=>{ue(),Ee()},component:d,parameters:{layout:`fullscreen`},tags:[`autodocs`],title:`Trainer`},v=(e,t)=>g(e).getByRole(`button`,{name:t}),y=async(e,t)=>{await h(async()=>{await p(g(e).queryByText(`Loading analysis...`)).toBeNull()},{timeout:1e4}),await Promise.all(t.map(async t=>await p(g(e).getByRole(`columnheader`,{name:t})).toBeVisible()))},b={play:async({canvasElement:e})=>{let t=v(e,`Accept`);await m.click(t),await p(e).toHaveTextContent(`Thank you! Analytics cookies and card-free interaction measurements help us improve the site. For more details, please see our Privacy Policy.`)}},x={play:async({canvasElement:e})=>{let t=v(e,`Decline`);await m.click(t),await p(e).toHaveTextContent(`Analytics is disabled. Nothing is sent to Google Analytics. You can find more information in our Privacy Policy.`)}},S=(e,t)=>({play:t,render:({generateRandomNumber:t,loadGoogleAnalytics:n,trackEvent:r})=>(e(),(0,f.jsx)(d,{generateRandomNumber:t,loadGoogleAnalytics:n,trackEvent:r}))}),C=S(()=>ce(!0),async({canvasElement:e})=>{await h(async()=>{await p(g(e).getByText(`Privacy Policy`)).toBeVisible()},{timeout:1e3}),await p(g(e).queryByText(`Thank you!`)).not.toBeInTheDocument(),await p(g(e).getByRole(`button`,{name:`Analytics Settings`})).toBeVisible()}),w=()=>{localStorage.setItem(o,`true`)},T=S(w,async({canvasElement:e})=>{await p(e).toHaveTextContent(`Analytics Consent Update`),await m.click(v(e,`Decline`)),await p(e).not.toHaveTextContent(`Analytics Consent Update`),await p(localStorage.getItem(o)).toBe(`true`)}),E=()=>localStorage.getItem(`analyticsAcceptedMeasurements`)??``,D=S(w,async({canvasElement:e})=>{await m.click(v(e,`Accept`)),await p(E()).toContain(s),await p(e).not.toHaveTextContent(`Analytics Consent Update`)}),O=S(()=>{localStorage.setItem(o,`true`),localStorage.setItem(fe,le),localStorage.setItem(de,s)},async({canvasElement:e})=>{await m.click(v(e,`Analytics Settings`)),await m.click(v(e,`Allow decision-quality measurements`)),await p(E()).toContain(s)}),k={play:async({canvasElement:e})=>{let t=v(e,`Deal`),n=e.textContent;await m.click(t),await p(e.textContent).not.toEqual(n)}},A=e=>y(e,Object.values(ve)),j=async e=>{let t=g(e).getAllByRole(`checkbox`);await m.click(t[0]),await m.click(t[1])},M={play:async({canvasElement:e})=>{await j(e),await A(e)}},N=(e=!1)=>async t=>{await M.play(t),await oe(t,{toggleStarterDetails:e})},P={...M,play:N()},F={...M,play:N(!0)},I=e=>async({canvasElement:t})=>{let n=g(t).getAllByRole(`radio`).find(t=>t.getAttribute(`value`)===ne(e)),r=t.textContent;await m.click(n),await p(t.textContent).not.toEqual(r),Ee()},L={play:I(a.DealOrder)},R={play:I(a.Ascending)},z=r(i.SIX,n.SPADES),B=r(i.FIVE,n.HEARTS),V={args:{initialCards:[r(i.KING,n.HEARTS),r(i.QUEEN,n.SPADES),r(i.TEN,n.DIAMONDS),r(i.NINE,n.CLUBS),z,B],initialCribRole:he.Pone,initialDiscards:[z,B],initialScoreSortKey:_e.ExpectedHandPoints,initialSortOrder:a.DealOrder},play:async({canvasElement:e})=>{await p(g(e).getByText(`Pone`)).toBeVisible(),await A(e);let t=g(e).getByRole(`columnheader`,{name:`Expected hand points`});await p(t).toHaveAttribute(`aria-sort`,`descending`)}},H={play:async e=>{await M.play(e);let t=g(e.canvasElement).getByRole(`button`,{name:/^Play:/u});await m.click(t);let n=g(e.canvasElement).getByRole(`columnheader`,{name:`Expected pegging-point difference`});await p(n).toHaveAttribute(`aria-sort`,`descending`)}},U={args:{initialCards:[r(i.ACE,n.SPADES),r(i.TWO,n.HEARTS),r(i.THREE,n.DIAMONDS),r(i.FOUR,n.CLUBS),r(i.FIVE,n.SPADES),r(i.SIX,n.HEARTS)]},play:async({canvasElement:e})=>{let t=g(e).getAllByRole(`checkbox`).map(e=>e.closest(`label`)?.textContent);await p(t).toEqual([`6♥`,`5♠`,`4♣`,`3♦`,`2♥`,`A♠`])}},W=e=>async({canvasElement:t})=>{let n=g(t);await m.click(v(t,`Enter cards`)),e&&(await m.click(n.getByRole(`button`,{name:e[0],pressed:!0})),await m.click(n.getByRole(`button`,{name:e[1]}))),await m.click(v(t,`Use hand`)),await p(n.queryByRole(`heading`,{name:`Enter cards`})).not.toBeInTheDocument()},G={args:U.args,play:W()},K={args:U.args,play:W([`A♠`,`A♣`])},q=e=>()=>(localStorage.setItem(l,JSON.stringify(e())),()=>localStorage.removeItem(l)),J={beforeEach:q(()=>{let e=u.createSampleMistakeTally();return{...e,records:e.records.map(e=>({...e,recordedAdmission:`pending`}))}}),play:async({canvasElement:e})=>{await h(async()=>{await p(be().records.map(e=>e.recordedAdmission)).toEqual([...Array.from({length:3},()=>({basis:`exact-fallback-v1`,eligible:!0})),{basis:`exact-v1`,eligible:!1}])}),await m.click(v(e,`Practice queue`)),await p(g(e).getByRole(`heading`,{name:`Practice queue`})).toBeVisible()}},Y={beforeEach:q(u.createSampleMistakeTally),play:async({canvasElement:e})=>{await m.click(v(e,`Practice queue`));let t=g(e);await m.click(t.getAllByRole(`button`,{name:`Practice this`})[0]),await j(e),await m.click(v(e,`Check discard`)),await p(await t.findByRole(`button`,{name:`Draw another`})).toBeVisible();let n=be().practice.at(-1);await p(n).toMatchObject({attempts:1,consecutiveSuccesses:0}),await p(n).not.toHaveProperty(`firstAttemptAt`),await m.click(v(e,`Draw another`)),await p(t.getByLabelText(`Practice drill`)).toBeVisible(),await m.click(v(e,`Exit drill`)),await p(t.queryByLabelText(`Practice drill`)).toBeNull(),await p(v(e,`Deal`)).toBeVisible(),await p(t.getByText(`Practice ended — fresh hand dealt.`)).toBeVisible()}},X={beforeEach:q(u.createStraySweepTally),play:async({canvasElement:e})=>{await p(localStorage.getItem(l)).toContain(Ce),await j(e),await g(e).findByRole(`table`);let t=localStorage.getItem(l)??``;await p(t).not.toContain(Ce),await p(t).toContain(we)}},Ae=`Your first discard counted. Changes now are practice.`,Z=(e,t)=>m.click(g(e).getAllByRole(`checkbox`)[t]),Q=(e,t)=>p(g(e).queryByText(Ae)!==null).toBe(t),$={beforeEach:()=>(c(),c),play:async e=>{let{canvasElement:t}=e;await M.play(e),await Q(t,!1),await Z(t,0),await Q(t,!0),await Z(t,2),await A(t),await Q(t,!0),await m.click(v(t,`Deal`)),await Q(t,!1)}},je=[`AnalyticsAccepted`,`AnalyticsDisabled`,`StoredConsentGiven`,`StoredConsentPredatingThePolicy`,`StoredConsentAcceptingTheUpdate`,`DecisionQualityAllowedFromSettings`,`DealNewHandReplacesCards`,`DiscardShowsScoredPossibilities`,`Expanded`,`DoubleExpanded`,`SortHandInDealOrder`,`SortHandInAscendingOrder`,`DeepLinkedAnalysisState`,`SortAnalysisByPlayPoints`,`WithInitialCards`,`UnchangedManualEntryCloses`,`ChangedManualEntryApplies`,`RecoverUnfinishedDecisions`,`PracticeDrillFromMistakeQueue`,`SweepsStrayDrillRowsOnWrite`,`ReviseCountedDiscardNote`],b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const acceptButton = getButton(canvasElement, "Accept");
    await fireEvent.click(acceptButton);
    await expect(canvasElement).toHaveTextContent("Thank you! Analytics cookies and card-free interaction measurements help us improve the site. For more details, please see our Privacy Policy.");
  }
}`,...b.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const declineButton = getButton(canvasElement, "Decline");
    await fireEvent.click(declineButton);
    await expect(canvasElement).toHaveTextContent("Analytics is disabled. Nothing is sent to Google Analytics. You can find more information in our Privacy Policy.");
  }
}`,...x.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`createStoredChoiceStory(() => storeAnalyticsChoice(true), async ({
  canvasElement
}) => {
  // When consent is already stored, only the persistent settings links are shown.
  // Wait for fade-in animation to complete before checking visibility
  await waitFor(async () => {
    await expect(within(canvasElement).getByText("Privacy Policy")).toBeVisible();
  }, {
    timeout: 1000
  });
  await expect(within(canvasElement).queryByText("Thank you!")).not.toBeInTheDocument();
  await expect(within(canvasElement).getByRole("button", {
    name: "Analytics Settings"
  })).toBeVisible();
})`,...C.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`createStoredChoiceStory(seedConsentPredatingThePolicy, async ({
  canvasElement
}) => {
  await expect(canvasElement).toHaveTextContent("Analytics Consent Update");
  await fireEvent.click(getButton(canvasElement, "Decline"));
  await expect(canvasElement).not.toHaveTextContent("Analytics Consent Update");
  await expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
})`,...T.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`createStoredChoiceStory(seedConsentPredatingThePolicy, async ({
  canvasElement
}) => {
  await fireEvent.click(getButton(canvasElement, "Accept"));
  await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
  await expect(canvasElement).not.toHaveTextContent("Analytics Consent Update");
})`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`createStoredChoiceStory(() => {
  localStorage.setItem(analyticsConsentKey, "true");
  localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
  localStorage.setItem(declinedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
}, async ({
  canvasElement
}) => {
  await fireEvent.click(getButton(canvasElement, "Analytics Settings"));
  await fireEvent.click(getButton(canvasElement, "Allow decision-quality measurements"));
  await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
})`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const dealButton = getButton(canvasElement, "Deal");
    const initialHandText = canvasElement.textContent;
    await fireEvent.click(dealButton);
    await expect(canvasElement.textContent).not.toEqual(initialHandText);
  }
}`,...k.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    await clickFirstTwoCheckboxes(canvasElement);
    await expectAnalysisColumnHeaders(canvasElement);
  }
}`,...M.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle()
}`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle(true)
}`,...F.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  play: createPlay(SortOrder.DealOrder)
}`,...L.parameters?.docs?.source}}},R.parameters={...R.parameters,docs:{...R.parameters?.docs,source:{originalSource:`{
  play: createPlay(SortOrder.Ascending)
}`,...R.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
  args: {
    initialCards: [createCard(Rank.KING, Suit.HEARTS), createCard(Rank.QUEEN, Suit.SPADES), createCard(Rank.TEN, Suit.DIAMONDS), createCard(Rank.NINE, Suit.CLUBS), SIX_OF_SPADES, FIVE_OF_HEARTS],
    initialCribRole: CribRole.Pone,
    initialDiscards: [SIX_OF_SPADES, FIVE_OF_HEARTS],
    initialScoreSortKey: ScoredKeepDiscardSortKey.ExpectedHandPoints,
    initialSortOrder: SortOrder.DealOrder
  },
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    await expect(within(canvasElement).getByText("Pone")).toBeVisible();
    await expectAnalysisColumnHeaders(canvasElement);
    const handHeader = within(canvasElement).getByRole("columnheader", {
      name: "Expected hand points"
    });
    await expect(handHeader).toHaveAttribute("aria-sort", "descending");
  }
}`,...V.parameters?.docs?.source}}},H.parameters={...H.parameters,docs:{...H.parameters?.docs,source:{originalSource:`{
  play: async (context: {
    canvasElement: HTMLElement;
  }) => {
    await DiscardShowsScoredPossibilities.play(context);
    const playHeaderButton = within(context.canvasElement).getByRole("button", {
      name: /^Play:/u
    });
    await fireEvent.click(playHeaderButton);
    const playHeader = within(context.canvasElement).getByRole("columnheader", {
      name: "Expected pegging-point difference"
    });
    await expect(playHeader).toHaveAttribute("aria-sort", "descending");
  }
}`,...H.parameters?.docs?.source}}},U.parameters={...U.parameters,docs:{...U.parameters?.docs,source:{originalSource:`{
  args: {
    initialCards: [createCard(Rank.ACE, Suit.SPADES), createCard(Rank.TWO, Suit.HEARTS), createCard(Rank.THREE, Suit.DIAMONDS), createCard(Rank.FOUR, Suit.CLUBS), createCard(Rank.FIVE, Suit.SPADES), createCard(Rank.SIX, Suit.HEARTS)]
  },
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const handCardLabels = within(canvasElement).getAllByRole("checkbox").map(checkbox => checkbox.closest("label")?.textContent);
    await expect(handCardLabels).toEqual(["6♥", "5♠", "4♣", "3♦", "2♥", "A♠"]);
  }
}`,...U.parameters?.docs?.source}}},G.parameters={...G.parameters,docs:{...G.parameters?.docs,source:{originalSource:`{
  args: WithInitialCards.args,
  play: createManualEntryPlay()
}`,...G.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`{
  args: WithInitialCards.args,
  play: createManualEntryPlay(["A♠", "A♣"])
}`,...K.parameters?.docs?.source}}},J.parameters={...J.parameters,docs:{...J.parameters?.docs,source:{originalSource:`{
  beforeEach: seedStoredTally(() => {
    const tally = mistakeFixtures.createSampleMistakeTally();
    return {
      ...tally,
      records: tally.records.map(record => ({
        ...record,
        recordedAdmission: "pending"
      }))
    };
  }),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    await waitFor(async () => {
      await expect(readTallyForDisplay().records.map(record => record.recordedAdmission)).toEqual([...Array.from({
        length: 3
      }, () => ({
        basis: "exact-fallback-v1",
        eligible: true
      })), {
        basis: "exact-v1",
        eligible: false
      }]);
    });
    await fireEvent.click(getButton(canvasElement, "Practice queue"));
    await expect(within(canvasElement).getByRole("heading", {
      name: "Practice queue"
    })).toBeVisible();
  }
}`,...J.parameters?.docs?.source}}},Y.parameters={...Y.parameters,docs:{...Y.parameters?.docs,source:{originalSource:`{
  beforeEach: seedStoredTally(mistakeFixtures.createSampleMistakeTally),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    await fireEvent.click(getButton(canvasElement, "Practice queue"));
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getAllByRole("button", {
      name: "Practice this"
    })[0]!);
    await clickFirstTwoCheckboxes(canvasElement);
    await fireEvent.click(getButton(canvasElement, "Check discard"));
    await expect(await canvas.findByRole("button", {
      name: "Draw another"
    })).toBeVisible();
    const latest = readTallyForDisplay().practice.at(-1);
    await expect(latest).toMatchObject({
      attempts: 1,
      consecutiveSuccesses: 0
    });
    await expect(latest).not.toHaveProperty("firstAttemptAt");
    await fireEvent.click(getButton(canvasElement, "Draw another"));
    await expect(canvas.getByLabelText("Practice drill")).toBeVisible();

    // Exit deals a fresh authentic hand: the panel goes away and normal play resumes.
    await fireEvent.click(getButton(canvasElement, "Exit drill"));
    await expect(canvas.queryByLabelText("Practice drill")).toBeNull();
    await expect(getButton(canvasElement, "Deal")).toBeVisible();
    await expect(canvas.getByText("Practice ended — fresh hand dealt.")).toBeVisible();
  }
}`,...Y.parameters?.docs?.source}}},X.parameters={...X.parameters,docs:{...X.parameters?.docs,source:{originalSource:`{
  beforeEach: seedStoredTally(mistakeFixtures.createStraySweepTally),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    // Asserted before the write, or a fixture that never carried a stray would pass this story vacuously.
    await expect(localStorage.getItem(discardTallyKey)).toContain(STRAY_HAND_KEY);
    await clickFirstTwoCheckboxes(canvasElement);
    await within(canvasElement).findByRole("table");
    const swept = localStorage.getItem(discardTallyKey) ?? "";
    await expect(swept).not.toContain(STRAY_HAND_KEY);
    await expect(swept).toContain(DRILLED_HAND_KEY);
  }
}`,...X.parameters?.docs?.source}}},$.parameters={...$.parameters,docs:{...$.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    clearDiscardTally();
    return clearDiscardTally;
  },
  play: async (context: {
    canvasElement: HTMLElement;
  }) => {
    const {
      canvasElement
    } = context;
    await DiscardShowsScoredPossibilities.play(context);
    await expectRevisedNoteVisibility(canvasElement, false);
    await clickHandCheckbox(canvasElement, 0);
    await expectRevisedNoteVisibility(canvasElement, true);
    await clickHandCheckbox(canvasElement, 2);
    await expectAnalysisColumnHeaders(canvasElement);
    await expectRevisedNoteVisibility(canvasElement, true);
    await fireEvent.click(getButton(canvasElement, "Deal"));
    await expectRevisedNoteVisibility(canvasElement, false);
  }
}`,...$.parameters?.docs?.source}}}})))()}Me();export{b as AnalyticsAccepted,x as AnalyticsDisabled,K as ChangedManualEntryApplies,k as DealNewHandReplacesCards,O as DecisionQualityAllowedFromSettings,V as DeepLinkedAnalysisState,M as DiscardShowsScoredPossibilities,F as DoubleExpanded,P as Expanded,Y as PracticeDrillFromMistakeQueue,J as RecoverUnfinishedDecisions,$ as ReviseCountedDiscardNote,H as SortAnalysisByPlayPoints,R as SortHandInAscendingOrder,L as SortHandInDealOrder,D as StoredConsentAcceptingTheUpdate,C as StoredConsentGiven,T as StoredConsentPredatingThePolicy,X as SweepsStrayDrillRowsOnWrite,G as UnchangedManualEntryCloses,U as WithInitialCards,je as __namedExportsOrder,_ as default};