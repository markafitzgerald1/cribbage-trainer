import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-D_lY8FQD.js";import{l as n,u as r}from"./CostliestPlays-hZs0Q_sd.js";import{a as i,i as a,l as o,r as s}from"./botHand.test.common-Bpu2ObyU.js";import{r as c,t as l}from"./PlayBotHand-BMtueR0k.js";async function u(e){let t=v(e),n=async e=>{await _.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),await _.click(t.getByRole(`radio`,{name:`DealOrder`})),t}async function d(e){let t=async(t,n)=>{await e.findByText(RegExp(`^Your play\\. Count ${t}\\.`,`u`)),await _.click(e.getByRole(`button`,{name:`Play ${n}`}))};await t(10,`K of hearts`),await t(25,`6 of hearts`),await t(9,`K of clubs`),await t(0,`J of hearts`)}async function f(e){let t=await e.findByRole(`region`,{name:`Hand complete`}),n=e.getByRole(`list`,{name:`Pegging history`}),[r,i]=v(n).getAllByRole(`listitem`);if(!r||!i)throw Error(`Expected at least two history items`);let a=r.getBoundingClientRect(),o=i.getBoundingClientRect();await m(a.top).toBeLessThan(o.top),await m(a.left).toBeLessThan(o.left);let s=e.getByRole(`button`,{name:`6 of hearts: You 31 for 2`});await _.click(s),await m(s).toHaveAttribute(`aria-pressed`,`true`),await m(e.getByText(`You 31 for 2`)).toBeVisible(),await m(t).toHaveTextContent(/Hand score: You \d+ Bot \d+/u),await m(t).toHaveTextContent(/Pegging: You 3, Bot 1\.Bot \(pone\)/u),await m(t).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u),await _.click(e.getByText(/^Dealer crib/u)),await m(e.getByText(/^Dealer crib/u).parentElement).toHaveAttribute(`open`)}var p,m,h,g,_,v,y,b,x,S,C,w;function T(){return(T=e((()=>{o(),c(),p=t(),n(),{expect:m,fn:h,spyOn:g,userEvent:_,within:v}=__STORYBOOK_MODULE_TEST__,y={args:{deal:h(()=>Promise.resolve(s)),playerSeat:s.playerSeat},component:l,title:`PlayBotHand`},b=e=>_.click(e.getByRole(`button`,{name:`Discard and cut`})),x={args:{lookupShard:h(()=>a),reportEvent:h()},decorators:[e=>p.createElement(`div`,{style:{colorScheme:`dark`}},p.createElement(e))],play:async({args:e,canvasElement:t})=>{let n=v(t).getByRole(`button`,{name:`Deal`});await m(n).toHaveStyle({backgroundColor:`rgb(25, 117, 54)`,borderColor:`rgb(114, 213, 114)`});let r=await u(t),i=r.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),a=r.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await m(i).toHaveStyle({backgroundColor:`rgb(171, 171, 171)`,borderColor:`rgb(97, 97, 97)`,color:`rgb(92, 92, 92)`}),await m(a).toHaveStyle({backgroundColor:`rgb(255, 255, 255)`}),await b(r),await m(t.querySelector(`progress`)?.nextElementSibling).toHaveTextContent(`10`),await d(r),await m(r.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await f(r),await m(e.reportEvent).toHaveBeenCalledTimes(5),await m(e.reportEvent).toHaveBeenNthCalledWith(4,`play_hand_completed`,m.objectContaining({botPeggingPoints:1,playerPeggingPoints:3})),await m(e.reportEvent).toHaveBeenLastCalledWith(`play_count_tapped`,m.objectContaining({seat:`dealer`})),r.getByRole(`button`,{name:`Deal`}).focus(),await _.keyboard(`{Enter}`),await m(await r.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await m(r.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument(),await m(e.reportEvent).toHaveBeenCalledTimes(6)}},S={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,n=g(window,`fetch`).mockImplementation(async(n,r)=>{if(typeof n!=`string`||!n.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(n,r);if(t)throw t=!1,TypeError(`Policy request failed`);let a=new Blob([i]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(a)});return()=>{n.mockRestore()}},play:async({canvasElement:e})=>{let t=await u(e);await b(t),await m(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await m(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await _.click(t.getByRole(`button`,{name:`Try again`})),await m(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},C={beforeEach:()=>(localStorage.setItem(r,JSON.stringify({items:[{discard:1,id:`earlier`,pegging:.5}],version:1})),()=>localStorage.removeItem(r)),play:async({canvas:e})=>{await m(e.getByRole(`region`,{name:`Recent hands`})).toHaveTextContent(`Over your last hand, lost per hand`)}},w=[`WholeHand`,`RetryPolicy`,`AveragesBeforeADeal`],x.parameters={...x.parameters,docs:{...x.parameters?.docs,source:{originalSource:`{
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
}`,...x.parameters?.docs?.source}}},S.parameters={...S.parameters,docs:{...S.parameters?.docs,source:{originalSource:`{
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
    const canvas = await chooseDiscards(canvasElement);
    await discardAndCut(canvas);
    await expect(await canvas.findByRole("alert")).toHaveTextContent(/pegging policy is unavailable/u);
    await expect(canvas.queryByRole("button", {
      name: /^Play /u
    })).toBeNull();
    await userEvent.click(canvas.getByRole("button", {
      name: "Try again"
    }));
    await expect(await canvas.findByText(/^Your play\\. Count 10\\./u)).toBeVisible();
  }
}`,...S.parameters?.docs?.source}}},C.parameters={...C.parameters,docs:{...C.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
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
    canvas
  }) => {
    await expect(canvas.getByRole("region", {
      name: "Recent hands"
    })).toHaveTextContent("Over your last hand, lost per hand");
  }
}`,...C.parameters?.docs?.source}}}})))()}T();export{C as AveragesBeforeADeal,S as RetryPolicy,x as WholeHand,w as __namedExportsOrder,y as default};