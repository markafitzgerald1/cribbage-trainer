import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{a as r,c as i,i as a,s as o}from"./expectedTables-CX3Y_FnW.js";import{c as s,d as c,f as l,l as u,m as d,n as f,o as p,p as m,s as h,t as g}from"./botHand.test.common-BU0YP1G6.js";import{n as _,t as v}from"./HandReview-Sh6h94eg.js";var y,b,x,S,C,w,T,E,D,O,k,A,j,M,N,P,F;function I(){return(I=e((()=>{u(),_(),t(),o(),a(),{expect:y,fn:b,userEvent:x}=__STORYBOOK_MODULE_TEST__,S=e=>()=>l([[g,c(s,e)],[f,c(d,[250,750])]]),C=()=>p,w={args:{hand:m,sortOrder:n.Descending,tryId:`story`},beforeEach:async()=>{await Promise.all([i(),r()])},component:v,title:`HandReview`},T=async(e,t)=>x.click(await e.findByText(t)),E=e=>e.querySelectorAll(`li > details`).forEach(e=>{e.setAttribute(`open`,``)}),D=(e,t,n)=>({args:{lookup:S(e)},play:async({canvas:e,canvasElement:r})=>{await T(e,t),E(r),await Promise.all(n.map(async t=>{await y(e.getByText(t)).toBeVisible()}))}}),O=D([0,3,200,797],/^Analysis: discard within noise, pegged as the bot might$/u,[`the bot plays it 80%`,/^Within noise: /u]),k={args:{lookup:S([0,3,200,797])},play:async({canvas:e})=>{await T(e,/as the bot might$/u),await x.click(e.getByText(`the bot plays it 80%`)),await y(e.getByText(`J: 80%`)).toBeVisible(),await y(e.getByText(`J: 80%`)).toHaveStyle({fontWeight:`700`}),await y(e.getByText(`9: 20%`)).not.toHaveStyle({fontWeight:`700`})}},A=D([1e3,0,0,0],/1 play the bot never/u,[`The bot never makes this play.`,`not rated`]),j={args:{lookup:C},play:async({canvas:e,canvasElement:t})=>{await T(e,/pegging lost 0\.80$/u),E(t),await y(e.getByText(`The bot never makes this play.`)).toBeVisible(),await y(e.getByText(`Probably worse (0.18)`)).toBeVisible(),await y(e.getByText(`A: 0.00, 100%`)).toBeVisible(),await y(e.getByText(`9: 0.00`)).toBeVisible(),await y(e.getByText(/^How these figures/u)).toBeVisible(),await y(e.getByText(`J: 0.62, 0%`)).toHaveStyle({fontWeight:`700`}),await y(e.getByText(`A: 0.00, 100%`)).not.toHaveStyle({fontWeight:`700`})}},M={args:{lookup:()=>h([0,0,1e3,0],[31,9,0,0])},play:async({canvas:e})=>{await T(e,/^Analysis: /u);let t=await e.findByText(/^The bot plays 9 instead; /u);await y(t).not.toBeVisible(),await x.click(e.getByText(`level with the best, but the bot never plays it`)),await y(t).toBeVisible()}},N={args:{lookup:C,onOpenTrainer:b(),reportEvent:b()},play:async({args:e,canvas:t})=>{await T(t,/pegging lost 0\.80$/u);let n=t.getByRole(`link`,{name:`Compare every discard in the discard trainer`});await x.click(n),await y(e.onOpenTrainer).toHaveBeenCalledWith(n);let r={seat:`dealer`,tryId:`story`};await y(e.reportEvent).toHaveBeenCalledWith(`play_review_opened`,r),await y(e.reportEvent).toHaveBeenLastCalledWith(`play_trainer_opened`,r)}},P={args:{lookup:()=>null},play:async({canvas:e})=>{await T(e,/pegging not available$/u);let t=()=>e.findByRole(`button`,{name:`Try again`});await x.click(await t()),await y(await t()).toHaveFocus()}},F=[`PeggedAsTheBotMight`,`MarksThePlayedRank`,`PlayTheBotNeverMakes`,`CostOfEachPlay`,`NamesTheBotsPlayAtNoCost`,`OpensTheTrainer`,`PolicyNotAvailable`],O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`showReview([0, 3, 200, 797], /^Analysis: discard within noise, pegged as the bot might$/u, ["the bot plays it 80%", /^Within noise: /u])`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupWith([0, 3, 200, 797])
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /as the bot might$/u);
    await userEvent.click(canvas.getByText("the bot plays it 80%"));
    await expect(canvas.getByText("J: 80%")).toBeVisible();
    await expect(canvas.getByText("J: 80%")).toHaveStyle({
      fontWeight: "700"
    });
    await expect(canvas.getByText("9: 20%")).not.toHaveStyle({
      fontWeight: "700"
    });
  }
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`showReview([1000, 0, 0, 0], /1 play the bot never/u, ["The bot never makes this play.", "not rated"])`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupCosts
  },
  play: async ({
    canvas,
    canvasElement
  }) => {
    await openReview(canvas, /pegging lost 0\\.80$/u);
    openRows(canvasElement);
    await expect(canvas.getByText("The bot never makes this play.")).toBeVisible();
    await expect(canvas.getByText("Probably worse (0.18)")).toBeVisible();
    await expect(canvas.getByText("A: 0.00, 100%")).toBeVisible();
    await expect(canvas.getByText("9: 0.00")).toBeVisible();
    await expect(canvas.getByText(/^How these figures/u)).toBeVisible();
    await expect(canvas.getByText("J: 0.62, 0%")).toHaveStyle({
      fontWeight: "700"
    });
    await expect(canvas.getByText("A: 0.00, 100%")).not.toHaveStyle({
      fontWeight: "700"
    });
  }
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedShard([0, 0, 1000, 0], [31, 9, 0, 0])
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /^Analysis: /u);
    const botsChoice = await canvas.findByText(/^The bot plays 9 instead; /u);
    await expect(botsChoice).not.toBeVisible();
    await userEvent.click(canvas.getByText("level with the best, but the bot never plays it"));
    await expect(botsChoice).toBeVisible();
  }
}`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupCosts,
    onOpenTrainer: fn(),
    reportEvent: fn()
  },
  play: async ({
    args,
    canvas
  }) => {
    await openReview(canvas, /pegging lost 0\\.80$/u);
    const link = canvas.getByRole("link", {
      name: "Compare every discard in the discard trainer"
    });
    await userEvent.click(link);
    await expect(args.onOpenTrainer).toHaveBeenCalledWith(link);
    const details = {
      seat: "dealer",
      tryId: "story"
    };
    await expect(args.reportEvent).toHaveBeenCalledWith("play_review_opened", details);
    await expect(args.reportEvent).toHaveBeenLastCalledWith("play_trainer_opened", details);
  }
}`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => null
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /pegging not available$/u);
    const requests = () => canvas.findByRole("button", {
      name: "Try again"
    });
    await userEvent.click(await requests());
    await expect(await requests()).toHaveFocus();
  }
}`,...P.parameters?.docs?.source}}}})))()}I();export{j as CostOfEachPlay,k as MarksThePlayedRank,M as NamesTheBotsPlayAtNoCost,N as OpensTheTrainer,O as PeggedAsTheBotMight,A as PlayTheBotNeverMakes,P as PolicyNotAvailable,F as __namedExportsOrder,w as default};