import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{n as t,t as n}from"./SortOrder-Dqg5zgW3.js";import{c as r,l as i}from"./CostliestPlays-CJWH5xLe.js";import{a,c as o,i as s,s as c}from"./expectedTables-BhNYOGdc.js";import{c as l,d as u,f as d,l as f,n as p,o as m,p as h,s as g,t as _,u as v}from"./botHand.test.common-_76crYH5.js";import{n as y,t as b}from"./HandReview-D6Nhr0rD.js";var x,S,C,w,T,E,D,O,k,A,j,M,N,P,F,I,L,R;function z(){return(z=e((()=>{f(),y(),t(),c(),s(),r(),{expect:x,fn:S,userEvent:C}=__STORYBOOK_MODULE_TEST__,w=e=>()=>u([[_,v(l,e)],[p,v(h,[250,750])]]),T=()=>m,E={args:{hand:d,sortOrder:n.Descending,tryId:`story`},beforeEach:async()=>{await Promise.all([o(),a()])},component:b,title:`HandReview`},D=async(e,t)=>C.click(await e.findByText(t)),O=e=>e.querySelectorAll(`li > details`).forEach(e=>{e.setAttribute(`open`,``)}),k=(e,t,n)=>({args:{lookup:w(e)},play:async({canvas:e,canvasElement:r})=>{await D(e,t),O(r),await Promise.all(n.map(t=>x(e.getByText(t)).toBeVisible()))}}),A=k([0,3,200,797],/^Review: discard within noise, pegged as the bot might$/u,[`the bot plays it 80%`,/^Within noise: /u]),j={args:{lookup:w([0,3,200,797])},play:async({canvas:e})=>{await D(e,/as the bot might$/u),await C.click(e.getByText(`the bot plays it 80%`)),await x(e.getByText(`J: 80%`)).toBeVisible(),await x(e.getByText(`J: 80%`)).toHaveStyle({fontWeight:`700`}),await x(e.getByText(`9: 20%`)).not.toHaveStyle({fontWeight:`700`})}},M=k([1e3,0,0,0],/1 play the bot never/u,[`The bot never makes this play.`,`not rated`]),N={args:{lookup:T},play:async({canvas:e,canvasElement:t})=>{await D(e,/pegging lost 0\.80$/u),O(t),await x(e.getByText(`The bot never makes this play.`)).toBeVisible(),await x(e.getByText(`Probably worse (0.18)`)).toBeVisible(),await x(e.getByText(`A: 0.00, 100%`)).toBeVisible(),await x(e.getByText(`9: 0.00`)).toBeVisible(),await x(e.getByText(/^How these figures/u)).toBeVisible(),await x(e.getByText(`J: 0.62, 0%`)).toHaveStyle({fontWeight:`700`}),await x(e.getByText(`A: 0.00, 100%`)).not.toHaveStyle({fontWeight:`700`})}},P={args:{lookup:()=>g([0,0,1e3,0],[31,9,0,0])},play:async({canvas:e})=>{await D(e,/^Review: /u);let t=await e.findByText(/^The bot plays 9 instead; /u);await x(t).not.toBeVisible(),await C.click(e.getByText(`level with the best`)),await x(t).toBeVisible()}},F={args:{lookup:T},beforeEach:()=>(localStorage.setItem(i,JSON.stringify({items:[{discard:.24,id:`first`,pegging:.4},{discard:0,id:`second`,pegging:null}],version:1})),()=>localStorage.removeItem(i)),play:async({canvas:e})=>{await D(e,/^Review: .*0\.80$/u);let t=e.getByRole(`region`,{name:`Recent hands`});await x(t).toHaveTextContent(/last 3 hands.*discard 0\.08.*pegging 0\.60/u)}},I={args:{lookup:T,onOpenTrainer:S(),reportEvent:S()},play:async({args:e,canvas:t})=>{await D(t,/pegging lost 0\.80$/u);let n=t.getByRole(`link`,{name:`Compare every discard in the discard trainer`});await C.click(n),await x(e.onOpenTrainer).toHaveBeenCalledWith(n);let r={seat:`dealer`,tryId:`story`};await x(e.reportEvent).toHaveBeenCalledWith(`play_review_opened`,r),await x(e.reportEvent).toHaveBeenLastCalledWith(`play_trainer_opened`,r)}},L={args:{lookup:()=>null},play:async({canvas:e})=>{await D(e,/pegging not available$/u);let t=()=>e.findByRole(`button`,{name:`Try again`});await C.click(await t()),await x(await t()).toHaveFocus()}},R=[`PeggedAsTheBotMight`,`MarksThePlayedRank`,`PlayTheBotNeverMakes`,`CostOfEachPlay`,`NamesTheBotsPlayAtNoCost`,`AverageOverRecentHands`,`OpensTheTrainer`,`PolicyNotAvailable`],A.parameters={...A.parameters,docs:{...A.parameters?.docs,source:{originalSource:`showReview([0, 3, 200, 797], /^Review: discard within noise, pegged as the bot might$/u, ["the bot plays it 80%", /^Within noise: /u])`,...A.parameters?.docs?.source}}},j.parameters={...j.parameters,docs:{...j.parameters?.docs,source:{originalSource:`{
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
}`,...j.parameters?.docs?.source}}},M.parameters={...M.parameters,docs:{...M.parameters?.docs,source:{originalSource:`showReview([1000, 0, 0, 0], /1 play the bot never/u, ["The bot never makes this play.", "not rated"])`,...M.parameters?.docs?.source}}},N.parameters={...N.parameters,docs:{...N.parameters?.docs,source:{originalSource:`{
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
}`,...N.parameters?.docs?.source}}},P.parameters={...P.parameters,docs:{...P.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: () => costedShard([0, 0, 1000, 0], [31, 9, 0, 0])
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /^Review: /u);
    const botsChoice = await canvas.findByText(/^The bot plays 9 instead; /u);
    await expect(botsChoice).not.toBeVisible();
    await userEvent.click(canvas.getByText("level with the best"));
    await expect(botsChoice).toBeVisible();
  }
}`,...P.parameters?.docs?.source}}},F.parameters={...F.parameters,docs:{...F.parameters?.docs,source:{originalSource:`{
  args: {
    lookup: lookupCosts
  },
  beforeEach: () => {
    const forget = () => localStorage.removeItem(playLossesKey);
    localStorage.setItem(playLossesKey, JSON.stringify({
      items: [{
        discard: 0.24,
        id: "first",
        pegging: 0.4
      }, {
        discard: 0,
        id: "second",
        pegging: null
      }],
      version: 1
    }));
    return forget;
  },
  play: async ({
    canvas
  }) => {
    await openReview(canvas, /^Review: .*0\\.80$/u);
    const recent = canvas.getByRole("region", {
      name: "Recent hands"
    });
    await expect(recent).toHaveTextContent(/last 3 hands.*discard 0\\.08.*pegging 0\\.60/u);
  }
}`,...F.parameters?.docs?.source}}},I.parameters={...I.parameters,docs:{...I.parameters?.docs,source:{originalSource:`{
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
}`,...I.parameters?.docs?.source}}},L.parameters={...L.parameters,docs:{...L.parameters?.docs,source:{originalSource:`{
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
}`,...L.parameters?.docs?.source}}}})))()}z();export{F as AverageOverRecentHands,N as CostOfEachPlay,j as MarksThePlayedRank,P as NamesTheBotsPlayAtNoCost,I as OpensTheTrainer,A as PeggedAsTheBotMight,M as PlayTheBotNeverMakes,L as PolicyNotAvailable,R as __namedExportsOrder,E as default};