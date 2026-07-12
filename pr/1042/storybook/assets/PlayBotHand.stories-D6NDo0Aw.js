import{n as e}from"./rolldown-runtime-sJBDdmOt.js";import{t}from"./react-DlPsW1c0.js";import{p as n,u as r}from"./Card-D0ULrYYh.js";import{a as i,i as a,o,r as s,t as c}from"./PlayBotHand-DWkX_R9O.js";var l,u,d,f,p,m,h;function g(){return(g=e((()=>{o(),r(),a(),l={botDiscard:n(`4H,8H`),botKeep:n(`5C,5D,9C,QC`),playerCards:n(`KC,KH,6H,JH,2H,3H`),playerSeat:1},u=[67,80,83,49],i(Uint8Array.of(...u,0,0,0,0)),d=[[0,0,0,0,0,0,0,0],[220,0,0,0,0,0,0,0],[0,101,15,0,0,0,0,0]],f=[[4,8,11,0],[4,8,0,0],[4,8,0,0]],p=[[0,0,0,0,232,3],[232,3,0,0],[0,0,232,3]],m=Uint8Array.of(...u,3,0,0,0,...d.flat(),...f.flat(),3,2,2,1,1,1,...p.flat()),h=i(m)})))()}async function _(e){let t=C(e),n=async e=>{await S.click(await t.findByRole(`button`,{name:e}))};return await n(`Deal`),await n(`Discard 2 of hearts`),await n(`Discard 3 of hearts`),t}var v,y,b,x,S,C,w,T,E,D,O;function k(){return(k=e((()=>{g(),s(),v=t(),{expect:y,fn:b,spyOn:x,userEvent:S,within:C}=__STORYBOOK_MODULE_TEST__,w={args:{deal:b(()=>Promise.resolve(l)),playerSeat:l.playerSeat},component:c,title:`PlayBotHand`},T=e=>S.click(e.getByRole(`button`,{name:`Discard and cut`})),E={args:{lookupShard:b(()=>h)},decorators:[e=>(0,v.createElement)(`div`,{style:{colorScheme:`dark`}},(0,v.createElement)(e))],play:async({canvasElement:e})=>{await y(C(e).getByRole(`button`,{name:`Deal`})).toHaveStyle({backgroundColor:`rgb(15, 85, 39)`,borderColor:`rgb(114, 213, 114)`});let t=await _(e),n=t.getByRole(`button`,{name:`Discard 2 of hearts`,pressed:!0}),r=t.getByRole(`button`,{name:`Discard K of clubs`,pressed:!1});await y(n).toHaveStyle({backgroundColor:`rgb(222, 248, 226)`,borderStyle:`double`,color:`rgb(16, 56, 27)`}),await y(r).toHaveStyle({backgroundColor:`rgb(15, 85, 39)`}),await T(t);let i=async(e,n)=>{await t.findByText(RegExp(`^Your play\\. Count ${e}\\.`,`u`)),await S.click(t.getByRole(`button`,{name:`Play ${n}`}))};await i(10,`K of hearts`),await i(25,`6 of hearts`),await i(9,`K of clubs`),await i(0,`J of hearts`);let a=await t.findByRole(`region`,{name:`Hand complete`});await y(t.getByRole(`list`,{name:`Pegging history`})).toHaveStyle({listStylePosition:`inside`}),await y(a).toHaveTextContent(/You \(dealer\).*Pegging 3\./u),await y(a).toHaveTextContent(/Dealer crib: 2♥ 3♥ 4♥ 8♥/u),await y(t.getByRole(`button`,{name:`Deal`})).toHaveFocus(),await S.keyboard(`{Enter}`),await y(await t.findByRole(`button`,{name:`Discard K of clubs`,pressed:!1})).toHaveFocus(),await y(t.queryByRole(`region`,{name:`Hand complete`})).not.toBeInTheDocument()}},D={beforeEach:()=>{let e=window.fetch.bind(window),t=!0,n=x(window,`fetch`).mockImplementation(async(n,r)=>{if(typeof n!=`string`||!n.endsWith(`/pone/5_5_9_Q.bin.gz`))return e(n,r);if(t)throw t=!1,TypeError(`Policy request failed`);let i=new Blob([m]).stream().pipeThrough(new CompressionStream(`gzip`));return new Response(i)});return()=>{n.mockRestore()}},play:async({canvasElement:e})=>{let t=await _(e);await T(t),await y(await t.findByRole(`alert`)).toHaveTextContent(/pegging policy is unavailable/u),await y(t.queryByRole(`button`,{name:/^Play /u})).toBeNull(),await S.click(t.getByRole(`button`,{name:`Try again`})),await y(await t.findByText(/^Your play\. Count 10\./u)).toBeVisible()}},O=[`WholeHand`,`RetryPolicy`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`{
  args: {
    lookupShard: fn(() => botShard)
  },
  decorators: [Story => createElement("div", {
    style: {
      colorScheme: "dark"
    }
  }, createElement(Story))],
  play: async ({
    canvasElement
  }) => {
    await expect(within(canvasElement).getByRole("button", {
      name: "Deal"
    })).toHaveStyle({
      backgroundColor: "rgb(15, 85, 39)",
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
      backgroundColor: "rgb(222, 248, 226)",
      borderStyle: "double",
      color: "rgb(16, 56, 27)"
    });
    await expect(unselected).toHaveStyle({
      backgroundColor: "rgb(15, 85, 39)"
    });
    await discardAndCut(canvas);
    const pegAt = async (count: number, card: string) => {
      await canvas.findByText(new RegExp(\`^Your play\\\\. Count \${count}\\\\.\`, "u"));
      await userEvent.click(canvas.getByRole("button", {
        name: \`Play \${card}\`
      }));
    };
    await pegAt(10, "K of hearts");
    await pegAt(25, "6 of hearts");
    await pegAt(9, "K of clubs");
    await pegAt(0, "J of hearts");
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
  }
}`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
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
}`,...D.parameters?.docs?.source}}}})))()}k();export{D as RetryPolicy,E as WholeHand,O as __namedExportsOrder,w as default};