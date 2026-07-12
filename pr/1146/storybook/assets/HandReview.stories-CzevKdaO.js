import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{a as r,c as i,i as a,s as o}from"./expectedTables-BJa1zVBe.js";import{n as s,t as c}from"./HandReview-DBDGJS5q.js";import{c as l,d as u,f as d,l as f,n as p,o as m,p as h,s as g,t as _,u as v}from"./botHand.test.common-BKyg1bQJ.js";var y,b,x,S,C,w,T,E,D,O,k,A,j,M,N;function P(){return(P=e((()=>{f(),s(),t(),o(),a(),{expect:y,fn:b,userEvent:x}=__STORYBOOK_MODULE_TEST__,S=e=>()=>u([[_,v(l,e)],[p,v(h,[250,750])]]),C={args:{hand:d,sortOrder:n.Descending,tryId:`story`},beforeEach:async()=>{await Promise.all([i(),r()])},component:c,title:`HandReview`},w=async(e,t)=>x.click(await e.findByText(t)),T=(e,t,n)=>({args:{lookup:S(e)},play:async({canvas:e})=>{await w(e,t),await Promise.all(n.map(t=>y(e.getByText(t)).toBeVisible()))}}),E=T([0,3,200,797],/^Review: discard within noise, pegged as the bot might$/u,[`J: 80%`,/^Within noise: /u]),D={args:{lookup:S([0,3,200,797])},play:async({canvas:e})=>{await w(e,/as the bot might$/u),await y(e.getByText(`J: 80%`)).toHaveStyle({fontWeight:`700`}),await y(e.getByText(`9: 20%`)).not.toHaveStyle({fontWeight:`700`})}},O=T([1e3,0,0,0],/1 play the bot never/u,[`The bot never makes this play.`,/^Not rated: /u]),k={args:{lookup:()=>m},play:async({canvas:e})=>{await w(e,/pegging lost 0\.80$/u),await y(e.getByText(`Costs 0.62`)).toBeVisible(),await y(e.getByText(`Probably worse (0.18)`)).toBeVisible(),await y(e.getByText(`A: 0.00, 100%`)).toBeVisible(),await y(e.getByText(`9: 0.00`)).toBeVisible(),await y(e.getByText(/^How these figures/u)).toBeVisible(),await y(e.getByText(`J: 0.62, 0%`)).toHaveStyle({fontWeight:`700`}),await y(e.getByText(`A: 0.00, 100%`)).not.toHaveStyle({fontWeight:`700`})}},A={args:{lookup:()=>g([0,0,1e3,0],[31,9,0,0])},play:async({canvas:e})=>{await w(e,/^Review: /u),await y(await e.findByText(/^The bot plays 9 instead; /u)).toBeVisible()}},j={args:{lookup:()=>m,onOpenTrainer:b(),reportEvent:b()},play:async({args:e,canvas:t})=>{await w(t,/pegging lost 0\.80$/u);let n=t.getByRole(`link`,{name:`Compare every discard in the discard trainer`});await x.click(n),await y(e.onOpenTrainer).toHaveBeenCalledWith(n);let r={seat:`dealer`,tryId:`story`};await y(e.reportEvent).toHaveBeenCalledWith(`play_review_opened`,r),await y(e.reportEvent).toHaveBeenLastCalledWith(`play_trainer_opened`,r)}},M={args:{lookup:()=>null},play:async({canvas:e})=>{await w(e,/pegging not available$/u);let t=()=>e.findByRole(`button`,{name:`Try again`});await x.click(await t()),await y(await t()).toHaveFocus()}},N=[`PeggedAsTheBotMight`,`MarksThePlayedRank`,`PlayTheBotNeverMakes`,`CostOfEachPlay`,`NamesTheBotsPlayAtNoCost`,`OpensTheTrainer`,`PolicyNotAvailable`],E.parameters={...E.parameters,docs:{...E.parameters?.docs,source:{originalSource:`showReview([0, 3, 200, 797], /^Review: discard within noise, pegged as the bot might$/u, ["J: 80%", /^Within noise: /u])`,...E.parameters?.docs?.source}}},D.parameters={...D.parameters,docs:{...D.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupWith([0, 3, 200, 797])
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /as the bot might$/u);
    await expect(canvas.getByText("J: 80%")).toHaveStyle({
      fontWeight: "700"
    });
    await expect(canvas.getByText("9: 20%")).not.toHaveStyle({
      fontWeight: "700"
    });
  }
}`,...D.parameters?.docs?.source}}},O.parameters={...O.parameters,docs:{...O.parameters?.docs,source:{originalSource:`showReview([1000, 0, 0, 0], /1 play the bot never/u, ["The bot never makes this play.", /^Not rated: /u])`,...O.parameters?.docs?.source}}},k.parameters={...k.parameters,docs:{...k.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedNeverShard
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /pegging lost 0\\.80$/u);
    await expect(canvas.getByText("Costs 0.62")).toBeVisible();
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
}`,...k.parameters?.docs?.source}}},A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedShard([0, 0, 1000, 0], [31, 9, 0, 0])
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /^Review: /u);
    await expect(await canvas.findByText(/^The bot plays 9 instead; /u)).toBeVisible();
  }
}`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedNeverShard,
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
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`{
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
}`,...M.parameters?.docs?.source}}}})))()}P();export{k as CostOfEachPlay,D as MarksThePlayedRank,A as NamesTheBotsPlayAtNoCost,j as OpensTheTrainer,E as PeggedAsTheBotMight,O as PlayTheBotNeverMakes,M as PolicyNotAvailable,N as __namedExportsOrder,C as default};