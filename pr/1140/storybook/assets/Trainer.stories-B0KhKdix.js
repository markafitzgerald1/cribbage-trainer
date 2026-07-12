import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./jsx-runtime-tLXMZmm6.js";import{t as n}from"./privacyPolicyVersion-DOV4SyVf.js";import{c as r,l as i,o as a,u as ee}from"./Card-DuEwdzB6.js";import{n as te,t as o}from"./SortOrder-Dqg5zgW3.js";import{n as ne,r as re,t as ie}from"./SortOrderName-wXAb5P2O.js";import{a as ae,l as oe,n as se}from"./stories.common-w2wTc9nE.js";import{D as ce,d as le,f as ue,l as s,s as c,u as de,x as et}from"./decisionTime-Kpq2JQ6M.js";import{s as tt,t as nt}from"./expectedCribPoints-BYFqXVym.js";import{D as rt,w as it}from"./classifyMistake-BCcA0E8E.js";import{a as at,c as ot}from"./CutResultRow-w6YbAQh3.js";import{c as st,g as ct,l,p as lt}from"./mistakeQueue-BwceDWYy.js";import{a as ut,n as u,r as dt,t as en}from"./MistakeQueueDialog.test.common-CG3FthJt.js";import{i as tn,r as nn}from"./useSortOrder-BBb_0-R8.js";import{n as rn,t as an}from"./Trainer-nGPmDG9-.js";import{n as on,t as sn}from"./randomNumberGenerator-v6x5F7vJ.js";var d,f,p,m,h,g,_,cn,v,y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R,z,B,V,H,U,W,G,K,q,J,Y,X,Z,Q,ln;function $(){return($=e((()=>{et(),te(),ae(),ee(),lt(),ut(),tt(),ot(),rt(),rn(),tn(),on(),re(),d=t(),{expect:f,fireEvent:p,waitFor:m,within:h}=__STORYBOOK_MODULE_TEST__,g={argTypes:se(`sortOrder`,ie),args:{generateRandomNumber:sn(`1`),loadGoogleAnalytics:()=>null,trackEvent:()=>null},beforeEach:()=>()=>{le(),nn()},component:an,parameters:{layout:`fullscreen`},tags:[`autodocs`],title:`Trainer`},_=(e,t)=>h(e).getByRole(`button`,{name:t}),cn=async(e,t)=>{await m(async()=>{await f(h(e).queryByText(`Loading analysis...`)).toBeNull()},{timeout:1e4}),await Promise.all(t.map(async t=>await f(h(e).getByRole(`columnheader`,{name:t})).toBeVisible()))},v={play:async({canvasElement:e})=>{let t=_(e,`Accept`);await p.click(t),await f(e).toHaveTextContent(`Thank you! Analytics cookies and card-free interaction measurements help us improve the site. For more details, please see our Privacy Policy.`)}},y={play:async({canvasElement:e})=>{let t=_(e,`Decline`);await p.click(t),await f(e).toHaveTextContent(`Analytics is disabled on this page.`)}},b=(e,t)=>({play:t,render:({generateRandomNumber:t,loadGoogleAnalytics:n,trackEvent:r})=>(e(),d.jsx(an,{generateRandomNumber:t,loadGoogleAnalytics:n,trackEvent:r}))}),x=b(()=>ce(!0),async({canvasElement:e})=>{await m(async()=>{await f(h(e).getByText(`Privacy Policy`)).toBeVisible()},{timeout:1e3}),await f(h(e).queryByText(`Thank you!`)).not.toBeInTheDocument(),await f(h(e).getByRole(`button`,{name:`Analytics Settings`})).toBeVisible()}),S=()=>{localStorage.setItem(s,`true`)},C=b(S,async({canvasElement:e})=>{await f(e).toHaveTextContent(`Analytics Consent Update`),await p.click(_(e,`Decline`)),await f(e).not.toHaveTextContent(`Analytics Consent Update`),await f(localStorage.getItem(s)).toBe(`true`)}),w=()=>localStorage.getItem(`analyticsAcceptedMeasurements`)??``,T=b(S,async({canvasElement:e})=>{await p.click(_(e,`Accept`)),await f(w()).toContain(c),await f(e).not.toHaveTextContent(`Analytics Consent Update`)}),E=b(()=>{localStorage.setItem(s,`true`),localStorage.setItem(de,n),localStorage.setItem(ue,c)},async({canvasElement:e})=>{await p.click(_(e,`Analytics Settings`)),await p.click(_(e,`Allow decision-quality measurements`)),await f(w()).toContain(c)}),D={play:async({canvasElement:e})=>{let t=_(e,`Deal`),n=e.textContent;await p.click(t),await f(e.textContent).not.toEqual(n)}},O=e=>cn(e,Object.values(at)),k=async e=>{let t=h(e).getAllByRole(`checkbox`);await p.click(t[0]),await p.click(t[1])},A={play:async({canvasElement:e})=>{await k(e),await O(e)}},j=(e=!1)=>async t=>{await A.play(t),await oe(t,{toggleStarterDetails:e})},M={...A,play:j()},N={...A,play:j(!0)},P=e=>async({canvasElement:t})=>{let n=h(t).getAllByRole(`radio`).find(t=>t.getAttribute(`value`)===ne(e)),r=t.textContent;await p.click(n),await f(t.textContent).not.toEqual(r),nn()},F={play:P(o.DealOrder)},I={play:P(o.Ascending)},L=i(a.SIX,r.SPADES),R=i(a.FIVE,r.HEARTS),z={args:{initialCards:[i(a.KING,r.HEARTS),i(a.QUEEN,r.SPADES),i(a.TEN,r.DIAMONDS),i(a.NINE,r.CLUBS),L,R],initialCribRole:nt.Pone,initialDiscards:[L,R],initialScoreSortKey:it.ExpectedHandPoints,initialSortOrder:o.DealOrder},play:async({canvasElement:e})=>{await f(h(e).getByText(`Pone`)).toBeVisible(),await O(e);let t=h(e).getByRole(`columnheader`,{name:`Expected hand points`});await f(t).toHaveAttribute(`aria-sort`,`descending`)}},B={play:async e=>{await A.play(e);let t=h(e.canvasElement).getByRole(`button`,{name:/^Play:/u});await p.click(t);let n=h(e.canvasElement).getByRole(`columnheader`,{name:`Expected pegging-point difference`});await f(n).toHaveAttribute(`aria-sort`,`descending`)}},V={args:{initialCards:[i(a.ACE,r.SPADES),i(a.TWO,r.HEARTS),i(a.THREE,r.DIAMONDS),i(a.FOUR,r.CLUBS),i(a.FIVE,r.SPADES),i(a.SIX,r.HEARTS)]},play:async({canvasElement:e})=>{let t=h(e).getAllByRole(`checkbox`).map(e=>e.closest(`label`)?.textContent);await f(t).toEqual([`6♥`,`5♠`,`4♣`,`3♦`,`2♥`,`A♠`])}},H=e=>async({canvasElement:t})=>{let n=h(t);await p.click(_(t,`Enter cards`)),e&&(await p.click(n.getByRole(`button`,{name:e[0],pressed:!0})),await p.click(n.getByRole(`button`,{name:e[1]}))),await p.click(_(t,`Use hand`)),await f(n.queryByRole(`heading`,{name:`Enter cards`})).not.toBeInTheDocument()},U={args:V.args,play:H()},W={args:V.args,play:H([`A♠`,`A♣`])},G=e=>()=>(localStorage.setItem(l,JSON.stringify(e())),()=>localStorage.removeItem(l)),K={beforeEach:G(()=>{let e=u.createSampleMistakeTally();return{...e,records:e.records.map(e=>({...e,recordedAdmission:`pending`}))}}),play:async({canvasElement:e})=>{await m(async()=>{await f(ct().records.map(e=>e.recordedAdmission)).toEqual([...Array.from({length:3},()=>({basis:`exact-fallback-v1`,eligible:!0})),{basis:`exact-v1`,eligible:!1}])}),await p.click(_(e,`Practice queue`)),await f(h(e).getByRole(`heading`,{name:`Practice queue`})).toBeVisible()}},q={beforeEach:G(u.createSampleMistakeTally),play:async({canvasElement:e})=>{await p.click(_(e,`Practice queue`));let t=h(e);await p.click(t.getAllByRole(`button`,{name:`Practice this`})[0]),await k(e),await p.click(_(e,`Check discard`)),await f(await t.findByRole(`button`,{name:`Draw another`})).toBeVisible();let n=ct().practice.at(-1);await f(n).toMatchObject({attempts:1,consecutiveSuccesses:0}),await f(n).not.toHaveProperty(`firstAttemptAt`),await p.click(_(e,`Draw another`)),await f(t.getByLabelText(`Practice drill`)).toBeVisible(),await p.click(_(e,`Exit drill`)),await f(t.queryByLabelText(`Practice drill`)).toBeNull(),await f(_(e,`Deal`)).toBeVisible(),await f(t.getByText(`Practice ended — fresh hand dealt.`)).toBeVisible()}},J={beforeEach:G(u.createStraySweepTally),play:async({canvasElement:e})=>{await f(localStorage.getItem(l)).toContain(dt),await k(e),await h(e).findByRole(`table`);let t=localStorage.getItem(l)??``;await f(t).not.toContain(dt),await f(t).toContain(en)}},Y=`Your first discard counted. Changes now are practice.`,X=(e,t)=>p.click(h(e).getAllByRole(`checkbox`)[t]),Z=(e,t)=>f(h(e).queryByText(Y)!==null).toBe(t),Q={beforeEach:()=>(st(),st),play:async e=>{let{canvasElement:t}=e;await A.play(e),await Z(t,!1),await X(t,0),await Z(t,!0),await X(t,2),await O(t),await Z(t,!0),await p.click(_(t,`Deal`)),await Z(t,!1)}},ln=[`AnalyticsAccepted`,`AnalyticsDisabled`,`StoredConsentGiven`,`StoredConsentPredatingThePolicy`,`StoredConsentAcceptingTheUpdate`,`DecisionQualityAllowedFromSettings`,`DealNewHandReplacesCards`,`DiscardShowsScoredPossibilities`,`Expanded`,`DoubleExpanded`,`SortHandInDealOrder`,`SortHandInAscendingOrder`,`DeepLinkedAnalysisState`,`SortAnalysisByPlayPoints`,`WithInitialCards`,`UnchangedManualEntryCloses`,`ChangedManualEntryApplies`,`RecoverUnfinishedDecisions`,`PracticeDrillFromMistakeQueue`,`SweepsStrayDrillRowsOnWrite`,`ReviseCountedDiscardNote`],v.parameters={...v.parameters,docs:{...v.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const acceptButton = getButton(canvasElement, "Accept");
    await fireEvent.click(acceptButton);
    await expect(canvasElement).toHaveTextContent("Thank you! Analytics cookies and card-free interaction measurements help us improve the site. For more details, please see our Privacy Policy.");
  }
}`,...v.parameters?.docs?.source}}},y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const declineButton = getButton(canvasElement, "Decline");
    await fireEvent.click(declineButton);
    await expect(canvasElement).toHaveTextContent("Analytics is disabled on this page.");
  }
}`,...y.parameters?.docs?.source}}},x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`createStoredChoiceStory(() => storeAnalyticsChoice(true), async ({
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
})`,...x.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`createStoredChoiceStory(seedConsentPredatingThePolicy, async ({
  canvasElement
}) => {
  await expect(canvasElement).toHaveTextContent("Analytics Consent Update");
  await fireEvent.click(getButton(canvasElement, "Decline"));
  await expect(canvasElement).not.toHaveTextContent("Analytics Consent Update");
  await expect(localStorage.getItem(analyticsConsentKey)).toBe("true");
})`,...C.parameters?.docs?.source}}},T.parameters={...T.parameters,docs:{...T.parameters?.docs,source:{originalSource:`createStoredChoiceStory(seedConsentPredatingThePolicy, async ({
  canvasElement
}) => {
  await fireEvent.click(getButton(canvasElement, "Accept"));
  await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
  await expect(canvasElement).not.toHaveTextContent("Analytics Consent Update");
})`,...T.parameters?.docs?.source}}},E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`createStoredChoiceStory(() => {
  localStorage.setItem(analyticsConsentKey, "true");
  localStorage.setItem(answeredPolicyVersionKey, PRIVACY_POLICY_VERSION);
  localStorage.setItem(declinedMeasurementsKey, DECISION_QUALITY_MEASUREMENT);
}, async ({
  canvasElement
}) => {
  await fireEvent.click(getButton(canvasElement, "Analytics Settings"));
  await fireEvent.click(getButton(canvasElement, "Allow decision-quality measurements"));
  await expect(grantedMeasurements()).toContain(DECISION_QUALITY_MEASUREMENT);
})`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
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
}`,...D.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    await clickFirstTwoCheckboxes(canvasElement);
    await expectAnalysisColumnHeaders(canvasElement);
  }
}`,...A.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle()
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  ...DiscardShowsScoredPossibilities,
  play: playTrainerToggle(true)
}`,...N.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  play: createPlay(SortOrder.DealOrder)
}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  play: createPlay(SortOrder.Ascending)
}`,...I.parameters?.docs?.source}}},z.parameters={...z.parameters,docs:{...z.parameters?.docs,source:{originalSource:`{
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
}`,...z.parameters?.docs?.source}}},B.parameters={...B.parameters,docs:{...B.parameters?.docs,source:{originalSource:`{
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
}`,...B.parameters?.docs?.source}}},V.parameters={...V.parameters,docs:{...V.parameters?.docs,source:{originalSource:`{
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
}`,...V.parameters?.docs?.source}}},U.parameters={...U.parameters,docs:{...U.parameters?.docs,source:{originalSource:`{
  args: WithInitialCards.args,
  play: createManualEntryPlay()
}`,...U.parameters?.docs?.source}}},W.parameters={...W.parameters,docs:{...W.parameters?.docs,source:{originalSource:`{
  args: WithInitialCards.args,
  play: createManualEntryPlay(["A♠", "A♣"])
}`,...W.parameters?.docs?.source}}},K.parameters={...K.parameters,docs:{...K.parameters?.docs,source:{originalSource:`{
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
}`,...K.parameters?.docs?.source}}},q.parameters={...q.parameters,docs:{...q.parameters?.docs,source:{originalSource:`{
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
}`,...q.parameters?.docs?.source}}},J.parameters={...J.parameters,docs:{...J.parameters?.docs,source:{originalSource:`{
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
}`,...J.parameters?.docs?.source}}},Q.parameters={...Q.parameters,docs:{...Q.parameters?.docs,source:{originalSource:`{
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
}`,...Q.parameters?.docs?.source}}}})))()}$();export{v as AnalyticsAccepted,y as AnalyticsDisabled,W as ChangedManualEntryApplies,D as DealNewHandReplacesCards,E as DecisionQualityAllowedFromSettings,z as DeepLinkedAnalysisState,A as DiscardShowsScoredPossibilities,N as DoubleExpanded,M as Expanded,q as PracticeDrillFromMistakeQueue,K as RecoverUnfinishedDecisions,Q as ReviseCountedDiscardNote,B as SortAnalysisByPlayPoints,I as SortHandInAscendingOrder,F as SortHandInDealOrder,T as StoredConsentAcceptingTheUpdate,x as StoredConsentGiven,C as StoredConsentPredatingThePolicy,J as SweepsStrayDrillRowsOnWrite,U as UnchangedManualEntryCloses,V as WithInitialCards,ln as __namedExportsOrder,g as default};