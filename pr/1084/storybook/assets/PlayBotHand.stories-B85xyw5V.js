import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{p as n,u as r}from"./Card-D0ULrYYh.js";import{a as i,i as a,o,r as s,t as c}from"./PlayBotHand-CjoP2G1J.js";var l,u,d,f,p,m,h;function g(){return(g=e((()=>{o(),r(),a(),l={botDiscard:n(`4H,8H`),botKeep:n(`5C,5D,9C,QC`),playerCards:n(`KC,KH,6H,JH,2H,3H`),playerSeat:1},u=[67,80,83,49],i(Uint8Array.of(...u,0,0,0,0)),d=[[0,0,0,0,0,0,0,0],[220,0,0,0,0,0,0,0],[0,101,15,0,0,0,0,0]],f=[[4,8,11,0],[4,8,0,0],[4,8,0,0]],p=[[0,0,0,0,232,3],[232,3,0,0],[0,0,232,3]],m=Uint8Array.of(...u,3,0,0,0,...d.flat(),...f.flat(),3,2,2,1,1,1,...p.flat()),h=i(m)})))()}async function _(e){let t=w(e),n=async e=>{await C.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),t}async function v(e){let t=async(t,n)=>{await e.findByText(RegExp(`^Your play\\. Count ${t}\\.`,`u`)),await C.click(e.getByRole(`button`,{name:`Play ${n}`}))};await t(10,`K of hearts`),await t(25,`6 of hearts`),await t(9,`K of clubs`),await t(0,`J of hearts`)}var y,b,x,S,C,w,T,E,D,O,k;function A(){return(A=e((()=>{g(),s(),y=t(),{expect:b,fn:x,spyOn:S,userEvent:C,within:w}=__STORYBOOK_MODULE_TEST__,T={args:{deal:x(()=>Promise.resolve(l)),playerSeat:l.playerSeat},component:c,title:`PlayBotHand`},E=e=>C.click(e.getByRole(`button`,{name:`Discard and cut`})),D={args:{lookupShard:x(()=>h),reportEvent:x()},decorators:[e=>(0,y.createElement)(`div`,{style:{colorScheme:`dark`}},(0,y.createElement)(e))],play:async({args:e,canvasElement:t})=>{let n=w(t).getByRole(`button`,{name:`Deal`});await b(n).toHaveStyle({backgroundColor:`rgb(25, 117, 54)`,borderColor:`rgb(114, 213, 114)`});let r=await _(t),i=r.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),a=r.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await b(i).toHaveStyle({backgroundColor:`rgb(171, 171, 171)`,borderColor:`rgb(97, 97, 97)`,color:`rgb(92, 92, 92)`}),await b(a).toHaveStyle({backgroundColor:`rgb(255, 255, 255)`}),await E(r),await v(r);let o=await r.findByRole(`region`,{name:`Hand complete`});await b(r.getByRole(`list`,{name:`Pegging history`})).toHaveStyle({listStylePosition:`inside`}),await b(o).toHaveTextContent(/You \(dealer\).*Pegging 3\./u),await b(o).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u),await b(e.reportEvent).toHaveBeenCalledTimes(4),await b(e.reportEvent).toHaveBeenLastCalledWith(`play_hand_completed`,b.objectContaining({botPeggingPoints:1,playerPeggingPoints:3})),await b(r.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await C.keyboard(`{Enter}`),await b(await r.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await b(r.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument(),await b(e.reportEvent).toHaveBeenCalledTimes(5)}},O={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,n=S(window,`fetch`).mockImplementation(async(n,r)=>{if(typeof n!=`string`||!n.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(n,r);if(t)throw t=!1,TypeError(`Policy request failed`);let i=new Blob([m]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(i)});return()=>{n.mockRestore()}},play:async({canvasElement:e})=>{let t=await _(e);await E(t),await b(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await b(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await C.click(t.getByRole(`button`,{name:`Try again`})),await b(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},k=[`WholeHand`,`RetryPolicy`],D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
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
    await finishPegging(canvas);
    const result = await canvas.findByRole("region", {
      name: "Hand complete"
    });
    await expect(canvas.getByRole("list", {
      name: "Pegging history"
    })).toHaveStyle({
      listStylePosition: "inside"
    });
    await expect(result).toHaveTextContent(/You \\(dealer\\).*Pegging 3\\./u);
    await expect(result).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u);
    await expect(args.reportEvent).toHaveBeenCalledTimes(4);
    await expect(args.reportEvent).toHaveBeenLastCalledWith("play_hand_completed", expect.objectContaining({
      botPeggingPoints: 1,
      playerPeggingPoints: 3
    }));
    await expect(canvas.getByRole("button", {
      name: "Deal"
    })).toHaveFocus();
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
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`{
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
}`,...O.parameters?.docs?.source}}}})))()}A();export{O as RetryPolicy,D as WholeHand,k as __namedExportsOrder,T as default};