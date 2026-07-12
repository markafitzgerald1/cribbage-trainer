import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{t}from"./react-Dl6wxFMh.js";import{p as n,u as r}from"./Card-DuEwdzB6.js";import{a as i,i as a,o,r as s,t as c}from"./PlayBotHand-D-F5Kv6w.js";var l,u,d,f,p,m,h;function g(){return(g=e((()=>{o(),r(),a(),l={botDiscard:n(`4H,8H`),botKeep:n(`5C,5D,9C,QC`),playerCards:n(`KC,KH,6H,JH,2H,3H`),playerSeat:1},u=[67,80,83,49],i(Uint8Array.of(...u,0,0,0,0)),d=[[0,0,0,0,0,0,0,0],[220,0,0,0,0,0,0,0],[0,101,15,0,0,0,0,0]],f=[[4,8,11,0],[4,8,0,0],[4,8,0,0]],p=[[0,0,0,0,232,3],[232,3,0,0],[0,0,232,3]],m=Uint8Array.of(...u,3,0,0,0,...d.flat(),...f.flat(),3,2,2,1,1,1,...p.flat()),h=i(m)})))()}async function _(e){let t=T(e),n=async e=>{await w.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),await w.click(t.getByRole(`radio`,{name:`DealOrder`})),t}async function v(e){let t=async(t,n)=>{await e.findByText(RegExp(`^Your play\\. Count ${t}\\.`,`u`)),await w.click(e.getByRole(`button`,{name:`Play ${n}`}))};await t(10,`K of hearts`),await t(25,`6 of hearts`),await t(9,`K of clubs`),await t(0,`J of hearts`)}async function y(e){let t=await e.findByRole(`region`,{name:`Hand complete`}),n=e.getByRole(`list`,{name:`Pegging history`}),[r,i]=T(n).getAllByRole(`listitem`);if(!r||!i)throw Error(`Expected at least two history items`);let a=r.getBoundingClientRect(),o=i.getBoundingClientRect();await x(a.top).toBeLessThan(o.top),await x(a.left).toBeLessThan(o.left);let s=e.getByRole(`button`,{name:`6 of hearts: You 31 for 2`});await w.click(s),await x(s).toHaveAttribute(`aria-pressed`,`true`),await x(e.getByText(`You 31 for 2`)).toBeVisible(),await x(t).toHaveTextContent(/Hand score: You \d+ Bot \d+/u),await x(t).toHaveTextContent(/You \(dealer\).*Pegging 3\./u),await x(t).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u),await w.click(e.getByText(/^Dealer crib/u)),await x(e.getByText(/^Dealer crib/u).parentElement).toHaveAttribute(`open`)}var b,x,S,C,w,T,E,D,O,k,A;function j(){return(j=e((()=>{g(),s(),b=t(),{expect:x,fn:S,spyOn:C,userEvent:w,within:T}=__STORYBOOK_MODULE_TEST__,E={args:{deal:S(()=>Promise.resolve(l)),playerSeat:l.playerSeat},component:c,title:`PlayBotHand`},D=e=>w.click(e.getByRole(`button`,{name:`Discard and cut`})),O={args:{lookupShard:S(()=>h),reportEvent:S()},decorators:[e=>(0,b.createElement)(`div`,{style:{colorScheme:`dark`}},(0,b.createElement)(e))],play:async({args:e,canvasElement:t})=>{let n=T(t).getByRole(`button`,{name:`Deal`});await x(n).toHaveStyle({backgroundColor:`rgb(25, 117, 54)`,borderColor:`rgb(114, 213, 114)`});let r=await _(t),i=r.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),a=r.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await x(i).toHaveStyle({backgroundColor:`rgb(171, 171, 171)`,borderColor:`rgb(97, 97, 97)`,color:`rgb(92, 92, 92)`}),await x(a).toHaveStyle({backgroundColor:`rgb(255, 255, 255)`}),await D(r),await x(t.querySelector(`progress`)?.nextElementSibling).toHaveTextContent(`10`),await v(r),await x(r.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await y(r),await x(e.reportEvent).toHaveBeenCalledTimes(4),await x(e.reportEvent).toHaveBeenLastCalledWith(`play_hand_completed`,x.objectContaining({botPeggingPoints:1,playerPeggingPoints:3})),r.getByRole(`button`,{name:`Deal`}).focus(),await w.keyboard(`{Enter}`),await x(await r.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await x(r.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument(),await x(e.reportEvent).toHaveBeenCalledTimes(5)}},k={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,n=C(window,`fetch`).mockImplementation(async(n,r)=>{if(typeof n!=`string`||!n.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(n,r);if(t)throw t=!1,TypeError(`Policy request failed`);let i=new Blob([m]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(i)});return()=>{n.mockRestore()}},play:async({canvasElement:e})=>{let t=await _(e);await D(t),await x(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await x(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await w.click(t.getByRole(`button`,{name:`Try again`})),await x(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},A=[`WholeHand`,`RetryPolicy`],O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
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
    await expect(args.reportEvent).toHaveBeenCalledTimes(4);
    await expect(args.reportEvent).toHaveBeenLastCalledWith("play_hand_completed", expect.objectContaining({
      botPeggingPoints: 1,
      playerPeggingPoints: 3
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
    await expect(args.reportEvent).toHaveBeenCalledTimes(5);
  }
}`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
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
}`,...k.parameters?.docs?.source}}}})))()}j();export{k as RetryPolicy,O as WholeHand,A as __namedExportsOrder,E as default};