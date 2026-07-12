import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-D_lY8FQD.js";import{a as n,i as r,l as i,r as a}from"./botHand.test.common-_76crYH5.js";import{r as o,t as s}from"./PlayBotHand-CD6lkfIl.js";async function c(e){let t=g(e),n=async e=>{await h.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),await h.click(t.getByRole(`radio`,{name:`DealOrder`})),t}async function l(e){let t=async(t,n)=>{await e.findByText(RegExp(`^Your play\\. Count ${t}\\.`,`u`)),await h.click(e.getByRole(`button`,{name:`Play ${n}`}))};await t(10,`K of hearts`),await t(25,`6 of hearts`),await t(9,`K of clubs`),await t(0,`J of hearts`)}async function u(e){let t=await e.findByRole(`region`,{name:`Hand complete`}),n=e.getByRole(`list`,{name:`Pegging history`}),[r,i]=g(n).getAllByRole(`listitem`);if(!r||!i)throw Error(`Expected at least two history items`);let a=r.getBoundingClientRect(),o=i.getBoundingClientRect();await f(a.top).toBeLessThan(o.top),await f(a.left).toBeLessThan(o.left);let s=e.getByRole(`button`,{name:`6 of hearts: You 31 for 2`});await h.click(s),await f(s).toHaveAttribute(`aria-pressed`,`true`),await f(e.getByText(`You 31 for 2`)).toBeVisible(),await f(t).toHaveTextContent(/Hand score: You \d+ Bot \d+/u),await f(t).toHaveTextContent(/Pegging: You 3, Bot 1\.Bot \(pone\)/u),await f(t).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u),await h.click(e.getByText(/^Dealer crib/u)),await f(e.getByText(/^Dealer crib/u).parentElement).toHaveAttribute(`open`)}var d,f,p,m,h,g,_,v,y,b,x;function S(){return(S=e((()=>{i(),o(),d=t(),{expect:f,fn:p,spyOn:m,userEvent:h,within:g}=__STORYBOOK_MODULE_TEST__,_={args:{deal:p(()=>Promise.resolve(a)),playerSeat:a.playerSeat},component:s,title:`PlayBotHand`},v=e=>h.click(e.getByRole(`button`,{name:`Discard and cut`})),y={args:{lookupShard:p(()=>r),reportEvent:p()},decorators:[e=>d.createElement(`div`,{style:{colorScheme:`dark`}},d.createElement(e))],play:async({args:e,canvasElement:t})=>{let n=g(t).getByRole(`button`,{name:`Deal`});await f(n).toHaveStyle({backgroundColor:`rgb(25, 117, 54)`,borderColor:`rgb(114, 213, 114)`});let r=await c(t),i=r.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),a=r.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await f(i).toHaveStyle({backgroundColor:`rgb(171, 171, 171)`,borderColor:`rgb(97, 97, 97)`,color:`rgb(92, 92, 92)`}),await f(a).toHaveStyle({backgroundColor:`rgb(255, 255, 255)`}),await v(r),await f(t.querySelector(`progress`)?.nextElementSibling).toHaveTextContent(`10`),await l(r),await f(r.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await u(r),await f(e.reportEvent).toHaveBeenCalledTimes(5),await f(e.reportEvent).toHaveBeenNthCalledWith(4,`play_hand_completed`,f.objectContaining({botPeggingPoints:1,playerPeggingPoints:3})),await f(e.reportEvent).toHaveBeenLastCalledWith(`play_count_tapped`,f.objectContaining({seat:`dealer`})),r.getByRole(`button`,{name:`Deal`}).focus(),await h.keyboard(`{Enter}`),await f(await r.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await f(r.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument(),await f(e.reportEvent).toHaveBeenCalledTimes(6)}},b={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,r=m(window,`fetch`).mockImplementation(async(r,i)=>{if(typeof r!=`string`||!r.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(r,i);if(t)throw t=!1,TypeError(`Policy request failed`);let a=new Blob([n]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(a)});return()=>{r.mockRestore()}},play:async({canvasElement:e})=>{let t=await c(e);await v(t),await f(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await f(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await h.click(t.getByRole(`button`,{name:`Try again`})),await f(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},x=[`WholeHand`,`RetryPolicy`],y.parameters={...y.parameters,docs:{...y.parameters?.docs,source:{originalSource:`{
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
}`,...y.parameters?.docs?.source}}},b.parameters={...b.parameters,docs:{...b.parameters?.docs,source:{originalSource:`{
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
}`,...b.parameters?.docs?.source}}}})))()}S();export{b as RetryPolicy,y as WholeHand,x as __namedExportsOrder,_ as default};