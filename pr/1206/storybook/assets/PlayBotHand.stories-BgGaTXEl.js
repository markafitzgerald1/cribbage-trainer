import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-D_lY8FQD.js";import{c as n,l as r,z as i}from"./useCostliestList-B0ksn5QK.js";import{a,c as o,i as s,n as c,s as l,t as u}from"./expectedTables-CX3Y_FnW.js";import{a as d,i as f,l as p,r as m,u as h}from"./botHand.test.common-CTmS6iQn.js";import{i as g,r as _,t as v}from"./PlayBotHand-b4S1x0Yk.js";async function y(e){let t=O(e),n=async e=>{await D.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),await D.click(t.getByRole(`radio`,{name:`DealOrder`})),t}async function b(e){let t=async(t,n)=>{await e.findByText(RegExp(`^Your play\\. Count ${t}\\.`,`u`)),await D.click(e.getByRole(`button`,{name:`Play ${n}`}))};await t(10,`K of hearts`),await t(25,`6 of hearts`),await t(9,`K of clubs`),await t(0,`J of hearts`)}function x(e){let t=O(e).getByText(/^You \(dealer\)/u,{selector:`span`}).parentElement?.querySelector(`strong`),n=O(e).getByText(/^Your points:/u).parentElement;if(!t||!n)throw Error(`Expected score summary figures`);return[parseFloat(getComputedStyle(t).fontSize),parseFloat(getComputedStyle(n).fontSize)]}async function S(e){let t=await e.findByRole(`region`,{name:`Hand complete`}),n=e.getByRole(`list`,{name:`Pegging history`}),[r,i]=O(n).getAllByRole(`listitem`);if(!r||!i)throw Error(`Expected at least two history items`);let a=r.getBoundingClientRect(),o=i.getBoundingClientRect();await w(a.top).toBeLessThan(o.top),await w(a.left).toBeLessThan(o.left);let s=e.getByRole(`button`,{name:`6 of hearts: You 31 for 2`});await D.click(s),await w(s).toHaveAttribute(`aria-pressed`,`true`),await w(e.getByText(`Starter (cut)`)).toBeVisible(),await w(e.getByText(`You 31 for 2`)).toBeVisible(),await w(t).toHaveTextContent(/^Hand completeYou \(dealer\): \d+\.Bot \(pone\): \d+\.Your points: (?:Heels 2, )?Pegging 3, Hand \d+, Crib \d+\.Bot points: Pegging 1, Hand \d+\./u),await w(t).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u);let[c,l]=x(t);await w(c).toBeGreaterThan(l),await D.click(e.getByText(/^Dealer crib/u)),await w(e.getByText(/^Dealer crib/u).parentElement).toHaveAttribute(`open`)}var C,w,T,E,D,O,k,A,j,M,N,P,F,I,L;function R(){return(R=e((()=>{i(),p(),g(),_(),C=t(),l(),u(),s(),n(),{expect:w,fn:T,spyOn:E,userEvent:D,within:O}=__STORYBOOK_MODULE_TEST__,k={args:{deal:T(()=>Promise.resolve(m)),playerSeat:m.playerSeat},component:v,title:`PlayBotHand`},A=e=>D.click(e.getByRole(`button`,{name:`Discard and cut`})),j=async e=>{let t=await y(e);return await A(t),t},M={args:{lookupShard:T(()=>f),reportEvent:T()},decorators:[e=>C.createElement(`div`,{style:{colorScheme:`dark`}},C.createElement(e))],play:async({args:e,canvasElement:t})=>{let n=O(t).getByRole(`button`,{name:`Deal`});await w(n).toHaveStyle({backgroundColor:`rgb(25, 117, 54)`,borderColor:`rgb(114, 213, 114)`});let r=await y(t),i=r.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),a=r.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await w(i).toHaveStyle({backgroundColor:`rgb(171, 171, 171)`,borderColor:`rgb(97, 97, 97)`,color:`rgb(92, 92, 92)`}),await w(a).toHaveStyle({backgroundColor:`rgb(255, 255, 255)`}),await A(r),await w(t.querySelector(`progress`)?.nextElementSibling).toHaveTextContent(`10`),await b(r),await w(r.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await S(r),await w(e.reportEvent).toHaveBeenCalledTimes(5),await w(e.reportEvent).toHaveBeenNthCalledWith(4,`play_hand_completed`,w.objectContaining({botPeggingPoints:1,playerPeggingPoints:3})),await w(e.reportEvent).toHaveBeenLastCalledWith(`play_count_tapped`,w.objectContaining({seat:`dealer`})),r.getByRole(`button`,{name:`Deal`}).focus(),await D.keyboard(`{Enter}`),await w(await r.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await w(r.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument(),await w(e.reportEvent).toHaveBeenCalledTimes(6)}},N={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,n=E(window,`fetch`).mockImplementation(async(n,r)=>{if(typeof n!=`string`||!n.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(n,r);if(t)throw t=!1,TypeError(`Policy request failed`);let i=new Blob([d]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(i)});return()=>{n.mockRestore()}},play:async({canvasElement:e})=>{let t=await j(e);await w(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await w(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await D.click(t.getByRole(`button`,{name:`Try again`})),await w(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},P={args:{lookupShard:T(()=>f)},beforeEach:async()=>(await c(o,a),localStorage.setItem(r,JSON.stringify({items:[{discard:1,id:`earlier`,pegging:.5}],version:1})),()=>localStorage.removeItem(r)),play:async({canvas:e,canvasElement:t})=>{let n=()=>e.getByRole(`table`,{name:`Points lost per hand (a guide)`});await w(n()).toHaveTextContent(`All 1`),await b(await j(t)),await e.findByText(`All 2`),await w(n()).toHaveTextContent(/0\.50 points \(1 rated\)/u),await D.click(e.getByText(/^Analysis: /u)),await w(e.getAllByRole(`table`)).toHaveLength(1)}},F={args:{lookupShard:T(e=>e===0?f:h([0,0,75],[0,0]))},play:async({canvas:e,canvasElement:t})=>{await b(await j(t));let n=await e.findByRole(`button`,{name:`Lost 0.75 points playing K of hearts, the best was 6 or J: show in analysis`});await w(n).toHaveTextContent(`−0.75best 6,J`),await w(e.getAllByRole(`button`,{name:/^Lost .*show in analysis$/u})).toStrictEqual([n]),await w(e.getByRole(`button`,{name:`J was level with your play of K of clubs: show in analysis`})).toHaveTextContent(`=J`),await w(n.getBoundingClientRect().top).toBeGreaterThan(n.previousElementSibling.getBoundingClientRect().bottom),await D.click(n);let r=t.querySelector(`details[data-play="KH"]`);await w(r).toHaveAttribute(`open`),await w(r?.querySelector(`summary`)).toHaveFocus(),await w(r?.querySelector(`summary`)).toHaveTextContent(/lost 0\.75/iu)}},I={args:{deal:T(()=>Promise.resolve({...m,playerSeat:0})),lookupShard:T(()=>f),playerSeat:0},play:async({canvas:e,canvasElement:t})=>{await j(t),await w(e.getByText(`Count 0`)).toBeVisible(),await w(e.getByText(`Starter (cut)`).parentElement?.parentElement).toHaveTextContent(/^Starter \(cut\)/u),await w(O(e.getByRole(`list`,{name:`Pegging history`})).queryAllByRole(`listitem`)).toStrictEqual([])}},L=[`WholeHand`,`RetryPolicy`,`AveragesBeforeAndAfterADeal`,`MarksALostPlay`,`PoneOpeningLead`],M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  args: {
    lookupShard: fn(() => botShard),
    reportEvent: fn()
  },
  decorators: [Story => createElement("div", {
    style: {
      colorScheme: "dark"
    }
  }, createElement(Story))],
  play: async ({
    args,
    canvasElement
  }) => {
    const dealButton = within(canvasElement).getByRole("button", {
      name: "Deal"
    });
    await expect(dealButton).toHaveStyle({
      backgroundColor: "rgb(25, 117, 54)",
      borderColor: "rgb(114, 213, 114)"
    });
    const canvas = await chooseDiscards(canvasElement);
    const selected = canvas.getByRole("button", {
      name: "Discard 2 of hearts",
      pressed: true
    });
    const unselected = canvas.getByRole("button", {
      name: "Discard K of clubs",
      pressed: false
    });
    await expect(selected).toHaveStyle({
      backgroundColor: "rgb(171, 171, 171)",
      borderColor: "rgb(97, 97, 97)",
      color: "rgb(92, 92, 92)"
    });
    await expect(unselected).toHaveStyle({
      backgroundColor: "rgb(255, 255, 255)"
    });
    await discardAndCut(canvas);
    await expect(canvasElement.querySelector("progress")?.nextElementSibling).toHaveTextContent("10");
    await finishPegging(canvas);
    await expect(canvas.getByRole("button", {
      name: "Deal"
    })).toHaveFocus();
    await expectFinishedPegging(canvas);
    await expect(args.reportEvent).toHaveBeenCalledTimes(5);
    await expect(args.reportEvent).toHaveBeenNthCalledWith(4, "play_hand_completed", expect.objectContaining({
      botPeggingPoints: 1,
      playerPeggingPoints: 3
    }));
    await expect(args.reportEvent).toHaveBeenLastCalledWith("play_count_tapped", expect.objectContaining({
      seat: "dealer"
    }));
    canvas.getByRole("button", {
      name: "Deal"
    }).focus();
    await userEvent.keyboard("{Enter}");
    await expect(await canvas.findByRole("button", {
      name: "Discard K of clubs",
      pressed: false
    })).toHaveFocus();
    await expect(canvas.queryByRole("region", {
      name: "Hand complete"
    })).not.toBeInTheDocument();
    await expect(args.reportEvent).toHaveBeenCalledTimes(6);
  }
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    const originalFetch = window.fetch.bind(window);
    let failFirstRequest = true;
    const policyFetch = spyOn(window, "fetch").mockImplementation(async (input, init) => {
      if (typeof input !== "string" || !input.endsWith("/pone/5_5_9_Q.bin.gz")) {
        return originalFetch(input, init);
      }
      if (failFirstRequest) {
        failFirstRequest = false;
        throw new TypeError("Policy request failed");
      }
      const stream = new Blob([botShardBytes]).stream().pipeThrough(new CompressionStream("gzip"));
      return new Response(stream);
    });
    return () => {
      policyFetch.mockRestore();
    };
  },
  play: async ({
    canvasElement
  }) => {
    const canvas = await cutAfterDiscards(canvasElement);
    await expect(await canvas.findByRole("alert")).toHaveTextContent(/pegging policy is unavailable/u);
    await expect(canvas.queryByRole("button", {
      name: /^Play /u
    })).toBeNull();
    await userEvent.click(canvas.getByRole("button", {
      name: "Try again"
    }));
    await expect(await canvas.findByText(/^Your play\\. Count 10\\./u)).toBeVisible();
  }
}`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  args: {
    lookupShard: fn(() => botShard)
  },
  beforeEach: async () => {
    await loadExpectedTables(loadCribTable, loadPlayTable);
    localStorage.setItem(playLossesKey, JSON.stringify({
      items: [{
        discard: 1,
        id: "earlier",
        pegging: 0.5
      }],
      version: 1
    }));
    return () => localStorage.removeItem(playLossesKey);
  },
  play: async ({
    canvas,
    canvasElement
  }) => {
    const averages = () => canvas.getByRole("table", {
      name: "Points lost per hand (a guide)"
    });
    await expect(averages()).toHaveTextContent("All 1");
    await finishPegging(await cutAfterDiscards(canvasElement));
    await canvas.findByText("All 2");
    await expect(averages()).toHaveTextContent(/0\\.50 points \\(1 rated\\)/u);
    await userEvent.click(canvas.getByText(/^Analysis: /u));
    await expect(canvas.getAllByRole("table")).toHaveLength(1);
  }
}`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  args: {
    lookupShard: fn((seat: Seat) => seat === PONE ? botShard : lossShard([0, 0, 75], [0, 0]))
  },
  play: async ({
    canvas,
    canvasElement
  }) => {
    await finishPegging(await cutAfterDiscards(canvasElement));
    const marker = await canvas.findByRole("button", {
      name: "Lost 0.75 points playing K of hearts, the best was 6 or J: show in analysis"
    });
    await expect(marker).toHaveTextContent("−0.75best 6,J");
    await expect(canvas.getAllByRole("button", {
      name: /^Lost .*show in analysis$/u
    })).toStrictEqual([marker]);
    // The club king was one of two equally good cards.
    await expect(canvas.getByRole("button", {
      name: "J was level with your play of K of clubs: show in analysis"
    })).toHaveTextContent("=J");
    await expect(marker.getBoundingClientRect().top).toBeGreaterThan((marker.previousElementSibling as Element).getBoundingClientRect().bottom);
    await userEvent.click(marker);
    const row = canvasElement.querySelector('details[data-play="KH"]');
    await expect(row).toHaveAttribute("open");
    await expect(row?.querySelector("summary")).toHaveFocus();
    await expect(row?.querySelector("summary")).toHaveTextContent(/lost 0\\.75/iu);
  }
}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
  args: {
    deal: fn(() => Promise.resolve({
      ...botHandDeal,
      playerSeat: PONE
    })),
    lookupShard: fn(() => botShard),
    playerSeat: PONE
  },
  play: async ({
    canvas,
    canvasElement
  }) => {
    await cutAfterDiscards(canvasElement);
    await expect(canvas.getByText("Count 0")).toBeVisible();
    await expect(canvas.getByText("Starter (cut)").parentElement?.parentElement).toHaveTextContent(/^Starter \\(cut\\)/u);
    await expect(within(canvas.getByRole("list", {
      name: "Pegging history"
    })).queryAllByRole("listitem")).toStrictEqual([]);
  }
}`,...I.parameters?.docs?.source}}}})))()}R();export{P as AveragesBeforeAndAfterADeal,F as MarksALostPlay,I as PoneOpeningLead,N as RetryPolicy,M as WholeHand,L as __namedExportsOrder,k as default};