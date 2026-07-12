import{n as e}from"./rolldown-runtime-Dxh6kD9_.js";import{d as t,x as n}from"./decisionTime-Kpq2JQ6M.js";import{a as r,c as i}from"./CutResultRow-w6YbAQh3.js";import{n as a,t as o}from"./Trainer-DEY77fJi.js";import{n as s,t as c}from"./getInitialProps-Cei1VibB.js";var l,u,d,f,p,m,h;function g(){return(g=e((()=>{i(),a(),n(),s(),{expect:l,fn:u,within:d}=__STORYBOOK_MODULE_TEST__,f=u(),p={args:{...c(`?hand=AH,2H,3H,4H,5H,6H&role=dealer&discard=AH,2H`),generateRandomNumber:Math.random,loadGoogleAnalytics:()=>null,trackEvent:f},component:o,parameters:{layout:`fullscreen`},title:`Trainer/Analysis sort`},m={beforeEach:()=>{t()},play:async({canvasElement:e,userEvent:t})=>{let n=d(e),i=await n.findByRole(`button`,{name:/^H\+C:/u},{timeout:1e4});await t.click(i),await l(n.getByRole(`columnheader`,{name:r.show})).toHaveAttribute(`aria-sort`,`descending`),await l(f.mock.lastCall).toMatchObject([{analysisSortConsented:!1},`analysis_sorted`,{analysisOrder:`descending`,analysisSort:`show`}])}},h=[`SortByHandAndCrib`],m.parameters={...m.parameters,docs:{...m.parameters?.docs,source:{originalSource:`{
  beforeEach: () => {
    clearAnalyticsChoice();
  },
  play: async ({
    canvasElement,
    userEvent
  }) => {
    const canvas = within(canvasElement);
    const sort = await canvas.findByRole("button", {
      name: /^H\\+C:/u
    }, {
      timeout: 10000
    });
    await userEvent.click(sort);
    await expect(canvas.getByRole("columnheader", {
      name: SCORE_COLUMN_NAMES.show
    })).toHaveAttribute("aria-sort", "descending");
    await expect(trackEvent.mock.lastCall).toMatchObject([{
      analysisSortConsented: false
    }, "analysis_sorted", {
      analysisOrder: "descending",
      analysisSort: "show"
    }]);
  }
} satisfies StoryObj<typeof meta>`,...m.parameters?.docs?.source}}}})))()}g();export{m as SortByHandAndCrib,h as __namedExportsOrder,p as default};