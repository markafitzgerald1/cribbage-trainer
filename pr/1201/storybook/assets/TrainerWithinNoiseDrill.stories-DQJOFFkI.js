import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{s as t,t as n}from"./expectedCribPoints-BYFqXVym.js";import{O as r,d as i,x as a}from"./decisionTime-aAd5z-vN.js";import{d as o,u as s}from"./trainingTelemetry-BX5hfh12.js";import{f as c,h as l,l as u}from"./mistakeQueue-C45HTrOo.js";import{i as d,n as f,r as p,t as m}from"./mistakeQueue.test.common-mJRokW7W.js";import{n as h,t as g}from"./Trainer-3m5BQqRv.js";import{n as _,t as v}from"./randomNumberGenerator-v6x5F7vJ.js";var y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R;function z(){return(z=e((()=>{a(),d(),c(),t(),h(),_(),s(),{expect:y,fireEvent:b,waitFor:x,within:S}=__STORYBOOK_MODULE_TEST__,C={args:{generateRandomNumber:v(`1`),loadGoogleAnalytics:()=>null,trackEvent:()=>null},component:g,parameters:{layout:`fullscreen`},title:`Trainer/Within-noise drill retry`},w=`QD,9S,6S,6H,2D,AH|Dealer`,T=`125%`,E=`Within noise (approximate): counts as a successful retry. 1 of 2 toward mastery.`,D={timeout:1e4},O=/points behind the best choice/u,k=e=>m({lifetime:{decisions:1,expectedPointsLossTotal:1.5,optimalDecisions:0,skippedHands:0},practice:e===0?[]:[p({consecutiveSuccesses:e,handKey:w})],records:[f({cribRole:n.Dealer,discardKey:`6S,6H`,expectedPointsLoss:1.5,handKey:w})]}),A=(e,t=``)=>(localStorage.setItem(u,JSON.stringify(k(e))),document.documentElement.style.fontSize=t,()=>{localStorage.removeItem(u),document.documentElement.style.fontSize=``}),j=(e,t)=>S(e).getAllByRole(`checkbox`).find(e=>e.closest(`label`)?.textContent?.startsWith(t)),M=async(e,t)=>(await b.click(S(e).getByRole(`button`,{name:`Practice queue`})),await b.click(S(e).getByRole(`button`,{name:`Practice this`})),await Promise.all(t.map(t=>b.click(j(e,t)))),await b.click(S(e).getByRole(`button`,{name:`Check discard`})),S(e)),N=async(e,t)=>{let n=e.getBoundingClientRect(),r=S(e).getByText(t).parentElement.getBoundingClientRect();await y(r.top).toBeGreaterThanOrEqual(n.top),await y(r.bottom).toBeLessThanOrEqual(n.bottom)},P=e=>x(async()=>{await y(l().practice[0]).toMatchObject(e)}),F={beforeEach:()=>A(0,T),play:async({canvasElement:e})=>{let t=await M(e,[`Q`,`2`]),n=t.getByLabelText(`Practice drill`);await y(await t.findByText(E,{},D)).toBeVisible(),await y(t.queryByText(O)).toBeNull(),await y(n.scrollTop).toBe(0),await y(n.scrollHeight).toBeLessThanOrEqual(n.clientHeight),await N(n,/^Retry/u),await N(n,/^Then/u),await P({attempts:1,consecutiveSuccesses:1,wrong:0}),await y(l().attemptLog?.at(-1)).toMatchObject({basis:`sampling-noise-v1`,outcome:`success`})}},I={args:{trackEvent:o},beforeEach:()=>{let e=A(1);return r(!0),window.dataLayer=[],()=>{e(),i(),Reflect.deleteProperty(window,`dataLayer`)}},play:async e=>{let t=await M(e.canvasElement,[`Q`,`2`]);await y(await t.findByText(/Mastered\./u,{},D)).toBeVisible();let[n]=l().practice,r=window.dataLayer?.map(e=>Array.from(e)),i=r?.filter(([,e])=>e===`hand_mastered`);await y(n?.consecutiveSuccesses).toBe(2),await y(n?.masteredAt).toBeGreaterThan(0),await y(n).not.toHaveProperty(`firstAttemptAt`),await y(r?.map(([,e])=>e)).toContain(`discard_scored`),await y(i).toHaveLength(1),await y(i?.[0]?.[2]).toMatchObject({attempts_to_mastery:2,practice_nonce:n?.practiceNonce}),await y(i?.[0]?.[2]).not.toHaveProperty(`seconds_to_mastery`)}},L={beforeEach:()=>A(1),play:async({canvasElement:e})=>{let t=await M(e,[`9`,`A`]),n=await t.findByText(O,{},D);await y(n).toBeVisible(),await y(t.queryByText(/Within noise/u)).toBeNull(),await P({attempts:2,consecutiveSuccesses:0,wrong:1})}},R=[`WithinNoiseRetryCountsAsSuccess`,`LegacyRetryReachesMastery`,`WorseRetryStillFailsAndResetsStreak`],F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  beforeEach: () => seedWithinNoiseTally(0, LARGE_TEXT_ROOT_FONT_SIZE),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const canvas = await startDrillAndRetry(canvasElement, ["Q", "2"]);
    const panel = canvas.getByLabelText("Practice drill");
    await expect(await canvas.findByText(WITHIN_NOISE_OUTCOME, {}, VERDICT_TIMEOUT)).toBeVisible();
    await expect(canvas.queryByText(BEHIND_BEST_CHOICE)).toBeNull();
    await expect(panel.scrollTop).toBe(0);
    await expect(panel.scrollHeight).toBeLessThanOrEqual(panel.clientHeight);
    await expectRowFullyOnScreen(panel, /^Retry/u);
    await expectRowFullyOnScreen(panel, /^Then/u);
    await expectStoredPractice({
      attempts: 1,
      consecutiveSuccesses: 1,
      wrong: 0
    });
    await expect(readTallyForDisplay().attemptLog?.at(-1)).toMatchObject({
      basis: "sampling-noise-v1",
      outcome: "success"
    });
  }
}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  args: {
    trackEvent
  },
  beforeEach: () => {
    const clearTally = seedWithinNoiseTally(1);
    storeAnalyticsChoice(true);
    window.dataLayer = [];
    return () => {
      clearTally();
      clearAnalyticsChoice();
      Reflect.deleteProperty(window, "dataLayer");
    };
  },
  play: async (context: {
    canvasElement: HTMLElement;
  }) => {
    const canvas = await startDrillAndRetry(context.canvasElement, ["Q", "2"]);
    await expect(await canvas.findByText(/Mastered\\./u, {}, VERDICT_TIMEOUT)).toBeVisible();
    const [record] = readTallyForDisplay().practice;
    const events = window.dataLayer?.map(entry => Array.from(entry as ArrayLike<unknown>));
    const mastery = events?.filter(([, name]) => name === "hand_mastered");
    await expect(record?.consecutiveSuccesses).toBe(2);
    await expect(record?.masteredAt).toBeGreaterThan(0);
    await expect(record).not.toHaveProperty("firstAttemptAt");
    await expect(events?.map(([, name]) => name)).toContain("discard_scored");
    await expect(mastery).toHaveLength(1);
    await expect(mastery?.[0]?.[2]).toMatchObject({
      attempts_to_mastery: 2,
      practice_nonce: record?.practiceNonce
    });
    await expect(mastery?.[0]?.[2]).not.toHaveProperty("seconds_to_mastery");
  }
}`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
  beforeEach: () => seedWithinNoiseTally(1),
  play: async ({
    canvasElement
  }: {
    canvasElement: HTMLElement;
  }) => {
    const worseRetry = await startDrillAndRetry(canvasElement, ["9", "A"]);
    const outcome = await worseRetry.findByText(BEHIND_BEST_CHOICE, {}, VERDICT_TIMEOUT);
    await expect(outcome).toBeVisible();
    await expect(worseRetry.queryByText(/Within noise/u)).toBeNull();
    await expectStoredPractice({
      attempts: 2,
      consecutiveSuccesses: 0,
      wrong: 1
    });
  }
}`,...L.parameters?.docs?.source}}}})))()}z();export{I as LegacyRetryReachesMastery,F as WithinNoiseRetryCountsAsSuccess,L as WorseRetryStillFailsAndResetsStreak,R as __namedExportsOrder,C as default};